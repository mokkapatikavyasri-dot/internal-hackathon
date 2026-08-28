import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { 
  CloudLightning, 
  Layers, 
  Navigation, 
  ShieldCheck, 
  MapPin, 
  Radio, 
  AlertTriangle,
  Cloud,
  Loader2,
  Droplets,
  CloudRain,
  Gauge,
  Activity,
  Waves,
  Mountain,
  Map as MapIcon,
  Globe2,
  Eye,
  Box,
  LifeBuoy,
  PhoneCall,
  AlertOctagon,
  Shield,
  Users
} from 'lucide-react';
import { WardGeoData, WardTelemetry, FFRICalculationResult, ThreatLevel, BasemapStyle, ViewMode, RescueUnit, BlockedRoute } from '../types';
import { Terrain3DViewer } from './Terrain3DViewer';
import { IsometricViewController, IsometricSettings } from './IsometricViewController';
import { getBlockedRoutesForWard, getRescueUnitForWard, allBlockedRoutes, allRescueUnits } from '../data/rescueData';
import { RescueCallModal } from './RescueCallModal';

interface CenterPanelProps {
  wards: WardGeoData[];
  selectedWard: WardGeoData;
  telemetries: Record<string, WardTelemetry>;
  ffriResults: Record<string, FFRICalculationResult>;
  onSelectWard: (ward: WardGeoData) => void;
  onSimulateCloudburst: () => void;
}

// Basemap Tile Layer URL definitions (Zero API key required)
const BASEMAP_CONFIGS: Record<BasemapStyle, { name: string; url: string; attribution: string; subdomains?: string; maxZoom: number }> = {
  STANDARD_OSM: {
    name: 'Standard OSM',
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap contributors',
    maxZoom: 19,
  },
  TOPO_CONTOUR: {
    name: 'Topographic Contours',
    url: 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',
    attribution: 'Map data: &copy; OpenStreetMap, SRTM | Map style: &copy; OpenTopoMap',
    maxZoom: 17,
  },
  SATELLITE: {
    name: 'ESRI Satellite',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri &mdash; Source: Esri, i-cubed, USDA, USGS, AEX, GeoEye, Getmapping, Aerogrid, IGN, IGP, UPR-EGP, and the GIS User Community',
    maxZoom: 18,
  },
  DARK_MATTER: {
    name: 'Tactical Dark',
    url: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
    attribution: '&copy; OpenStreetMap contributors &copy; CARTO',
    subdomains: 'abcd',
    maxZoom: 19,
  },
  VOYAGER: {
    name: 'Voyager Light',
    url: 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager_labels_under/{z}/{x}/{y}{r}.png',
    attribution: '&copy; OpenStreetMap contributors &copy; CARTO',
    subdomains: 'abcd',
    maxZoom: 19,
  },
};


// Coordinate validation utilities to strictly prevent Invalid LatLng: (NaN, NaN) errors
function isValidCoord(coord: unknown): coord is [number, number] {
  return (
    Array.isArray(coord) &&
    coord.length === 2 &&
    typeof coord[0] === 'number' &&
    typeof coord[1] === 'number' &&
    !isNaN(coord[0]) &&
    !isNaN(coord[1]) &&
    isFinite(coord[0]) &&
    isFinite(coord[1])
  );
}

function isValidPolygon(coords: unknown): coords is [number, number][] {
  return (
    Array.isArray(coords) &&
    coords.length >= 3 &&
    coords.every((c) => isValidCoord(c))
  );
}

function isValidPolyline(coords: unknown): coords is [number, number][] {
  return (
    Array.isArray(coords) &&
    coords.length >= 2 &&
    coords.every((c) => isValidCoord(c))
  );
}

function getSafeWardBounds(ward?: WardGeoData): L.LatLngBounds {
  if (ward && isValidPolygon(ward.polygon)) {
    const lats = ward.polygon
      .map((p) => p[0])
      .filter((n) => typeof n === 'number' && !isNaN(n) && isFinite(n));
    const lngs = ward.polygon
      .map((p) => p[1])
      .filter((n) => typeof n === 'number' && !isNaN(n) && isFinite(n));
    if (lats.length >= 3 && lngs.length >= 3) {
      const minLat = Math.min(...lats) - 0.025;
      const maxLat = Math.max(...lats) + 0.025;
      const minLng = Math.min(...lngs) - 0.025;
      const maxLng = Math.max(...lngs) + 0.025;
      if (
        typeof minLat === 'number' &&
        typeof maxLat === 'number' &&
        typeof minLng === 'number' &&
        typeof maxLng === 'number' &&
        !isNaN(minLat) &&
        !isNaN(maxLat) &&
        !isNaN(minLng) &&
        !isNaN(maxLng) &&
        isFinite(minLat) &&
        isFinite(maxLat) &&
        isFinite(minLng) &&
        isFinite(maxLng)
      ) {
        return L.latLngBounds(L.latLng(minLat, minLng), L.latLng(maxLat, maxLng));
      }
    }
  }
  if (ward && isValidCoord(ward.center)) {
    const [cLat, cLng] = ward.center;
    return L.latLngBounds(
      L.latLng(cLat - 0.03, cLng - 0.03),
      L.latLng(cLat + 0.03, cLng + 0.03)
    );
  }
  return L.latLngBounds(L.latLng(30.5283, 79.5367), L.latLng(30.5883, 79.5967));
}

export const CenterPanel: React.FC<CenterPanelProps> = ({
  wards,
  selectedWard,
  telemetries,
  ffriResults,
  onSelectWard,
  onSimulateCloudburst,
}) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const satelliteOverlayRef = useRef<L.ImageOverlay | null>(null);
  const soilHeatmapOverlayRef = useRef<L.ImageOverlay | null>(null);
  const isFirstMountRef = useRef<boolean>(true);

  // View Mode and Basemap Styles (Zero API Key required)
  const [viewMode, setViewMode] = useState<ViewMode>('2D_MAP');
  const [currentBasemap, setCurrentBasemap] = useState<BasemapStyle>('TOPO_CONTOUR');
  const [isBasemapMenuOpen, setIsBasemapMenuOpen] = useState<boolean>(false);

  // 3D Isometric View & Pitch / Bearing Terrain Elevation Controller state
  const [isometricSettings, setIsometricSettings] = useState<IsometricSettings>({
    isIsometricEnabled: false,
    pitch: 0,
    bearing: 0,
    verticalExaggeration: 1.6,
    slopeAnalysisMode: 'SLOPE_HEATMAP',
    showContourLines: true,
  });
  const [showIsometricHud, setShowIsometricHud] = useState<boolean>(true);

  const [showEvacRoutes, setShowEvacRoutes] = useState(true);
  const [showIoTNodes, setShowIoTNodes] = useState(true);
  const [showShelters, setShowShelters] = useState(true);
  const [showSatelliteOverlay, setShowSatelliteOverlay] = useState(false);
  const [isFetchingSatellite, setIsFetchingSatellite] = useState(false);
  const [satelliteTimestamp, setSatelliteTimestamp] = useState<string | null>(null);
  const [cloudCoverageOpacity, setCloudCoverageOpacity] = useState<number>(0.55);

  // New independent layer controls
  const [showSoilHeatmap, setShowSoilHeatmap] = useState<boolean>(false);
  const [soilHeatmapOpacity, setSoilHeatmapOpacity] = useState<number>(0.65);
  const [showRainfallPoints, setShowRainfallPoints] = useState<boolean>(true);
  const [showBlockedRoutes, setShowBlockedRoutes] = useState<boolean>(true);
  const [showRescueUnits, setShowRescueUnits] = useState<boolean>(true);
  const [selectedRescueUnitForCall, setSelectedRescueUnitForCall] = useState<RescueUnit | null>(null);

  // Expose global hook for Leaflet popup Call button
  useEffect(() => {
    (window as any).__openRescueCallModal = (unitId: string) => {
      const unit = allRescueUnits.find((u) => u.id === unitId) || getRescueUnitForWard(selectedWard.id);
      if (unit) {
        setSelectedRescueUnitForCall(unit);
      }
    };
    return () => {
      delete (window as any).__openRescueCallModal;
    };
  }, [selectedWard.id]);


  // Generate synthetic radar/satellite cloud overlay canvas image URL
  const generateSyntheticSatelliteCloudUrl = (intensityScore: number): string => {
    const canvas = document.createElement('canvas');
    canvas.width = 600;
    canvas.height = 600;
    const ctx = canvas.getContext('2d');
    if (!ctx) return '';

    ctx.clearRect(0, 0, 600, 600);

    // Cloud cluster 1 (Main cloudburst cell over valley)
    const radGrad1 = ctx.createRadialGradient(320, 280, 20, 320, 280, 240);
    if (intensityScore >= 70) {
      radGrad1.addColorStop(0, 'rgba(239, 68, 68, 0.95)');
      radGrad1.addColorStop(0.2, 'rgba(249, 115, 22, 0.85)');
      radGrad1.addColorStop(0.45, 'rgba(234, 179, 8, 0.75)');
      radGrad1.addColorStop(0.7, 'rgba(56, 189, 248, 0.6)');
      radGrad1.addColorStop(1, 'rgba(255, 255, 255, 0)');
    } else if (intensityScore >= 40) {
      radGrad1.addColorStop(0, 'rgba(245, 158, 11, 0.85)');
      radGrad1.addColorStop(0.3, 'rgba(56, 189, 248, 0.75)');
      radGrad1.addColorStop(0.65, 'rgba(147, 197, 253, 0.5)');
      radGrad1.addColorStop(1, 'rgba(255, 255, 255, 0)');
    } else {
      radGrad1.addColorStop(0, 'rgba(186, 230, 253, 0.8)');
      radGrad1.addColorStop(0.4, 'rgba(224, 242, 254, 0.5)');
      radGrad1.addColorStop(0.8, 'rgba(255, 255, 255, 0.3)');
      radGrad1.addColorStop(1, 'rgba(255, 255, 255, 0)');
    }

    ctx.fillStyle = radGrad1;
    ctx.beginPath();
    ctx.arc(320, 280, 240, 0, Math.PI * 2);
    ctx.fill();

    // Cloud cluster 2 (Secondary ridge cloud accumulation)
    const radGrad2 = ctx.createRadialGradient(200, 390, 10, 200, 390, 180);
    radGrad2.addColorStop(0, intensityScore >= 70 ? 'rgba(234, 179, 8, 0.7)' : 'rgba(147, 197, 253, 0.6)');
    radGrad2.addColorStop(0.5, 'rgba(186, 230, 253, 0.4)');
    radGrad2.addColorStop(1, 'rgba(255, 255, 255, 0)');

    ctx.fillStyle = radGrad2;
    ctx.beginPath();
    ctx.arc(200, 390, 180, 0, Math.PI * 2);
    ctx.fill();

    // Cloud cluster 3 (Upper northern tributary outflow)
    const radGrad3 = ctx.createRadialGradient(420, 160, 10, 420, 160, 150);
    radGrad3.addColorStop(0, intensityScore >= 70 ? 'rgba(244, 63, 94, 0.75)' : 'rgba(125, 211, 252, 0.5)');
    radGrad3.addColorStop(0.6, 'rgba(224, 242, 254, 0.3)');
    radGrad3.addColorStop(1, 'rgba(255, 255, 255, 0)');

    ctx.fillStyle = radGrad3;
    ctx.beginPath();
    ctx.arc(420, 160, 150, 0, Math.PI * 2);
    ctx.fill();

    return canvas.toDataURL('image/png');
  };

  // Generate continuous Soil Moisture Saturation Heatmap Canvas
  const generateSoilMoistureHeatmapUrl = (): string => {
    const canvas = document.createElement('canvas');
    canvas.width = 600;
    canvas.height = 600;
    const ctx = canvas.getContext('2d');
    if (!ctx) return '';

    ctx.clearRect(0, 0, 600, 600);

    const telemetry = selectedWard ? telemetries[selectedWard.id] : null;
    const saturation = telemetry && typeof telemetry.soilSaturationPct === 'number' ? telemetry.soilSaturationPct : 45;

    // Draw central Gaussian soil moisture plume
    const centerX = 300;
    const centerY = 300;
    const radius = 220 + (saturation / 100) * 80;

    const grad = ctx.createRadialGradient(centerX, centerY, 20, centerX, centerY, radius);
    if (saturation >= 85) {
      // Severe saturation - Liquefaction & mudflow risk (Deep crimson/purple to amber)
      grad.addColorStop(0, 'rgba(225, 29, 72, 0.95)');
      grad.addColorStop(0.3, 'rgba(234, 88, 12, 0.8)');
      grad.addColorStop(0.6, 'rgba(245, 158, 11, 0.6)');
      grad.addColorStop(0.85, 'rgba(16, 185, 129, 0.3)');
      grad.addColorStop(1, 'rgba(16, 185, 129, 0)');
    } else if (saturation >= 60) {
      // High saturation - Saturated topsoil (Orange to cyan)
      grad.addColorStop(0, 'rgba(245, 158, 11, 0.9)');
      grad.addColorStop(0.35, 'rgba(251, 191, 36, 0.7)');
      grad.addColorStop(0.7, 'rgba(6, 182, 212, 0.4)');
      grad.addColorStop(1, 'rgba(6, 182, 212, 0)');
    } else {
      // Normal field capacity moisture (Emerald to transparent cyan)
      grad.addColorStop(0, 'rgba(16, 185, 129, 0.8)');
      grad.addColorStop(0.4, 'rgba(6, 182, 212, 0.5)');
      grad.addColorStop(0.8, 'rgba(14, 165, 233, 0.2)');
      grad.addColorStop(1, 'rgba(14, 165, 233, 0)');
    }

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
    ctx.fill();

    return canvas.toDataURL('image/png');
  };

  // Dummy satellite image fetch function with loading state
  const fetchSatelliteCloudCoverage = async (intensity: number) => {
    setIsFetchingSatellite(true);
    await new Promise((resolve) => setTimeout(resolve, 300));

    const cloudImageUrl = generateSyntheticSatelliteCloudUrl(intensity);
    const fetchedTime = new Date().toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });
    setSatelliteTimestamp(fetchedTime);
    setIsFetchingSatellite(false);
    return cloudImageUrl;
  };

  // Function to toggle satellite overlay
  const handleToggleSatelliteOverlay = async () => {
    if (showSatelliteOverlay) {
      setShowSatelliteOverlay(false);
    } else {
      setShowSatelliteOverlay(true);
      const currentFFRI = selectedWard ? (ffriResults[selectedWard.id]?.ffriScore || 35) : 35;
      await fetchSatelliteCloudCoverage(currentFFRI);
    }
  };

  // Sync Satellite Overlay
  useEffect(() => {
    if (!mapInstanceRef.current) return;

    if (!showSatelliteOverlay || !selectedWard) {
      if (satelliteOverlayRef.current) {
        mapInstanceRef.current.removeLayer(satelliteOverlayRef.current);
        satelliteOverlayRef.current = null;
      }
      return;
    }

    const currentFFRI = ffriResults[selectedWard.id]?.ffriScore || 35;
    const imageUrl = generateSyntheticSatelliteCloudUrl(currentFFRI);
    const bounds = getSafeWardBounds(selectedWard);

    if (satelliteOverlayRef.current) {
      mapInstanceRef.current.removeLayer(satelliteOverlayRef.current);
      satelliteOverlayRef.current = null;
    }

    if (imageUrl && bounds) {
      const overlay = L.imageOverlay(imageUrl, bounds, {
        opacity: cloudCoverageOpacity,
        interactive: false,
        zIndex: 400,
      }).addTo(mapInstanceRef.current);

      satelliteOverlayRef.current = overlay;
    }
  }, [selectedWard?.id, ffriResults[selectedWard?.id]?.ffriScore, cloudCoverageOpacity, showSatelliteOverlay]);

  // Sync Soil Moisture Heatmap Overlay
  useEffect(() => {
    if (!mapInstanceRef.current) return;

    if (!showSoilHeatmap || !selectedWard) {
      if (soilHeatmapOverlayRef.current) {
        mapInstanceRef.current.removeLayer(soilHeatmapOverlayRef.current);
        soilHeatmapOverlayRef.current = null;
      }
      return;
    }

    const imageUrl = generateSoilMoistureHeatmapUrl();
    const bounds = getSafeWardBounds(selectedWard);

    if (soilHeatmapOverlayRef.current) {
      mapInstanceRef.current.removeLayer(soilHeatmapOverlayRef.current);
      soilHeatmapOverlayRef.current = null;
    }

    if (imageUrl && bounds) {
      const overlay = L.imageOverlay(imageUrl, bounds, {
        opacity: soilHeatmapOpacity,
        interactive: false,
        zIndex: 350,
      }).addTo(mapInstanceRef.current);

      soilHeatmapOverlayRef.current = overlay;
    }
  }, [showSoilHeatmap, soilHeatmapOpacity, selectedWard?.id, telemetries]);

  // Initialize Map
  useEffect(() => {
    if (!mapContainerRef.current) return;

    const initialCenter =
      selectedWard && isValidCoord(selectedWard.center)
        ? selectedWard.center
        : [30.5583, 79.5667];

    const map = L.map(mapContainerRef.current, {
      center: initialCenter,
      zoom: 13,
      zoomControl: false,
    });

    // Initialize Basemap Tile Layer
    const config = BASEMAP_CONFIGS[currentBasemap] || BASEMAP_CONFIGS.TOPO_CONTOUR;
    const tileLayer = L.tileLayer(config.url, {
      attribution: config.attribution,
      subdomains: config.subdomains || 'abc',
      maxZoom: config.maxZoom,
    }).addTo(map);
    tileLayerRef.current = tileLayer;

    // Layer group for dynamic elements
    const layerGroup = L.layerGroup().addTo(map);
    layerGroupRef.current = layerGroup;
    mapInstanceRef.current = map;


    // Handle container resize to keep Leaflet pixel matrix valid
    const container = mapContainerRef.current;
    const resizeObserver = new ResizeObserver(() => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.invalidateSize();
      }
    });
    if (container) {
      resizeObserver.observe(container);
    }

    return () => {
      resizeObserver.disconnect();
      if (satelliteOverlayRef.current) {
        map.removeLayer(satelliteOverlayRef.current);
        satelliteOverlayRef.current = null;
      }
      if (soilHeatmapOverlayRef.current) {
        map.removeLayer(soilHeatmapOverlayRef.current);
        soilHeatmapOverlayRef.current = null;
      }
      map.remove();
      mapInstanceRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  // Switch Basemap Tile Layer reactively
  useEffect(() => {
    if (!mapInstanceRef.current) return;
    const map = mapInstanceRef.current;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }

    const config = BASEMAP_CONFIGS[currentBasemap] || BASEMAP_CONFIGS.TOPO_CONTOUR;
    const newTileLayer = L.tileLayer(config.url, {
      attribution: config.attribution,
      subdomains: config.subdomains || 'abc',
      maxZoom: config.maxZoom,
    }).addTo(map);

    // Bring tile layer to back below overlays and polygons
    newTileLayer.bringToBack();
    tileLayerRef.current = newTileLayer;
  }, [currentBasemap]);

  // Update map center when selectedWard changes

  useEffect(() => {
    if (isFirstMountRef.current) {
      isFirstMountRef.current = false;
      return;
    }

    if (mapInstanceRef.current && selectedWard && isValidCoord(selectedWard.center)) {
      try {
        mapInstanceRef.current.flyTo(selectedWard.center, 13, {
          duration: 1.0,
        });
      } catch (err) {
        try {
          mapInstanceRef.current.setView(selectedWard.center, 13);
        } catch (e) {
          // graceful fallback
        }
      }
    }
  }, [selectedWard?.id]);

  // Redraw polygons, markers, and evacuation routes whenever telemetries or ffriResults change
  useEffect(() => {
    if (!mapInstanceRef.current || !layerGroupRef.current) return;

    const layerGroup = layerGroupRef.current;
    layerGroup.clearLayers();

    wards.forEach((w) => {
      if (!w) return;
      const validCenter = isValidCoord(w.center) ? w.center : null;
      if (!validCenter) return;

      const result = ffriResults[w.id];
      const isSelected = selectedWard && w.id === selectedWard.id;
      const ffri = result?.ffriScore || 30;
      const isCritical = ffri >= 70;
      const isModerate = ffri >= 40 && ffri < 70;
      const telemetry = telemetries[w.id];

      // Color mapping
      const fillColor = isCritical ? '#e11d48' : isModerate ? '#f59e0b' : '#10b981';
      const strokeColor = isCritical ? '#f43f5e' : isModerate ? '#fbbf24' : '#34d399';

      // 1. Draw Ward Polygon
      if (isValidPolygon(w.polygon)) {
        const polygon = L.polygon(w.polygon, {
          color: strokeColor,
          weight: isSelected ? 3 : 1.5,
          fillColor: fillColor,
          fillOpacity: isCritical ? 0.45 : isModerate ? 0.3 : 0.2,
          dashArray: isCritical ? '6, 6' : undefined,
        });

        polygon.on('click', () => {
          onSelectWard(w);
        });

        // Custom Ward Tooltip
        polygon.bindTooltip(
          `<div class="p-1 font-sans text-xs bg-slate-950 text-white rounded border border-slate-700">
            <div class="font-bold">${w.name}</div>
            <div class="text-[10px] text-slate-300">FFRI: <b style="color:${strokeColor}">${ffri}</b> (${result?.threatLevel || 'LOW'})</div>
            <div class="text-[10px] text-slate-400">Pop: ${w.population}</div>
          </div>`,
          { sticky: true, className: 'tactical-tooltip' }
        );

        layerGroup.addLayer(polygon);
      }

      // 2. Rainfall Intensity Point-Data Layer (AWS ground rain gauge markers)
      if (showRainfallPoints && telemetry && validCenter) {
        const rain = typeof telemetry.rainfallIntensityMmHr === 'number' && !isNaN(telemetry.rainfallIntensityMmHr)
          ? telemetry.rainfallIntensityMmHr
          : 0;
        const cum3h = typeof telemetry.cumulativeRainfall3hMm === 'number' && !isNaN(telemetry.cumulativeRainfall3hMm)
          ? telemetry.cumulativeRainfall3hMm
          : 0;
        const isCloudburstRain = rain >= 50;
        const isHeavyRain = rain >= 20 && rain < 50;

        // Position slightly offset from ward center for clarity
        const rainPos: [number, number] = [validCenter[0] + 0.006, validCenter[1] - 0.008];

        if (isValidCoord(rainPos)) {
          const rainBadgeColor = isCloudburstRain
            ? 'bg-rose-950 border-rose-500 text-rose-200 shadow-rose-900/80 animate-pulse'
            : isHeavyRain
            ? 'bg-amber-950 border-amber-500 text-amber-200 shadow-amber-900/60'
            : 'bg-sky-950 border-sky-500 text-sky-200 shadow-sky-950/60';

          const rainMarkerIcon = L.divIcon({
            className: 'custom-rainfall-marker',
            html: `<div class="flex items-center gap-1 px-1.5 py-0.5 rounded-md border text-[10px] font-mono font-bold shadow-lg transform -translate-x-1/2 -translate-y-1/2 cursor-pointer ${rainBadgeColor}">
              <span class="text-[11px]">${isCloudburstRain ? '⛈️' : isHeavyRain ? '🌧️' : '🌦️'}</span>
              <span>${rain.toFixed(1)}</span>
              <span class="text-[8px] opacity-75 font-normal">mm/h</span>
            </div>`,
            iconSize: [68, 22],
          });

          const rainMarker = L.marker(rainPos, { icon: rainMarkerIcon });
          rainMarker.bindPopup(
            `<div class="text-xs p-1.5 bg-slate-950 text-slate-100 rounded-lg font-sans">
              <div class="flex items-center justify-between gap-2 border-b border-slate-800 pb-1">
                <span class="font-bold text-sky-400">IMD Ground AWS Gauge</span>
                <span class="text-[9px] font-mono px-1 py-0.5 rounded ${isCloudburstRain ? 'bg-rose-900 text-rose-200' : 'bg-slate-800 text-slate-300'}">
                  ${isCloudburstRain ? 'CLOUDBURST' : isHeavyRain ? 'TORRENTIAL' : 'MODERATE'}
                </span>
              </div>
              <div class="mt-1.5 space-y-1 text-[11px]">
                <div class="flex justify-between text-slate-300"><span>Location:</span> <b class="text-white">${w.name}</b></div>
                <div class="flex justify-between text-slate-300"><span>Rainfall Rate:</span> <b class="text-sky-300 font-mono">${rain.toFixed(2)} mm/hr</b></div>
                <div class="flex justify-between text-slate-300"><span>3h Cumulative:</span> <b class="text-sky-400 font-mono">${cum3h.toFixed(1)} mm</b></div>
                <div class="flex justify-between text-slate-300"><span>Doppler Reflectivity:</span> <b class="text-amber-400 font-mono">${(35 + (rain * 0.2)).toFixed(1)} dBZ</b></div>
              </div>
            </div>`,
            { className: 'tactical-popup' }
          );
          layerGroup.addLayer(rainMarker);
        }
      }

      // 3. Safe Evacuation Shelter Marker
      if (showShelters && w.primaryShelter && isValidCoord(w.primaryShelter.coordinates)) {
        const shelterIcon = L.divIcon({
          className: 'custom-shelter-marker',
          html: `<div class="flex items-center justify-center w-7 h-7 rounded-full bg-emerald-600 border-2 border-white text-white shadow-lg shadow-emerald-900/80 transform -translate-x-1/2 -translate-y-1/2 text-[10px] font-bold">
            🛡️
          </div>`,
          iconSize: [28, 28],
        });

        const shelterMarker = L.marker(w.primaryShelter.coordinates, { icon: shelterIcon });
        shelterMarker.bindPopup(
          `<div class="text-xs p-1">
            <b class="text-emerald-700 font-bold">${w.primaryShelter.name}</b>
            <div class="text-slate-600 mt-0.5">Capacity: <b>${w.primaryShelter.capacity} people</b></div>
            <div class="text-slate-600">Safe Elevation: <b>${w.primaryShelter.elevationM}m</b></div>
            <div class="text-emerald-600 font-bold mt-1">✓ Primary Designated Safe Zone</div>
          </div>`
        );
        layerGroup.addLayer(shelterMarker);
      }

      // 4. IoT Station Marker
      if (showIoTNodes && validCenter) {
        const nodeTelemetry = telemetries[w.id];
        const isOffline = nodeTelemetry?.nodeStatus === 'OFFLINE_FALLBACK';
        const nodeIcon = L.divIcon({
          className: 'custom-iot-marker',
          html: `<div class="flex items-center justify-center w-6 h-6 rounded-md ${
            isOffline ? 'bg-indigo-900 border-indigo-400 text-indigo-200' : 'bg-slate-900 border-blue-400 text-blue-300'
          } border shadow-md transform -translate-x-1/2 -translate-y-1/2 text-[9px] font-mono">
            ${isOffline ? '📡' : '⚡'}
          </div>`,
          iconSize: [24, 24],
        });

        const nodeMarker = L.marker(validCenter, { icon: nodeIcon });
        const soilVal = nodeTelemetry && typeof nodeTelemetry.soilSaturationPct === 'number'
          ? nodeTelemetry.soilSaturationPct.toFixed(0)
          : '0';
        nodeMarker.bindTooltip(`IoT Sensor Station: ${w.id} (Soil: ${soilVal}%)`, { direction: 'top' });
        layerGroup.addLayer(nodeMarker);
      }

      // 5. Dynamic Safe Evacuation Routes & Waypoints
      // Automatically triggered when critical threat level is reached, or when selected / enabled
      const shouldDrawRoute = isValidPolyline(w.evacuationRoute) && (isCritical || (showEvacRoutes && (isSelected || isModerate)));
      
      if (shouldDrawRoute) {
        // Determine dynamic color coding and weight based on threat level
        const routeColor = isCritical 
          ? '#10b981' // Vivid glowing emerald for active critical evacuation corridor
          : isModerate 
          ? '#f59e0b' // Amber for advisory evacuation standby
          : '#34d399'; // Standard green for low risk baseline
        
        const haloColor = isCritical 
          ? '#064e3b' 
          : isModerate 
          ? '#78350f' 
          : '#064e3b';

        // A. Background Glow / Halo Polyline for High Contrast
        const glowHalo = L.polyline(w.evacuationRoute, {
          color: haloColor,
          weight: isCritical ? 9 : 6,
          opacity: isCritical ? 0.75 : 0.5,
          lineCap: 'round',
          lineJoin: 'round',
        });
        layerGroup.addLayer(glowHalo);

        // B. Primary Foreground Dynamic Polyline
        const evacRoute = L.polyline(w.evacuationRoute, {
          color: routeColor,
          weight: isCritical ? (isSelected ? 5.5 : 4.5) : (isSelected ? 4 : 3),
          opacity: 1.0,
          dashArray: isCritical ? '10, 8' : isModerate ? '8, 6' : '6, 6',
          className: isCritical ? 'evac-route-critical-line' : isModerate ? 'evac-route-moderate-line' : undefined,
          lineCap: 'round',
          lineJoin: 'round',
        });

        // Hover Tooltip
        evacRoute.bindTooltip(
          `<div class="p-1 font-sans text-xs bg-slate-950 text-white rounded border ${
            isCritical ? 'border-emerald-500' : 'border-amber-500'
          }">
            <div class="font-bold flex items-center gap-1 ${isCritical ? 'text-emerald-400' : 'text-amber-300'}">
              <span>${isCritical ? '🚨 ACTIVE CRITICAL EVACUATION ROUTE' : '⚠️ ADVISORY EVACUATION ROUTE'}</span>
            </div>
            <div class="text-[10px] text-slate-300 mt-0.5">
              ${w.name} ➔ <b>${w.primaryShelter?.name || 'Safe High Ground'}</b>
            </div>
            <div class="text-[9px] text-slate-400">
              ${w.evacuationRoute.length} GPS Waypoints • +${(w.primaryShelter?.elevationM || 0) - w.elevationMeters}m Elevation Gain
            </div>
          </div>`,
          { sticky: true, className: 'tactical-tooltip' }
        );

        // Click Popup with comprehensive evacuation metrics
        evacRoute.bindPopup(
          `<div class="p-2 bg-slate-950 text-slate-100 rounded-xl border ${
            isCritical ? 'border-emerald-500/70 shadow-emerald-950/80' : 'border-amber-500/70 shadow-amber-950/80'
          } font-sans shadow-xl min-w-[240px]">
            <div class="flex items-center justify-between gap-2 border-b border-slate-800 pb-1.5 mb-1.5">
              <span class="font-bold text-xs flex items-center gap-1.5 ${isCritical ? 'text-emerald-400' : 'text-amber-300'}">
                <span>🛡️ Designated Safe Route</span>
              </span>
              <span class="text-[9px] font-mono px-1.5 py-0.5 rounded font-black ${
                isCritical ? 'bg-rose-900 text-rose-200 animate-pulse' : 'bg-amber-900 text-amber-200'
              }">
                ${isCritical ? 'CRITICAL EVAC' : 'ADVISORY'}
              </span>
            </div>
            <div class="space-y-1.5 text-[11px]">
              <div class="flex justify-between"><span class="text-slate-400">Origin Ward:</span> <b class="text-white">${w.name}</b></div>
              <div class="flex justify-between"><span class="text-slate-400">Primary Safe Shelter:</span> <b class="text-emerald-300">${w.primaryShelter?.name || 'High Ground'}</b></div>
              <div class="flex justify-between"><span class="text-slate-400">Shelter Elevation:</span> <b class="text-white font-mono">${w.primaryShelter?.elevationM || 0}m MSL (+${(w.primaryShelter?.elevationM || 0) - w.elevationMeters}m gain)</b></div>
              <div class="flex justify-between"><span class="text-slate-400">Route Waypoints:</span> <b class="text-sky-300 font-mono">${w.evacuationRoute.length} GPS Coordinates</b></div>
              <div class="flex justify-between"><span class="text-slate-400">Estimated Lead Time:</span> <b class="text-amber-400 font-mono">${Math.max(12, Math.round(75 - ffri * 0.6))} Minutes</b></div>
            </div>
            <div class="mt-2 pt-1.5 border-t border-slate-800 text-[10px] ${isCritical ? 'text-emerald-300' : 'text-amber-200'} font-medium flex items-center gap-1">
              <span>✓ High-ground ridge path clear of torrent gullies</span>
            </div>
          </div>`,
          { className: 'tactical-popup' }
        );

        layerGroup.addLayer(evacRoute);

        // C. Draw Interactive Waypoint Markers Along the Evacuation Path
        if (isCritical || isSelected) {
          w.evacuationRoute.forEach((pt, idx) => {
            if (!isValidCoord(pt)) return;
            const isOrigin = idx === 0;
            const isDestination = idx === w.evacuationRoute.length - 1;

            // Intermediate Waypoint Pins
            if (!isOrigin && !isDestination) {
              const waypointIcon = L.divIcon({
                className: 'custom-evac-waypoint',
                html: `<div class="w-4 h-4 rounded-full ${
                  isCritical 
                    ? 'bg-emerald-400 border border-slate-950 text-slate-950 shadow-sm shadow-emerald-400' 
                    : 'bg-amber-400 border border-slate-950 text-slate-950'
                } flex items-center justify-center text-[8px] font-black transform -translate-x-1/2 -translate-y-1/2 cursor-pointer hover:scale-150 transition-transform">
                  ${idx + 1}
                </div>`,
                iconSize: [16, 16],
              });

              const waypointMarker = L.marker(pt, { icon: waypointIcon });
              waypointMarker.bindTooltip(
                `<div class="p-1 font-sans text-xs bg-slate-950 text-white rounded border border-slate-700">
                  <div class="font-bold text-emerald-300">Evacuation Waypoint #${idx + 1}</div>
                  <div class="text-[10px] text-slate-400 font-mono">${pt[0].toFixed(4)}°N, ${pt[1].toFixed(4)}°E</div>
                  <div class="text-[9px] text-slate-300">Ridge Escarpment Step</div>
                </div>`,
                { direction: 'top', className: 'tactical-tooltip' }
              );
              layerGroup.addLayer(waypointMarker);
            }

            // Origin Ward Settlement Inception Pin
            if (isOrigin && isCritical) {
              const originIcon = L.divIcon({
                className: 'custom-evac-origin',
                html: `<div class="relative flex items-center justify-center transform -translate-x-1/2 -translate-y-1/2">
                  <span class="absolute -inset-1.5 rounded-full bg-rose-500/60 animate-ping"></span>
                  <div class="relative px-1.5 py-0.5 rounded bg-rose-600 border border-white text-white text-[9px] font-bold shadow-lg flex items-center gap-1 whitespace-nowrap">
                    <span>🏃</span>
                    <span>START</span>
                  </div>
                </div>`,
                iconSize: [44, 18],
              });

              const originMarker = L.marker(pt, { icon: originIcon });
              originMarker.bindTooltip(
                `<div class="p-1 text-xs bg-slate-950 text-white rounded border border-rose-500 font-sans">
                  <b class="text-rose-400">Evacuation Start Point: ${w.name}</b>
                  <div class="text-[10px] text-slate-300">Valley Inception (${w.elevationMeters}m MSL)</div>
                </div>`,
                { direction: 'bottom', className: 'tactical-tooltip' }
              );
              layerGroup.addLayer(originMarker);
            }
          });
        }
      }

      // 6. Blocked Routes Due to Flood (Torrent Inundation & Debris)
      if (showBlockedRoutes && (isSelected || isCritical || isModerate)) {
        const wardBlockedRoutes = getBlockedRoutesForWard(w.id);
        wardBlockedRoutes.forEach((route) => {
          if (!isValidPolyline(route.coordinates)) return;

          // Glowing dark crimson background halo
          const blockedHalo = L.polyline(route.coordinates, {
            color: '#450a0a',
            weight: isSelected ? 10 : 8,
            opacity: 0.85,
            lineCap: 'round',
            lineJoin: 'round',
          });
          layerGroup.addLayer(blockedHalo);

          // Primary Dashed Crimson Blocked Route
          const blockedLine = L.polyline(route.coordinates, {
            color: '#ef4444',
            weight: isSelected ? 5 : 4,
            opacity: 1.0,
            dashArray: '8, 8',
            className: 'blocked-flood-line',
            lineCap: 'round',
            lineJoin: 'round',
          });

          // Hover Tooltip
          blockedLine.bindTooltip(
            `<div class="p-1.5 font-sans text-xs bg-slate-950 text-white rounded-lg border border-rose-600 shadow-xl">
              <div class="font-bold flex items-center gap-1 text-rose-400">
                <span>⛔ ROAD BLOCKED: +${route.waterDepthMeters}m FLOODWATER</span>
              </div>
              <div class="text-[10px] text-slate-200 mt-0.5 font-medium">${route.name}</div>
              <div class="text-[9px] text-rose-300">${route.blockageReason}</div>
              <div class="text-[8px] text-slate-400 mt-0.5">Click for tactical avoidance route</div>
            </div>`,
            { sticky: true, className: 'tactical-tooltip' }
          );

          // Click Popup with comprehensive impediment details and safe alternative
          blockedLine.bindPopup(
            `<div class="p-3 bg-slate-950 text-slate-100 rounded-xl border border-rose-600 shadow-2xl shadow-rose-950/90 font-sans min-w-[260px]">
              <div class="flex items-center justify-between border-b border-slate-800 pb-1.5 mb-2">
                <span class="font-bold text-xs text-rose-400 flex items-center gap-1.5">
                  <span>⛔ FLOOD-INUNDATED ROAD</span>
                </span>
                <span class="text-[9px] font-mono px-1.5 py-0.5 rounded bg-rose-900 text-rose-200 font-black animate-pulse">
                  ${route.status}
                </span>
              </div>
              <div class="space-y-1.5 text-[11px]">
                <div><span class="text-slate-400">Corridor:</span> <b class="text-white block">${route.name}</b></div>
                <div class="flex justify-between"><span class="text-slate-400">Flood Inundation Depth:</span> <b class="text-rose-400 font-mono font-bold">+${route.waterDepthMeters} Meters</b></div>
                <div class="flex justify-between"><span class="text-slate-400">Impediment Reason:</span> <span class="text-slate-200 text-[10px] max-w-[150px] text-right font-medium">${route.blockageReason}</span></div>
                <div class="flex justify-between"><span class="text-slate-400">Blocked Since:</span> <b class="text-slate-300 font-mono">${route.blockedSince}</b></div>
                
                <div class="p-2 rounded-lg bg-emerald-950/50 border border-emerald-800/80 text-[10px] text-emerald-300 mt-2 space-y-1">
                  <div class="font-bold flex items-center gap-1 text-emerald-400">
                    <span>🛡️ Safest High-Ground Evacuation:</span>
                  </div>
                  <div>Evacuate via ridge escarpment to <b>${w.primaryShelter?.name || 'Designated Shelter'}</b> (+${(w.primaryShelter?.elevationM || 0) - w.elevationMeters}m safe elevation gain).</div>
                </div>
              </div>
            </div>`,
            { className: 'tactical-popup' }
          );

          layerGroup.addLayer(blockedLine);

          // Barrier Warning Icon at Center of Blocked Path
          const midIdx = Math.floor(route.coordinates.length / 2);
          const midPt = route.coordinates[midIdx];
          if (isValidCoord(midPt)) {
            const barrierIcon = L.divIcon({
              className: 'custom-flood-barrier-icon',
              html: `<div class="relative flex items-center justify-center transform -translate-x-1/2 -translate-y-1/2 cursor-pointer hover:scale-125 transition-transform">
                <div class="px-1.5 py-0.5 rounded bg-rose-600 border border-white text-white text-[9px] font-black shadow-lg flex items-center gap-1 whitespace-nowrap">
                  <span>⛔</span>
                  <span>BLOCKED</span>
                </div>
              </div>`,
              iconSize: [56, 18],
            });
            const barrierMarker = L.marker(midPt, { icon: barrierIcon });
            barrierMarker.bindTooltip(`⛔ Flood Inundation: ${route.name} (+${route.waterDepthMeters}m depth)`, { direction: 'top' });
            layerGroup.addLayer(barrierMarker);
          }
        });
      }

      // 7. Allocated Nearest Rescue Unit Marker & Transit Path
      if (showRescueUnits && (isSelected || isCritical)) {
        const rescueUnit = getRescueUnitForWard(w.id);
        if (rescueUnit && isValidCoord(rescueUnit.coordinates) && isValidCoord(w.center)) {
          // Transit trajectory line from SAR base station to ward center
          const transitPath = [rescueUnit.coordinates, w.center];
          const transitLine = L.polyline(transitPath, {
            color: '#38bdf8',
            weight: 2.5,
            opacity: 0.85,
            dashArray: '6, 6',
            className: 'rescue-transit-line',
          });
          transitLine.bindTooltip(
            `<div class="p-1 font-sans text-xs bg-slate-950 text-white rounded border border-sky-500">
              <span class="text-sky-300 font-bold">Rescue Transit Path:</span> ${rescueUnit.id} ➔ ${w.name}
              <div class="text-[10px] text-slate-300 font-mono">ETA ${rescueUnit.etaMinutes} mins • VHF: ${rescueUnit.radioFrequency}</div>
            </div>`,
            { sticky: true }
          );
          layerGroup.addLayer(transitLine);

          // Custom Rescue Unit Icon Marker
          const rescueIcon = L.divIcon({
            className: 'custom-rescue-unit-marker',
            html: `<div class="relative flex items-center justify-center transform -translate-x-1/2 -translate-y-1/2 cursor-pointer group">
              <span class="absolute -inset-2 rounded-full bg-rose-500/40 animate-ping"></span>
              <div class="relative px-2 py-1 rounded-xl bg-slate-950 border-2 border-emerald-400 text-white text-[10px] font-bold shadow-2xl flex items-center gap-1.5 hover:scale-110 transition-transform">
                <span class="text-xs">🚨</span>
                <div class="text-left leading-none">
                  <div class="text-[9px] font-mono text-emerald-400">${rescueUnit.id}</div>
                  <div class="text-[8px] text-slate-300">ETA ${rescueUnit.etaMinutes}m</div>
                </div>
              </div>
            </div>`,
            iconSize: [95, 32],
          });

          const rescueMarker = L.marker(rescueUnit.coordinates, { icon: rescueIcon });

          // Interactive Popup with Call to Rescue Unit Button
          rescueMarker.bindPopup(
            `<div class="p-3 bg-slate-950 text-slate-100 rounded-xl border border-emerald-500/80 shadow-2xl font-sans min-w-[280px]">
              <div class="flex items-center justify-between border-b border-slate-800 pb-2 mb-2">
                <div class="flex items-center gap-1.5">
                  <span class="text-sm">🚨</span>
                  <div>
                    <span class="text-[9px] font-mono text-emerald-400 uppercase bg-emerald-950 px-1 py-0.2 rounded border border-emerald-800">${rescueUnit.id}</span>
                    <div class="text-xs font-bold text-white mt-0.5">${rescueUnit.commander}</div>
                  </div>
                </div>
                <span class="text-[9px] font-bold px-2 py-0.5 rounded-full bg-rose-950 border border-rose-600 text-rose-300 uppercase animate-pulse">
                  ${rescueUnit.status}
                </span>
              </div>
              <div class="space-y-1 text-[11px] mb-2.5">
                <div><span class="text-slate-400">Unit Name:</span> <b class="text-white">${rescueUnit.name}</b></div>
                <div class="flex justify-between"><span class="text-slate-400">Base Station:</span> <span class="text-slate-300 font-mono text-[10px]">${rescueUnit.stationLocation}</span></div>
                <div class="flex justify-between"><span class="text-slate-400">Allocated Ward:</span> <b class="text-emerald-300">${w.name} (${w.population.toLocaleString()} people)</b></div>
                <div class="flex justify-between"><span class="text-slate-400">Personnel & Assets:</span> <b class="text-white">${rescueUnit.personnelCount} divers • Inflatables</b></div>
                <div class="flex justify-between"><span class="text-slate-400">Radio Channel:</span> <b class="text-indigo-400 font-mono">${rescueUnit.radioFrequency}</b></div>
                <div class="flex justify-between"><span class="text-slate-400">Response ETA:</span> <b class="text-amber-400 font-mono font-bold">${rescueUnit.etaMinutes} Minutes</b></div>
              </div>
              <button 
                onclick="window.__openRescueCallModal && window.__openRescueCallModal('${rescueUnit.id}')"
                class="w-full py-2 px-3 rounded-lg bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-md shadow-emerald-950 transition-all cursor-pointer transform active:scale-95"
              >
                <span>📞</span>
                <span>Call Rescue Commander (${rescueUnit.commander})</span>
              </button>
            </div>`,
            { className: 'tactical-popup' }
          );

          layerGroup.addLayer(rescueMarker);
        }
      }
    });
  }, [wards, selectedWard?.id, telemetries, ffriResults, showEvacRoutes, showIoTNodes, showShelters, showRainfallPoints, showBlockedRoutes, showRescueUnits]);

  const currentFFRI = selectedWard ? (ffriResults[selectedWard.id]?.ffriScore || 0) : 0;

  return (
    <main className="flex-1 flex flex-col h-full relative overflow-hidden bg-slate-950">
      {/* Top Bar: Ward Quick Switcher */}
      <div className="absolute top-3 left-3 right-3 z-[1000] flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        <div className="flex items-center gap-1.5 bg-slate-950/90 backdrop-blur-md p-1.5 rounded-xl border border-slate-800 shadow-xl pointer-events-auto overflow-x-auto max-w-full">
          <span className="text-[10px] font-mono uppercase text-slate-400 px-2 flex items-center gap-1 shrink-0">
            <MapPin className="w-3 h-3 text-rose-400" /> Wards:
          </span>
          {wards.map((w) => {
            const ffri = ffriResults[w.id]?.ffriScore || 0;
            const isSelected = w.id === selectedWard.id;
            const isCrit = ffri >= 70;
            const isMod = ffri >= 40 && ffri < 70;
            return (
              <button
                key={w.id}
                id={`ward-pill-${w.id}`}
                onClick={() => onSelectWard(w)}
                className={`px-2.5 py-1 text-xs font-semibold rounded-lg transition-all shrink-0 flex items-center gap-1.5 ${
                  isSelected
                    ? 'bg-blue-600 text-white ring-1 ring-blue-300 shadow-md'
                    : 'bg-slate-900/80 text-slate-300 hover:bg-slate-800'
                }`}
              >
                <span className={`w-2 h-2 rounded-full ${
                  isCrit ? 'bg-rose-500 animate-ping' : isMod ? 'bg-amber-400' : 'bg-emerald-400'
                }`} />
                <span>{w.name.split('-')[1] || w.name}</span>
                <span className="text-[10px] font-mono opacity-80">({ffri})</span>
              </button>
            );
          })}
        </div>

        {/* Map Layers & Satellite Cloud & Soil Moisture & Rainfall Points Toggles & View Mode Switcher */}
        <div className="flex items-center gap-1.5 bg-slate-950/90 backdrop-blur-md px-2 py-1.5 rounded-xl border border-slate-800 shadow-xl pointer-events-auto flex-wrap">
          {/* 2D / 3D View Mode Toggle */}
          <div className="flex items-center bg-slate-900/90 rounded-lg p-0.5 border border-slate-700">
            <button
              id="btn-viewmode-2d"
              onClick={() => setViewMode('2D_MAP')}
              className={`px-2.5 py-1 text-[11px] rounded-md font-bold transition-all flex items-center gap-1.5 ${
                viewMode === '2D_MAP'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
              title="Switch to 2D Leaflet GIS Map with Live Sensors"
            >
              <MapIcon className="w-3.5 h-3.5" />
              <span>2D Map</span>
            </button>
            <button
              id="btn-viewmode-3d"
              onClick={() => setViewMode('3D_TERRAIN')}
              className={`px-2.5 py-1 text-[11px] rounded-md font-bold transition-all flex items-center gap-1.5 ${
                viewMode === '3D_TERRAIN'
                  ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
              title="Switch to 3D Himalayan Terrain Mesh DEM Viewer (Zero API Key)"
            >
              <Mountain className="w-3.5 h-3.5 text-emerald-300" />
              <span>3D Terrain</span>
              <span className="text-[9px] font-mono px-1 py-0.2 rounded bg-emerald-400/20 text-emerald-200">
                DEM
              </span>
            </button>
          </div>

          <div className="w-[1px] h-4 bg-slate-800 hidden sm:block" />

          {/* 3D Isometric View & Pitch / Bearing HUD Quick Toggle */}
          <button
            id="btn-toggle-isometric-hud"
            onClick={() => {
              const nextState = !isometricSettings.isIsometricEnabled;
              setIsometricSettings(prev => ({
                ...prev,
                isIsometricEnabled: nextState,
                pitch: nextState && prev.pitch === 0 ? 45 : prev.pitch,
                bearing: nextState && prev.bearing === 0 ? 45 : prev.bearing,
              }));
              setShowIsometricHud(true);
            }}
            className={`px-2.5 py-1 text-[11px] rounded-lg font-bold transition-all flex items-center gap-1.5 ${
              isometricSettings.isIsometricEnabled
                ? 'bg-indigo-600/30 text-indigo-300 border border-indigo-500 shadow-sm shadow-indigo-900/50'
                : 'bg-slate-900 text-slate-300 hover:text-white border border-slate-700'
            }`}
            title="Toggle 3D Isometric View & Pitch/Bearing slope analysis controller"
          >
            <Box className="w-3.5 h-3.5 text-indigo-400" />
            <span>Isometric</span>
            <span className={`text-[9px] px-1 py-0.2 rounded font-mono uppercase ${
              isometricSettings.isIsometricEnabled ? 'bg-indigo-500/20 text-indigo-200' : 'bg-slate-800 text-slate-400'
            }`}>
              {isometricSettings.isIsometricEnabled ? `${isometricSettings.pitch}°` : 'OFF'}
            </span>
          </button>

          <div className="w-[1px] h-4 bg-slate-800 hidden sm:block" />

          {/* Basemap Style Selector Dropdown */}
          {viewMode === '2D_MAP' && (
            <div className="relative">
              <button
                id="btn-basemap-selector"
                onClick={() => setIsBasemapMenuOpen(!isBasemapMenuOpen)}
                className="px-2.5 py-1 text-[11px] rounded-lg bg-slate-900 text-slate-200 hover:text-white border border-slate-700 hover:border-slate-600 flex items-center gap-1.5 font-bold transition-all"
                title="Select Standard & Topographic Basemap Tiles (No API key needed)"
              >
                <Layers className="w-3.5 h-3.5 text-amber-400" />
                <span>{BASEMAP_CONFIGS[currentBasemap]?.name || 'Basemap'}</span>
              </button>

              {isBasemapMenuOpen && (
                <div 
                  className="absolute left-0 mt-2 w-52 bg-slate-950/95 backdrop-blur-xl border border-slate-800 rounded-xl shadow-2xl p-1.5 z-[1050] space-y-1 animate-in fade-in"
                  onMouseLeave={() => setIsBasemapMenuOpen(false)}
                >
                  <div className="text-[10px] font-mono uppercase text-slate-400 px-2 py-1 border-b border-slate-800 flex items-center justify-between">
                    <span>Basemap Tiles</span>
                    <span className="text-[9px] text-emerald-400 font-bold">Free / Offline</span>
                  </div>
                  {(Object.keys(BASEMAP_CONFIGS) as BasemapStyle[]).map((styleKey) => {
                    const cfg = BASEMAP_CONFIGS[styleKey];
                    const isActive = currentBasemap === styleKey;
                    return (
                      <button
                        key={styleKey}
                        id={`btn-basemap-${styleKey}`}
                        onClick={() => {
                          setCurrentBasemap(styleKey);
                          setIsBasemapMenuOpen(false);
                        }}
                        className={`w-full text-left px-2 py-1.5 rounded-lg text-xs flex items-center justify-between transition-all ${
                          isActive
                            ? 'bg-blue-600/30 text-blue-300 border border-blue-500/50 font-bold'
                            : 'text-slate-300 hover:bg-slate-900 hover:text-white'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          {styleKey === 'STANDARD_OSM' && <span>🗺️</span>}
                          {styleKey === 'TOPO_CONTOUR' && <span>⛰️</span>}
                          {styleKey === 'SATELLITE' && <span>🛰️</span>}
                          {styleKey === 'DARK_MATTER' && <span>🌑</span>}
                          {styleKey === 'VOYAGER' && <span>☀️</span>}
                          <span>{cfg.name}</span>
                        </div>
                        {isActive && <span className="text-blue-400 text-xs">✓</span>}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Satellite Cloud Coverage Toggle */}
          {viewMode === '2D_MAP' && (
            <button
              id="btn-toggle-satellite-overlay"
              onClick={handleToggleSatelliteOverlay}
              disabled={isFetchingSatellite}
              className={`px-2.5 py-1 text-[11px] rounded-lg flex items-center gap-1.5 font-bold transition-all ${
                showSatelliteOverlay
                  ? 'bg-cyan-950 text-cyan-300 border border-cyan-500/60 shadow-sm shadow-cyan-950/50'
                  : 'bg-slate-900/90 text-slate-300 hover:text-white border border-slate-700 hover:border-slate-600'
              }`}
              title="Fetch and toggle INSAT-3DR / Doppler live satellite cloud coverage layer"
            >
              {isFetchingSatellite ? (
                <Loader2 className="w-3.5 h-3.5 text-cyan-400 animate-spin" />
              ) : (
                <Cloud className={`w-3.5 h-3.5 ${showSatelliteOverlay ? 'text-cyan-400' : 'text-slate-400'}`} />
              )}
              <span>Satellite</span>
              <span className={`text-[9px] px-1 py-0.2 rounded font-mono uppercase ${
                showSatelliteOverlay ? 'bg-cyan-500/20 text-cyan-200' : 'bg-slate-800 text-slate-400'
              }`}>
                {showSatelliteOverlay ? 'ON' : 'OFF'}
              </span>
            </button>
          )}

          {/* Soil Moisture Heatmap Toggle */}
          {viewMode === '2D_MAP' && (
            <button
              id="btn-toggle-soil-heatmap"
              onClick={() => setShowSoilHeatmap(!showSoilHeatmap)}
              className={`px-2.5 py-1 text-[11px] rounded-lg flex items-center gap-1.5 font-bold transition-all ${
                showSoilHeatmap
                  ? 'bg-amber-950 text-amber-300 border border-amber-500/60 shadow-sm shadow-amber-950/50'
                  : 'bg-slate-900/90 text-slate-300 hover:text-white border border-slate-700 hover:border-slate-600'
              }`}
              title="Toggle TDR IoT Soil Moisture Saturation Heatmap Overlay"
            >
              <Droplets className={`w-3.5 h-3.5 ${showSoilHeatmap ? 'text-amber-400' : 'text-slate-400'}`} />
              <span>Soil Heatmap</span>
              <span className={`text-[9px] px-1 py-0.2 rounded font-mono uppercase ${
                showSoilHeatmap ? 'bg-amber-500/20 text-amber-200' : 'bg-slate-800 text-slate-400'
              }`}>
                {showSoilHeatmap ? 'ON' : 'OFF'}
              </span>
            </button>
          )}

          {/* Rainfall Intensity Point-Data Layer Toggle */}
          {viewMode === '2D_MAP' && (
            <button
              id="btn-toggle-rainfall-points"
              onClick={() => setShowRainfallPoints(!showRainfallPoints)}
              className={`px-2.5 py-1 text-[11px] rounded-lg flex items-center gap-1.5 font-bold transition-all ${
                showRainfallPoints
                  ? 'bg-sky-950 text-sky-300 border border-sky-500/60 shadow-sm shadow-sky-950/50'
                  : 'bg-slate-900/90 text-slate-300 hover:text-white border border-slate-700 hover:border-slate-600'
              }`}
              title="Toggle IMD AWS Ground Rain Gauge Point-Data Layer"
            >
              <CloudRain className={`w-3.5 h-3.5 ${showRainfallPoints ? 'text-sky-400' : 'text-slate-400'}`} />
              <span>Rainfall Points</span>
              <span className={`text-[9px] px-1 py-0.2 rounded font-mono uppercase ${
                showRainfallPoints ? 'bg-sky-500/20 text-sky-200' : 'bg-slate-800 text-slate-400'
              }`}>
                {showRainfallPoints ? 'ON' : 'OFF'}
              </span>
            </button>
          )}

          {viewMode === '2D_MAP' && <div className="w-[1px] h-4 bg-slate-800 hidden sm:block" />}

          {viewMode === '2D_MAP' && (
            <>
              <button
                id="btn-toggle-blocked-routes"
                onClick={() => setShowBlockedRoutes(!showBlockedRoutes)}
                className={`px-2 py-1 text-[11px] rounded flex items-center gap-1 font-bold transition-all ${
                  showBlockedRoutes ? 'bg-rose-950 text-rose-300 border border-rose-700/60 shadow-sm' : 'text-slate-400 hover:text-white'
                }`}
                title="Toggle Inundated Blocked Roads Due to Flash Floods"
              >
                <span>⛔</span>
                <span>Blocked</span>
                <span className="text-[9px] font-mono px-1 py-0.2 rounded bg-rose-900/60 text-rose-200">
                  {showBlockedRoutes ? 'ON' : 'OFF'}
                </span>
              </button>

              <button
                id="btn-toggle-rescue-units"
                onClick={() => setShowRescueUnits(!showRescueUnits)}
                className={`px-2 py-1 text-[11px] rounded flex items-center gap-1 font-bold transition-all ${
                  showRescueUnits ? 'bg-sky-950 text-sky-300 border border-sky-700/60 shadow-sm' : 'text-slate-400 hover:text-white'
                }`}
                title="Toggle Nearest Allocated Rescue Teams & Transit Routes"
              >
                <span>🚨</span>
                <span>Rescue SAR</span>
                <span className="text-[9px] font-mono px-1 py-0.2 rounded bg-sky-900/60 text-sky-200">
                  {showRescueUnits ? 'ON' : 'OFF'}
                </span>
              </button>

              <button
                onClick={() => setShowEvacRoutes(!showEvacRoutes)}
                className={`px-2 py-1 text-[11px] rounded flex items-center gap-1 font-medium transition-all ${
                  showEvacRoutes ? 'bg-emerald-950 text-emerald-300 border border-emerald-700/50' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Navigation className="w-3 h-3 text-emerald-400" />
                Routes
              </button>
              <button
                onClick={() => setShowShelters(!showShelters)}
                className={`px-2 py-1 text-[11px] rounded flex items-center gap-1 font-medium transition-all ${
                  showShelters ? 'bg-blue-950 text-blue-300 border border-blue-700/50' : 'text-slate-400 hover:text-white'
                }`}
              >
                <ShieldCheck className="w-3 h-3 text-blue-400" />
                Shelters
              </button>
              <button
                onClick={() => setShowIoTNodes(!showIoTNodes)}
                className={`px-2 py-1 text-[11px] rounded flex items-center gap-1 font-medium transition-all ${
                  showIoTNodes ? 'bg-indigo-950 text-indigo-300 border border-indigo-700/50' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Radio className="w-3 h-3 text-indigo-400" />
                Sensors
              </button>
            </>
          )}
        </div>

      </div>

      {/* Floating 3D Isometric View & Pitch / Bearing Terrain Elevation Controller (Draggable) */}
      {showIsometricHud && (
        <div className="absolute top-20 right-4 z-[1020] animate-in fade-in slide-in-from-right-3 pointer-events-none">
          <IsometricViewController
            ward={selectedWard}
            telemetry={telemetries[selectedWard.id]}
            ffriResult={ffriResults[selectedWard.id]}
            settings={isometricSettings}
            onUpdateSettings={(newSettings) => setIsometricSettings((prev) => ({ ...prev, ...newSettings }))}
            viewMode={viewMode}
            onToggleViewMode={(mode) => setViewMode(mode)}
          />
        </div>
      )}

      {/* Satellite Cloud Coverage Status Badge & Opacity Slider */}
      {viewMode === '2D_MAP' && showSatelliteOverlay && (
        <div className={`absolute ${showIsometricHud ? 'top-[440px]' : 'top-16'} right-3 z-[1000] bg-slate-950/90 backdrop-blur-md p-2.5 rounded-xl border border-cyan-900/60 shadow-xl pointer-events-auto text-xs space-y-2 max-w-xs animate-in fade-in slide-in-from-top-2`}>
          <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-1.5">
            <div className="flex items-center gap-1.5 font-bold text-cyan-300 text-[11px]">
              <Cloud className="w-3.5 h-3.5 text-cyan-400 animate-pulse" />
              <span>INSAT-3DR Multispectral IR</span>
            </div>
            <span className="text-[10px] font-mono text-cyan-400/80 bg-cyan-950/80 px-1.5 py-0.5 rounded border border-cyan-800/40">
              {satelliteTimestamp ? `Sync: ${satelliteTimestamp}` : 'Live'}
            </span>
          </div>

          <div className="flex items-center justify-between text-[11px] text-slate-300">
            <span className="text-slate-400 text-[10px]">Cloud Density Opacity:</span>
            <span className="font-mono text-cyan-300 font-bold">{Math.round(cloudCoverageOpacity * 100)}%</span>
          </div>
          <input
            type="range"
            min="0.1"
            max="0.95"
            step="0.05"
            value={cloudCoverageOpacity}
            onChange={(e) => setCloudCoverageOpacity(parseFloat(e.target.value))}
            className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-cyan-400"
          />

          <div className="grid grid-cols-3 gap-1 text-[9px] pt-1 text-center font-mono">
            <span className="bg-sky-500/20 text-sky-300 border border-sky-500/30 rounded py-0.5">Low Mist</span>
            <span className="bg-amber-500/20 text-amber-300 border border-amber-500/30 rounded py-0.5">Cumulus</span>
            <span className="bg-rose-500/20 text-rose-300 border border-rose-500/30 rounded py-0.5 font-bold">Cloudburst</span>
          </div>
        </div>
      )}

      {/* Soil Moisture Heatmap Status Badge & Opacity Slider */}
      {viewMode === '2D_MAP' && showSoilHeatmap && (
        <div className={`absolute ${showIsometricHud ? (showSatelliteOverlay ? 'top-[580px]' : 'top-[440px]') : (showSatelliteOverlay ? 'top-56' : 'top-16')} right-3 z-[1000] bg-slate-950/90 backdrop-blur-md p-2.5 rounded-xl border border-amber-900/60 shadow-xl pointer-events-auto text-xs space-y-2 max-w-xs animate-in fade-in slide-in-from-top-2`}>
          <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-1.5">
            <div className="flex items-center gap-1.5 font-bold text-amber-300 text-[11px]">
              <Droplets className="w-3.5 h-3.5 text-amber-400 animate-pulse" />
              <span>TDR Soil Moisture Saturation</span>
            </div>
            <span className="text-[10px] font-mono text-amber-400/80 bg-amber-950/80 px-1.5 py-0.5 rounded border border-amber-800/40">
              VWC Model
            </span>
          </div>

          <div className="flex items-center justify-between text-[11px] text-slate-300">
            <span className="text-slate-400 text-[10px]">Heatmap Opacity:</span>
            <span className="font-mono text-amber-300 font-bold">{Math.round(soilHeatmapOpacity * 100)}%</span>
          </div>
          <input
            type="range"
            min="0.1"
            max="0.95"
            step="0.05"
            value={soilHeatmapOpacity}
            onChange={(e) => setSoilHeatmapOpacity(parseFloat(e.target.value))}
            className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-amber-400"
          />

          <div className="grid grid-cols-3 gap-1 text-[9px] pt-1 text-center font-mono">
            <span className="bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 rounded py-0.5">&lt;50% Dry</span>
            <span className="bg-amber-500/20 text-amber-300 border border-amber-500/30 rounded py-0.5">50-80% Moist</span>
            <span className="bg-rose-500/20 text-rose-300 border border-rose-500/30 rounded py-0.5 font-bold">&gt;85% Saturated</span>
          </div>
        </div>
      )}

      {/* 2D Leaflet Map View Container with 3D Isometric Pitch and Bearing Transform */}
      <div className={`w-full h-full z-0 bg-slate-950 overflow-hidden relative ${viewMode === '2D_MAP' ? 'block' : 'hidden'}`}>
        <div 
          id="tactical-leaflet-map"
          ref={mapContainerRef} 
          style={{
            transform: isometricSettings.isIsometricEnabled && isometricSettings.pitch > 0 && viewMode === '2D_MAP'
              ? `perspective(1000px) rotateX(${isometricSettings.pitch}deg) rotateZ(${isometricSettings.bearing}deg) scale(1.06)`
              : 'none',
            transformOrigin: 'center 60%',
            transition: 'transform 0.25s cubic-bezier(0.16, 1, 0.3, 1)',
          }}
          className="w-full h-full bg-slate-950" 
        />

        {/* 3D Isometric Elevation Contours & Horizon Lighting Overlay when Isometric Active on 2D */}
        {viewMode === '2D_MAP' && isometricSettings.isIsometricEnabled && isometricSettings.pitch > 0 && (
          <div className="absolute inset-0 pointer-events-none z-10 bg-gradient-to-t from-slate-950/70 via-transparent to-indigo-950/20 border-t border-indigo-500/20 shadow-inner">
            {/* Horizon Status Indicator */}
            <div className="absolute bottom-4 right-4 bg-slate-950/80 backdrop-blur-md px-2.5 py-1 rounded-lg border border-indigo-500/30 text-[10px] font-mono text-indigo-300 flex items-center gap-2">
              <Box className="w-3.5 h-3.5 text-indigo-400" />
              <span>3D ISOMETRIC MATRIX: Pitch {isometricSettings.pitch}° • Bearing {isometricSettings.bearing}°</span>
            </div>
          </div>
        )}
      </div>

      {/* 3D Himalayan Terrain Mesh DEM Viewer Container */}
      {viewMode === '3D_TERRAIN' && (
        <div className="w-full h-full z-0 relative">
          <Terrain3DViewer
            ward={selectedWard}
            telemetry={telemetries[selectedWard.id]}
            ffriResult={ffriResults[selectedWard.id]}
            settings={isometricSettings}
            onUpdateSettings={(newSettings) => setIsometricSettings((prev) => ({ ...prev, ...newSettings }))}
          />
        </div>
      )}

      {/* Cloudburst Simulator Hero Button (Requested in Prompt) */}
      <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-[1000] pointer-events-auto">
        <button
          id="btn-simulate-cloudburst-cta"
          onClick={onSimulateCloudburst}
          className="group relative px-6 py-3 rounded-2xl bg-gradient-to-r from-rose-600 via-red-600 to-amber-600 text-white font-extrabold text-sm shadow-2xl shadow-rose-900/80 hover:shadow-rose-600/60 hover:scale-105 active:scale-95 transition-all flex items-center gap-3 border border-rose-400/40 ring-4 ring-rose-950/60"
        >
          <div className="w-8 h-8 rounded-xl bg-slate-950/60 flex items-center justify-center">
            <CloudLightning className="w-5 h-5 text-amber-300 animate-bounce" />
          </div>
          <div className="text-left">
            <div className="flex items-center gap-1.5 leading-none">
              <span>⚡ DEMO: SIMULATE CLOUDBURST</span>
              <span className="text-[9px] px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 font-mono uppercase tracking-widest font-black">
                JUDGE TRIGGER
              </span>
            </div>
            <span className="text-[11px] text-rose-200 font-normal mt-0.5 block">
              Spike IMD rain to 118mm/h, soil to 92% & trigger CAP early warning
            </span>
          </div>
        </button>
      </div>

      {/* Map Legend Overlay for 2D GIS */}
      {viewMode === '2D_MAP' && (
        <div className="absolute bottom-4 left-4 z-[1000] bg-slate-950/90 backdrop-blur-md p-2.5 rounded-xl border border-slate-800 shadow-xl text-xs space-y-1.5 pointer-events-auto hidden md:block max-w-xs">
          <div className="font-bold text-[11px] text-slate-300 uppercase tracking-wider">Tactical GIS Layers</div>
          <div className="flex items-center gap-2 text-[11px]">
            <span className="w-3 h-3 rounded bg-emerald-500/80 border border-emerald-400" />
            <span className="text-slate-300">Low Threat (FFRI &lt; 40)</span>
          </div>
          <div className="flex items-center gap-2 text-[11px]">
            <span className="w-3 h-3 rounded bg-amber-500/80 border border-amber-400" />
            <span className="text-slate-300">Moderate Threat (40 - 70)</span>
          </div>
          <div className="flex items-center gap-2 text-[11px]">
            <span className="w-3 h-3 rounded bg-rose-500/80 border border-rose-400 animate-pulse" />
            <span className="text-rose-300 font-semibold">Critical Evacuation (&gt; 70)</span>
          </div>

          {showRainfallPoints && (
            <div className="flex items-center gap-2 text-[10px] text-sky-300 pt-0.5">
              <span className="px-1 py-0.2 rounded bg-sky-950 border border-sky-500 text-[9px] font-mono font-bold">⛈️ mm/h</span>
              <span>IMD AWS Ground Rain Gauge</span>
            </div>
          )}

          {showSoilHeatmap && (
            <div className="flex items-center gap-2 text-[10px] text-amber-300 pt-0.5">
              <span className="w-3 h-2 rounded bg-gradient-to-r from-emerald-400 via-amber-400 to-rose-500" />
              <span>TDR Soil Saturation VWC</span>
            </div>
          )}

          <div className="pt-1.5 border-t border-slate-800 space-y-1">
            <div className="flex items-center gap-2 text-[10px] text-emerald-300">
              <span className="w-3.5 h-1 rounded bg-emerald-400 shadow-sm shadow-emerald-400" />
              <span>Safe Evacuation Corridor (High-Ground)</span>
            </div>
            <div className="flex items-center gap-2 text-[10px] text-rose-300">
              <span className="w-3.5 h-1 rounded bg-rose-500 border border-rose-300 shadow-sm shadow-rose-500" />
              <span>⛔ Blocked Flood Route (Submerged)</span>
            </div>
            <div className="flex items-center gap-2 text-[10px] text-sky-300">
              <span className="px-1 rounded bg-sky-950 border border-sky-400 text-[8px] font-bold">🚨 SAR</span>
              <span>Allocated Nearest Rescue Unit</span>
            </div>
            <div className="flex items-center gap-2 text-[10px] text-amber-300">
              <span className="w-3.5 h-0.5 border-t-2 border-dashed border-amber-400" />
              <span>Advisory Route (Standby Waypoints)</span>
            </div>
          </div>
        </div>
      )}

      {/* Floating Rescue Call Modal (Triggered via Map Marker Popup or Ward Action) */}
      {selectedRescueUnitForCall && (
        <RescueCallModal
          isOpen={!!selectedRescueUnitForCall}
          onClose={() => setSelectedRescueUnitForCall(null)}
          rescueUnit={selectedRescueUnitForCall}
          ward={selectedWard}
          threatLevel={ffriResults[selectedWard.id]?.threatLevel || 'MODERATE'}
          ffriScore={currentFFRI}
        />
      )}

    </main>
  );
};

