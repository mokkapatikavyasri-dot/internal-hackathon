import React, { useState, useMemo } from 'react';
import { 
  LifeBuoy, 
  Phone, 
  PhoneCall, 
  Radio, 
  ShieldAlert, 
  MapPin, 
  Users, 
  Clock, 
  Activity, 
  Search, 
  Filter, 
  ArrowUpDown, 
  Download, 
  X, 
  ExternalLink, 
  CheckCircle2, 
  AlertTriangle, 
  Navigation, 
  Layers, 
  Plane, 
  Truck, 
  Anchor, 
  Shield, 
  Flame,
  RadioTower,
  FileSpreadsheet
} from 'lucide-react';
import { RescueUnit, WardGeoData, ThreatLevel, FFRICalculationResult, WardTelemetry } from '../types';
import { allRescueUnits, getBlockedRoutesForWard } from '../data/rescueData';
import { RescueCallModal } from './RescueCallModal';

interface RescueOperationDashboardProps {
  isOpen: boolean;
  onClose: () => void;
  wards: WardGeoData[];
  selectedWard: WardGeoData;
  telemetries: Record<string, WardTelemetry>;
  ffriResults: Record<string, FFRICalculationResult>;
  onSelectWard: (ward: WardGeoData) => void;
}

export const RescueOperationDashboard: React.FC<RescueOperationDashboardProps> = ({
  isOpen,
  onClose,
  wards,
  selectedWard,
  telemetries,
  ffriResults,
  onSelectWard,
}) => {
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'DISPATCHED' | 'EN_ROUTE' | 'STANDBY'>('ALL');
  const [vehicleFilter, setVehicleFilter] = useState<'ALL' | 'AMPHIBIOUS_4X4' | 'ZODIAC_RESCUE_BOAT' | 'AIR_SAR_CHOPPER' | 'ALL_TERRAIN_QRT'>('ALL');
  const [sortBy, setSortBy] = useState<'PROXIMITY_ETA' | 'THREAT_SEVERITY' | 'PERSONNEL' | 'POPULATION'>('THREAT_SEVERITY');
  const [selectedUnitForCall, setSelectedUnitForCall] = useState<{ unit: RescueUnit; ward: WardGeoData } | null>(null);
  const [unitsState, setUnitsState] = useState<RescueUnit[]>(allRescueUnits);
  const [copiedFrequency, setCopiedFrequency] = useState<string | null>(null);
  const [exportSuccess, setExportSuccess] = useState<boolean>(false);

  // Map ward lookup
  const wardMap = useMemo(() => {
    const map = new Map<string, WardGeoData>();
    wards.forEach((w) => map.set(w.id, w));
    return map;
  }, [wards]);

  // Aggregate Metrics
  const metrics = useMemo(() => {
    const totalUnits = unitsState.length;
    const dispatchedUnits = unitsState.filter((u) => u.status === 'DISPATCHED' || u.status === 'EN_ROUTE').length;
    const standbyUnits = unitsState.filter((u) => u.status === 'STANDBY').length;
    const totalPersonnel = unitsState.reduce((acc, u) => acc + u.personnelCount, 0);
    const totalAllocatedPeople = unitsState.reduce((acc, u) => {
      const w = wardMap.get(u.assignedWardId);
      return acc + (w ? w.population : u.allocatedPeopleCount);
    }, 0);

    const criticalWardsAssigned = unitsState.filter((u) => {
      const res = ffriResults[u.assignedWardId];
      return res?.threatLevel === 'CRITICAL';
    }).length;

    return {
      totalUnits,
      dispatchedUnits,
      standbyUnits,
      totalPersonnel,
      totalAllocatedPeople,
      criticalWardsAssigned,
    };
  }, [unitsState, wardMap, ffriResults]);

  // Filtered and Sorted Units
  const processedUnits = useMemo(() => {
    return unitsState
      .filter((unit) => {
        const ward = wardMap.get(unit.assignedWardId);
        const matchesSearch = 
          unit.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
          unit.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
          unit.commander.toLowerCase().includes(searchTerm.toLowerCase()) ||
          unit.stationLocation.toLowerCase().includes(searchTerm.toLowerCase()) ||
          (ward && ward.name.toLowerCase().includes(searchTerm.toLowerCase())) ||
          (ward && ward.basin.toLowerCase().includes(searchTerm.toLowerCase())) ||
          (ward && ward.district.toLowerCase().includes(searchTerm.toLowerCase()));

        const matchesStatus = statusFilter === 'ALL' || unit.status === statusFilter;
        const matchesVehicle = vehicleFilter === 'ALL' || unit.vehicleType === vehicleFilter;

        return matchesSearch && matchesStatus && matchesVehicle;
      })
      .sort((a, b) => {
        const wardA = wardMap.get(a.assignedWardId);
        const wardB = wardMap.get(b.assignedWardId);
        const ffriA = wardA ? (ffriResults[wardA.id]?.ffriScore || 0) : 0;
        const ffriB = wardB ? (ffriResults[wardB.id]?.ffriScore || 0) : 0;

        if (sortBy === 'THREAT_SEVERITY') {
          return ffriB - ffriA;
        }
        if (sortBy === 'PROXIMITY_ETA') {
          return a.etaMinutes - b.etaMinutes;
        }
        if (sortBy === 'PERSONNEL') {
          return b.personnelCount - a.personnelCount;
        }
        if (sortBy === 'POPULATION') {
          const popA = wardA ? wardA.population : a.allocatedPeopleCount;
          const popB = wardB ? wardB.population : b.allocatedPeopleCount;
          return popB - popA;
        }
        return 0;
      });
  }, [unitsState, searchTerm, statusFilter, vehicleFilter, sortBy, wardMap, ffriResults]);

  if (!isOpen) return null;

  // Toggle unit dispatch status
  const handleToggleUnitStatus = (unitId: string) => {
    setUnitsState((prev) =>
      prev.map((u) => {
        if (u.id === unitId) {
          const nextStatus = u.status === 'STANDBY' ? 'DISPATCHED' : u.status === 'DISPATCHED' ? 'EN_ROUTE' : 'STANDBY';
          return { ...u, status: nextStatus };
        }
        return u;
      })
    );
  };

  const handleCopyFrequency = (freq: string) => {
    navigator.clipboard.writeText(freq);
    setCopiedFrequency(freq);
    setTimeout(() => setCopiedFrequency(null), 2500);
  };

  const handleFocusWardOnMap = (ward: WardGeoData) => {
    onSelectWard(ward);
    onClose();
  };

  const handleExportRoster = () => {
    const exportData = {
      incident: 'NDRF Apex Tactical SAR Deployment Matrix (SIH 26192)',
      timestamp: new Date().toISOString(),
      summary: metrics,
      rescueUnits: unitsState.map((u) => {
        const w = wardMap.get(u.assignedWardId);
        const ffri = w ? ffriResults[w.id] : null;
        return {
          id: u.id,
          unitName: u.name,
          commander: u.commander,
          phone: u.phone,
          radioFrequency: u.radioFrequency,
          station: u.stationLocation,
          status: u.status,
          etaMinutes: u.etaMinutes,
          personnelStrength: u.personnelCount,
          vehicleType: u.vehicleType,
          assignedWard: w ? `${w.name} (${w.district}, ${w.state})` : u.assignedWardId,
          wardThreatLevel: ffri?.threatLevel || 'MODERATE',
          wardFFRIScore: ffri?.ffriScore || 0,
          allocatedCivilians: w ? w.population : u.allocatedPeopleCount,
          primaryShelter: w?.primaryShelter.name || 'Emergency High Ground',
          specializedEquipment: u.equipment,
        };
      }),
    };

    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `SAR_DEPLOYMENT_ROSTER_${new Date().toISOString().substring(0, 19).replace(/[:T]/g, '_')}.json`;
    a.click();
    URL.revokeObjectURL(url);

    setExportSuccess(true);
    setTimeout(() => setExportSuccess(false), 3000);
  };

  const getVehicleBadge = (type: RescueUnit['vehicleType']) => {
    switch (type) {
      case 'AIR_SAR_CHOPPER':
        return (
          <span className="flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded bg-sky-950/80 text-sky-300 border border-sky-700/60">
            <Plane className="w-3 h-3 text-sky-400" /> Heli Air-SAR
          </span>
        );
      case 'ZODIAC_RESCUE_BOAT':
        return (
          <span className="flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded bg-blue-950/80 text-blue-300 border border-blue-700/60">
            <Anchor className="w-3 h-3 text-blue-400" /> Zodiac Water Rafts
          </span>
        );
      case 'AMPHIBIOUS_4X4':
        return (
          <span className="flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-950/80 text-emerald-300 border border-emerald-700/60">
            <Truck className="w-3 h-3 text-emerald-400" /> Amphibious 4x4
          </span>
        );
      default:
        return (
          <span className="flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded bg-indigo-950/80 text-indigo-300 border border-indigo-700/60">
            <Shield className="w-3 h-3 text-indigo-400" /> All-Terrain QRT
          </span>
        );
    }
  };

  return (
    <div className="fixed inset-0 z-[9990] flex items-center justify-center p-2 sm:p-4 bg-slate-950/85 backdrop-blur-md animate-in fade-in duration-200">
      <div 
        id="rescue-operation-dashboard"
        className="w-full max-w-6xl h-[92vh] bg-slate-900 border border-slate-700/80 rounded-2xl shadow-2xl overflow-hidden text-slate-100 flex flex-col"
      >
        {/* 1. Dashboard Top Header Bar */}
        <div className="bg-slate-950 px-5 py-3.5 border-b border-slate-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-rose-600 via-indigo-600 to-emerald-600 p-0.5 shadow-lg flex items-center justify-center">
              <div className="w-full h-full bg-slate-950 rounded-[10px] flex items-center justify-center">
                <LifeBuoy className="w-5 h-5 text-rose-400 animate-spin-slow" />
              </div>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-extrabold text-white tracking-tight flex items-center gap-2">
                  NDRF APEX RESCUE OPERATIONS DASHBOARD
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/30 uppercase font-bold">
                    LIVE SAR TELEMETRY
                  </span>
                </h1>
              </div>
              <p className="text-xs text-slate-400">
                Real-time SAR Unit Fleet Locations, Transit Vectors, and Direct Tactical VoIP Radio Dispatch to Team Commanders
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              id="btn-export-sar-roster"
              onClick={handleExportRoster}
              className={`px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-all shadow-sm ${
                exportSuccess
                  ? 'bg-emerald-950 border-emerald-500 text-emerald-300'
                  : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200'
              }`}
              title="Export complete deployment roster as JSON report"
            >
              {exportSuccess ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> : <Download className="w-3.5 h-3.5 text-indigo-400" />}
              <span>{exportSuccess ? 'Roster Exported!' : 'Export Deployment JSON'}</span>
            </button>

            <button
              onClick={onClose}
              className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors border border-slate-700"
              title="Close Dashboard"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* 2. Top Live SAR Metrics Banner */}
        <div className="bg-slate-950/60 border-b border-slate-800 px-5 py-3 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 shrink-0">
          <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800">
            <span className="text-[10px] text-slate-400 uppercase font-mono block">Total SAR Units</span>
            <div className="flex items-center justify-between mt-1">
              <span className="text-lg font-black text-white font-mono">{metrics.totalUnits} Units</span>
              <Shield className="w-4 h-4 text-indigo-400" />
            </div>
          </div>

          <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800">
            <span className="text-[10px] text-slate-400 uppercase font-mono block">Dispatched / En Route</span>
            <div className="flex items-center justify-between mt-1">
              <span className="text-lg font-black text-rose-400 font-mono flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping" />
                {metrics.dispatchedUnits} Active
              </span>
              <Navigation className="w-4 h-4 text-rose-400" />
            </div>
          </div>

          <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800">
            <span className="text-[10px] text-slate-400 uppercase font-mono block">Standby QRT Fleet</span>
            <div className="flex items-center justify-between mt-1">
              <span className="text-lg font-black text-amber-300 font-mono">{metrics.standbyUnits} Ready</span>
              <Clock className="w-4 h-4 text-amber-400" />
            </div>
          </div>

          <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800">
            <span className="text-[10px] text-slate-400 uppercase font-mono block">Rescue Personnel</span>
            <div className="flex items-center justify-between mt-1">
              <span className="text-lg font-black text-emerald-400 font-mono">{metrics.totalPersonnel} Officers</span>
              <Users className="w-4 h-4 text-emerald-400" />
            </div>
          </div>

          <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800">
            <span className="text-[10px] text-slate-400 uppercase font-mono block">Covered Civilians</span>
            <div className="flex items-center justify-between mt-1">
              <span className="text-lg font-black text-sky-400 font-mono">{metrics.totalAllocatedPeople.toLocaleString()}</span>
              <Activity className="w-4 h-4 text-sky-400" />
            </div>
          </div>

          <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800">
            <span className="text-[10px] text-slate-400 uppercase font-mono block">Critical Ward Targets</span>
            <div className="flex items-center justify-between mt-1">
              <span className="text-lg font-black text-rose-300 font-mono">{metrics.criticalWardsAssigned} High Risk</span>
              <Flame className="w-4 h-4 text-rose-500 animate-pulse" />
            </div>
          </div>
        </div>

        {/* 3. Controls & Filter Bar */}
        <div className="bg-slate-900/90 border-b border-slate-800 px-5 py-3 flex flex-col md:flex-row items-center justify-between gap-3 shrink-0">
          {/* Search Box */}
          <div className="relative w-full md:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              id="input-sar-search"
              type="text"
              placeholder="Search team, commander, ward, river basin..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 bg-slate-950 border border-slate-700/80 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition-colors"
            />
            {searchTerm && (
              <button
                onClick={() => setSearchTerm('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white text-xs"
              >
                ✕
              </button>
            )}
          </div>

          {/* Filters & Sorting */}
          <div className="flex items-center gap-2 flex-wrap w-full md:w-auto justify-end">
            {/* Status Filter */}
            <div className="flex items-center bg-slate-950 p-0.5 rounded-xl border border-slate-800 text-xs">
              {(['ALL', 'DISPATCHED', 'EN_ROUTE', 'STANDBY'] as const).map((st) => (
                <button
                  key={st}
                  onClick={() => setStatusFilter(st)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all ${
                    statusFilter === st
                      ? 'bg-rose-600 text-white shadow-sm'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {st === 'ALL' ? 'All Status' : st === 'DISPATCHED' ? 'Dispatched' : st === 'EN_ROUTE' ? 'En Route' : 'Standby'}
                </button>
              ))}
            </div>

            {/* Vehicle Type Filter */}
            <div className="flex items-center bg-slate-950 px-2 py-1 rounded-xl border border-slate-800 text-xs gap-1.5">
              <Filter className="w-3.5 h-3.5 text-indigo-400" />
              <select
                id="select-vehicle-filter"
                value={vehicleFilter}
                onChange={(e: any) => setVehicleFilter(e.target.value)}
                className="bg-transparent text-slate-200 text-[11px] font-medium focus:outline-none cursor-pointer"
              >
                <option value="ALL" className="bg-slate-900 text-white">All Vehicle Types</option>
                <option value="AIR_SAR_CHOPPER" className="bg-slate-900 text-white">Air SAR Helicopters</option>
                <option value="ZODIAC_RESCUE_BOAT" className="bg-slate-900 text-white">Zodiac Flood Rafts</option>
                <option value="AMPHIBIOUS_4X4" className="bg-slate-900 text-white">Amphibious 4x4</option>
                <option value="ALL_TERRAIN_QRT" className="bg-slate-900 text-white">All-Terrain QRT</option>
              </select>
            </div>

            {/* Sort Dropdown */}
            <div className="flex items-center bg-slate-950 px-2 py-1 rounded-xl border border-slate-800 text-xs gap-1.5">
              <ArrowUpDown className="w-3.5 h-3.5 text-emerald-400" />
              <select
                id="select-sar-sort"
                value={sortBy}
                onChange={(e: any) => setSortBy(e.target.value)}
                className="bg-transparent text-slate-200 text-[11px] font-medium focus:outline-none cursor-pointer"
              >
                <option value="THREAT_SEVERITY" className="bg-slate-900 text-white">Sort: Threat Severity (Critical First)</option>
                <option value="PROXIMITY_ETA" className="bg-slate-900 text-white">Sort: Fastest Arrival ETA</option>
                <option value="PERSONNEL" className="bg-slate-900 text-white">Sort: Personnel Strength</option>
                <option value="POPULATION" className="bg-slate-900 text-white">Sort: Civilian Population Covered</option>
              </select>
            </div>
          </div>
        </div>

        {/* 4. Main Scrollable Rescue Teams Matrix */}
        <div className="flex-1 overflow-y-auto p-5 custom-scrollbar bg-slate-900/50">
          {processedUnits.length === 0 ? (
            <div className="h-64 flex flex-col items-center justify-center text-center p-8 bg-slate-950/40 rounded-2xl border border-slate-800">
              <LifeBuoy className="w-12 h-12 text-slate-600 mb-3" />
              <h3 className="text-sm font-bold text-slate-300">No Rescue Units Match Query</h3>
              <p className="text-xs text-slate-500 mt-1 max-w-sm">
                Try resetting search parameters or changing status filters to view all 10 registered NDRF/SDRF tactical response units.
              </p>
              <button
                onClick={() => {
                  setSearchTerm('');
                  setStatusFilter('ALL');
                  setVehicleFilter('ALL');
                }}
                className="mt-4 px-3 py-1.5 rounded-xl bg-slate-800 text-slate-200 hover:bg-slate-700 text-xs font-bold"
              >
                Reset All Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {processedUnits.map((unit) => {
                const assignedWard = wardMap.get(unit.assignedWardId) || wards[0];
                const ffri = ffriResults[assignedWard.id];
                const tel = telemetries[assignedWard.id];
                const blockedRoutes = getBlockedRoutesForWard(assignedWard.id);
                const isCrit = ffri?.threatLevel === 'CRITICAL';
                const isMod = ffri?.threatLevel === 'MODERATE';

                return (
                  <div
                    key={unit.id}
                    className={`rounded-2xl border bg-slate-950/90 p-4 flex flex-col justify-between transition-all hover:border-slate-600 shadow-xl relative overflow-hidden ${
                      isCrit 
                        ? 'border-rose-700/80 shadow-rose-950/40' 
                        : isMod 
                        ? 'border-amber-700/60 shadow-amber-950/30' 
                        : 'border-slate-800'
                    }`}
                  >
                    {/* Top Status & Vehicle Row */}
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <div className={`w-9 h-9 rounded-xl flex items-center justify-center border shadow-md ${
                            unit.status === 'DISPATCHED'
                              ? 'bg-rose-950 border-rose-500 text-rose-300 animate-pulse'
                              : unit.status === 'EN_ROUTE'
                              ? 'bg-amber-950 border-amber-500 text-amber-300'
                              : 'bg-emerald-950 border-emerald-500 text-emerald-300'
                          }`}>
                            <LifeBuoy className="w-5 h-5" />
                          </div>
                          <div>
                            <span className="text-[10px] font-mono font-bold text-emerald-400 bg-emerald-950/60 px-1.5 py-0.5 rounded border border-emerald-800/60 uppercase">
                              {unit.id}
                            </span>
                            <h3 className="font-extrabold text-sm text-white mt-0.5 leading-tight">{unit.commander}</h3>
                          </div>
                        </div>

                        {/* Status badge */}
                        <div className="text-right">
                          <span className={`text-[10px] font-black px-2 py-0.5 rounded-full border uppercase inline-block ${
                            unit.status === 'DISPATCHED'
                              ? 'bg-rose-950 text-rose-300 border-rose-600 animate-pulse'
                              : unit.status === 'EN_ROUTE'
                              ? 'bg-amber-950 text-amber-300 border-amber-600'
                              : 'bg-emerald-950 text-emerald-300 border-emerald-600'
                          }`}>
                            {unit.status} • {unit.etaMinutes}m ETA
                          </span>
                        </div>
                      </div>

                      <div className="mt-2 text-xs font-semibold text-slate-300">
                        {unit.name}
                      </div>

                      {/* Vehicle & Station */}
                      <div className="flex items-center justify-between mt-2 pt-2 border-t border-slate-800 text-[11px]">
                        {getVehicleBadge(unit.vehicleType)}
                        <span className="text-slate-400 text-[10px] truncate max-w-[150px]" title={unit.stationLocation}>
                          📍 {unit.stationLocation}
                        </span>
                      </div>

                      {/* Target Assigned Ward & Real-Time Threat Score */}
                      <div className={`mt-3 p-3 rounded-xl border space-y-1.5 ${
                        isCrit
                          ? 'bg-rose-950/40 border-rose-800/70 text-rose-200'
                          : isMod
                          ? 'bg-amber-950/30 border-amber-800/60 text-amber-200'
                          : 'bg-slate-900 border-slate-800 text-slate-300'
                      }`}>
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-white flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5 text-rose-400" />
                            <span>{assignedWard.name}</span>
                          </span>
                          <span className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded uppercase ${
                            isCrit 
                              ? 'bg-rose-900 text-rose-200 border border-rose-700' 
                              : isMod 
                              ? 'bg-amber-900 text-amber-200 border border-amber-700' 
                              : 'bg-emerald-950 text-emerald-300'
                          }`}>
                            FFRI: {ffri?.ffriScore.toFixed(1) || '0.0'} ({ffri?.threatLevel || 'NORMAL'})
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-300">
                          <div>
                            <span className="text-slate-400 block text-[10px]">Evacuees Protected:</span>
                            <b className="text-emerald-300 font-mono">{assignedWard.population.toLocaleString()} civilians</b>
                          </div>
                          <div>
                            <span className="text-slate-400 block text-[10px]">Rainfall Intensity:</span>
                            <b className="text-sky-300 font-mono">{tel?.rainfallIntensityMmHr.toFixed(1) || '0.0'} mm/h</b>
                          </div>
                        </div>

                        {blockedRoutes.length > 0 && (
                          <div className="text-[10px] text-rose-300 flex items-center gap-1 font-semibold pt-1 border-t border-rose-800/50">
                            <AlertTriangle className="w-3 h-3 text-rose-400 shrink-0" />
                            <span>{blockedRoutes.length} Inundated Road Blocks Active</span>
                          </div>
                        )}
                      </div>

                      {/* Tactical Comms & Equipment Tags */}
                      <div className="mt-3 space-y-1.5 text-[11px]">
                        <div className="flex items-center justify-between bg-slate-900 px-2.5 py-1.5 rounded-lg border border-slate-800">
                          <span className="text-slate-400 flex items-center gap-1 text-[10px]">
                            <Radio className="w-3 h-3 text-indigo-400" />
                            VHF Radio Channel:
                          </span>
                          <button
                            onClick={() => handleCopyFrequency(unit.radioFrequency)}
                            className="text-indigo-300 font-mono text-[11px] font-bold hover:text-white flex items-center gap-1 transition-colors"
                            title="Click to copy radio frequency"
                          >
                            <span>{unit.radioFrequency}</span>
                            {copiedFrequency === unit.radioFrequency ? (
                              <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                            ) : (
                              <RadioTower className="w-3 h-3 text-slate-500" />
                            )}
                          </button>
                        </div>

                        {/* Equipment tags */}
                        <div className="flex flex-wrap gap-1 pt-1">
                          {unit.equipment.slice(0, 3).map((eq, i) => (
                            <span key={i} className="text-[9px] px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800 text-slate-300 font-medium">
                              • {eq}
                            </span>
                          ))}
                          {unit.equipment.length > 3 && (
                            <span className="text-[9px] px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800 text-slate-400">
                              +{unit.equipment.length - 3} more assets
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Action Controls: VoIP Call, Cell Dial, Focus on Map, Toggle Status */}
                    <div className="mt-4 pt-3 border-t border-slate-800/80 space-y-2">
                      <div className="grid grid-cols-2 gap-2">
                        {/* Primary Tactical VoIP Call Button */}
                        <button
                          id={`btn-sar-call-${unit.id}`}
                          onClick={() => setSelectedUnitForCall({ unit, ward: assignedWard })}
                          className="py-2 px-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-md shadow-emerald-950/60 transition-all transform active:scale-95 cursor-pointer"
                          title="Open tactical VoIP radio call to team commander"
                        >
                          <PhoneCall className="w-3.5 h-3.5 animate-bounce" />
                          <span>Call Commander</span>
                        </button>

                        {/* Cellular Direct Dial */}
                        <a
                          href={`tel:${unit.phone.replace(/\s+/g, '')}`}
                          className="py-2 px-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-bold flex items-center justify-center gap-1 transition-all"
                          title="Direct cellular call"
                        >
                          <Phone className="w-3.5 h-3.5 text-emerald-400" />
                          <span>Cellular Dial</span>
                          <ExternalLink className="w-3 h-3 text-slate-400" />
                        </a>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        {/* Map Focus Button */}
                        <button
                          onClick={() => handleFocusWardOnMap(assignedWard)}
                          className="py-1.5 px-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white border border-slate-800 text-[11px] font-medium flex items-center justify-center gap-1 transition-all"
                          title="Center GIS terrain map on this ward"
                        >
                          <Navigation className="w-3 h-3 text-sky-400" />
                          <span>Focus On Map</span>
                        </button>

                        {/* Toggle Dispatch Status */}
                        <button
                          onClick={() => handleToggleUnitStatus(unit.id)}
                          className={`py-1.5 px-2 rounded-lg border text-[11px] font-bold flex items-center justify-center gap-1 transition-all ${
                            unit.status === 'STANDBY'
                              ? 'bg-rose-950/60 border-rose-700 text-rose-300 hover:bg-rose-900'
                              : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-300'
                          }`}
                          title="Cycle transit status"
                        >
                          <Activity className="w-3 h-3 text-amber-400" />
                          <span>{unit.status === 'STANDBY' ? 'Dispatch Unit ➔' : 'Cycle Status'}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* 5. Footer Summary Bar */}
        <div className="bg-slate-950 px-5 py-3 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-400 gap-2 shrink-0">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span className="font-mono text-slate-300">
              Active SAR Channel: <b className="text-white">156.800 MHz (VHF Ch 16 Global Distress & Calling)</b>
            </span>
          </div>

          <div className="flex items-center gap-3">
            <span className="font-mono">Showing {processedUnits.length} of {unitsState.length} Rescue Teams</span>
            <button
              onClick={onClose}
              className="px-4 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold transition-all"
            >
              Return to GIS Map
            </button>
          </div>
        </div>
      </div>

      {/* Floating Tactical Call Modal if open */}
      {selectedUnitForCall && (
        <RescueCallModal
          isOpen={!!selectedUnitForCall}
          onClose={() => setSelectedUnitForCall(null)}
          rescueUnit={selectedUnitForCall.unit}
          ward={selectedUnitForCall.ward}
          threatLevel={ffriResults[selectedUnitForCall.ward.id]?.threatLevel || 'MODERATE'}
          ffriScore={ffriResults[selectedUnitForCall.ward.id]?.ffriScore || 0}
        />
      )}
    </div>
  );
};
