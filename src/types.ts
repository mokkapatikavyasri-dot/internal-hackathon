export type ThreatLevel = 'LOW' | 'MODERATE' | 'CRITICAL';

export type NodeStatus = 'ONLINE' | 'DEGRADED' | 'OFFLINE_FALLBACK';

export interface WardGeoData {
  id: string;
  name: string;
  district: string;
  state: string;
  basin: string;
  elevationMeters: number;
  slopeDegrees: number;
  population: number;
  vulnerableHouseholds: number;
  polygon: [number, number][]; // [lat, lng] array for Leaflet polygon
  center: [number, number];
  primaryShelter: {
    name: string;
    coordinates: [number, number];
    capacity: number;
    elevationM: number;
  };
  evacuationRoute: [number, number][];
  riverDistanceKm: number;
  soilType: string;
  historicalEventsCount: number;
}

export interface WardTelemetry {
  wardId: string;
  timestamp: string;
  rainfallIntensityMmHr: number; // IMD gridded / AWS gauge
  soilSaturationPct: number; // IoT moisture sensor (%)
  slopeAngleDeg: number; // Slope steepness (°)
  slopeAngleFactor: number; // 0 - 100 normalized factor based on critical slope
  riverDischargeM3s: number; // Hydrological river flow
  poreWaterPressureKpa: number; // Piezometer reading
  nodeStatus: NodeStatus;
  isOfflineHeuristicApplied: boolean;
  cumulativeRainfall3hMm: number;
  nodeLatencyMs: number;
}

export interface FFRICalculationResult {
  ffriScore: number; // 0 - 100
  threatLevel: ThreatLevel;
  rainfallComponent: number; // 0.45 * Rainfall_Intensity
  soilComponent: number; // 0.35 * Soil_Saturation
  slopeComponent: number; // 0.20 * Slope_Angle_Factor
  leadTimeMinutes: number;
  landslideRiskPct: number;
  recommendedAction: string;
  isEvacuationRequired: boolean;
}

export interface DispatchLog {
  id: string;
  timestamp: string;
  wardId: string;
  wardName: string;
  threatLevel: ThreatLevel;
  ffriScore: number;
  leadTimeMin: number;
  channel: 'SMS_CELL_BROADCAST' | 'WHATSAPP_DM' | 'NDRF_CAP_SIREN' | 'VOICE_CALL';
  targetCount: number;
  status: 'QUEUED' | 'TRANSMITTING' | 'DELIVERED' | 'ACKNOWLEDGED';
  messageEn: string;
  messageHi: string;
  messageTe?: string;
}

export interface TelemetryHistoryPoint {
  time: string;
  rainfall: number;
  soil: number;
  ffri: number;
}

export type DemoScenario = 
  | 'NORMAL_SUMMER' 
  | 'CLOUDBURST_SIMULATION' 
  | 'MONSOON_SURGE' 
  | 'IOT_OFFLINE_FALLBACK' 
  | 'LANDSLIDE_DAM_BREACH';

export type BasemapStyle = 
  | 'STANDARD_OSM' 
  | 'TOPO_CONTOUR' 
  | 'SATELLITE' 
  | 'DARK_MATTER' 
  | 'VOYAGER';

export type ViewMode = '2D_MAP' | '3D_TERRAIN';

export interface BlockedRoute {
  id: string;
  wardId: string;
  name: string;
  coordinates: [number, number][];
  blockageReason: string;
  hazardLevel: 'CRITICAL' | 'EXTREME' | 'HIGH';
  waterDepthMeters: number;
  status: 'IMPASSABLE' | 'DANGEROUS';
  blockedSince: string;
}

export interface RescueUnit {
  id: string;
  name: string;
  commander: string;
  phone: string;
  radioFrequency: string;
  stationLocation: string;
  coordinates: [number, number];
  personnelCount: number;
  equipment: string[];
  status: 'DISPATCHED' | 'EN_ROUTE' | 'ON_SCENE' | 'STANDBY';
  assignedWardId: string;
  etaMinutes: number;
  allocatedPeopleCount: number;
  vehicleType: 'AMPHIBIOUS_4X4' | 'ZODIAC_RESCUE_BOAT' | 'AIR_SAR_CHOPPER' | 'ALL_TERRAIN_QRT';
}

