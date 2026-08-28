import React, { useState, useMemo, useEffect, useRef } from 'react';
import confetti from 'canvas-confetti';
import { 
  INITIAL_WARDS, 
  INITIAL_TELEMETRY, 
  INITIAL_DISPATCH_LOGS, 
  MOCK_TELEMETRY_HISTORY 
} from './data/mockWards';
import { 
  WardGeoData, 
  WardTelemetry, 
  DemoScenario, 
  DispatchLog, 
  TelemetryHistoryPoint,
  FFRICalculationResult
} from './types';
import { calculateFFRI, estimateSoilSaturationFromRainfall } from './utils/ffriCalculator';
import { playEmergencyPulseTone, playBroadcastDispatchChime } from './utils/audioSiren';
import { speakDispatchAlert, stopSpeechAlert, isSpeechSynthesisSupported } from './utils/speechSynthesis';
import { Header } from './components/Header';
import { LeftPanel } from './components/LeftPanel';
import { CenterPanel } from './components/CenterPanel';
import { RightPanel } from './components/RightPanel';
import { JudgePitchModal } from './components/JudgePitchModal';
import { RescueOperationDashboard } from './components/RescueOperationDashboard';

export default function App() {
  const [wards] = useState<WardGeoData[]>(INITIAL_WARDS);
  const [selectedWardId, setSelectedWardId] = useState<string>('WARD-UK-CHAM-04');
  const [telemetries, setTelemetries] = useState<Record<string, WardTelemetry>>(INITIAL_TELEMETRY);
  const [dispatchLogs, setDispatchLogs] = useState<DispatchLog[]>(INITIAL_DISPATCH_LOGS);
  const [history, setHistory] = useState<TelemetryHistoryPoint[]>(MOCK_TELEMETRY_HISTORY);
  const [currentScenario, setCurrentScenario] = useState<DemoScenario>('NORMAL_SUMMER');
  const [isSirenEnabled, setIsSirenEnabled] = useState<boolean>(true);
  const [isPitchModalOpen, setIsPitchModalOpen] = useState<boolean>(false);
  const [isRescueDashboardOpen, setIsRescueDashboardOpen] = useState<boolean>(false);
  const [alertLanguage, setAlertLanguage] = useState<'EN' | 'HI' | 'TE'>('EN');
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);
  const [speakingLogId, setSpeakingLogId] = useState<string | null>(null);

  const lastSpokenLogIdRef = useRef<string>('');

  // Active Ward Object
  const selectedWard = useMemo(() => {
    return wards.find((w) => w.id === selectedWardId) || wards[0];
  }, [wards, selectedWardId]);

  // Active Ward Telemetry
  const activeTelemetry = useMemo(() => {
    return telemetries[selectedWard.id] || INITIAL_TELEMETRY[selectedWard.id];
  }, [telemetries, selectedWard.id]);

  // Precompute FFRI for all wards for the GIS map
  const allFFRIResults = useMemo(() => {
    const results: Record<string, FFRICalculationResult> = {};
    wards.forEach((w) => {
      const tel = telemetries[w.id] || INITIAL_TELEMETRY[w.id];
      results[w.id] = calculateFFRI(tel, w);
    });
    return results;
  }, [wards, telemetries]);

  const activeFFRIResult = allFFRIResults[selectedWard.id];

  // Stop speech when component unmounts
  useEffect(() => {
    return () => {
      stopSpeechAlert();
    };
  }, []);

  // Handler for verbal speech broadcast
  const handleSpeakLog = (log: DispatchLog, lang: 'EN' | 'HI' | 'TE' = alertLanguage) => {
    if (!isSpeechSynthesisSupported()) {
      console.warn('Speech synthesis not supported');
      return;
    }
    setSpeakingLogId(log.id);
    setIsSpeaking(true);
    speakDispatchAlert({
      log,
      language: lang,
      includeChime: isSirenEnabled,
      onStart: () => {
        setIsSpeaking(true);
        setSpeakingLogId(log.id);
      },
      onEnd: () => {
        setIsSpeaking(false);
        setSpeakingLogId(null);
      },
      onError: () => {
        setIsSpeaking(false);
        setSpeakingLogId(null);
      },
    });
  };

  const handleStopSpeech = () => {
    stopSpeechAlert();
    setIsSpeaking(false);
    setSpeakingLogId(null);
  };

  // Test voice broadcast
  const handleTestVoiceAlert = () => {
    if (dispatchLogs.length > 0) {
      handleSpeakLog(dispatchLogs[0], alertLanguage);
    }
  };

  // Automated Verbal Alert Trigger on Critical FFRI
  useEffect(() => {
    if (!isSirenEnabled) return;
    const isCrit = activeFFRIResult.threatLevel === 'CRITICAL' || activeFFRIResult.ffriScore >= 70;
    const latestLog = dispatchLogs[0];

    if (isCrit && latestLog && latestLog.id !== lastSpokenLogIdRef.current) {
      lastSpokenLogIdRef.current = latestLog.id;
      handleSpeakLog(latestLog, alertLanguage);
    }
  }, [activeFFRIResult.threatLevel, activeFFRIResult.ffriScore, dispatchLogs, isSirenEnabled, alertLanguage]);

  // Update telemetry for active ward
  const handleUpdateTelemetry = (updates: Partial<WardTelemetry>) => {
    setTelemetries((prev) => {
      const current = prev[selectedWard.id] || INITIAL_TELEMETRY[selectedWard.id];
      const updated = { ...current, ...updates, timestamp: new Date().toISOString() };
      return {
        ...prev,
        [selectedWard.id]: updated,
      };
    });
  };

  // Toggle IoT node online/offline fallback
  const handleToggleNodeOnline = () => {
    const isCurrentlyOnline = activeTelemetry.nodeStatus === 'ONLINE';
    if (isCurrentlyOnline) {
      // Switch to offline fallback heuristic
      const estimatedSoil = estimateSoilSaturationFromRainfall(
        activeTelemetry.cumulativeRainfall3hMm,
        35
      );
      handleUpdateTelemetry({
        nodeStatus: 'OFFLINE_FALLBACK',
        isOfflineHeuristicApplied: true,
        soilSaturationPct: estimatedSoil,
      });
    } else {
      // Reconnect online
      handleUpdateTelemetry({
        nodeStatus: 'ONLINE',
        isOfflineHeuristicApplied: false,
        soilSaturationPct: 62.0,
      });
    }
  };

  // Demo Scenarios Handler
  const handleSelectScenario = (scenario: DemoScenario) => {
    setCurrentScenario(scenario);

    if (scenario === 'CLOUDBURST_SIMULATION') {
      // Trigger major Cloudburst on Chamoli & Joshimath
      setTelemetries((prev) => ({
        ...prev,
        'WARD-UK-CHAM-04': {
          ...prev['WARD-UK-CHAM-04'],
          rainfallIntensityMmHr: 118.0,
          soilSaturationPct: 92.0,
          poreWaterPressureKpa: 78.5,
          cumulativeRainfall3hMm: 145,
          riverDischargeM3s: 580,
          nodeStatus: 'ONLINE',
          isOfflineHeuristicApplied: false,
        },
        'WARD-UK-JOSHI-07': {
          ...prev['WARD-UK-JOSHI-07'],
          rainfallIntensityMmHr: 95.0,
          soilSaturationPct: 88.0,
          poreWaterPressureKpa: 68.0,
          riverDischargeM3s: 410,
        },
      }));

      // Focus on Ward 4
      setSelectedWardId('WARD-UK-CHAM-04');

      // Add emergency dispatch log
      const newLog: DispatchLog = {
        id: `DISP-2026-${Math.floor(1000 + Math.random() * 9000)}`,
        timestamp: new Date().toLocaleTimeString('en-IN', { hour12: false }),
        wardId: 'WARD-UK-CHAM-04',
        wardName: 'Ward 4 - Alaknanda Gorge Basin',
        threatLevel: 'CRITICAL',
        ffriScore: 88.5,
        leadTimeMin: 14,
        channel: 'SMS_CELL_BROADCAST',
        targetCount: 4280,
        status: 'TRANSMITTING',
        messageEn: '🚨 [CRITICAL NDRF EVACUATION ORDER] Flash Flood & Cloudburst threat detected in Alaknanda Gorge. Proceed IMMEDIATELY via Route A to High Ground Army Helipad. Estimated Lead Time: 14 mins.',
        messageHi: '🚨 [एनडीआरएफ आपातकालीन निकासी आदेश] अलकनंदा घाटी में बादल फटने और अचानक बाढ़ का गंभीर खतरा। तुरंत सुरक्षित आर्मी हेलीपैड शेल्टर की ओर जाएं।',
        messageTe: '🚨 [ఎన్‌డిఆర్‌ఎఫ్ అత్యవసర తరలింపు ఉత్తర్వు] అలకనంద లోయలో క్లౌడ్‌బర్స్ట్ మరియు ఆకస్మిక వరద ముప్పు. తక్షణమే రక్షిత ఆర్మీ హెలిప్యాడ్ షెల్టర్‌కు తరలివెళ్లండి. మిగిలి ఉన్న సమయం: 14 నిమిషాలు.',
      };

      setDispatchLogs((prev) => [newLog, ...prev]);

      // Trigger siren sound and speech
      if (isSirenEnabled) {
        playEmergencyPulseTone();
        handleSpeakLog(newLog, alertLanguage);
      }

      // Trigger visual confetti alert
      try {
        confetti({
          particleCount: 50,
          spread: 60,
          origin: { y: 0.8 },
          colors: ['#f43f5e', '#fbbf24', '#ffffff'],
        });
      } catch (e) {
        // silent fallback
      }
    } else if (scenario === 'MONSOON_SURGE') {
      setTelemetries((prev) => ({
        ...prev,
        [selectedWard.id]: {
          ...prev[selectedWard.id],
          rainfallIntensityMmHr: 48.0,
          soilSaturationPct: 68.0,
          poreWaterPressureKpa: 42.0,
          nodeStatus: 'ONLINE',
          isOfflineHeuristicApplied: false,
        },
      }));
    } else if (scenario === 'IOT_OFFLINE_FALLBACK') {
      const estimatedSoil = estimateSoilSaturationFromRainfall(72, 35);
      setTelemetries((prev) => ({
        ...prev,
        [selectedWard.id]: {
          ...prev[selectedWard.id],
          rainfallIntensityMmHr: 35.0,
          soilSaturationPct: estimatedSoil,
          nodeStatus: 'OFFLINE_FALLBACK',
          isOfflineHeuristicApplied: true,
          cumulativeRainfall3hMm: 72,
        },
      }));
    }
  };

  const handleResetToNormal = () => {
    handleStopSpeech();
    setCurrentScenario('NORMAL_SUMMER');
    setTelemetries(INITIAL_TELEMETRY);
  };

  // Manual Trigger Alert
  const handleTriggerManualAlert = () => {
    const isCrit = activeFFRIResult.ffriScore >= 70;
    const newLog: DispatchLog = {
      id: `DISP-2026-${Math.floor(1000 + Math.random() * 9000)}`,
      timestamp: new Date().toLocaleTimeString('en-IN', { hour12: false }),
      wardId: selectedWard.id,
      wardName: selectedWard.name,
      threatLevel: activeFFRIResult.threatLevel,
      ffriScore: activeFFRIResult.ffriScore,
      leadTimeMin: activeFFRIResult.leadTimeMinutes,
      channel: 'SMS_CELL_BROADCAST',
      targetCount: selectedWard.population,
      status: 'DELIVERED',
      messageEn: `[NDRF MANUAL CAP BROADCAST] ${activeFFRIResult.threatLevel} alert for ${selectedWard.name}. FFRI Index: ${activeFFRIResult.ffriScore}. Safe Shelter: ${selectedWard.primaryShelter.name}.`,
      messageHi: `[एनडीआरएफ प्रसारण] ${selectedWard.name} के लिए चेतावनी। जोखिम सूचकांक: ${activeFFRIResult.ffriScore}। सुरक्षित आश्रय स्थल: ${selectedWard.primaryShelter.name}।`,
      messageTe: `[ఎన్‌డిఆర్‌ఎఫ్ అధికారిక ప్రసారం] ${selectedWard.name} కు హెచ్చరిక. ముప్పు సూచిక: ${activeFFRIResult.ffriScore}. రక్షిత పునరావాస కేంద్రం: ${selectedWard.primaryShelter.name}.`,
    };

    setDispatchLogs((prev) => [newLog, ...prev]);

    if (isSirenEnabled) {
      if (isCrit) {
        playEmergencyPulseTone();
      } else {
        playBroadcastDispatchChime();
      }
      handleSpeakLog(newLog, alertLanguage);
    }
  };

  return (
    <div className="flex flex-col h-screen w-screen bg-slate-950 text-slate-100 font-sans overflow-hidden select-none">
      {/* 1. Tactical Command Header */}
      <Header
        currentScenario={currentScenario}
        threatLevel={activeFFRIResult.threatLevel}
        onSelectScenario={handleSelectScenario}
        onOpenPitchModal={() => setIsPitchModalOpen(true)}
        onOpenRescueDashboard={() => setIsRescueDashboardOpen(true)}
        isSirenEnabled={isSirenEnabled}
        onToggleSiren={() => {
          if (isSirenEnabled) {
            handleStopSpeech();
          }
          setIsSirenEnabled(!isSirenEnabled);
        }}
        onResetToNormal={handleResetToNormal}
        alertLanguage={alertLanguage}
        onChangeLanguage={(lang) => {
          setAlertLanguage(lang);
          if (isSpeaking && dispatchLogs.length > 0) {
            handleSpeakLog(dispatchLogs[0], lang);
          }
        }}
        isSpeaking={isSpeaking}
        onStopSpeech={handleStopSpeech}
        onTestVoiceAlert={handleTestVoiceAlert}
      />

      {/* 2. 3-Column Tactical Command Panel Layout */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-0 overflow-hidden">
        {/* Left Column: Telemetry & Gauges (3 cols) */}
        <div className="lg:col-span-3 h-full min-h-0 overflow-hidden">
          <LeftPanel
            selectedWard={selectedWard}
            telemetry={activeTelemetry}
            ffriResult={activeFFRIResult}
            history={history}
            onUpdateTelemetry={handleUpdateTelemetry}
            onToggleNodeOnline={handleToggleNodeOnline}
          />
        </div>

        {/* Center Column: Interactive GIS Map Engine (6 cols) */}
        <div className="lg:col-span-6 h-full min-h-0 relative overflow-hidden">
          <CenterPanel
            wards={wards}
            selectedWard={selectedWard}
            telemetries={telemetries}
            ffriResults={allFFRIResults}
            onSelectWard={(w) => setSelectedWardId(w.id)}
            onSimulateCloudburst={() => handleSelectScenario('CLOUDBURST_SIMULATION')}
          />
        </div>

        {/* Right Column: Alerts & Analytics (3 cols) */}
        <div className="lg:col-span-3 h-full min-h-0 overflow-hidden">
          <RightPanel
            selectedWard={selectedWard}
            telemetry={activeTelemetry}
            ffriResult={activeFFRIResult}
            dispatchLogs={dispatchLogs}
            onTriggerManualAlert={handleTriggerManualAlert}
            onOpenRescueDashboard={() => setIsRescueDashboardOpen(true)}
            alertLanguage={alertLanguage}
            onChangeLanguage={(lang) => {
              setAlertLanguage(lang);
              if (isSpeaking && dispatchLogs.length > 0) {
                handleSpeakLog(dispatchLogs[0], lang);
              }
            }}
            isSpeaking={isSpeaking}
            speakingLogId={speakingLogId}
            onSpeakLog={(log, lang) => handleSpeakLog(log, lang || alertLanguage)}
            onStopSpeech={handleStopSpeech}
          />
        </div>
      </div>

      {/* 3. Rescue Fleet Operations Dashboard Modal */}
      <RescueOperationDashboard
        isOpen={isRescueDashboardOpen}
        onClose={() => setIsRescueDashboardOpen(false)}
        wards={wards}
        selectedWard={selectedWard}
        telemetries={telemetries}
        ffriResults={allFFRIResults}
        onSelectWard={(w) => setSelectedWardId(w.id)}
      />

      {/* 4. Judge Pitch & Technical Blueprint Modal */}
      <JudgePitchModal
        isOpen={isPitchModalOpen}
        onClose={() => setIsPitchModalOpen(false)}
      />
    </div>
  );
}

