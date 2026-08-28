import React from 'react';
import { 
  Radio, 
  ShieldAlert, 
  Sparkles, 
  FileText, 
  Volume2, 
  VolumeX, 
  RefreshCw, 
  CloudLightning, 
  Sun, 
  CloudRain, 
  WifiOff, 
  Layers,
  Square,
  Mic,
  LifeBuoy
} from 'lucide-react';
import { DemoScenario, ThreatLevel } from '../types';

interface HeaderProps {
  currentScenario: DemoScenario;
  threatLevel: ThreatLevel;
  onSelectScenario: (scenario: DemoScenario) => void;
  onOpenPitchModal: () => void;
  onOpenRescueDashboard?: () => void;
  isSirenEnabled: boolean;
  onToggleSiren: () => void;
  onResetToNormal: () => void;
  alertLanguage?: 'EN' | 'HI' | 'TE';
  onChangeLanguage?: (lang: 'EN' | 'HI' | 'TE') => void;
  isSpeaking?: boolean;
  onStopSpeech?: () => void;
  onTestVoiceAlert?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  currentScenario,
  threatLevel,
  onSelectScenario,
  onOpenPitchModal,
  onOpenRescueDashboard,
  isSirenEnabled,
  onToggleSiren,
  onResetToNormal,
  alertLanguage = 'EN',
  onChangeLanguage,
  isSpeaking = false,
  onStopSpeech,
  onTestVoiceAlert,
}) => {
  const [time, setTime] = React.useState<string>('');

  React.useEffect(() => {
    const update = () => {
      const now = new Date();
      const ist = now.toLocaleTimeString('en-IN', {
        timeZone: 'Asia/Kolkata',
        hour12: false,
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
      const utc = now.toISOString().substring(11, 19);
      setTime(`${ist} IST / ${utc} UTC`);
    };
    update();
    const interval = setInterval(update, 1000);
    return () => clearInterval(interval);
  }, []);

  const getThreatBadge = () => {
    switch (threatLevel) {
      case 'CRITICAL':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-500/20 border border-rose-500/40 text-rose-400 text-xs font-bold tracking-wider animate-pulse uppercase">
            <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping" />
            CRITICAL THREAT: EVACUATION ORDER
          </span>
        );
      case 'MODERATE':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/20 border border-amber-500/40 text-amber-400 text-xs font-bold tracking-wider uppercase">
            <span className="w-2 h-2 rounded-full bg-amber-400" />
            AMBER ALERT: HIGH RUNOFF
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-400 text-xs font-semibold tracking-wider uppercase">
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            GREEN: NORMAL SURVEILLANCE
          </span>
        );
    }
  };

  return (
    <header className="bg-slate-900/95 border-b border-slate-800 text-slate-100 sticky top-0 z-30 backdrop-blur px-4 py-2.5">
      <div className="max-w-[1920px] mx-auto flex flex-col xl:flex-row items-center justify-between gap-3">
        {/* Left: Branding & Govt Badges */}
        <div className="flex items-center gap-3 w-full xl:w-auto justify-between xl:justify-start">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-blue-600 via-indigo-600 to-rose-600 p-0.5 flex items-center justify-center shadow-lg shadow-blue-500/20">
              <div className="w-full h-full bg-slate-950 rounded-[7px] flex items-center justify-center">
                <ShieldAlert className="w-5 h-5 text-rose-400" />
              </div>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-extrabold text-base tracking-tight text-white flex items-center gap-1.5">
                  NDRF APEX COMMAND <span className="text-xs px-1.5 py-0.5 rounded bg-blue-500/20 text-blue-400 font-mono border border-blue-500/30">PS 26192</span>
                </h1>
                <span className="hidden sm:inline-block text-[11px] text-slate-400 font-medium border-l border-slate-700 pl-2">
                  Ministry of Home Affairs
                </span>
              </div>
              <p className="text-[11px] text-slate-400 flex items-center gap-1.5">
                <Radio className="w-3 h-3 text-emerald-400 animate-pulse" />
                Hyper-Local Flash Flood & Landslide Decision Support System
              </p>
            </div>
          </div>

          <div className="xl:hidden">
            {getThreatBadge()}
          </div>
        </div>

        {/* Center: Quick Scenarios for Hackathon Presentation */}
        <div className="flex items-center gap-2 flex-wrap justify-center bg-slate-950/80 p-1 rounded-xl border border-slate-800/80">
          <span className="text-[10px] font-mono uppercase tracking-widest text-slate-400 px-2 flex items-center gap-1">
            <Layers className="w-3 h-3 text-indigo-400" /> Demo Scenarios:
          </span>

          <button
            id="btn-scenario-cloudburst"
            onClick={() => onSelectScenario('CLOUDBURST_SIMULATION')}
            className={`px-3 py-1 text-xs font-semibold rounded-lg transition-all flex items-center gap-1.5 ${
              currentScenario === 'CLOUDBURST_SIMULATION'
                ? 'bg-rose-600 text-white shadow-lg shadow-rose-600/40 ring-1 ring-rose-400'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white'
            }`}
          >
            <CloudLightning className="w-3.5 h-3.5 text-amber-300 animate-bounce" />
            ⚡ 118mm Cloudburst (Critical)
          </button>

          <button
            id="btn-scenario-monsoon"
            onClick={() => onSelectScenario('MONSOON_SURGE')}
            className={`px-2.5 py-1 text-xs font-medium rounded-lg transition-all flex items-center gap-1.5 ${
              currentScenario === 'MONSOON_SURGE'
                ? 'bg-amber-600 text-white ring-1 ring-amber-400'
                : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700'
            }`}
          >
            <CloudRain className="w-3.5 h-3.5 text-sky-400" />
            Monsoon Surge
          </button>

          <button
            id="btn-scenario-offline"
            onClick={() => onSelectScenario('IOT_OFFLINE_FALLBACK')}
            className={`px-2.5 py-1 text-xs font-medium rounded-lg transition-all flex items-center gap-1.5 ${
              currentScenario === 'IOT_OFFLINE_FALLBACK'
                ? 'bg-indigo-600 text-white ring-1 ring-indigo-400'
                : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700'
            }`}
          >
            <WifiOff className="w-3.5 h-3.5 text-orange-400" />
            Offline IoT Fallback
          </button>

          <button
            id="btn-scenario-normal"
            onClick={onResetToNormal}
            className={`px-2.5 py-1 text-xs font-medium rounded-lg transition-all flex items-center gap-1.5 ${
              currentScenario === 'NORMAL_SUMMER'
                ? 'bg-emerald-600 text-white'
                : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700'
            }`}
          >
            <Sun className="w-3.5 h-3.5 text-yellow-400" />
            Baseline
          </button>
        </div>

        {/* Right: Speech Broadcast, Threat Badge, Clock & Actions */}
        <div className="flex items-center gap-2 flex-wrap xl:flex-nowrap w-full xl:w-auto justify-end">
          {/* Active Voice Broadcast Indicator & Language Switch */}
          <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800 text-xs">
            <div className="flex items-center gap-1 px-1.5 text-[11px] font-bold text-slate-300">
              <Mic className="w-3.5 h-3.5 text-indigo-400" />
              <span className="hidden sm:inline">Voice:</span>
            </div>

            {/* Language toggle */}
            <div className="flex items-center bg-slate-900 rounded-lg p-0.5 border border-slate-800">
              <button
                id="btn-voice-lang-en"
                onClick={() => onChangeLanguage && onChangeLanguage('EN')}
                className={`px-2 py-0.5 rounded text-[10px] font-bold transition-all ${
                  alertLanguage === 'EN'
                    ? 'bg-blue-600 text-white shadow'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                EN
              </button>
              <button
                id="btn-voice-lang-hi"
                onClick={() => onChangeLanguage && onChangeLanguage('HI')}
                className={`px-2 py-0.5 rounded text-[10px] font-bold transition-all ${
                  alertLanguage === 'HI'
                    ? 'bg-blue-600 text-white shadow'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                हिन्दी
              </button>
              <button
                id="btn-voice-lang-te"
                onClick={() => onChangeLanguage && onChangeLanguage('TE')}
                className={`px-2 py-0.5 rounded text-[10px] font-bold transition-all ${
                  alertLanguage === 'TE'
                    ? 'bg-gradient-to-r from-amber-600 to-orange-600 text-white shadow'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
                title="Switch to Telugu voice alert (తెలుగు)"
              >
                తెలుగు
              </button>
            </div>

            {/* Speaking animation / Stop Button */}
            {isSpeaking ? (
              <button
                id="btn-stop-voice-broadcast"
                onClick={onStopSpeech}
                className="px-2 py-0.5 bg-rose-600 hover:bg-rose-500 text-white text-[10px] font-bold rounded flex items-center gap-1 animate-pulse shadow-sm shadow-rose-950"
                title="Stop Verbal Speech Broadcast"
              >
                <Square className="w-2.5 h-2.5 fill-current" />
                <span>Stop Voice</span>
              </button>
            ) : onTestVoiceAlert ? (
              <button
                id="btn-test-voice-broadcast"
                onClick={onTestVoiceAlert}
                className="px-2 py-0.5 bg-slate-800 hover:bg-indigo-600 text-slate-300 hover:text-white text-[10px] font-medium rounded transition-all flex items-center gap-1"
                title="Test Verbal Speech Broadcast"
              >
                <Volume2 className="w-3 h-3 text-indigo-400" />
                <span className="hidden md:inline">Test Alert</span>
              </button>
            ) : null}
          </div>

          <div className="hidden xl:block">
            {getThreatBadge()}
          </div>

          <div className="hidden md:flex flex-col text-right font-mono text-[11px] text-slate-300 bg-slate-950 px-2.5 py-1 rounded border border-slate-800">
            <span className="text-[9px] text-slate-400 uppercase tracking-wider">Telemetry Clock</span>
            <span>{time || '10:32:00 IST'}</span>
          </div>

          {/* Siren / Voice Master toggle */}
          <button
            id="btn-toggle-siren"
            onClick={onToggleSiren}
            title={isSirenEnabled ? 'Mute Audio Alerts & Verbal Voice Broadcasts' : 'Enable Audio & Voice Broadcasts'}
            className={`p-2 rounded-lg border transition-all ${
              isSirenEnabled
                ? 'bg-rose-500/20 border-rose-500/50 text-rose-400 hover:bg-rose-500/30'
                : 'bg-slate-800 border-slate-700 text-slate-400 hover:text-slate-200'
            }`}
          >
            {isSirenEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>

          {/* Rescue Operations Dashboard Quick Launch */}
          {onOpenRescueDashboard && (
            <button
              id="btn-open-rescue-dashboard"
              onClick={onOpenRescueDashboard}
              className="px-3 py-1.5 bg-gradient-to-r from-rose-700 via-rose-600 to-amber-600 hover:from-rose-600 hover:to-amber-500 text-white text-xs font-bold rounded-lg shadow-md shadow-rose-900/40 flex items-center gap-1.5 transition-all border border-rose-400/40"
              title="Open NDRF Rescue Operations Dashboard & Tactical VoIP Comms"
            >
              <LifeBuoy className="w-3.5 h-3.5 text-rose-200 animate-spin-slow" />
              <span>🚨 Rescue Fleet Ops</span>
            </button>
          )}

          {/* Judge Pitch & Defense Modal */}
          <button
            id="btn-open-pitch-deck"
            onClick={onOpenPitchModal}
            className="px-3 py-1.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-xs font-bold rounded-lg shadow-md shadow-blue-500/20 flex items-center gap-1.5 transition-all border border-blue-400/30"
          >
            <FileText className="w-3.5 h-3.5" />
            Judge Pitch & Architecture
          </button>
        </div>
      </div>
    </header>
  );
};

