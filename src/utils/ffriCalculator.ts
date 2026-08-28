import { FFRICalculationResult, ThreatLevel, WardTelemetry, WardGeoData } from '../types';

/**
 * Calculates the Flash Flood Risk Index (FFRI) based on the official SIH 2026 MHA mathematical formula:
 * FFRI = (0.45 * Rainfall_Intensity) + (0.35 * Soil_Saturation) + (0.20 * Slope_Angle_Factor)
 * 
 * - Low Threat: FFRI < 40
 * - Moderate Threat: 40 <= FFRI <= 70
 * - Critical/Evacuation Threat: FFRI > 70 (Triggers automated SMS/Evacuation routing)
 */
export function calculateFFRI(
  telemetry: WardTelemetry,
  ward: WardGeoData
): FFRICalculationResult {
  // Normalize Rainfall Intensity (100 mm/hr IMD Cloudburst baseline = 100)
  const normalizedRainfall = Math.min(100, Math.max(0, (telemetry.rainfallIntensityMmHr / 100) * 100));
  
  // Soil saturation is already 0 - 100%
  const soilSaturation = Math.min(100, Math.max(0, telemetry.soilSaturationPct));
  
  // Slope Angle Factor (45 degrees is critical angle of internal repose = 100)
  const slopeAngleFactor = Math.min(100, Math.max(0, (telemetry.slopeAngleDeg / 45) * 100));

  const rainfallComponent = 0.45 * normalizedRainfall;
  const soilComponent = 0.35 * soilSaturation;
  const slopeComponent = 0.20 * slopeAngleFactor;

  const rawFFRI = rainfallComponent + soilComponent + slopeComponent;
  const ffriScore = Number(rawFFRI.toFixed(1));

  let threatLevel: ThreatLevel = 'LOW';
  let isEvacuationRequired = false;
  let recommendedAction = 'Maintain standard hydrological surveillance.';

  if (ffriScore >= 70) {
    threatLevel = 'CRITICAL';
    isEvacuationRequired = true;
    recommendedAction = 'IMMEDIATE EVACUATION: Trigger Cell Broadcast & Activate NDRF 8th Bn Quick Reaction Team.';
  } else if (ffriScore >= 40) {
    threatLevel = 'MODERATE';
    isEvacuationRequired = false;
    recommendedAction = 'AMBER ALERT: Pre-position rescue boats and notify village panchayat nodal officers.';
  } else {
    threatLevel = 'LOW';
    isEvacuationRequired = false;
    recommendedAction = 'GREEN: Normal runoff parameters. Routine catchment telemetry logging.';
  }

  // Estimated evacuation lead time in minutes based on hydro-topographic runoff velocity
  // In steep Himalayan valleys, high FFRI compresses lead time drastically.
  const baseDistanceMin = (ward.riverDistanceKm / 1.5) * 60; // baseline minutes for surge wave propagation
  const saturationModifier = Math.max(0.12, 1 - (ffriScore / 100));
  const slopeAcceleration = Math.max(0.6, 1 - (telemetry.slopeAngleDeg / 90));
  
  let leadTimeMinutes = Math.round(baseDistanceMin * saturationModifier * slopeAcceleration);
  if (ffriScore >= 85) {
    leadTimeMinutes = Math.max(7, Math.min(leadTimeMinutes, 18)); // compressed under cloudburst
  } else if (ffriScore >= 70) {
    leadTimeMinutes = Math.max(15, Math.min(leadTimeMinutes, 38));
  } else {
    leadTimeMinutes = Math.max(45, leadTimeMinutes);
  }

  // Landslide susceptibility co-factor (Soil > 80% + Slope > 30 deg)
  const landslideRiskPct = Math.min(
    100,
    Math.round((soilSaturation * 0.6) + (slopeAngleFactor * 0.4) * (telemetry.rainfallIntensityMmHr > 40 ? 1.25 : 0.9))
  );

  return {
    ffriScore,
    threatLevel,
    rainfallComponent: Number(rainfallComponent.toFixed(1)),
    soilComponent: Number(soilComponent.toFixed(1)),
    slopeComponent: Number(slopeComponent.toFixed(1)),
    leadTimeMinutes,
    landslideRiskPct,
    recommendedAction,
    isEvacuationRequired,
  };
}

/**
 * Heuristic fallback model when IoT sensors disconnect or lose satellite/cellular uplink:
 * Uses IMD Gridded Rainfall (GPM/INSAT-3D) + Antecedent Precipitation Index (API) decay model.
 */
export function estimateSoilSaturationFromRainfall(
  cumulative3hRainfallMm: number,
  baseDrySoilPct: number = 32
): number {
  // Antecedent Precipitation Index heuristic:
  // Saturation increases exponentially with high intensity short-duration bursts
  const saturationGain = Math.min(65, cumulative3hRainfallMm * 0.72);
  return Math.min(96, Math.round(baseDrySoilPct + saturationGain));
}
