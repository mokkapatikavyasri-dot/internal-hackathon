import React from 'react';
import { 
  X, 
  Layers, 
  Database, 
  Code2, 
  HelpCircle, 
  CheckCircle2, 
  Cpu, 
  Radio, 
  ShieldAlert, 
  Zap, 
  Server,
  ArrowRight,
  ExternalLink,
  Award
} from 'lucide-react';

interface JudgePitchModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const JudgePitchModal: React.FC<JudgePitchModalProps> = ({ isOpen, onClose }) => {
  const [activeTab, setActiveTab] = React.useState<'ARCHITECTURE' | 'DATABASE_ERD' | 'API_DOCS' | 'DEFENSE_QA'>('ARCHITECTURE');

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[2000] bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-5xl h-[85vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Modal Header */}
        <div className="p-4 border-b border-slate-800 flex items-center justify-between bg-slate-950">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-blue-600/20 border border-blue-500/40 flex items-center justify-center">
              <Award className="w-5 h-5 text-blue-400" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-extrabold text-white">
                  SIH 2026 Problem Statement 26192 • Judge Pitch & Technical Blueprint
                </h2>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                  NDRF / MHA Defense Deck
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Flash Flood Prediction System for Hilly Regions using Multi-Source Geospatial & IoT Architecture
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-800 text-slate-400 hover:text-white hover:bg-slate-700 transition-all"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex items-center gap-2 px-4 py-2 border-b border-slate-800 bg-slate-950/60 overflow-x-auto text-xs font-bold">
          <button
            onClick={() => setActiveTab('ARCHITECTURE')}
            className={`px-3 py-1.5 rounded-lg flex items-center gap-2 transition-all ${
              activeTab === 'ARCHITECTURE' ? 'bg-blue-600 text-white shadow' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Layers className="w-4 h-4" /> System Flowchart
          </button>
          <button
            onClick={() => setActiveTab('DATABASE_ERD')}
            className={`px-3 py-1.5 rounded-lg flex items-center gap-2 transition-all ${
              activeTab === 'DATABASE_ERD' ? 'bg-blue-600 text-white shadow' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Database className="w-4 h-4" /> PostGIS Database ERD
          </button>
          <button
            onClick={() => setActiveTab('API_DOCS')}
            className={`px-3 py-1.5 rounded-lg flex items-center gap-2 transition-all ${
              activeTab === 'API_DOCS' ? 'bg-blue-600 text-white shadow' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Code2 className="w-4 h-4" /> REST APIs & Microservices
          </button>
          <button
            onClick={() => setActiveTab('DEFENSE_QA')}
            className={`px-3 py-1.5 rounded-lg flex items-center gap-2 transition-all ${
              activeTab === 'DEFENSE_QA' ? 'bg-rose-600 text-white shadow' : 'text-slate-400 hover:text-white'
            }`}
          >
            <HelpCircle className="w-4 h-4" /> Judge Q&A & Defense Cheat-Sheet
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6 text-slate-200">
          {/* TAB 1: System Flowchart Architecture */}
          {activeTab === 'ARCHITECTURE' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                {/* Stage 1 */}
                <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
                  <div className="text-xs font-mono font-bold text-sky-400 uppercase">1. Multi-Source Ingestion</div>
                  <h4 className="font-bold text-sm text-white">Telemetry Sources</h4>
                  <ul className="text-xs text-slate-300 space-y-1">
                    <li>• IMD AWS Gridded Radar (INSAT-3D)</li>
                    <li>• IoT Soil Capacitive Probes (TDR)</li>
                    <li>• SRTM 30m DEM Slopes</li>
                    <li>• Piezometer Pore Pressure</li>
                  </ul>
                </div>

                {/* Stage 2 */}
                <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
                  <div className="text-xs font-mono font-bold text-indigo-400 uppercase">2. Fault-Tolerant Heuristic</div>
                  <h4 className="font-bold text-sm text-white">Edge & Decay Engine</h4>
                  <ul className="text-xs text-slate-300 space-y-1">
                    <li>• LoRaWAN Mesh (868 MHz)</li>
                    <li>• Antecedent Precipitation (API) Decay for offline sensors</li>
                    <li>• Outlier filtering & kalman smoothing</li>
                  </ul>
                </div>

                {/* Stage 3 */}
                <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
                  <div className="text-xs font-mono font-bold text-amber-400 uppercase">3. Mathematical Core</div>
                  <h4 className="font-bold text-sm text-white">FFRI Computation</h4>
                  <div className="text-[11px] font-mono bg-slate-900 p-2 rounded text-amber-300">
                    FFRI = 0.45(Rain) + 0.35(Soil) + 0.20(Slope)
                  </div>
                  <p className="text-xs text-slate-400">
                    Calculates kinematic runoff velocity & evacuation lead time.
                  </p>
                </div>

                {/* Stage 4 */}
                <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
                  <div className="text-xs font-mono font-bold text-rose-400 uppercase">4. Actionable Alerts</div>
                  <h4 className="font-bold text-sm text-white">CAP & Evac Dispatch</h4>
                  <ul className="text-xs text-slate-300 space-y-1">
                    <li>• C-DAC Cell Broadcast (SMS)</li>
                    <li>• Automated WhatsApp Bot for Pradhans</li>
                    <li>• Safe Elevation Routing GIS</li>
                    <li>• NDRF 8th Bn Quick Reaction QRT</li>
                  </ul>
                </div>
              </div>

              {/* Technical Workflow Narrative */}
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
                <h3 className="font-bold text-sm text-white flex items-center gap-2">
                  <Cpu className="w-4 h-4 text-blue-400" />
                  Key Innovation for SIH 2026: Hyper-Local Disaggregation & Offline Survivability
                </h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Traditional flood forecasting provides district-level broad warnings with 6-12h latencies. In hilly terrain (e.g. Chamoli, Mandi), cloudbursts travel across 2 km valleys within 15 minutes. Our system disaggregates meteorological grids into micro-watersheds using 30m Digital Elevation Models (DEM) and dynamically adjusts evacuation lead time in real time.
                </p>
              </div>
            </div>
          )}

          {/* TAB 2: Database ERD Schema */}
          {activeTab === 'DATABASE_ERD' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
                <h3 className="font-bold text-sm text-white flex items-center gap-2">
                  <Database className="w-4 h-4 text-emerald-400" />
                  PostGIS + TimescaleDB Relational Spatial Schema
                </h3>
                <div className="font-mono text-xs bg-slate-900 p-4 rounded-lg text-slate-300 overflow-x-auto space-y-4">
                  <div>
                    <span className="text-emerald-400 font-bold">-- 1. Ward Geofence Boundaries (PostGIS)</span>
                    <pre className="text-slate-400 mt-1">
{`CREATE TABLE wards_spatial (
  ward_id VARCHAR(32) PRIMARY KEY,
  name VARCHAR(128) NOT NULL,
  district VARCHAR(64) NOT NULL,
  state VARCHAR(64) NOT NULL,
  basin_id VARCHAR(64),
  elevation_msl INT NOT NULL,
  critical_slope_deg FLOAT NOT NULL,
  geom GEOMETRY(Polygon, 4326),
  primary_shelter_geom GEOMETRY(Point, 4326),
  evac_route_geom GEOMETRY(LineString, 4326)
);`}
                    </pre>
                  </div>

                  <div>
                    <span className="text-blue-400 font-bold">-- 2. Real-Time Telemetry Hypertable (TimescaleDB)</span>
                    <pre className="text-slate-400 mt-1">
{`CREATE TABLE iot_telemetry (
  time TIMESTAMPTZ NOT NULL,
  ward_id VARCHAR(32) REFERENCES wards_spatial(ward_id),
  rainfall_intensity_mmhr FLOAT NOT NULL,
  soil_saturation_pct FLOAT NOT NULL,
  pore_water_pressure_kpa FLOAT,
  node_status VARCHAR(16) DEFAULT 'ONLINE',
  is_heuristic_fallback BOOLEAN DEFAULT FALSE
);
SELECT create_hypertable('iot_telemetry', 'time');`}
                    </pre>
                  </div>

                  <div>
                    <span className="text-rose-400 font-bold">-- 3. CAP Early Warning Dispatch Log</span>
                    <pre className="text-slate-400 mt-1">
{`CREATE TABLE cap_dispatches (
  alert_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  ward_id VARCHAR(32),
  ffri_score FLOAT NOT NULL,
  threat_level VARCHAR(16) NOT NULL,
  lead_time_min INT NOT NULL,
  recipients_count INT NOT NULL,
  channel VARCHAR(32),
  cap_xml_payload TEXT
);`}
                    </pre>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: API Documentation */}
          {activeTab === 'API_DOCS' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-4">
                <h3 className="font-bold text-sm text-white flex items-center gap-2">
                  <Code2 className="w-4 h-4 text-indigo-400" />
                  Production REST Endpoints Specification
                </h3>

                {/* Endpoint 1 */}
                <div className="p-3 rounded-lg bg-slate-900 border border-slate-800 space-y-2">
                  <div className="flex items-center gap-2 text-xs font-mono">
                    <span className="px-2 py-0.5 rounded bg-emerald-600 text-white font-bold">POST</span>
                    <span className="text-slate-200 font-bold">/api/v1/predict/ffri</span>
                  </div>
                  <p className="text-xs text-slate-400">Compute live FFRI index and evacuation lead time for a given ward telemetry payload.</p>
                  <pre className="p-2 rounded bg-slate-950 text-[11px] font-mono text-slate-300">
{`// Request Payload
{
  "ward_id": "WARD-UK-CHAM-04",
  "rainfall_intensity_mmhr": 118.0,
  "soil_saturation_pct": 92.0,
  "slope_angle_deg": 38.0
}

// Response
{
  "ffri_score": 88.5,
  "threat_level": "CRITICAL",
  "lead_time_minutes": 14,
  "is_evacuation_mandated": true,
  "recommended_shelter": "High Ground Community Center & Army Helipad"
}`}
                  </pre>
                </div>

                {/* Endpoint 2 */}
                <div className="p-3 rounded-lg bg-slate-900 border border-slate-800 space-y-2">
                  <div className="flex items-center gap-2 text-xs font-mono">
                    <span className="px-2 py-0.5 rounded bg-blue-600 text-white font-bold">POST</span>
                    <span className="text-slate-200 font-bold">/api/v1/alerts/broadcast</span>
                  </div>
                  <p className="text-xs text-slate-400">Trigger multi-lingual Common Alerting Protocol (CAP) Cell Broadcast and SMS to resident devices.</p>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: Judge Q&A Defense */}
          {activeTab === 'DEFENSE_QA' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-slate-950 border border-rose-900/40 space-y-4">
                <h3 className="font-bold text-sm text-white flex items-center gap-2">
                  <HelpCircle className="w-4 h-4 text-rose-400" />
                  Top 4 Tough Judge Questions & Winning Defense Strategies
                </h3>

                {/* Q1 */}
                <div className="p-3 rounded-lg bg-slate-900 border border-slate-800 space-y-1.5">
                  <div className="text-xs font-bold text-amber-300">
                    Q1: "In a real cloudburst, cellular towers and power grids fail first. How does your system stay alive?"
                  </div>
                  <div className="text-xs text-slate-300 leading-relaxed">
                    <b className="text-emerald-400">Winning Answer:</b> "Our IoT sensing nodes operate on solar LiFePO4 batteries with edge LoRaWAN 868MHz mesh networking (range 15km) to communicate with high-ridge ITBP/Army relay towers. In the extreme event of total sensor destruction, our server's Antecedent Precipitation Index (API) heuristic immediately takes over using INSAT-3D gridded rainfall to calculate synthetic soil saturation."
                  </div>
                </div>

                {/* Q2 */}
                <div className="p-3 rounded-lg bg-slate-900 border border-slate-800 space-y-1.5">
                  <div className="text-xs font-bold text-amber-300">
                    Q2: "Why use the FFRI weighted mathematical formula instead of a complex LSTM or Neural Network?"
                  </div>
                  <div className="text-xs text-slate-300 leading-relaxed">
                    <b className="text-emerald-400">Winning Answer:</b> "For high-stakes civil defense decisions involving ordering 5,000 villagers to evacuate, the National Disaster Response Force (NDRF) mandates 100% explainability. A black-box ML model cannot be audited in real time. Our FFRI formula aligns directly with MHA civil guidelines while maintaining sub-millisecond edge latency."
                  </div>
                </div>

                {/* Q3 */}
                <div className="p-3 rounded-lg bg-slate-900 border border-slate-800 space-y-1.5">
                  <div className="text-xs font-bold text-amber-300">
                    Q3: "How do you eliminate false positives so villagers don't ignore warnings (alert fatigue)?"
                  </div>
                  <div className="text-xs text-slate-300 leading-relaxed">
                    <b className="text-emerald-400">Winning Answer:</b> "We utilize a dual-trigger hysteresis mechanism: rain spikes alone do not trigger an evacuation alarm unless soil pore water pressure or antecedent moisture reaches threshold saturation (65%+). This prevents false alarms from short, non-hazardous rain bursts."
                  </div>
                </div>

                {/* Q4 */}
                <div className="p-3 rounded-lg bg-slate-900 border border-slate-800 space-y-1.5">
                  <div className="text-xs font-bold text-amber-300">
                    Q4: "How is the Evacuation Lead Time mathematically derived?"
                  </div>
                  <div className="text-xs text-slate-300 leading-relaxed">
                    <b className="text-emerald-400">Winning Answer:</b> "We model hydro-topographic surge propagation where Lead Time = (Distance to Riverbed / Runoff Velocity) × (1 - FFRI/100). In Chamoli's steep 38° slope under a 118mm/h cloudburst, lead time compresses from 60 minutes down to 14 minutes, triggering immediate siren dispatch."
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="p-4 border-t border-slate-800 bg-slate-950 flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            <span>Ready for Grand Finale Evaluation • SIH 2026 MHA / NDRF</span>
          </div>

          <button
            onClick={onClose}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs rounded-xl shadow"
          >
            Return to Tactical Command Panel
          </button>
        </div>
      </div>
    </div>
  );
};
