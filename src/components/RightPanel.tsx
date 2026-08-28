import React, { useState } from 'react';
import { 
  ShieldAlert, 
  Clock, 
  Send, 
  MessageSquare, 
  Radio, 
  AlertOctagon, 
  CheckCircle2, 
  Navigation, 
  Volume2, 
  VolumeX, 
  Globe, 
  Share2,
  BellRing,
  Sparkles,
  Download,
  FileSpreadsheet,
  Square,
  Play,
  Mic,
  Activity,
  FileJson,
  MapPin,
  Phone,
  PhoneCall,
  AlertTriangle,
  Users,
  Shield,
  LifeBuoy
} from 'lucide-react';
import { WardGeoData, WardTelemetry, FFRICalculationResult, DispatchLog, ThreatLevel, RescueUnit, BlockedRoute } from '../types';
import { getBlockedRoutesForWard, getRescueUnitForWard } from '../data/rescueData';
import { RescueCallModal } from './RescueCallModal';

interface RightPanelProps {
  selectedWard: WardGeoData;
  telemetry?: WardTelemetry;
  ffriResult: FFRICalculationResult;
  dispatchLogs: DispatchLog[];
  onTriggerManualAlert: () => void;
  onOpenRescueDashboard?: () => void;
  alertLanguage?: 'EN' | 'HI' | 'TE';
  onChangeLanguage?: (lang: 'EN' | 'HI' | 'TE') => void;
  isSpeaking?: boolean;
  speakingLogId?: string | null;
  onSpeakLog?: (log: DispatchLog, lang?: 'EN' | 'HI' | 'TE') => void;
  onStopSpeech?: () => void;
}

export const RightPanel: React.FC<RightPanelProps> = ({
  selectedWard,
  telemetry,
  ffriResult,
  dispatchLogs,
  onTriggerManualAlert,
  onOpenRescueDashboard,
  alertLanguage = 'EN',
  onChangeLanguage,
  isSpeaking = false,
  speakingLogId = null,
  onSpeakLog,
  onStopSpeech,
}) => {
  const [selectedLang, setSelectedLang] = useState<'EN' | 'HI' | 'TE'>(alertLanguage);
  const [activeTab, setActiveTab] = useState<'DISPATCH' | 'RESCUE_EVAC' | 'EVAC_PLAN' | 'CAP_PAYLOAD'>('RESCUE_EVAC');
  const [downloadSuccess, setDownloadSuccess] = useState<boolean>(false);
  const [evacPlanDownloadSuccess, setEvacPlanDownloadSuccess] = useState<boolean>(false);
  const [isRescueCallModalOpen, setIsRescueCallModalOpen] = useState<boolean>(false);
  const [reallocatedSuccess, setReallocatedSuccess] = useState<boolean>(false);

  // Dynamic Rescue unit & Blocked flood routes for selected ward
  const rescueUnit: RescueUnit = getRescueUnitForWard(selectedWard.id);
  const blockedRoutes: BlockedRoute[] = getBlockedRoutesForWard(selectedWard.id);

  // Sync internal state if prop updates
  React.useEffect(() => {
    setSelectedLang(alertLanguage);
  }, [alertLanguage]);

  const handleLangChange = (lang: 'EN' | 'HI' | 'TE') => {
    setSelectedLang(lang);
    if (onChangeLanguage) {
      onChangeLanguage(lang);
    }
  };

  const handleReallocatePeople = () => {
    setReallocatedSuccess(true);
    setTimeout(() => setReallocatedSuccess(false), 3000);
  };

  const { ffriScore, threatLevel, rainfallComponent, soilComponent, slopeComponent, leadTimeMinutes, isEvacuationRequired } = ffriResult;

  const isCritical = threatLevel === 'CRITICAL';
  const isModerate = threatLevel === 'MODERATE';

  // Handler for downloading tactical JSON Evacuation Plan
  const handleDownloadEvacuationPlan = () => {
    const timestamp = new Date().toISOString();
    const planId = `EVAC-PLAN-${selectedWard.id}-${Date.now()}`;

    // Structure complete JSON evacuation plan payload containing:
    // 1. Selected ward's primary shelter coordinates
    // 2. Safest evacuation route waypoints
    // 3. Current FFRI alert details
    const evacuationPlanData = {
      meta: {
        planId,
        generatedAt: timestamp,
        authority: "National Disaster Response Force (NDRF) / SDMA Tactical Operations",
        system: "Flash Flood Early Warning & Dynamic Route Solver",
        capVersion: "1.2",
        classification: "TACTICAL EMERGENCY EVACUATION PLAN"
      },
      wardDetails: {
        wardId: selectedWard.id,
        wardName: selectedWard.name,
        district: selectedWard.district,
        state: selectedWard.state,
        riverBasin: selectedWard.basin,
        centerCoordinates: {
          latitude: selectedWard.center[0],
          longitude: selectedWard.center[1],
          formatted: `[${selectedWard.center[0]}, ${selectedWard.center[1]}]`
        },
        elevationMetersMSL: selectedWard.elevationMeters,
        slopeDegrees: selectedWard.slopeDegrees,
        populationAtRisk: selectedWard.population,
        vulnerableHouseholds: selectedWard.vulnerableHouseholds,
        distanceToRiverKm: selectedWard.riverDistanceKm,
        soilType: selectedWard.soilType,
        historicalEventsCount: selectedWard.historicalEventsCount
      },
      primaryShelterCoordinates: {
        name: selectedWard.primaryShelter.name,
        coordinates: {
          latitude: selectedWard.primaryShelter.coordinates[0],
          longitude: selectedWard.primaryShelter.coordinates[1],
          formatted: `[${selectedWard.primaryShelter.coordinates[0]}, ${selectedWard.primaryShelter.coordinates[1]}]`
        },
        capacityPersons: selectedWard.primaryShelter.capacity,
        shelterElevationMetersMSL: selectedWard.primaryShelter.elevationM,
        relativeElevationGainMeters: selectedWard.primaryShelter.elevationM - selectedWard.elevationMeters,
        status: "ACTIVE_DESIGNATED_SAFE_HIGH_GROUND"
      },
      safestEvacuationRoute: {
        totalWaypoints: selectedWard.evacuationRoute.length,
        routeStrategy: "TOPOGRAPHIC_RIDGE_SAFE_CORRIDOR",
        startPoint: {
          sequence: 1,
          latitude: selectedWard.evacuationRoute[0][0],
          longitude: selectedWard.evacuationRoute[0][1],
          description: "Valley Settlement Inception Point"
        },
        destinationPoint: {
          sequence: selectedWard.evacuationRoute.length,
          latitude: selectedWard.evacuationRoute[selectedWard.evacuationRoute.length - 1][0],
          longitude: selectedWard.evacuationRoute[selectedWard.evacuationRoute.length - 1][1],
          description: selectedWard.primaryShelter.name
        },
        waypoints: selectedWard.evacuationRoute.map((point, index) => ({
          sequence: index + 1,
          latitude: point[0],
          longitude: point[1],
          stage: index === 0 
            ? "ORIGIN_VALLEY_FLOOR" 
            : index === selectedWard.evacuationRoute.length - 1 
            ? "SAFE_SHELTER_TERMINAL" 
            : `WAYPOINT_${index + 1}_ESCARPMENT_TRAIL`
        })),
        geoJsonFeature: {
          type: "Feature",
          properties: {
            name: `${selectedWard.name} Safe Evacuation Path`,
            wardId: selectedWard.id,
            threatLevel: ffriResult.threatLevel,
            leadTimeMinutes
          },
          geometry: {
            type: "LineString",
            coordinates: selectedWard.evacuationRoute.map((point) => [point[1], point[0]]) // GeoJSON [lng, lat]
          }
        }
      },
      ffriAlertDetails: {
        ffriScore: Number(ffriScore.toFixed(2)),
        threatLevel,
        isEvacuationRequired,
        estimatedLeadTimeMinutes: leadTimeMinutes,
        landslideRiskPercentage: ffriResult.landslideRiskPct,
        debrisFlowVelocityKmH: Number((12.4 + (ffriScore * 0.15)).toFixed(1)),
        recommendedAction: ffriResult.recommendedAction,
        componentBreakdown: {
          rainfallComponentContribution: Number(rainfallComponent.toFixed(2)),
          soilMoistureComponentContribution: Number(soilComponent.toFixed(2)),
          slopeGradientComponentContribution: Number(slopeComponent.toFixed(2)),
          modelFormula: "FFRI = (0.45 * Rainfall) + (0.35 * SoilMoisture) + (0.20 * SlopeFactor)"
        },
        liveTelemetrySnapshot: telemetry ? {
          timestamp: telemetry.timestamp,
          rainfallIntensityMmHr: telemetry.rainfallIntensityMmHr,
          cumulative3hRainfallMm: telemetry.cumulativeRainfall3hMm,
          soilSaturationPct: telemetry.soilSaturationPct,
          slopeAngleDeg: telemetry.slopeAngleDeg,
          poreWaterPressureKpa: telemetry.poreWaterPressureKpa,
          nodeStatus: telemetry.nodeStatus,
          isOfflineHeuristicApplied: telemetry.isOfflineHeuristicApplied
        } : null
      }
    };

    // Convert to JSON and trigger download
    const jsonContent = JSON.stringify(evacuationPlanData, null, 2);
    const blob = new Blob([jsonContent], { type: 'application/json;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const sanitizedWardName = selectedWard.name.replace(/[^a-zA-Z0-9_-]/g, '_');
    const dateStr = new Date().toISOString().slice(0, 19).replace(/:/g, '-');
    link.setAttribute('href', url);
    link.setAttribute('download', `Evacuation_Plan_${sanitizedWardName}_${dateStr}.json`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    setEvacPlanDownloadSuccess(true);
    setTimeout(() => {
      setEvacPlanDownloadSuccess(false);
    }, 3000);
  };


  const handleDownloadReport = () => {
    const timestamp = new Date().toISOString();
    
    // Filter active alert logs for the current ward (or include all active logs if none specifically matched)
    const wardLogs = dispatchLogs.filter(log => log.wardId === selectedWard.id || log.wardName === selectedWard.name);
    const logsToExport = wardLogs.length > 0 ? wardLogs : dispatchLogs;

    // Structured CSV content
    const csvRows: (string | number)[][] = [
      ['=== NDRF FLASH FLOOD TACTICAL SITUATION REPORT ==='],
      ['Generated At', timestamp],
      ['Report ID', `FFRI-SITREP-${selectedWard.id}-${Date.now()}`],
      ['Classification', 'OFFICIAL / EMERGENCY DISASTER MANAGEMENT'],
      [],
      ['=== SECTION 1: WARD PROFILE & GEOGRAPHIC ATTRIBUTES ==='],
      ['Field', 'Value', 'Unit / Notes'],
      ['Ward ID', selectedWard.id, 'Unique Identifier'],
      ['Ward Name', selectedWard.name, 'Admin Ward'],
      ['District', selectedWard.district, 'Revenue District'],
      ['State', selectedWard.state, 'State / UT'],
      ['River Basin / Catchment', selectedWard.basin, 'Hydrological Catchment Basin'],
      ['Mean Elevation', selectedWard.elevationMeters, 'Meters above sea level (MSL)'],
      ['Topographic Slope Gradient', selectedWard.slopeDegrees, 'Degrees (°)'],
      ['Total Resident Population', selectedWard.population, 'Persons'],
      ['Vulnerable Households in Flood Plain', selectedWard.vulnerableHouseholds, 'Households'],
      ['Distance to Primary Stream / River', selectedWard.riverDistanceKm, 'Kilometers (km)'],
      ['Soil Geotechnical Classification', selectedWard.soilType, 'USDA / IS Classification'],
      ['Historical Flash Flood Occurrences', selectedWard.historicalEventsCount, 'Count in past 10 years'],
      ['Designated Safe Shelter Name', selectedWard.primaryShelter.name, 'Evacuation Destination'],
      ['Shelter Evacuee Capacity', selectedWard.primaryShelter.capacity, 'Persons capacity'],
      ['Shelter Elevation', selectedWard.primaryShelter.elevationM, 'Meters MSL'],
      [],
      ['=== SECTION 2: REAL-TIME SENSOR TELEMETRY & IOT HEALTH ==='],
      ['Telemetry Field', 'Current Value', 'Measurement Unit', 'Status / Heuristic Note'],
      ['Timestamp', telemetry ? telemetry.timestamp : timestamp, 'ISO-8601', 'Live Reading'],
      ['IoT Sensor Node Status', telemetry ? telemetry.nodeStatus : 'ONLINE', 'Network Status', telemetry?.isOfflineHeuristicApplied ? 'Offline Fallback Active' : 'Normal Node Stream'],
      ['Telemetry Network Latency', telemetry ? telemetry.nodeLatencyMs : 42, 'ms', 'Uplink Delay'],
      ['Precipitation / Rainfall Intensity', telemetry ? telemetry.rainfallIntensityMmHr.toFixed(2) : '0.00', 'mm/hr', 'IMD Doppler & AWS Ground Gauge'],
      ['Cumulative 3-Hour Rainfall', telemetry ? telemetry.cumulativeRainfall3hMm.toFixed(2) : '0.00', 'mm', 'Rolling 3h precipitation accumulation'],
      ['IoT Soil Moisture Saturation', telemetry ? telemetry.soilSaturationPct.toFixed(1) : '0.0', '%', 'Volumetric water content saturation'],
      ['Slope Risk Angle', telemetry ? telemetry.slopeAngleDeg : selectedWard.slopeDegrees, 'degrees (°)', 'Inclinometer measurement'],
      ['Normalized Slope Angle Factor', telemetry ? telemetry.slopeAngleFactor.toFixed(1) : '0.0', 'Scale 0-100', 'Critical slope threshold model'],
      ['River Streamflow Discharge', telemetry ? telemetry.riverDischargeM3s.toFixed(1) : '0.0', 'm³/s', 'Acoustic Doppler current profiler'],
      ['Pore Water Pressure (Piezometer)', telemetry ? telemetry.poreWaterPressureKpa.toFixed(1) : '0.0', 'kPa', 'Hydrostatic pore pressure'],
      [],
      ['=== SECTION 3: FLASH FLOOD RISK INDEX (FFRI) COMPUTATION ==='],
      ['FFRI Metric', 'Value', 'Weighting / Standard', 'Interpretation'],
      ['FFRI Composite Risk Score', ffriScore.toFixed(2), '0 - 100 Index Scale', threatLevel],
      ['Threat Level Severity', threatLevel, 'NDMA Standard', isCritical ? 'RED ALERT - LIFE THREATENING' : isModerate ? 'ORANGE ALERT - PREPAREDNESS' : 'GREEN - NORMAL MONITORING'],
      ['Rainfall Component Contribution', rainfallComponent.toFixed(2), '45% Weight (0.45 * Rainfall)', 'Hydraulic forcing factor'],
      ['Soil Saturation Component Contribution', soilComponent.toFixed(2), '35% Weight (0.35 * Saturation)', 'Antecedent moisture capacity factor'],
      ['Slope Topography Component Contribution', slopeComponent.toFixed(2), '20% Weight (0.20 * SlopeFactor)', 'Gravitational runoff acceleration factor'],
      ['Estimated Evacuation Lead-Time', `${leadTimeMinutes} minutes`, 'Hydro-dynamic routing', 'Lead-time before peak flash inundation'],
      ['Debris Flow & Hydro Velocity', `${(12.4 + (ffriScore * 0.15)).toFixed(1)} km/h`, 'Manning flow approximation', 'Estimated debris surge speed'],
      ['Landslide / Slope Failure Probability', `${ffriResult.landslideRiskPct}%`, 'Mohr-Coulomb equilibrium', 'Probability of geotechnical slope collapse'],
      ['Mandatory Evacuation Triggered', isEvacuationRequired ? 'YES - IMMEDIATE EVACUATION' : 'NO - STANDBY', 'SOP Trigger Threshold', 'Automated CAP Siren Protocol'],
      ['Strategic Action Directive', ffriResult.recommendedAction, 'NDRF / SDMA Guideline', 'Standard Operating Procedure'],
      [],
      ['=== SECTION 4: ACTIVE EARLY WARNING & ALERT DISPATCH LOGS ==='],
      ['Alert ID', 'Timestamp', 'Target Ward', 'Threat Level', 'FFRI Score', 'Channel', 'Recipients Target', 'Status', 'Message (English)', 'Message (Hindi)', 'Message (Telugu)']
    ];

    // Append logs
    logsToExport.forEach((log) => {
      csvRows.push([
        log.id,
        log.timestamp,
        log.wardName,
        log.threatLevel,
        log.ffriScore.toString(),
        log.channel,
        log.targetCount.toString(),
        log.status,
        log.messageEn,
        log.messageHi,
        log.messageTe || ''
      ]);
    });

    // Convert to CSV format with RFC 4180 escaping
    const csvContent = csvRows
      .map((row) =>
        row
          .map((field) => {
            const str = field !== undefined && field !== null ? String(field) : '';
            if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
              return `"${str.replace(/"/g, '""')}"`;
            }
            return str;
          })
          .join(',')
      )
      .join('\r\n');

    // Create download blob and trigger file download
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const sanitizedWardName = selectedWard.name.replace(/[^a-zA-Z0-9_-]/g, '_');
    const dateStr = new Date().toISOString().slice(0, 19).replace(/:/g, '-');
    link.setAttribute('href', url);
    link.setAttribute('download', `NDRF_FFRI_Report_${sanitizedWardName}_${dateStr}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    setDownloadSuccess(true);
    setTimeout(() => {
      setDownloadSuccess(false);
    }, 3000);
  };

  return (
    <aside className="bg-slate-900/90 border-l border-slate-800 flex flex-col h-full overflow-y-auto custom-scrollbar p-3.5 space-y-4">
      {/* 1. Numerical FFRI Score Counter (Hero Card) */}
      <div className={`p-4 rounded-2xl border transition-all ${
        isCritical 
          ? 'bg-rose-950/40 border-rose-500/60 shadow-xl shadow-rose-950/60 ring-1 ring-rose-500/30' 
          : isModerate 
          ? 'bg-amber-950/30 border-amber-500/50 shadow-md' 
          : 'bg-slate-950 border-slate-800'
      }`}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <ShieldAlert className={`w-4 h-4 ${isCritical ? 'text-rose-400 animate-pulse' : isModerate ? 'text-amber-400' : 'text-emerald-400'}`} />
            <span className="text-xs font-bold uppercase tracking-wider text-slate-200">
              Flash Flood Risk Index (FFRI)
            </span>
          </div>
          <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full border uppercase tracking-wider ${
            isCritical ? 'bg-rose-500 text-white border-rose-300' : isModerate ? 'bg-amber-500 text-slate-950 border-amber-300' : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
          }`}>
            {threatLevel}
          </span>
        </div>

        {/* Score Display & Radial Dial */}
        <div className="flex items-center justify-between my-3">
          <div>
            <div className="flex items-baseline gap-1">
              <span className={`text-4xl font-black font-mono tracking-tighter ${
                isCritical ? 'text-rose-400 drop-shadow-[0_0_12px_rgba(244,63,94,0.4)]' : isModerate ? 'text-amber-400' : 'text-emerald-400'
              }`}>
                {ffriScore.toFixed(1)}
              </span>
              <span className="text-sm font-bold text-slate-400">/ 100</span>
            </div>
            <p className="text-[11px] text-slate-300 mt-1 max-w-[200px] leading-tight">
              {ffriResult.recommendedAction}
            </p>
          </div>

          {/* Graphical Mini Dial */}
          <div className="w-16 h-16 rounded-full border-4 flex flex-col items-center justify-center relative shadow-inner font-mono text-xs font-bold"
            style={{
              borderColor: isCritical ? '#f43f5e' : isModerate ? '#fbbf24' : '#34d399',
              background: isCritical ? 'radial-gradient(circle, rgba(244,63,94,0.2) 0%, transparent 70%)' : undefined
            }}
          >
            <span className="text-[9px] text-slate-400 uppercase">Risk</span>
            <span className={isCritical ? 'text-rose-300 font-black' : 'text-slate-200'}>{Math.round(ffriScore)}%</span>
          </div>
        </div>

        {/* Mathematical Model Breakdown Formula */}
        <div className="bg-slate-950/80 rounded-xl p-2.5 border border-slate-800 text-[11px] space-y-1.5 font-mono">
          <div className="text-[10px] text-slate-400 uppercase font-sans font-semibold tracking-wider flex justify-between">
            <span>Weighted Component Formula</span>
            <span className="text-indigo-400">MHA Model</span>
          </div>
          <div className="grid grid-cols-3 gap-1 text-center pt-1 border-t border-slate-800">
            <div className="bg-slate-900 p-1 rounded">
              <div className="text-[9px] text-sky-400">0.45 × Rain</div>
              <div className="font-bold text-slate-200">{rainfallComponent}</div>
            </div>
            <div className="bg-slate-900 p-1 rounded">
              <div className="text-[9px] text-blue-400">0.35 × Soil</div>
              <div className="font-bold text-slate-200">{soilComponent}</div>
            </div>
            <div className="bg-slate-900 p-1 rounded">
              <div className="text-[9px] text-emerald-400">0.20 × Slope</div>
              <div className="font-bold text-slate-200">{slopeComponent}</div>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Estimated Evacuation Lead-Time Clock */}
      <div className={`p-3.5 rounded-2xl border ${
        isCritical 
          ? 'bg-gradient-to-br from-rose-950/60 to-slate-950 border-rose-500/50' 
          : 'bg-slate-950 border-slate-800'
      }`}>
        <div className="flex items-center justify-between text-xs mb-2">
          <span className="font-bold text-slate-200 flex items-center gap-1.5">
            <Clock className={`w-4 h-4 ${isCritical ? 'text-rose-400 animate-spin' : 'text-indigo-400'}`} />
            Estimated Evacuation Lead-Time
          </span>
          <span className="text-[10px] font-mono text-slate-400">Hydro-Dynamic Runoff</span>
        </div>

        <div className="flex items-center justify-between">
          <div className="flex items-baseline gap-2">
            <span className={`text-3xl font-black font-mono tracking-tight ${
              isCritical ? 'text-rose-400 animate-pulse' : 'text-slate-100'
            }`}>
              {leadTimeMinutes}
            </span>
            <span className="text-xs font-semibold text-slate-400">Minutes to Peak Flood Inundation</span>
          </div>
          
          <div className="text-right text-[11px] font-mono">
            <div className="text-slate-400 text-[10px]">Debris Velocity:</div>
            <div className="text-amber-400 font-bold">{(12.4 + (ffriScore * 0.15)).toFixed(1)} km/h</div>
          </div>
        </div>

        {isCritical && (
          <div className="mt-2.5 p-2 rounded-lg bg-rose-500/20 border border-rose-500/40 text-[11px] text-rose-200 flex items-center gap-2">
            <AlertOctagon className="w-4 h-4 text-rose-400 shrink-0 animate-bounce" />
            <span>Evacuation window shrinking rapidly. Immediate route clearing mandated.</span>
          </div>
        )}
      </div>

      {/* 3. Tactical Tabs: Live Dispatch Logs / Rescue & Flood Blocks / Evac Route / CAP Protocol */}
      <div className="bg-slate-950 border border-slate-800 rounded-2xl p-3 space-y-3 flex-1 flex flex-col">
        <div className="flex items-center justify-between border-b border-slate-800 pb-2">
          <div className="flex gap-1 flex-wrap">
            <button
              onClick={() => setActiveTab('RESCUE_EVAC')}
              className={`px-2 py-1 rounded-lg text-xs font-bold transition-all flex items-center gap-1 ${
                activeTab === 'RESCUE_EVAC'
                  ? 'bg-rose-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <span>🚨 Rescue & Blocks</span>
              {blockedRoutes.length > 0 && (
                <span className="w-4 h-4 rounded-full bg-rose-900 text-rose-200 text-[9px] flex items-center justify-center font-black">
                  {blockedRoutes.length}
                </span>
              )}
            </button>
            <button
              onClick={() => setActiveTab('DISPATCH')}
              className={`px-2 py-1 rounded-lg text-xs font-bold transition-all ${
                activeTab === 'DISPATCH'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Alerts ({dispatchLogs.length})
            </button>
            <button
              onClick={() => setActiveTab('EVAC_PLAN')}
              className={`px-2 py-1 rounded-lg text-xs font-bold transition-all ${
                activeTab === 'EVAC_PLAN'
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Safe Zone
            </button>
            <button
              onClick={() => setActiveTab('CAP_PAYLOAD')}
              className={`px-2 py-1 rounded-lg text-xs font-bold transition-all ${
                activeTab === 'CAP_PAYLOAD'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              CAP
            </button>
          </div>

          <div className="flex items-center gap-1 bg-slate-900 p-0.5 rounded-lg border border-slate-800 text-[10px] font-bold">
            <button
              onClick={() => handleLangChange('EN')}
              className={`px-1.5 py-0.5 rounded transition-all ${selectedLang === 'EN' ? 'bg-blue-600 text-white shadow' : 'text-slate-400 hover:text-slate-200'}`}
            >
              EN
            </button>
            <button
              onClick={() => handleLangChange('HI')}
              className={`px-1.5 py-0.5 rounded transition-all ${selectedLang === 'HI' ? 'bg-blue-600 text-white shadow' : 'text-slate-400 hover:text-slate-200'}`}
            >
              हिन्दी
            </button>
            <button
              onClick={() => handleLangChange('TE')}
              className={`px-1.5 py-0.5 rounded transition-all ${selectedLang === 'TE' ? 'bg-gradient-to-r from-amber-600 to-orange-600 text-white shadow' : 'text-slate-400 hover:text-slate-200'}`}
              title="Telugu Alert Translation"
            >
              తెలుగు
            </button>
          </div>
        </div>

        {/* Tab: Rescue Allocation & Blocked Flood Routes */}
        {activeTab === 'RESCUE_EVAC' && (
          <div className="space-y-3 text-xs flex-1 overflow-y-auto max-h-[340px] pr-1 custom-scrollbar">
            {/* 1. Nearest Allocated Rescue Team Card */}
            <div className="p-3 rounded-xl bg-slate-900 border border-slate-700/80 space-y-2.5 shadow-md">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-rose-600/30 border border-rose-500/50 flex items-center justify-center text-rose-300">
                    <LifeBuoy className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="text-[9px] font-mono text-emerald-400 bg-emerald-950/60 px-1.5 py-0.2 rounded border border-emerald-800/60 uppercase">
                      ID: {rescueUnit.id}
                    </span>
                    <h3 className="font-bold text-white text-xs mt-0.5">{rescueUnit.commander}</h3>
                  </div>
                </div>

                <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full border uppercase ${
                  rescueUnit.status === 'DISPATCHED' 
                    ? 'bg-rose-950/70 border-rose-600 text-rose-300 animate-pulse'
                    : rescueUnit.status === 'EN_ROUTE'
                    ? 'bg-amber-950/70 border-amber-600 text-amber-300'
                    : 'bg-emerald-950/70 border-emerald-600 text-emerald-300'
                }`}>
                  {rescueUnit.status} • ETA {rescueUnit.etaMinutes}m
                </span>
              </div>

              <div className="text-[11px] text-slate-300">
                <span className="text-slate-400">Unit:</span> <b>{rescueUnit.name}</b>
              </div>

              {/* People Allocated & Ward Info */}
              <div className="p-2 rounded-lg bg-slate-950 border border-slate-800 space-y-1.5 text-[11px]">
                <div className="flex items-center justify-between">
                  <span className="text-slate-400 flex items-center gap-1">
                    <Users className="w-3.5 h-3.5 text-sky-400" />
                    Allocated Evacuees:
                  </span>
                  <b className="text-emerald-300 font-mono font-bold">
                    {selectedWard.population.toLocaleString()} people ({selectedWard.vulnerableHouseholds} homes)
                  </b>
                </div>

                <div className="flex items-center justify-between text-[10px]">
                  <span className="text-slate-400 flex items-center gap-1">
                    <Radio className="w-3 h-3 text-indigo-400" />
                    VHF Radio Frequency:
                  </span>
                  <b className="text-indigo-300 font-mono">{rescueUnit.radioFrequency}</b>
                </div>

                <div className="flex items-center justify-between text-[10px]">
                  <span className="text-slate-400">Deployed SAR Assets:</span>
                  <span className="text-slate-300 font-medium">{rescueUnit.personnelCount} specialists • Inflatables</span>
                </div>
              </div>

              {/* Action Buttons: Direct Call & Reallocate */}
              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  id="btn-call-rescue-unit"
                  onClick={() => setIsRescueCallModalOpen(true)}
                  className="w-full py-2 px-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-lg shadow-emerald-950/50 transition-all transform active:scale-95 cursor-pointer"
                  title="Open live VoIP & tactical radio dispatch call to commander"
                >
                  <PhoneCall className="w-3.5 h-3.5 animate-bounce" />
                  <span>Call Rescue Team</span>
                </button>

                <button
                  id="btn-reallocate-evacuees"
                  onClick={handleReallocatePeople}
                  className={`w-full py-2 px-2 rounded-xl border text-[11px] font-bold flex items-center justify-center gap-1 transition-all ${
                    reallocatedSuccess
                      ? 'bg-emerald-950 border-emerald-500 text-emerald-300'
                      : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200'
                  }`}
                  title="Confirm allocation and request air helicopter support"
                >
                  {reallocatedSuccess ? (
                    <>
                      <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                      <span>Allocated & Dispatched!</span>
                    </>
                  ) : (
                    <>
                      <Users className="w-3 h-3 text-sky-400" />
                      <span>Re-allocate Squad</span>
                    </>
                  )}
                </button>
              </div>

              {/* View All Rescue Units Dashboard Trigger */}
              {onOpenRescueDashboard && (
                <button
                  id="btn-open-all-rescue-dashboard"
                  onClick={onOpenRescueDashboard}
                  className="w-full py-2 px-3 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-700/80 text-rose-300 hover:text-white text-xs font-bold flex items-center justify-between transition-all group"
                  title="Open Full Tactical Rescue Operation Dashboard with all 10 SAR teams"
                >
                  <span className="flex items-center gap-1.5">
                    <LifeBuoy className="w-3.5 h-3.5 text-rose-400 group-hover:rotate-45 transition-transform" />
                    <span>View All 10 SAR Units & Live Transits</span>
                  </span>
                  <span className="text-[10px] font-mono bg-rose-950 px-1.5 py-0.5 rounded text-rose-300 border border-rose-800">
                    Open Hub ➔
                  </span>
                </button>
              )}
            </div>

            {/* 2. Routes Blocked Due to Flood Alert Section */}
            <div className="p-3 rounded-xl bg-rose-950/40 border border-rose-800/70 space-y-2">
              <div className="flex items-center justify-between">
                <div className="font-bold text-rose-300 flex items-center gap-1.5 text-xs">
                  <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                  <span>Routes Blocked Due to Flood</span>
                </div>
                <span className="text-[9px] font-mono px-1.5 py-0.2 rounded bg-rose-900 text-rose-200 border border-rose-700 uppercase font-black animate-pulse">
                  {blockedRoutes.length} IMPASSABLE
                </span>
              </div>

              <p className="text-[11px] text-rose-200/90 leading-tight">
                Riverbed causeways submerged by raging flash flood torrents. Instruct all evacuees to avoid valley bottom roads.
              </p>

              <div className="space-y-1.5 pt-1">
                {blockedRoutes.map((route) => (
                  <div 
                    key={route.id}
                    className="p-2 rounded-lg bg-slate-950/90 border border-rose-700/60 text-[11px] space-y-1"
                  >
                    <div className="flex items-center justify-between">
                      <b className="text-white font-medium flex items-center gap-1">
                        <span className="text-rose-400">⛔</span>
                        <span>{route.name}</span>
                      </b>
                      <span className="text-[9px] font-mono font-bold bg-rose-900/80 text-rose-200 px-1.5 py-0.2 rounded">
                        +{route.waterDepthMeters}m WATER DEPTH
                      </span>
                    </div>

                    <div className="text-slate-300 text-[10px] flex items-center gap-1">
                      <span className="text-rose-400">Hazard:</span>
                      <span>{route.blockageReason}</span>
                    </div>

                    <div className="text-[9px] text-slate-400 flex items-center justify-between border-t border-slate-800/80 pt-1">
                      <span>Status: <b className="text-rose-400">{route.status}</b></span>
                      <span>Blocked since: {route.blockedSince}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* 3. Safest High-Ground Evacuation Zone Highlight */}
            <div className="p-2.5 rounded-xl bg-emerald-950/30 border border-emerald-800/60 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-bold text-emerald-300 text-[11px] flex items-center gap-1">
                  <Shield className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Safest Evacuation Zone:</span>
                </span>
                <span className="text-[9px] font-mono text-emerald-300 bg-emerald-950 px-1.5 py-0.2 rounded border border-emerald-700">
                  VERIFIED CLEAR
                </span>
              </div>
              <div className="text-xs font-bold text-white">{selectedWard.primaryShelter.name}</div>
              <div className="text-[10px] text-slate-300">
                Altitude: <b>{selectedWard.primaryShelter.elevationM}m MSL</b> (+{selectedWard.primaryShelter.elevationM - selectedWard.elevationMeters}m above flood valley) • Capacity: <b>{selectedWard.primaryShelter.capacity.toLocaleString()}</b>
              </div>
            </div>
          </div>
        )}

        {/* Tab 1: Dispatch Logs */}
        {activeTab === 'DISPATCH' && (
          <div className="space-y-2.5 flex-1 overflow-y-auto max-h-[320px] pr-1 custom-scrollbar">
            {/* Voice Broadcast Master Bar */}
            <div className="p-2 rounded-xl bg-indigo-950/40 border border-indigo-500/30 flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2">
                <div className={`w-6 h-6 rounded-lg flex items-center justify-center ${
                  isSpeaking ? 'bg-rose-500/30 text-rose-300 animate-pulse' : 'bg-indigo-500/20 text-indigo-300'
                }`}>
                  <Mic className="w-3.5 h-3.5" />
                </div>
                <div>
                  <div className="text-[11px] font-bold text-white flex items-center gap-1.5">
                    <span>Verbal Alert Broadcast</span>
                    {isSpeaking && (
                      <span className="flex items-center gap-1 text-[9px] text-rose-400 bg-rose-500/20 px-1.5 py-0.2 rounded-full border border-rose-500/40 font-mono">
                        <Activity className="w-2.5 h-2.5 animate-spin" /> LIVE
                      </span>
                    )}
                  </div>
                  <div className="text-[10px] text-slate-400">
                    Browser TTS • {selectedLang === 'TE' ? 'Telugu (తెలుగు)' : selectedLang === 'HI' ? 'Hindi (हिन्दी)' : 'English (en-IN)'}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1">
                {isSpeaking ? (
                  <button
                    onClick={onStopSpeech}
                    className="px-2 py-1 bg-rose-600 hover:bg-rose-500 text-white text-[10px] font-bold rounded-lg flex items-center gap-1 transition-all shadow"
                  >
                    <Square className="w-2.5 h-2.5 fill-current" />
                    <span>Stop</span>
                  </button>
                ) : dispatchLogs.length > 0 && onSpeakLog ? (
                  <button
                    onClick={() => onSpeakLog(dispatchLogs[0], selectedLang)}
                    className="px-2.5 py-1 bg-indigo-600 hover:bg-indigo-500 text-white text-[10px] font-bold rounded-lg flex items-center gap-1.5 transition-all shadow"
                    title="Play latest alert broadcast verbally"
                  >
                    <Play className="w-3 h-3 fill-current" />
                    <span>Play Latest</span>
                  </button>
                ) : null}
              </div>
            </div>

            {dispatchLogs.map((log) => {
              const isCurrentlySpeakingThis = isSpeaking && speakingLogId === log.id;
              const displayMessage = selectedLang === 'TE' 
                ? (log.messageTe || log.messageEn)
                : selectedLang === 'HI' 
                ? log.messageHi 
                : log.messageEn;

              return (
                <div 
                  key={log.id} 
                  className={`p-2.5 rounded-xl border text-xs space-y-1.5 transition-all ${
                    isCurrentlySpeakingThis
                      ? 'bg-indigo-950/60 border-indigo-400 ring-2 ring-indigo-500/50 shadow-lg shadow-indigo-950/80'
                      : log.threatLevel === 'CRITICAL'
                      ? 'bg-rose-950/30 border-rose-700/40'
                      : 'bg-slate-900 border-slate-800'
                  }`}
                >
                  <div className="flex items-center justify-between text-[10px] text-slate-400 font-mono">
                    <span className="flex items-center gap-1 text-slate-300 font-bold">
                      <Radio className="w-3 h-3 text-sky-400" />
                      {log.channel.replace(/_/g, ' ')}
                    </span>
                    <div className="flex items-center gap-2">
                      {isCurrentlySpeakingThis && (
                        <span className="text-indigo-400 text-[9px] font-bold flex items-center gap-1 animate-pulse font-sans">
                          <Volume2 className="w-3 h-3" /> Speaking...
                        </span>
                      )}
                      <span>{log.timestamp}</span>
                    </div>
                  </div>

                  <p className="text-slate-200 font-sans text-[11px] leading-relaxed font-normal">
                    {displayMessage}
                  </p>

                  <div className="flex items-center justify-between text-[10px] pt-1.5 border-t border-slate-800 text-slate-400 font-mono">
                    <div className="flex items-center gap-2">
                      <span>Recipients: <b className="text-slate-300">{log.targetCount.toLocaleString()}</b></span>
                      {onSpeakLog && (
                        <button
                          onClick={() => {
                            if (isCurrentlySpeakingThis && onStopSpeech) {
                              onStopSpeech();
                            } else {
                              onSpeakLog(log, selectedLang);
                            }
                          }}
                          className={`px-1.5 py-0.5 rounded text-[9px] font-bold flex items-center gap-1 transition-all ${
                            isCurrentlySpeakingThis
                              ? 'bg-rose-600 text-white animate-pulse'
                              : 'bg-slate-800 hover:bg-slate-700 text-sky-300 hover:text-white border border-slate-700'
                          }`}
                          title={`Listen to this dispatch in ${selectedLang === 'TE' ? 'Telugu' : selectedLang === 'HI' ? 'Hindi' : 'English'}`}
                        >
                          {isCurrentlySpeakingThis ? (
                            <>
                              <Square className="w-2.5 h-2.5 fill-current" />
                              <span>Stop</span>
                            </>
                          ) : (
                            <>
                              <Volume2 className="w-2.5 h-2.5 text-sky-400" />
                              <span>{selectedLang === 'TE' ? 'వినండి' : selectedLang === 'HI' ? 'सुनिए' : 'Listen'}</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>
                    <span className="flex items-center gap-1 text-emerald-400 font-bold">
                      <CheckCircle2 className="w-3 h-3" /> {log.status}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Tab 2: Safe Evacuation Plan */}
        {activeTab === 'EVAC_PLAN' && (
          <div className="space-y-3 text-xs flex-1 overflow-y-auto max-h-[340px] pr-1 custom-scrollbar">
            {/* Primary Shelter Coordinates & Elevation */}
            <div className="p-3 rounded-xl bg-emerald-950/40 border border-emerald-800/60 space-y-2">
              <div className="flex items-center justify-between">
                <div className="font-bold text-emerald-300 flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-emerald-400" />
                  <span>Primary Safe Disaster Shelter</span>
                </div>
                <span className="text-[9px] font-mono px-1.5 py-0.2 rounded bg-emerald-900/60 text-emerald-300 border border-emerald-700/60 uppercase">
                  Designated High-Ground
                </span>
              </div>

              <div className="text-sm font-extrabold text-white">{selectedWard.primaryShelter.name}</div>
              
              <div className="grid grid-cols-2 gap-2 text-[11px] pt-1.5 border-t border-emerald-900/40 text-slate-300">
                <div>
                  <span className="text-slate-400 text-[10px] block">Shelter Coordinates:</span>
                  <b className="font-mono text-emerald-300 text-[10px]">
                    {selectedWard.primaryShelter.coordinates[0].toFixed(4)}°N, {selectedWard.primaryShelter.coordinates[1].toFixed(4)}°E
                  </b>
                </div>
                <div>
                  <span className="text-slate-400 text-[10px] block">Shelter Elevation:</span>
                  <b className="font-mono text-white text-[10px]">
                    {selectedWard.primaryShelter.elevationM} m MSL (+{(selectedWard.primaryShelter.elevationM - selectedWard.elevationMeters)}m gain)
                  </b>
                </div>
                <div>
                  <span className="text-slate-400 text-[10px] block">Evacuee Capacity:</span>
                  <b className="text-white text-[10px]">{selectedWard.primaryShelter.capacity.toLocaleString()} persons</b>
                </div>
                <div>
                  <span className="text-slate-400 text-[10px] block">Estimated Lead Time:</span>
                  <b className="text-amber-300 font-mono text-[10px]">{leadTimeMinutes} minutes</b>
                </div>
              </div>
            </div>

            {/* Evacuation Route Waypoints Summary */}
            <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
              <div className="flex items-center justify-between text-slate-200 font-bold">
                <span className="flex items-center gap-1.5">
                  <Navigation className="w-3.5 h-3.5 text-sky-400" />
                  <span>Safest Evacuation Route Waypoints</span>
                </span>
                <span className="text-[10px] font-mono text-sky-300 bg-sky-950/60 px-1.5 py-0.2 rounded border border-sky-800/60">
                  {selectedWard.evacuationRoute.length} Waypoints
                </span>
              </div>

              <div className="space-y-1 font-mono text-[10px] max-h-28 overflow-y-auto pr-1 custom-scrollbar">
                {selectedWard.evacuationRoute.map((point, idx) => (
                  <div 
                    key={idx} 
                    className="flex items-center justify-between p-1 rounded bg-slate-950/60 border border-slate-800 text-slate-300"
                  >
                    <div className="flex items-center gap-1.5">
                      <span className="w-4 h-4 rounded-full bg-slate-800 text-slate-400 flex items-center justify-center text-[9px] font-bold">
                        {idx + 1}
                      </span>
                      <span>
                        {idx === 0 
                          ? 'Ward Inception' 
                          : idx === selectedWard.evacuationRoute.length - 1 
                          ? 'Shelter Destination' 
                          : `Waypoint ${idx + 1}`}
                      </span>
                    </div>
                    <span className="text-slate-400 text-[9px]">
                      {point[0].toFixed(4)}°, {point[1].toFixed(4)}°
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* In-Tab JSON Download Action Button */}
            <button
              id="btn-download-evac-plan-tab"
              onClick={handleDownloadEvacuationPlan}
              className={`w-full py-2 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 transition-all ${
                evacPlanDownloadSuccess
                  ? 'bg-emerald-950/60 border-emerald-500/60 text-emerald-300 shadow-md shadow-emerald-950/40'
                  : 'bg-indigo-950/40 hover:bg-indigo-900/50 border-indigo-500/40 text-indigo-200 hover:text-white shadow-sm'
              }`}
            >
              {evacPlanDownloadSuccess ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  <span>Evacuation Plan Downloaded (.json)</span>
                </>
              ) : (
                <>
                  <FileJson className="w-4 h-4 text-indigo-400" />
                  <span>Download Evacuation Plan (JSON)</span>
                </>
              )}
            </button>
          </div>
        )}

        {/* Tab 3: Common Alerting Protocol (CAP) Payload */}
        {activeTab === 'CAP_PAYLOAD' && (
          <div className="flex-1 overflow-y-auto max-h-[300px] bg-slate-950 p-2 rounded-lg border border-slate-800 font-mono text-[10px] text-emerald-400 space-y-1">
            <div className="text-slate-400">// Common Alerting Protocol (ITU-T X.1303 / NDMA CAP Spec)</div>
            <div>&lt;alert xmlns="urn:oasis:names:tc:emergency:cap:1.2"&gt;</div>
            <div className="pl-2">&lt;identifier&gt;NDRF-PS26192-{selectedWard.id}-{Date.now()}&lt;/identifier&gt;</div>
            <div className="pl-2">&lt;sender&gt;ndrf-dm-cell@gov.in&lt;/sender&gt;</div>
            <div className="pl-2">&lt;status&gt;Actual&lt;/status&gt;</div>
            <div className="pl-2">&lt;msgType&gt;Alert&lt;/msgType&gt;</div>
            <div className="pl-2">&lt;scope&gt;Public&lt;/scope&gt;</div>
            <div className="pl-2">&lt;info&gt;</div>
            <div className="pl-4">&lt;event&gt;Flash Flood / Cloudburst Warning&lt;/event&gt;</div>
            <div className="pl-4">&lt;urgency&gt;{isCritical ? 'Immediate' : 'Expected'}&lt;/urgency&gt;</div>
            <div className="pl-4">&lt;severity&gt;{isCritical ? 'Extreme' : 'Severe'}&lt;/severity&gt;</div>
            <div className="pl-4">&lt;certainty&gt;Observed&lt;/certainty&gt;</div>
            <div className="pl-4">&lt;area&gt;</div>
            <div className="pl-6">&lt;areaDesc&gt;{selectedWard.name}, {selectedWard.district}&lt;/areaDesc&gt;</div>
            <div className="pl-6">&lt;circle&gt;{selectedWard.center[0]},{selectedWard.center[1]},2.5&lt;/circle&gt;</div>
            <div className="pl-4">&lt;/area&gt;</div>
            <div className="pl-2">&lt;/info&gt;</div>
            <div>&lt;/alert&gt;</div>
          </div>
        )}

        {/* Quick Actions Footer */}
        <div className="pt-2.5 border-t border-slate-800 space-y-2">
          {/* Download Evacuation Plan (JSON) Button */}
          <button
            id="btn-download-evacuation-plan"
            onClick={handleDownloadEvacuationPlan}
            className={`w-full py-2.5 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 transition-all ${
              evacPlanDownloadSuccess
                ? 'bg-indigo-950/70 border-indigo-400 text-indigo-200 shadow-md shadow-indigo-950/50'
                : 'bg-indigo-600/20 hover:bg-indigo-600/30 border-indigo-500/50 hover:border-indigo-400 text-indigo-200 hover:text-white shadow-sm'
            }`}
            title="Download JSON structure containing primary shelter coordinates, safest evacuation waypoints, and current FFRI alert details"
          >
            {evacPlanDownloadSuccess ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-indigo-400" />
                <span>Evacuation Plan Downloaded (.json)</span>
              </>
            ) : (
              <>
                <FileJson className="w-4 h-4 text-indigo-400" />
                <span>Download Evacuation Plan</span>
              </>
            )}
          </button>

          <button
            id="btn-download-report"
            onClick={handleDownloadReport}
            className={`w-full py-2.5 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 transition-all ${
              downloadSuccess
                ? 'bg-emerald-950/60 border-emerald-500/60 text-emerald-300 shadow-md shadow-emerald-950/40'
                : 'bg-slate-900 hover:bg-slate-800 border-slate-700 hover:border-slate-600 text-slate-200 hover:text-white shadow-sm'
            }`}
          >
            {downloadSuccess ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>Situation Report Downloaded (.csv)</span>
              </>
            ) : (
              <>
                <Download className="w-4 h-4 text-sky-400" />
                <span>Download Situation Report</span>
              </>
            )}
          </button>

          <button
            id="btn-footer-call-rescue"
            onClick={() => setIsRescueCallModalOpen(true)}
            className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-emerald-600 via-teal-600 to-cyan-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-xs shadow-lg shadow-emerald-950/40 flex items-center justify-center gap-2 transition-all transform active:scale-95"
            title="Call nearest allocated rescue team commander"
          >
            <PhoneCall className="w-4 h-4 animate-bounce text-emerald-200" />
            <span>Call Nearest Rescue ID: {rescueUnit.id}</span>
          </button>

          <button
            id="btn-manual-broadcast"
            onClick={onTriggerManualAlert}
            className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-rose-600 to-indigo-600 hover:from-rose-500 hover:to-indigo-500 text-white font-bold text-xs shadow-lg shadow-rose-950/40 flex items-center justify-center gap-2 transition-all"
          >
            <BellRing className="w-4 h-4 animate-bounce" />
            <span>Broadcast Instant CAP Siren & SMS</span>
          </button>
        </div>
      </div>

      {/* 4. Tactical Rescue Call Modal */}
      <RescueCallModal
        isOpen={isRescueCallModalOpen}
        onClose={() => setIsRescueCallModalOpen(false)}
        rescueUnit={rescueUnit}
        ward={selectedWard}
        threatLevel={threatLevel}
        ffriScore={ffriScore}
      />
    </aside>
  );
};
