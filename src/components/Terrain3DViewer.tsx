import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { 
  Maximize2, 
  Minimize2, 
  RotateCcw, 
  Layers, 
  CloudRain, 
  Mountain, 
  Activity, 
  Compass, 
  ShieldAlert,
  ZoomIn,
  ZoomOut,
  Eye
} from 'lucide-react';
import { WardGeoData, WardTelemetry, FFRICalculationResult } from '../types';
import { IsometricSettings } from './IsometricViewController';

interface Terrain3DViewerProps {
  ward: WardGeoData;
  telemetry: WardTelemetry;
  ffriResult: FFRICalculationResult;
  settings?: IsometricSettings;
  onUpdateSettings?: (newSettings: Partial<IsometricSettings>) => void;
}

export const Terrain3DViewer: React.FC<Terrain3DViewerProps> = ({
  ward,
  telemetry,
  ffriResult,
  settings,
  onUpdateSettings,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const animationFrameIdRef = useRef<number | null>(null);
  const terrainMeshRef = useRef<THREE.Mesh | null>(null);
  const wireframeMeshRef = useRef<THREE.Mesh | null>(null);
  const rainSystemRef = useRef<THREE.Points | null>(null);
  const waterMeshRef = useRef<THREE.Mesh | null>(null);
  const beaconMeshRef = useRef<THREE.Mesh | null>(null);
  const sensorBeamsGroupRef = useRef<THREE.Group | null>(null);
  const evacPathLineRef = useRef<THREE.Line | null>(null);

  // Fallback / local states when not provided by parent
  const [localVerticalExaggeration, setLocalVerticalExaggeration] = useState<number>(1.6);
  const [localShowWireframe, setLocalShowWireframe] = useState<boolean>(false);
  const [showRainParticles, setShowRainParticles] = useState<boolean>(true);
  const [isRotating, setIsRotating] = useState<boolean>(false);
  const [cameraView, setCameraView] = useState<'ISOMETRIC' | 'TOP_DOWN' | 'VALLEY_GORGE' | 'RIDGE_SHELTER'>('ISOMETRIC');

  const verticalExaggeration = settings?.verticalExaggeration ?? localVerticalExaggeration;
  const showWireframe = settings?.showContourLines ?? localShowWireframe;
  const slopeAnalysisMode = settings?.slopeAnalysisMode ?? 'SLOPE_HEATMAP';
  const showRiskHeatmap = slopeAnalysisMode === 'SLOPE_HEATMAP';

  const setVerticalExaggeration = (val: number) => {
    setLocalVerticalExaggeration(val);
    onUpdateSettings?.({ verticalExaggeration: val });
  };

  const setShowWireframe = (val: boolean) => {
    setLocalShowWireframe(val);
    onUpdateSettings?.({ showContourLines: val });
  };

  const setShowRiskHeatmap = (val: boolean) => {
    onUpdateSettings?.({ slopeAnalysisMode: val ? 'SLOPE_HEATMAP' : 'NONE' });
  };

  // Drag controls state
  const isDraggingRef = useRef<boolean>(false);
  const prevMousePosRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const sphericalRef = useRef<{ radius: number; theta: number; phi: number }>({
    radius: 75,
    theta: ((settings?.bearing ?? 45) * Math.PI) / 180,
    phi: Math.max(0.1, Math.min(Math.PI / 2.05, ((90 - (settings?.pitch ?? 45)) * Math.PI) / 180)),
  });

  const { ffriScore, threatLevel } = ffriResult;

  // React to external settings pitch & bearing changes
  useEffect(() => {
    if (settings) {
      const targetPhi = Math.max(0.08, Math.min(Math.PI / 2.05, ((90 - settings.pitch) * Math.PI) / 180));
      const targetTheta = (settings.bearing * Math.PI) / 180;
      sphericalRef.current.phi = targetPhi;
      sphericalRef.current.theta = targetTheta;
      updateCameraPosition();
    }
  }, [settings?.pitch, settings?.bearing]);

  // Initialize Three.js WebGL Scene
  useEffect(() => {
    if (!containerRef.current) return;

    const width = containerRef.current.clientWidth;
    const height = containerRef.current.clientHeight;

    // 1. Scene
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x070b14);
    scene.fog = new THREE.FogExp2(0x070b14, 0.008);
    sceneRef.current = scene;

    // 2. Camera
    const camera = new THREE.PerspectiveCamera(45, width / height, 0.5, 1000);
    cameraRef.current = camera;
    updateCameraPosition();

    // 3. Renderer
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    rendererRef.current = renderer;

    containerRef.current.innerHTML = '';
    containerRef.current.appendChild(renderer.domElement);

    // 4. Lighting
    const ambientLight = new THREE.AmbientLight(0xdde8ff, 0.7);
    scene.add(ambientLight);

    const dirLight = new THREE.DirectionalLight(0xfff5e6, 1.8);
    dirLight.position.set(40, 70, 30);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.width = 1024;
    dirLight.shadow.mapSize.height = 1024;
    scene.add(dirLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.8);
    rimLight.position.set(-50, 40, -40);
    scene.add(rimLight);

    // 5. Build Terrain and Features
    buildTerrain(scene);

    // 6. Animation Loop
    let clock = new THREE.Clock();

    const animate = () => {
      animationFrameIdRef.current = requestAnimationFrame(animate);
      const elapsedTime = clock.getElapsedTime();

      // Auto rotation if enabled
      if (isRotating && !isDraggingRef.current) {
        sphericalRef.current.theta += 0.0025;
        updateCameraPosition();
      }

      // Animate Water ripples
      if (waterMeshRef.current) {
        const geom = waterMeshRef.current.geometry as THREE.PlaneGeometry;
        const pos = geom.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          const u = pos.getX(i);
          const v = pos.getY(i);
          pos.setZ(i, Math.sin(u * 0.3 + elapsedTime * 2.5) * 0.25 + Math.cos(v * 0.4 + elapsedTime * 2.0) * 0.2);
        }
        pos.needsUpdate = true;
      }

      // Animate Shelter Beacon Pulse
      if (beaconMeshRef.current) {
        const scale = 1.0 + Math.sin(elapsedTime * 4.0) * 0.15;
        beaconMeshRef.current.scale.set(scale, scale, scale);
      }

      // Animate Sensor Beams
      if (sensorBeamsGroupRef.current) {
        sensorBeamsGroupRef.current.children.forEach((child, index) => {
          if (child instanceof THREE.Mesh) {
            child.material.opacity = 0.4 + Math.sin(elapsedTime * 3.0 + index) * 0.3;
          }
        });
      }

      // Animate Rain Particles
      if (rainSystemRef.current && showRainParticles) {
        const rainGeom = rainSystemRef.current.geometry as THREE.BufferGeometry;
        const positions = rainGeom.attributes.position.array as Float32Array;
        const rainSpeed = Math.max(0.5, (telemetry.rainfallIntensityMmHr / 20) * 1.5);
        for (let i = 1; i < positions.length; i += 3) {
          positions[i] -= rainSpeed;
          if (positions[i] < -5) {
            positions[i] = 50 + Math.random() * 20;
          }
        }
        rainGeom.attributes.position.needsUpdate = true;
      }

      renderer.render(scene, camera);
    };

    animate();

    // 7. Resize Observer
    const resizeObserver = new ResizeObserver(() => {
      if (!containerRef.current || !rendererRef.current || !cameraRef.current) return;
      const newW = containerRef.current.clientWidth;
      const newH = containerRef.current.clientHeight;
      cameraRef.current.aspect = newW / newH;
      cameraRef.current.updateProjectionMatrix();
      rendererRef.current.setSize(newW, newH);
    });
    resizeObserver.observe(containerRef.current);

    return () => {
      resizeObserver.disconnect();
      if (animationFrameIdRef.current) {
        cancelAnimationFrame(animationFrameIdRef.current);
      }
      renderer.dispose();
      scene.clear();
    };
  }, [ward.id]);

  // Helper to place camera based on spherical coordinates
  const updateCameraPosition = () => {
    if (!cameraRef.current) return;
    const { radius, theta, phi } = sphericalRef.current;
    const x = radius * Math.sin(phi) * Math.sin(theta);
    const y = radius * Math.cos(phi);
    const z = radius * Math.sin(phi) * Math.cos(theta);
    cameraRef.current.position.set(x, y, z);
    cameraRef.current.lookAt(0, 4, 0);
  };

  // Build Procedural Himalayan Mountain Topography
  const buildTerrain = (scene: THREE.Scene) => {
    // Remove existing terrain if any
    if (terrainMeshRef.current) scene.remove(terrainMeshRef.current);
    if (wireframeMeshRef.current) scene.remove(wireframeMeshRef.current);
    if (waterMeshRef.current) scene.remove(waterMeshRef.current);
    if (rainSystemRef.current) scene.remove(rainSystemRef.current);
    if (beaconMeshRef.current) scene.remove(beaconMeshRef.current);
    if (sensorBeamsGroupRef.current) scene.remove(sensorBeamsGroupRef.current);
    if (evacPathLineRef.current) scene.remove(evacPathLineRef.current);

    const gridSize = 64;
    const terrainWidth = 70;
    const terrainDepth = 70;

    const terrainGeom = new THREE.PlaneGeometry(terrainWidth, terrainDepth, gridSize, gridSize);
    terrainGeom.rotateX(-Math.PI / 2);

    const pos = terrainGeom.attributes.position;
    const count = pos.count;
    const colors = new Float32Array(count * 3);

    // Height generation factors
    const slopeMultiplier = (ward.slopeDegrees / 45) * 12 * verticalExaggeration;
    const baseElevFactor = (ward.elevationMeters / 2500) * 6;

    for (let i = 0; i < count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);

      // Procedural mountain ridge + river gorge equation
      const distFromRiver = Math.abs(x - Math.sin(z * 0.08) * 6);
      const mainRidge = Math.sin((x + 20) * 0.06) * Math.cos((z + 10) * 0.07) * slopeMultiplier;
      const subRidge = Math.sin(x * 0.15) * Math.cos(z * 0.12) * (slopeMultiplier * 0.35);
      const canyonValley = Math.max(0, (1 - Math.exp(-distFromRiver * 0.12))) * slopeMultiplier;

      let y = mainRidge + subRidge + canyonValley + baseElevFactor;

      // Steep slope for high gradient wards
      if (x > 5) {
        y += (x - 5) * (ward.slopeDegrees / 90) * 0.8 * verticalExaggeration;
      }

      pos.setY(i, y);

      // Color mapping based on selected slopeAnalysisMode
      let r = 0.2, g = 0.4, b = 0.25;

      if (slopeAnalysisMode === 'SLOPE_HEATMAP') {
        if (ffriScore >= 70 && distFromRiver < 18 && y < 14) {
          // Red critical danger zone on saturated valley slopes
          r = 0.95; g = 0.15; b = 0.2;
        } else if (ffriScore >= 50 && distFromRiver < 22) {
          // Amber alert slope zone
          r = 0.92; g = 0.65; b = 0.15;
        } else if (y > 18) {
          // Snow / Glacial Peak
          r = 0.92; g = 0.95; b = 1.0;
        } else if (y > 12) {
          // Granite / Rocky cliff face
          r = 0.55; g = 0.52; b = 0.48;
        } else if (y > 5) {
          // Alpine Pine Forest / Soil
          r = 0.22; g = 0.38; b = 0.20;
        } else {
          // Valley Silt / Riverbank
          r = 0.38; g = 0.35; b = 0.28;
        }
      } else if (slopeAnalysisMode === 'ELEVATION_TINT') {
        // Continuous Hypsometric Elevation Tint
        const normalizedH = Math.max(0, Math.min(1, y / 24));
        if (normalizedH > 0.75) {
          // High alpine snow / icy crests
          r = 0.95; g = 0.98; b = 1.0;
        } else if (normalizedH > 0.5) {
          // Upper sub-alpine rocky ridge (Purple / Indigo tint)
          r = 0.65; g = 0.45; b = 0.75;
        } else if (normalizedH > 0.3) {
          // Mid-elevation forest (Amber / Golden brown)
          r = 0.85; g = 0.60; b = 0.20;
        } else {
          // Lower valley gorge floor (Emerald / Cyan)
          r = 0.15; g = 0.65; b = 0.55;
        }
      } else {
        // Standard natural satellite relief
        if (y > 18) {
          r = 0.90; g = 0.92; b = 0.95;
        } else if (y > 10) {
          r = 0.45; g = 0.42; b = 0.38;
        } else {
          r = 0.25; g = 0.35; b = 0.22;
        }
      }

      colors[i * 3] = r;
      colors[i * 3 + 1] = g;
      colors[i * 3 + 2] = b;
    }

    terrainGeom.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    terrainGeom.computeVertexNormals();

    // Terrain Material with Vertex Colors
    const terrainMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.85,
      metalness: 0.1,
      flatShading: false,
    });

    const terrainMesh = new THREE.Mesh(terrainGeom, terrainMat);
    terrainMesh.receiveShadow = true;
    terrainMesh.castShadow = true;
    scene.add(terrainMesh);
    terrainMeshRef.current = terrainMesh;

    // Wireframe overlay
    const wireframeMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      wireframe: true,
      transparent: true,
      opacity: showWireframe ? 0.35 : 0,
    });
    const wireframeMesh = new THREE.Mesh(terrainGeom, wireframeMat);
    wireframeMesh.position.y += 0.05;
    scene.add(wireframeMesh);
    wireframeMeshRef.current = wireframeMesh;

    // 2. River Gorge Flowing Water
    const waterGeom = new THREE.PlaneGeometry(16, terrainDepth, 32, 32);
    waterGeom.rotateX(-Math.PI / 2);
    const waterLevel = 1.8 + Math.min(2.5, (telemetry.riverDischargeM3s / 200) * 1.2);

    const waterMat = new THREE.MeshStandardMaterial({
      color: ffriScore >= 70 ? 0x78350f : 0x0284c7, // Muddy flood torrent vs clear mountain blue
      roughness: 0.1,
      metalness: 0.8,
      transparent: true,
      opacity: 0.82,
    });
    const waterMesh = new THREE.Mesh(waterGeom, waterMat);
    waterMesh.position.set(0, waterLevel, 0);
    scene.add(waterMesh);
    waterMeshRef.current = waterMesh;

    // 3. High Ground Shelter 3D Beacon (Safe Haven)
    const shelterX = 22;
    const shelterZ = -14;
    const shelterY = 16 * (verticalExaggeration / 1.6);

    const shelterGroup = new THREE.Group();
    // Base platform
    const platformGeom = new THREE.CylinderGeometry(3.5, 3.5, 0.8, 16);
    const platformMat = new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.4 });
    const platform = new THREE.Mesh(platformGeom, platformMat);
    platform.position.set(shelterX, shelterY, shelterZ);
    shelterGroup.add(platform);

    // Beacon ring
    const beaconGeom = new THREE.TorusGeometry(4.5, 0.25, 12, 32);
    beaconGeom.rotateX(Math.PI / 2);
    const beaconMat = new THREE.MeshBasicMaterial({ color: 0x34d399, wireframe: true, transparent: true, opacity: 0.7 });
    const beaconRing = new THREE.Mesh(beaconGeom, beaconMat);
    beaconRing.position.set(shelterX, shelterY + 0.5, shelterZ);
    shelterGroup.add(beaconRing);
    beaconMeshRef.current = beaconRing;

    // High Ground Flag / Pillar
    const pillarGeom = new THREE.CylinderGeometry(0.3, 0.3, 5, 8);
    const pillarMat = new THREE.MeshBasicMaterial({ color: 0x10b981 });
    const pillar = new THREE.Mesh(pillarGeom, pillarMat);
    pillar.position.set(shelterX, shelterY + 2.5, shelterZ);
    shelterGroup.add(pillar);

    scene.add(shelterGroup);

    // 4. 3D Evacuation Path Line Climbing the Ridge
    const pathPoints = [
      new THREE.Vector3(2, waterLevel + 0.4, 15),
      new THREE.Vector3(7, 5 * (verticalExaggeration / 1.6), 8),
      new THREE.Vector3(14, 10 * (verticalExaggeration / 1.6), 0),
      new THREE.Vector3(18, 13 * (verticalExaggeration / 1.6), -8),
      new THREE.Vector3(shelterX, shelterY + 0.5, shelterZ),
    ];
    const pathCurve = new THREE.CatmullRomCurve3(pathPoints);
    const pathGeom = new THREE.BufferGeometry().setFromPoints(pathCurve.getPoints(50));
    const pathMat = new THREE.LineDashedMaterial({
      color: 0x38bdf8,
      linewidth: 3,
      scale: 1,
      dashSize: 1.5,
      gapSize: 0.8,
    });
    const pathLine = new THREE.Line(pathGeom, pathMat);
    pathLine.computeLineDistances();
    scene.add(pathLine);
    evacPathLineRef.current = pathLine;

    // 5. IoT Sensor Stations Group
    const sensorsGroup = new THREE.Group();
    const sensorCoords = [
      { x: 3, z: 12, y: 3.2, name: 'AWS Piezometer #1' },
      { x: 10, z: -5, y: 8.5, name: 'Inclinometer #2' },
      { x: -12, z: 6, y: 7.2, name: 'Soil Moisture #3' },
    ];

    sensorCoords.forEach((s) => {
      const actualY = s.y * (verticalExaggeration / 1.6);
      // Base marker
      const markerGeom = new THREE.SphereGeometry(0.8, 12, 12);
      const markerMat = new THREE.MeshStandardMaterial({
        color: telemetry.nodeStatus === 'ONLINE' ? 0x06b6d4 : 0xf43f5e,
        emissive: telemetry.nodeStatus === 'ONLINE' ? 0x0891b2 : 0xbe123c,
        emissiveIntensity: 0.6,
      });
      const marker = new THREE.Mesh(markerGeom, markerMat);
      marker.position.set(s.x, actualY, s.z);
      sensorsGroup.add(marker);

      // Vertical Laser Beam
      const beamGeom = new THREE.CylinderGeometry(0.08, 0.08, 18, 8);
      const beamMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.5,
      });
      const beam = new THREE.Mesh(beamGeom, beamMat);
      beam.position.set(s.x, actualY + 9, s.z);
      sensorsGroup.add(beam);
    });

    scene.add(sensorsGroup);
    sensorBeamsGroupRef.current = sensorsGroup;

    // 6. Rain Particle System
    if (showRainParticles && telemetry.rainfallIntensityMmHr > 5) {
      const rainCount = Math.min(2500, Math.floor(telemetry.rainfallIntensityMmHr * 35));
      const rainGeom = new THREE.BufferGeometry();
      const rainPositions = new Float32Array(rainCount * 3);

      for (let i = 0; i < rainCount * 3; i += 3) {
        rainPositions[i] = (Math.random() - 0.5) * 80;
        rainPositions[i + 1] = Math.random() * 60;
        rainPositions[i + 2] = (Math.random() - 0.5) * 80;
      }

      rainGeom.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
      const rainMat = new THREE.PointsMaterial({
        color: 0x93c5fd,
        size: 0.35,
        transparent: true,
        opacity: 0.6,
      });

      const rainSystem = new THREE.Points(rainGeom, rainMat);
      scene.add(rainSystem);
      rainSystemRef.current = rainSystem;
    }
  };

  // Re-build terrain when vertical exaggeration, wireframe, slopeAnalysisMode, or telemetry changes
  useEffect(() => {
    if (sceneRef.current) {
      buildTerrain(sceneRef.current);
    }
  }, [verticalExaggeration, showWireframe, slopeAnalysisMode, showRainParticles, telemetry, ffriScore]);

  // Handle Preset Camera Angles
  const setPresetView = (view: 'ISOMETRIC' | 'TOP_DOWN' | 'VALLEY_GORGE' | 'RIDGE_SHELTER') => {
    setIsRotating(false);
    setCameraView(view);

    if (view === 'ISOMETRIC') {
      sphericalRef.current = { radius: 75, theta: Math.PI / 4, phi: Math.PI / 3.2 };
      onUpdateSettings?.({ pitch: 45, bearing: 45, isIsometricEnabled: true });
    } else if (view === 'TOP_DOWN') {
      sphericalRef.current = { radius: 70, theta: 0, phi: 0.05 };
      onUpdateSettings?.({ pitch: 0, bearing: 0, isIsometricEnabled: false });
    } else if (view === 'VALLEY_GORGE') {
      sphericalRef.current = { radius: 45, theta: Math.PI * 0.95, phi: Math.PI / 2.2 };
      onUpdateSettings?.({ pitch: 50, bearing: 170, isIsometricEnabled: true });
    } else if (view === 'RIDGE_SHELTER') {
      sphericalRef.current = { radius: 50, theta: Math.PI / 1.6, phi: Math.PI / 3.5 };
      onUpdateSettings?.({ pitch: 60, bearing: 110, isIsometricEnabled: true });
    }
    updateCameraPosition();
  };

  // Mouse drag to orbit
  const handleMouseDown = (e: React.MouseEvent) => {
    isDraggingRef.current = true;
    prevMousePosRef.current = { x: e.clientX, y: e.clientY };
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDraggingRef.current) return;
    const deltaX = e.clientX - prevMousePosRef.current.x;
    const deltaY = e.clientY - prevMousePosRef.current.y;
    prevMousePosRef.current = { x: e.clientX, y: e.clientY };

    sphericalRef.current.theta -= deltaX * 0.008;
    sphericalRef.current.phi = Math.max(0.08, Math.min(Math.PI / 2.05, sphericalRef.current.phi - deltaY * 0.008));
    updateCameraPosition();

    // Calculate current Pitch and Bearing in degrees
    const currentPitch = Math.round(90 - (sphericalRef.current.phi * 180) / Math.PI);
    let currentBearing = Math.round((sphericalRef.current.theta * 180) / Math.PI) % 360;
    if (currentBearing > 180) currentBearing -= 360;
    if (currentBearing < -180) currentBearing += 360;

    onUpdateSettings?.({
      pitch: Math.max(0, Math.min(75, currentPitch)),
      bearing: currentBearing,
      isIsometricEnabled: currentPitch > 0,
    });
  };

  const handleMouseUp = () => {
    isDraggingRef.current = false;
  };

  // Mouse wheel to zoom
  const handleWheel = (e: React.WheelEvent) => {
    sphericalRef.current.radius = Math.max(25, Math.min(130, sphericalRef.current.radius + e.deltaY * 0.05));
    updateCameraPosition();
  };

  return (
    <div className="relative w-full h-full bg-slate-950 flex flex-col overflow-hidden select-none">
      {/* 3D WebGL Canvas Container */}
      <div 
        ref={containerRef} 
        className="w-full h-full cursor-grab active:cursor-grabbing relative"
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onWheel={handleWheel}
      />

      {/* Top Floating Control Bar */}
      <div className="absolute top-3 left-3 right-3 flex items-center justify-between pointer-events-none z-10 flex-wrap gap-2">
        {/* Ward & Terrain Metadata Badge */}
        <div className="bg-slate-950/85 backdrop-blur-md px-3 py-2 rounded-xl border border-slate-800 shadow-xl pointer-events-auto flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-indigo-600/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
            <Mountain className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-white leading-none">{ward.name}</span>
              <span className="text-[10px] px-1.5 py-0.2 rounded bg-indigo-500/20 text-indigo-300 font-mono font-bold">
                {ward.slopeDegrees}° SLOPE
              </span>
            </div>
            <div className="text-[10px] text-slate-400 flex items-center gap-2 mt-0.5 font-mono">
              <span>Elev: <b className="text-slate-200">{ward.elevationMeters}m</b></span>
              <span>•</span>
              <span>Basin: <b className="text-sky-300">{ward.basin}</b></span>
            </div>
          </div>
        </div>

        {/* Camera Preset Angles */}
        <div className="bg-slate-950/85 backdrop-blur-md p-1 rounded-xl border border-slate-800 shadow-xl pointer-events-auto flex items-center gap-1 text-xs">
          <button
            onClick={() => setPresetView('ISOMETRIC')}
            className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all ${
              cameraView === 'ISOMETRIC' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            Isometric 3D
          </button>
          <button
            onClick={() => setPresetView('TOP_DOWN')}
            className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all ${
              cameraView === 'TOP_DOWN' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            Top-Down 2D
          </button>
          <button
            onClick={() => setPresetView('VALLEY_GORGE')}
            className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all ${
              cameraView === 'VALLEY_GORGE' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            Gorge Flow
          </button>
          <button
            onClick={() => setPresetView('RIDGE_SHELTER')}
            className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all ${
              cameraView === 'RIDGE_SHELTER' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            Ridge Shelter
          </button>
        </div>
      </div>

      {/* Bottom Floating Tactical Toolkit */}
      <div className="absolute bottom-3 left-3 right-3 flex items-end justify-between pointer-events-none z-10 flex-wrap gap-2">
        {/* 3D Layer Toggles & Exaggeration Slider */}
        <div className="bg-slate-950/85 backdrop-blur-md p-2 rounded-xl border border-slate-800 shadow-xl pointer-events-auto flex items-center gap-3 text-xs">
          {/* Vertical Exaggeration Slider */}
          <div className="flex items-center gap-2 pr-3 border-r border-slate-800">
            <span className="text-[10px] font-mono text-slate-400 whitespace-nowrap">Relief Z:</span>
            <input
              type="range"
              min="0.8"
              max="2.8"
              step="0.2"
              value={verticalExaggeration}
              onChange={(e) => setVerticalExaggeration(parseFloat(e.target.value))}
              className="w-16 accent-indigo-500 cursor-pointer h-1.5 bg-slate-800 rounded"
              title="Adjust 3D Terrain Vertical Exaggeration"
            />
            <span className="text-[10px] font-mono text-indigo-300 w-7">{verticalExaggeration.toFixed(1)}x</span>
          </div>

          {/* Wireframe Toggle */}
          <button
            onClick={() => setShowWireframe(!showWireframe)}
            className={`px-2 py-1 rounded text-[10px] font-medium flex items-center gap-1 transition-all ${
              showWireframe ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Layers className="w-3 h-3" />
            <span>Wireframe</span>
          </button>

          {/* Rain Particles Toggle */}
          <button
            onClick={() => setShowRainParticles(!showRainParticles)}
            className={`px-2 py-1 rounded text-[10px] font-medium flex items-center gap-1 transition-all ${
              showRainParticles ? 'bg-blue-500/20 text-blue-300 border border-blue-500/40' : 'text-slate-400 hover:text-white'
            }`}
          >
            <CloudRain className="w-3 h-3" />
            <span>3D Rain</span>
          </button>

          {/* Risk Heatmap Toggle */}
          <button
            onClick={() => setShowRiskHeatmap(!showRiskHeatmap)}
            className={`px-2 py-1 rounded text-[10px] font-medium flex items-center gap-1 transition-all ${
              showRiskHeatmap ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40' : 'text-slate-400 hover:text-white'
            }`}
          >
            <ShieldAlert className="w-3 h-3" />
            <span>Slope Hazard Heat</span>
          </button>

          {/* Auto Rotate Toggle */}
          <button
            onClick={() => setIsRotating(!isRotating)}
            className={`px-2 py-1 rounded text-[10px] font-medium flex items-center gap-1 transition-all ${
              isRotating ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40' : 'text-slate-400 hover:text-white'
            }`}
          >
            <RotateCcw className={`w-3 h-3 ${isRotating ? 'animate-spin' : ''}`} />
            <span>{isRotating ? 'Orbiting' : 'Paused'}</span>
          </button>
        </div>

        {/* 3D Legend & Shelter Guidance */}
        <div className="bg-slate-950/85 backdrop-blur-md px-3 py-2 rounded-xl border border-slate-800 shadow-xl pointer-events-auto flex items-center gap-4 text-[10px] font-mono">
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 shadow-sm shadow-emerald-400/50 animate-pulse" />
            <span className="text-slate-300">Shelter ({ward.primaryShelter.elevationM}m)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-0.5 bg-sky-400" />
            <span className="text-slate-300">Evacuation Ridge Line</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded bg-amber-500/80" />
            <span className="text-slate-300">Saturated Colluvium</span>
          </div>
        </div>
      </div>
    </div>
  );
};
