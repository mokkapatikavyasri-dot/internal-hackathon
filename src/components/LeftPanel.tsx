import React from 'react';
import { 
  CloudRain, 
  Droplets, 
  Mountain, 
  Activity, 
  Sliders, 
  Wifi, 
  WifiOff, 
  Zap, 
  Info,
  TrendingUp,
  Cpu,
  Gauge,
  LifeBuoy,
  AlertTriangle,
  Shield
} from 'lucide-react';
import { WardGeoData, WardTelemetry, FFRICalculationResult, TelemetryHistoryPoint } from '../types';
import { getBlockedRoutesForWard, getRescueUnitForWard } from '../data/rescueData';

interface LeftPanelProps {
  selectedWard: WardGeoData;
  telemetry: WardTelemetry;
  ffriResult: FFRICalculationResult;
  history: TelemetryHistoryPoint[];
  onUpdateTelemetry: (updates: Partial<WardTelemetry>) => void;
  onToggleNodeOnline: () => void;
}

export const LeftPanel: React.FC<LeftPanelProps> = ({
  selectedWard,
  telemetry,
  ffriResult,
  history,
  onUpdateTelemetry,
  onToggleNodeOnline,
}) => {
  const [showManualTuning, setShowManualTuning] = React.useState(true);

  // Dynamic rescue unit and blocked routes for selected ward
  const rescueUnit = getRescueUnitForWard(selectedWard.id);
  const blockedRoutes = getBlockedRoutesForWard(selectedWard.id);

  // Rainfall styling
  const isCloudburst = telemetry.rainfallIntensityMmHr >= 100;
  const isHeavyRain = telemetry.rainfallIntensityMmHr >= 45;

  return (
    <aside className="bg-slate-900/90 border-r border-slate-800 flex flex-col h-full overflow-y-auto custom-scrollbar p-3.5 space-y-4">
      {/* Ward Info Card */}
      <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 shadow-inner space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-mono uppercase tracking-widest text-indigo-400 bg-indigo-950/60 px-2 py-0.5 rounded border border-indigo-800/40">
            {selectedWard.id}
          </span>
          <div className="flex items-center gap-1 text-[11px] text-slate-400">
            <Mountain className="w-3.5 h-3.5 text-slate-400" />
            <span>Elev: {selectedWard.elevationMeters}m MSL</span>
          </div>
        </div>
        <div>
          <h2 className="text-sm font-bold text-white line-clamp-1">{selectedWard.name}</h2>
          <p className="text-xs text-slate-400">{selectedWard.basin} • {selectedWard.district}, {selectedWard.state}</p>
        </div>
        
        <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-800/80 text-[11px]">
          <div>
            <span className="text-slate-400 block text-[10px]">Pop. at Risk:</span>
            <span className="font-semibold text-slate-200 font-mono">{selectedWard.population.toLocaleString()} ({selectedWard.vulnerableHouseholds} homes)</span>
          </div>
          <div>
            <span className="text-slate-400 block text-[10px]">Riverbed Distance:</span>
            <span className="font-semibold text-slate-200 font-mono">{selectedWard.riverDistanceKm * 1000} meters</span>
          </div>
        </div>

        {/* Tactical Quick Status Chips for Rescue & Flood Routes */}
        <div className="grid grid-cols-2 gap-1.5 pt-1.5 border-t border-slate-800/80 text-[10px]">
          <div className="p-1.5 rounded-lg bg-slate-900 border border-slate-800 flex items-center gap-1.5">
            <LifeBuoy className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <div className="overflow-hidden">
              <span className="text-slate-400 text-[9px] block">Allocated Rescue:</span>
              <b className="text-emerald-300 font-mono truncate block">{rescueUnit.id}</b>
            </div>
          </div>

          <div className="p-1.5 rounded-lg bg-slate-900 border border-slate-800 flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
            <div className="overflow-hidden">
              <span className="text-slate-400 text-[9px] block">Flood Road Blocks:</span>
              <b className="text-rose-300 font-mono block">{blockedRoutes.length} Inundated</b>
            </div>
          </div>
        </div>
      </div>

      {/* Main Multi-Source Gauges */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
            <Activity className="w-3.5 h-3.5 text-blue-400" /> Multi-Source Telemetry
          </h3>
          <span className="text-[10px] font-mono text-emerald-400 flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" /> Live Feeds
          </span>
        </div>

        {/* Gauge 1: IMD Gridded Rainfall (mm/h) */}
        <div className={`p-3 rounded-xl border transition-all ${
          isCloudburst 
            ? 'bg-rose-950/40 border-rose-600/60 shadow-lg shadow-rose-950/50' 
            : isHeavyRain 
            ? 'bg-amber-950/30 border-amber-600/40' 
            : 'bg-slate-950 border-slate-800/80'
        }`}>
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="font-medium text-slate-300 flex items-center gap-1.5">
              <CloudRain className={`w-4 h-4 ${isCloudburst ? 'text-rose-400 animate-bounce' : 'text-sky-400'}`} />
              IMD Gridded Rainfall (AWS)
            </span>
            <span className="text-[10px] text-slate-400 font-mono">Weight: 45%</span>
          </div>

          <div className="flex items-baseline justify-between">
            <div className="flex items-baseline gap-1">
              <span className={`text-2xl font-black font-mono tracking-tight ${
                isCloudburst ? 'text-rose-400' : isHeavyRain ? 'text-amber-400' : 'text-sky-300'
              }`}>
                {telemetry.rainfallIntensityMmHr.toFixed(1)}
              </span>
              <span className="text-xs text-slate-400 font-medium">mm/hr</span>
            </div>
            
            {isCloudburst ? (
              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-rose-500/30 text-rose-300 border border-rose-500/50 uppercase animate-pulse">
                ⚡ Cloudburst
              </span>
            ) : isHeavyRain ? (
              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-500/30 text-amber-300 border border-amber-500/50 uppercase">
                Heavy Rain
              </span>
            ) : (
              <span className="text-[10px] font-medium px-2 py-0.5 rounded bg-slate-800 text-slate-400">
                Normal Flow
              </span>
            )}
          </div>

          {/* Progress Bar with Threshold Markers */}
          <div className="w-full bg-slate-800 h-2 rounded-full mt-2 overflow-hidden relative">
            <div 
              className={`h-full transition-all duration-300 ${
                isCloudburst ? 'bg-gradient-to-r from-amber-500 to-rose-500' : 'bg-sky-500'
              }`}
              style={{ width: `${Math.min(100, (telemetry.rainfallIntensityMmHr / 120) * 100)}%` }}
            />
            {/* 100 mm/h threshold line */}
            <div className="absolute top-0 bottom-0 left-[83.3%] w-0.5 bg-rose-400 z-10" title="Cloudburst Threshold (100mm/h)" />
          </div>
          <div className="flex justify-between text-[9px] font-mono text-slate-400 mt-1">
            <span>0</span>
            <span>50 (Heavy)</span>
            <span className="text-rose-400">100+ (Cloudburst)</span>
          </div>
        </div>

        {/* Gauge 2: IoT Soil Saturation (%) */}
        <div className={`p-3 rounded-xl border transition-all ${
          telemetry.soilSaturationPct >= 80 
            ? 'bg-rose-950/40 border-rose-600/60' 
            : telemetry.soilSaturationPct >= 60 
            ? 'bg-amber-950/30 border-amber-600/40' 
            : 'bg-slate-950 border-slate-800/80'
        }`}>
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="font-medium text-slate-300 flex items-center gap-1.5">
              <Droplets className={`w-4 h-4 ${telemetry.soilSaturationPct >= 80 ? 'text-rose-400' : 'text-blue-400'}`} />
              IoT Soil Saturation (TDR)
            </span>
            <span className="text-[10px] text-slate-400 font-mono">Weight: 35%</span>
          </div>

          <div className="flex items-baseline justify-between">
            <div className="flex items-baseline gap-1">
              <span className={`text-2xl font-black font-mono tracking-tight ${
                telemetry.soilSaturationPct >= 80 ? 'text-rose-400' : telemetry.soilSaturationPct >= 60 ? 'text-amber-400' : 'text-blue-300'
              }`}>
                {telemetry.soilSaturationPct.toFixed(1)}
              </span>
              <span className="text-xs text-slate-400 font-medium">%</span>
            </div>

            {telemetry.nodeStatus === 'OFFLINE_FALLBACK' ? (
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-indigo-950 text-indigo-300 border border-indigo-600/50 flex items-center gap-1">
                <Cpu className="w-3 h-3 text-indigo-400" /> Heuristic Decay
              </span>
            ) : telemetry.soilSaturationPct >= 80 ? (
              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-rose-500/30 text-rose-300 border border-rose-500/50 uppercase">
                Liquefaction Risk
              </span>
            ) : (
              <span className="text-[10px] font-medium px-2 py-0.5 rounded bg-slate-800 text-slate-400">
                Pore Press: {telemetry.poreWaterPressureKpa.toFixed(1)} kPa
              </span>
            )}
          </div>

          <div className="w-full bg-slate-800 h-2 rounded-full mt-2 overflow-hidden relative">
            <div 
              className={`h-full transition-all duration-300 ${
                telemetry.soilSaturationPct >= 80 ? 'bg-gradient-to-r from-amber-500 to-rose-500' : 'bg-blue-500'
              }`}
              style={{ width: `${Math.min(100, telemetry.soilSaturationPct)}%` }}
            />
          </div>
          <div className="flex justify-between text-[9px] font-mono text-slate-400 mt-1">
            <span>0% (Dry)</span>
            <span>60% (Saturated)</span>
            <span className="text-rose-400">80%+ (Critical)</span>
          </div>
        </div>

        {/* Gauge 3: Slope Steepness (°) */}
        <div className="p-3 rounded-xl bg-slate-950 border border-slate-800/80">
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="font-medium text-slate-300 flex items-center gap-1.5">
              <Mountain className="w-4 h-4 text-emerald-400" />
              DEM Slope Gradient
            </span>
            <span className="text-[10px] text-slate-400 font-mono">Weight: 20%</span>
          </div>

          <div className="flex items-baseline justify-between">
            <div className="flex items-baseline gap-1">
              <span className="text-2xl font-black font-mono tracking-tight text-emerald-300">
                {telemetry.slopeAngleDeg.toFixed(0)}°
              </span>
              <span className="text-xs text-slate-400 font-medium">({telemetry.slopeAngleFactor.toFixed(0)}% stress factor)</span>
            </div>
            
            <span className="text-[10px] font-medium px-2 py-0.5 rounded bg-slate-800 text-slate-400">
              {selectedWard.soilType.split('/')[0]}
            </span>
          </div>

          <div className="w-full bg-slate-800 h-2 rounded-full mt-2 overflow-hidden">
            <div 
              className="h-full bg-emerald-500 transition-all duration-300"
              style={{ width: `${Math.min(100, (telemetry.slopeAngleDeg / 50) * 100)}%` }}
            />
          </div>
          <div className="flex justify-between text-[9px] font-mono text-slate-400 mt-1">
            <span>0° (Gentle)</span>
            <span>25° (Moderate)</span>
            <span className="text-amber-400">45° (Critical Repose)</span>
          </div>
        </div>
      </div>

      {/* Real-time Interactive Sliders for Judges */}
      <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 space-y-3">
        <div className="flex items-center justify-between">
          <button 
            onClick={() => setShowManualTuning(!showManualTuning)}
            className="flex items-center gap-1.5 text-xs font-bold text-slate-200 hover:text-white"
          >
            <Sliders className="w-3.5 h-3.5 text-indigo-400" />
            <span>Judge Interactive Tuner</span>
          </button>
          <span className="text-[9px] text-indigo-300 bg-indigo-950 px-1.5 py-0.5 rounded border border-indigo-800">
            Real-time FFRI
          </span>
        </div>

        {showManualTuning && (
          <div className="space-y-3 pt-1 text-xs">
            <div>
              <div className="flex justify-between text-[11px] mb-1">
                <span className="text-slate-400">Rainfall:</span>
                <span className="font-mono font-bold text-sky-400">{telemetry.rainfallIntensityMmHr} mm/h</span>
              </div>
              <input
                id="slider-rainfall"
                type="range"
                min="0"
                max="140"
                step="1"
                value={telemetry.rainfallIntensityMmHr}
                onChange={(e) => onUpdateTelemetry({ rainfallIntensityMmHr: Number(e.target.value) })}
                className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-sky-500"
              />
            </div>

            <div>
              <div className="flex justify-between text-[11px] mb-1">
                <span className="text-slate-400">Soil Saturation:</span>
                <span className="font-mono font-bold text-blue-400">{telemetry.soilSaturationPct}%</span>
              </div>
              <input
                id="slider-soil"
                type="range"
                min="10"
                max="100"
                step="1"
                value={telemetry.soilSaturationPct}
                onChange={(e) => onUpdateTelemetry({ soilSaturationPct: Number(e.target.value) })}
                className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-blue-500"
              />
            </div>

            <div>
              <div className="flex justify-between text-[11px] mb-1">
                <span className="text-slate-400">Slope Gradient:</span>
                <span className="font-mono font-bold text-emerald-400">{telemetry.slopeAngleDeg}°</span>
              </div>
              <input
                id="slider-slope"
                type="range"
                min="5"
                max="50"
                step="1"
                value={telemetry.slopeAngleDeg}
                onChange={(e) => {
                  const deg = Number(e.target.value);
                  onUpdateTelemetry({ 
                    slopeAngleDeg: deg,
                    slopeAngleFactor: (deg / 45) * 100
                  });
                }}
                className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-emerald-500"
              />
            </div>
          </div>
        )}
      </div>

      {/* Historical 24h Trend Chart */}
      <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
            <TrendingUp className="w-3.5 h-3.5 text-rose-400" />
            Catchment Influx vs FFRI
          </span>
          <span className="text-[10px] text-slate-400 font-mono">Last 6 Hours</span>
        </div>

        <div className="h-20 flex items-end gap-1.5 pt-2 border-b border-slate-800">
          {history.map((point, idx) => {
            const heightPct = Math.min(100, (point.ffri / 100) * 100);
            return (
              <div key={idx} className="flex-1 flex flex-col items-center gap-1 h-full justify-end group relative">
                <div 
                  className={`w-full rounded-t transition-all ${
                    point.ffri >= 70 ? 'bg-rose-500' : point.ffri >= 40 ? 'bg-amber-500' : 'bg-blue-500'
                  }`}
                  style={{ height: `${Math.max(12, heightPct)}%` }}
                />
                <span className="text-[9px] font-mono text-slate-400">{point.time}</span>
                
                {/* Tooltip on hover */}
                <div className="absolute bottom-12 hidden group-hover:block z-20 bg-slate-900 border border-slate-700 text-white text-[10px] font-mono p-1.5 rounded shadow-xl whitespace-nowrap">
                  <div>FFRI: {point.ffri}</div>
                  <div>Rain: {point.rainfall} mm/h</div>
                  <div>Soil: {point.soil}%</div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* IoT Node Uplink & Offline Fallback Demo Matrix */}
      <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 space-y-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            {telemetry.nodeStatus === 'ONLINE' ? (
              <Wifi className="w-4 h-4 text-emerald-400 animate-pulse" />
            ) : (
              <WifiOff className="w-4 h-4 text-rose-400" />
            )}
            <div>
              <span className="text-xs font-bold text-slate-200 block">
                IoT Station #{selectedWard.id.slice(-4)}
              </span>
              <span className="text-[10px] text-slate-400">
                Uplink: {telemetry.nodeStatus === 'ONLINE' ? 'LoRaWAN 868MHz + INSAT' : 'Disconnected (Fallback Active)'}
              </span>
            </div>
          </div>
          
          <button
            id="btn-toggle-node-fallback"
            onClick={onToggleNodeOnline}
            className={`text-[10px] font-bold px-2 py-1 rounded transition-all border ${
              telemetry.nodeStatus === 'ONLINE'
                ? 'bg-rose-950/60 border-rose-700/50 text-rose-300 hover:bg-rose-900'
                : 'bg-emerald-950/60 border-emerald-700/50 text-emerald-300 hover:bg-emerald-900'
            }`}
          >
            {telemetry.nodeStatus === 'ONLINE' ? 'Simulate Cut' : 'Reconnect'}
          </button>
        </div>

        {telemetry.nodeStatus === 'OFFLINE_FALLBACK' && (
          <div className="p-2 rounded bg-indigo-950/40 border border-indigo-800/60 text-[11px] text-indigo-300 space-y-1">
            <div className="flex items-center gap-1 font-semibold text-indigo-200">
              <Zap className="w-3 h-3 text-amber-400" />
              Antecedent Precipitation Fallback (API)
            </div>
            <p className="text-[10px] text-indigo-300/80 leading-relaxed">
              Ground sensor offline. Soil saturation estimated via INSAT-3D gridded 3h cumulative rain ({telemetry.cumulativeRainfall3hMm}mm) with hydraulic decay coefficient.
            </p>
          </div>
        )}
      </div>
    </aside>
  );
};
