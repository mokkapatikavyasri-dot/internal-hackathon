import React, { useState, useRef, useEffect, useCallback } from 'react';
import { 
  Compass, 
  Layers, 
  Mountain, 
  RotateCcw, 
  Eye, 
  Maximize2, 
  Minimize2, 
  Sliders, 
  TrendingUp, 
  AlertTriangle,
  CheckCircle2,
  Activity,
  ChevronDown,
  ChevronUp,
  Box,
  GripVertical,
  Move
} from 'lucide-react';
import { WardGeoData, WardTelemetry, FFRICalculationResult, ViewMode } from '../types';

export interface IsometricSettings {
  isIsometricEnabled: boolean;
  pitch: number; // 0 (flat/top-down) to 75 (steep oblique)
  bearing: number; // -180 to +180 degrees azimuth
  verticalExaggeration: number; // 1.0 to 3.0
  slopeAnalysisMode: 'SLOPE_HEATMAP' | 'ELEVATION_TINT' | 'NONE';
  showContourLines: boolean;
}

interface IsometricViewControllerProps {
  ward: WardGeoData;
  telemetry: WardTelemetry;
  ffriResult: FFRICalculationResult;
  settings: IsometricSettings;
  onUpdateSettings: (newSettings: Partial<IsometricSettings>) => void;
  viewMode: ViewMode;
  onToggleViewMode: (mode: ViewMode) => void;
}

export const IsometricViewController: React.FC<IsometricViewControllerProps> = ({
  ward,
  telemetry,
  ffriResult,
  settings,
  onUpdateSettings,
  viewMode,
  onToggleViewMode,
}) => {
  const [isExpanded, setIsExpanded] = useState<boolean>(true);
  const [activeTab, setActiveTab] = useState<'ANGLES' | 'SLOPE_ANALYSIS'>('ANGLES');

  // Draggable state
  const [position, setPosition] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const dragRef = useRef<HTMLDivElement>(null);
  const dragStartRef = useRef<{ startX: number; startY: number; posX: number; posY: number }>({
    startX: 0,
    startY: 0,
    posX: 0,
    posY: 0,
  });

  const { pitch, bearing, isIsometricEnabled, verticalExaggeration, slopeAnalysisMode, showContourLines } = settings;

  // Handle Drag Pointer Down
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    // Only drag from header or grip handle, ignore buttons/inputs
    const target = e.target as HTMLElement;
    if (target.closest('button') || target.closest('input') || target.closest('a')) {
      return;
    }

    e.preventDefault();
    setIsDragging(true);
    dragStartRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      posX: position.x,
      posY: position.y,
    };

    const handlePointerMove = (moveEvent: PointerEvent) => {
      const deltaX = moveEvent.clientX - dragStartRef.current.startX;
      const deltaY = moveEvent.clientY - dragStartRef.current.startY;

      const newX = dragStartRef.current.posX + deltaX;
      const newY = dragStartRef.current.posY + deltaY;

      // Keep within bounds of window
      const boundedX = Math.max(-window.innerWidth + 360, Math.min(window.innerWidth - 360, newX));
      const boundedY = Math.max(-100, Math.min(window.innerHeight - 150, newY));

      setPosition({ x: boundedX, y: boundedY });
    };

    const handlePointerUp = () => {
      setIsDragging(false);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
  };

  const handleResetPosition = (e: React.MouseEvent) => {
    e.stopPropagation();
    setPosition({ x: 0, y: 0 });
  };

  // Calculate Real-Time Infinite Slope Factor of Safety (Fs)
  // Fs = (c + (gamma * z * cos^2(beta) - u) * tan(phi)) / (gamma * z * sin(beta) * cos(beta))
  const slopeRad = (ward.slopeDegrees * Math.PI) / 180;
  const soilSaturationFraction = (telemetry.soilSaturationPct || 50) / 100;
  const rainfallFactor = Math.min(1.0, (telemetry.rainfallIntensityMmHr || 0) / 80);
  
  // Approximate geotechnical parameters based on soil saturation and slope
  const frictionAngleDeg = 34; // Typical Himalayan colluvium friction angle
  const frictionAngleRad = (frictionAngleDeg * Math.PI) / 180;
  const cohesionKpa = Math.max(2, 12 * (1 - soilSaturationFraction * 0.75));
  const porePressureRatio = soilSaturationFraction * 0.55 + rainfallFactor * 0.35;
  
  const factorOfSafety = Math.max(
    0.45,
    Math.min(
      2.8,
      (cohesionKpa / 18 + Math.cos(slopeRad) * (1 - porePressureRatio) * Math.tan(frictionAngleRad)) /
        (Math.sin(slopeRad) + 0.05)
    )
  );

  const getFsStatus = (fs: number) => {
    if (fs < 1.0) return { label: 'CRITICAL FAILURE', color: 'text-rose-400', bg: 'bg-rose-950/60 border-rose-600', icon: AlertTriangle };
    if (fs < 1.3) return { label: 'MARGINAL STABILITY', color: 'text-amber-400', bg: 'bg-amber-950/60 border-amber-600', icon: AlertTriangle };
    return { label: 'STABLE SLOPE', color: 'text-emerald-400', bg: 'bg-emerald-950/60 border-emerald-600', icon: CheckCircle2 };
  };

  const fsStatus = getFsStatus(factorOfSafety);
  const StatusIcon = fsStatus.icon;

  // Preset Angle Handlers
  const applyPreset = (p: number, b: number) => {
    onUpdateSettings({
      isIsometricEnabled: true,
      pitch: p,
      bearing: b,
    });
  };

  return (
    <div 
      ref={dragRef}
      style={{
        transform: `translate3d(${position.x}px, ${position.y}px, 0)`,
        transition: isDragging ? 'none' : 'box-shadow 0.2s ease, border-color 0.2s ease',
      }}
      className={`bg-slate-950/95 backdrop-blur-2xl border ${
        isDragging 
          ? 'border-indigo-500 shadow-2xl shadow-indigo-600/40 ring-2 ring-indigo-500/50' 
          : 'border-slate-700/80 shadow-2xl shadow-black/80'
      } rounded-2xl overflow-hidden w-84 text-xs select-none pointer-events-auto touch-none transition-shadow`}
    >
      {/* Floating Draggable Header */}
      <div 
        onPointerDown={handlePointerDown}
        className={`px-3 py-2 bg-gradient-to-r from-slate-900 via-slate-900 to-indigo-950/60 border-b border-slate-800 flex items-center justify-between gap-1.5 ${
          isDragging ? 'cursor-grabbing bg-indigo-950/40' : 'cursor-grab hover:bg-slate-850'
        }`}
        title="Click and drag to move anywhere on the screen"
      >
        <div className="flex items-center gap-2">
          {/* Drag Handle Grip Icon */}
          <div className="text-slate-500 hover:text-indigo-400 p-0.5 rounded cursor-grab flex items-center" title="Drag to reposition">
            <GripVertical className="w-4 h-4" />
          </div>

          <div className={`p-1.5 rounded-lg border ${
            isIsometricEnabled 
              ? 'bg-indigo-600/30 border-indigo-500/50 text-indigo-300' 
              : 'bg-slate-800 border-slate-700 text-slate-400'
          }`}>
            <Box className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="font-bold text-white tracking-wide text-[12px]">3D Isometric & Slope</span>
              <span className={`text-[9px] px-1.5 py-0.2 rounded-full font-mono font-bold uppercase ${
                isIsometricEnabled 
                  ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/40' 
                  : 'bg-slate-800 text-slate-400'
              }`}>
                {isIsometricEnabled ? '3D Active' : '2D Plan'}
              </span>
            </div>
            <div className="text-[10px] text-slate-400 font-mono">
              Pitch: <b className="text-indigo-300">{pitch}°</b> | Bearing: <b className="text-indigo-300">{bearing > 0 ? `+${bearing}` : bearing}°</b>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1">
          {/* Reset Position Button if moved */}
          {(position.x !== 0 || position.y !== 0) && (
            <button
              onClick={handleResetPosition}
              className="p-1 rounded-lg text-slate-400 hover:text-indigo-300 hover:bg-slate-800 transition-colors"
              title="Reset position to default corner"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          )}

          {/* Main 3D Isometric Toggle Switch */}
          <button
            id="btn-toggle-isometric-mode"
            onClick={(e) => {
              e.stopPropagation();
              onUpdateSettings({ isIsometricEnabled: !isIsometricEnabled, pitch: !isIsometricEnabled ? 45 : 0 });
            }}
            className={`px-2 py-1 rounded-lg font-bold text-[10px] transition-all flex items-center gap-1 ${
              isIsometricEnabled
                ? 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-600/40'
                : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-600'
            }`}
            title="Toggle 3D Isometric perspective tilt & slope analysis"
          >
            {isIsometricEnabled ? '3D ON' : '3D OFF'}
          </button>

          <button
            onClick={(e) => {
              e.stopPropagation();
              setIsExpanded(!isExpanded);
            }}
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
            title={isExpanded ? 'Collapse controls' : 'Expand controls'}
          >
            {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {isExpanded && (
        <div className="p-3 space-y-3">
          {/* Navigation Tabs */}
          <div className="grid grid-cols-2 gap-1 p-0.5 bg-slate-900 rounded-lg border border-slate-800">
            <button
              onClick={() => setActiveTab('ANGLES')}
              className={`py-1 rounded-md text-[11px] font-bold transition-all flex items-center justify-center gap-1.5 ${
                activeTab === 'ANGLES'
                  ? 'bg-indigo-600/30 text-indigo-300 border border-indigo-500/40 shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Compass className="w-3.5 h-3.5" />
              <span>Pitch & Bearing</span>
            </button>
            <button
              onClick={() => setActiveTab('SLOPE_ANALYSIS')}
              className={`py-1 rounded-md text-[11px] font-bold transition-all flex items-center justify-center gap-1.5 ${
                activeTab === 'SLOPE_ANALYSIS'
                  ? 'bg-emerald-600/30 text-emerald-300 border border-emerald-500/40 shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Mountain className="w-3.5 h-3.5" />
              <span>Slope Hazard</span>
            </button>
          </div>

          {activeTab === 'ANGLES' ? (
            <div className="space-y-3">
              {/* Pitch (Tilt Angle) Slider */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-300 font-medium flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-indigo-400" />
                    <span>Pitch Angle (Oblique Tilt)</span>
                  </span>
                  <span className="font-mono text-indigo-300 font-bold bg-indigo-950/60 px-1.5 py-0.5 rounded border border-indigo-800/60">
                    {pitch}°
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="range"
                    min="0"
                    max="75"
                    step="1"
                    value={pitch}
                    onChange={(e) =>
                      onUpdateSettings({
                        pitch: parseInt(e.target.value, 10),
                        isIsometricEnabled: parseInt(e.target.value, 10) > 0,
                      })
                    }
                    className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-indigo-500"
                  />
                </div>
                <div className="flex justify-between text-[9px] font-mono text-slate-500">
                  <span>0° (Nadir/Plan)</span>
                  <span>45° (Isometric)</span>
                  <span>75° (Profile)</span>
                </div>
              </div>

              {/* Bearing (Compass Azimuth) Slider */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-300 font-medium flex items-center gap-1.5">
                    <Compass className="w-3.5 h-3.5 text-sky-400" />
                    <span>Bearing Azimuth (Rotation)</span>
                  </span>
                  <span className="font-mono text-sky-300 font-bold bg-sky-950/60 px-1.5 py-0.5 rounded border border-sky-800/60">
                    {bearing}° ({bearing === 0 ? 'N' : bearing === 90 ? 'E' : bearing === 180 || bearing === -180 ? 'S' : bearing === -90 ? 'W' : `${bearing}°`})
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="range"
                    min="-180"
                    max="180"
                    step="5"
                    value={bearing}
                    onChange={(e) => onUpdateSettings({ bearing: parseInt(e.target.value, 10) })}
                    className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-sky-500"
                  />
                </div>
                <div className="flex justify-between text-[9px] font-mono text-slate-500">
                  <span>-180° (S)</span>
                  <span>-90° (W)</span>
                  <span>0° (N)</span>
                  <span>+90° (E)</span>
                  <span>+180° (S)</span>
                </div>
              </div>

              {/* Quick Isometric Angle Presets */}
              <div className="space-y-1 pt-1">
                <span className="text-[10px] uppercase font-mono tracking-wider text-slate-400">Tactical Isometric Presets</span>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    onClick={() => applyPreset(45, 45)}
                    className={`px-2 py-1.5 rounded-lg border text-[10px] font-bold text-left transition-all ${
                      pitch === 45 && bearing === 45
                        ? 'bg-indigo-600/30 border-indigo-500 text-white shadow-sm'
                        : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700 hover:text-white'
                    }`}
                  >
                    <div className="text-white font-bold">Standard Isometric</div>
                    <div className="text-[9px] text-indigo-300 font-mono">45° Pitch • 45° NE</div>
                  </button>

                  <button
                    onClick={() => applyPreset(60, 120)}
                    className={`px-2 py-1.5 rounded-lg border text-[10px] font-bold text-left transition-all ${
                      pitch === 60 && bearing === 120
                        ? 'bg-indigo-600/30 border-indigo-500 text-white shadow-sm'
                        : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700 hover:text-white'
                    }`}
                  >
                    <div className="text-white font-bold">Ridge Escarpment</div>
                    <div className="text-[9px] text-indigo-300 font-mono">60° Pitch • 120° SE</div>
                  </button>

                  <button
                    onClick={() => applyPreset(50, 180)}
                    className={`px-2 py-1.5 rounded-lg border text-[10px] font-bold text-left transition-all ${
                      pitch === 50 && bearing === 180
                        ? 'bg-indigo-600/30 border-indigo-500 text-white shadow-sm'
                        : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700 hover:text-white'
                    }`}
                  >
                    <div className="text-white font-bold">Valley Gorge Inflow</div>
                    <div className="text-[9px] text-indigo-300 font-mono">50° Pitch • 180° S</div>
                  </button>

                  <button
                    onClick={() => applyPreset(0, 0)}
                    className={`px-2 py-1.5 rounded-lg border text-[10px] font-bold text-left transition-all ${
                      pitch === 0 && bearing === 0
                        ? 'bg-indigo-600/30 border-indigo-500 text-white shadow-sm'
                        : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700 hover:text-white'
                    }`}
                  >
                    <div className="text-white font-bold">Reset 2D Nadir</div>
                    <div className="text-[9px] text-slate-400 font-mono">0° Flat • 0° North</div>
                  </button>
                </div>
              </div>

              {/* Vertical Relief Exaggeration */}
              <div className="pt-2 border-t border-slate-800 flex items-center justify-between">
                <span className="text-[11px] text-slate-300">Elevation Relief Scale:</span>
                <div className="flex items-center gap-1.5">
                  {[1.0, 1.5, 2.2].map((zVal) => (
                    <button
                      key={zVal}
                      onClick={() => onUpdateSettings({ verticalExaggeration: zVal })}
                      className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold transition-all ${
                        verticalExaggeration === zVal
                          ? 'bg-indigo-600 text-white'
                          : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
                      }`}
                    >
                      {zVal}x
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            /* Slope Hazard & Geotechnical Analysis Tab */
            <div className="space-y-3">
              {/* Geotechnical Factor of Safety Card */}
              <div className={`p-2.5 rounded-xl border ${fsStatus.bg} transition-all`}>
                <div className="flex items-center justify-between mb-1">
                  <div className="flex items-center gap-1.5 font-bold text-[11px]">
                    <StatusIcon className={`w-4 h-4 ${fsStatus.color}`} />
                    <span className={fsStatus.color}>{fsStatus.label}</span>
                  </div>
                  <span className="text-[10px] font-mono text-slate-300 font-bold">
                    Fs = {factorOfSafety.toFixed(2)}
                  </span>
                </div>
                <p className="text-[10px] text-slate-300 leading-relaxed">
                  {factorOfSafety < 1.0
                    ? 'Hydrostatic pore pressure exceeds shear strength. High debris flow and rotational slip hazard.'
                    : factorOfSafety < 1.3
                    ? 'Slope near threshold equilibrium. Saturated colluvium vulnerable to continuous rainfall.'
                    : 'Slope shear capacity remains within nominal geotechnical stability bounds.'}
                </p>
              </div>

              {/* Slope Metrics Grid */}
              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div className="p-2 rounded-lg bg-slate-900/90 border border-slate-800">
                  <div className="text-slate-400 text-[10px]">Ward Incline</div>
                  <div className="font-bold text-white font-mono text-sm mt-0.5">{ward.slopeDegrees}°</div>
                  <div className="text-[9px] text-amber-400 font-medium">
                    {ward.slopeDegrees >= 35 ? 'Severe Escarpment' : ward.slopeDegrees >= 25 ? 'Steep Gradient' : 'Moderate'}
                  </div>
                </div>

                <div className="p-2 rounded-lg bg-slate-900/90 border border-slate-800">
                  <div className="text-slate-400 text-[10px]">Peak Elevation</div>
                  <div className="font-bold text-white font-mono text-sm mt-0.5">{ward.elevationMeters} m</div>
                  <div className="text-[9px] text-sky-400 font-medium">AMSL (Himalayan Basin)</div>
                </div>
              </div>

              {/* Slope Visualization Mode */}
              <div className="space-y-1.5">
                <span className="text-[10px] uppercase font-mono tracking-wider text-slate-400">Slope Shading Mode</span>
                <div className="grid grid-cols-3 gap-1">
                  <button
                    onClick={() => onUpdateSettings({ slopeAnalysisMode: 'SLOPE_HEATMAP' })}
                    className={`py-1 px-1.5 rounded-lg border text-[10px] font-bold text-center transition-all ${
                      slopeAnalysisMode === 'SLOPE_HEATMAP'
                        ? 'bg-rose-950/60 border-rose-500 text-rose-300'
                        : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                    }`}
                  >
                    Hazard Heat
                  </button>
                  <button
                    onClick={() => onUpdateSettings({ slopeAnalysisMode: 'ELEVATION_TINT' })}
                    className={`py-1 px-1.5 rounded-lg border text-[10px] font-bold text-center transition-all ${
                      slopeAnalysisMode === 'ELEVATION_TINT'
                        ? 'bg-sky-950/60 border-sky-500 text-sky-300'
                        : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                    }`}
                  >
                    Hypsometric
                  </button>
                  <button
                    onClick={() => onUpdateSettings({ slopeAnalysisMode: 'NONE' })}
                    className={`py-1 px-1.5 rounded-lg border text-[10px] font-bold text-center transition-all ${
                      slopeAnalysisMode === 'NONE'
                        ? 'bg-slate-800 border-slate-600 text-slate-200'
                        : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                    }`}
                  >
                    Standard
                  </button>
                </div>
              </div>

              {/* Topographic Contour Overlay Toggle */}
              <div className="pt-1 flex items-center justify-between border-t border-slate-800">
                <span className="text-[11px] text-slate-300">Contour Wireframe Lines</span>
                <button
                  onClick={() => onUpdateSettings({ showContourLines: !showContourLines })}
                  className={`px-2 py-0.5 rounded text-[10px] font-bold font-mono transition-all ${
                    showContourLines ? 'bg-sky-600 text-white' : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  {showContourLines ? 'ENABLED' : 'OFF'}
                </button>
              </div>
            </div>
          )}

          {/* Engine Mode Switcher Bar */}
          <div className="pt-2 border-t border-slate-800 flex items-center justify-between">
            <span className="text-[10px] font-mono text-slate-400">Map Engine:</span>
            <div className="flex items-center gap-1">
              <button
                onClick={() => onToggleViewMode('2D_MAP')}
                className={`px-2 py-0.5 rounded text-[10px] font-bold transition-all ${
                  viewMode === '2D_MAP'
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-900 text-slate-400 hover:text-white'
                }`}
              >
                2D GIS Map
              </button>
              <button
                onClick={() => onToggleViewMode('3D_TERRAIN')}
                className={`px-2 py-0.5 rounded text-[10px] font-bold transition-all ${
                  viewMode === '3D_TERRAIN'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-900 text-slate-400 hover:text-white'
                }`}
              >
                3D DEM Mesh
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
