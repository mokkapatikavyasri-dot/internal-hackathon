import React, { useState, useEffect, useRef } from 'react';
import { 
  Phone, 
  PhoneOff, 
  PhoneCall, 
  Radio, 
  Mic, 
  MicOff, 
  Volume2, 
  VolumeX, 
  ShieldAlert, 
  MapPin, 
  Users, 
  Clock, 
  Activity, 
  CheckCircle2, 
  ExternalLink,
  MessageSquare,
  AlertTriangle,
  X
} from 'lucide-react';
import { RescueUnit, WardGeoData, ThreatLevel } from '../types';
import { speakDispatchAlert, isSpeechSynthesisSupported } from '../utils/speechSynthesis';

interface RescueCallModalProps {
  isOpen: boolean;
  onClose: () => void;
  rescueUnit: RescueUnit;
  ward: WardGeoData;
  threatLevel: ThreatLevel;
  ffriScore: number;
}

export const RescueCallModal: React.FC<RescueCallModalProps> = ({
  isOpen,
  onClose,
  rescueUnit,
  ward,
  threatLevel,
  ffriScore,
}) => {
  const [callStatus, setCallStatus] = useState<'DIALING' | 'RINGING' | 'CONNECTED' | 'ENDED'>('DIALING');
  const [callSeconds, setCallSeconds] = useState<number>(0);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [isSpeakerOn, setIsSpeakerOn] = useState<boolean>(true);
  const [transmittedLog, setTransmittedLog] = useState<boolean>(false);

  const timerRef = useRef<any>(null);

  // Simulated VoIP audio transmission & Commander Speech response
  useEffect(() => {
    if (!isOpen) {
      setCallStatus('DIALING');
      setCallSeconds(0);
      if (timerRef.current) clearInterval(timerRef.current);
      return;
    }

    setCallStatus('DIALING');
    setCallSeconds(0);

    const dialTimeout = setTimeout(() => {
      setCallStatus('RINGING');
    }, 1200);

    const connectTimeout = setTimeout(() => {
      setCallStatus('CONNECTED');
      
      // Start call duration timer
      timerRef.current = setInterval(() => {
        setCallSeconds((prev) => prev + 1);
      }, 1000);

      // Commander speech acknowledgment via Web Speech API
      if (isSpeechSynthesisSupported()) {
        const commanderMessage = `This is ${rescueUnit.commander}, ${rescueUnit.name}. Dispatch received for ${ward.name}. Our unit of ${rescueUnit.personnelCount} rescue specialists is en route. Instruct the ${ward.population} residents to avoid all flooded river roads and move to ${ward.primaryShelter.name}. Estimated arrival in ${rescueUnit.etaMinutes} minutes. Over.`;
        
        try {
          const utterance = new SpeechSynthesisUtterance(commanderMessage);
          utterance.rate = 1.05;
          utterance.pitch = 0.95;
          window.speechSynthesis.speak(utterance);
        } catch (e) {
          // silent fallback
        }
      }
    }, 2800);

    return () => {
      clearTimeout(dialTimeout);
      clearTimeout(connectTimeout);
      if (timerRef.current) clearInterval(timerRef.current);
      if (window.speechSynthesis) window.speechSynthesis.cancel();
    };
  }, [isOpen, rescueUnit.id, ward.id]);

  if (!isOpen) return null;

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60).toString().padStart(2, '0');
    const s = (sec % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  const handleEndCall = () => {
    setCallStatus('ENDED');
    if (timerRef.current) clearInterval(timerRef.current);
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    setTimeout(() => {
      onClose();
    }, 600);
  };

  const handleSendFlashCoords = () => {
    setTransmittedLog(true);
    setTimeout(() => setTransmittedLog(false), 3000);
  };

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200">
      <div 
        id="rescue-call-dialog"
        className="w-full max-w-md bg-slate-900 border border-slate-700/80 rounded-2xl shadow-2xl overflow-hidden text-slate-100 flex flex-col"
      >
        {/* Top Tactical Banner */}
        <div className="bg-slate-950 px-4 py-3 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-ping" />
            <div className="flex items-center gap-1.5">
              <Radio className="w-4 h-4 text-emerald-400" />
              <span className="text-xs font-mono font-bold tracking-wider text-slate-300">
                TACTICAL SAR VOICE DISPATCH
              </span>
            </div>
          </div>
          <button 
            onClick={handleEndCall}
            className="p-1 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Main Calling Display */}
        <div className="p-6 flex flex-col items-center text-center space-y-4">
          {/* Avatar / Unit Icon */}
          <div className="relative">
            <div className={`w-24 h-24 rounded-full flex items-center justify-center border-4 shadow-xl transition-all ${
              callStatus === 'CONNECTED'
                ? 'bg-emerald-950/70 border-emerald-500 shadow-emerald-950/80'
                : 'bg-indigo-950/70 border-indigo-500 animate-pulse'
            }`}>
              <PhoneCall className={`w-10 h-10 ${
                callStatus === 'CONNECTED' ? 'text-emerald-400' : 'text-indigo-400'
              }`} />
            </div>

            {callStatus === 'CONNECTED' && (
              <span className="absolute bottom-0 right-0 bg-emerald-500 text-slate-950 text-[10px] font-black px-1.5 py-0.5 rounded-full border-2 border-slate-900 flex items-center gap-0.5 shadow">
                <Activity className="w-2.5 h-2.5" /> LIVE
              </span>
            )}
          </div>

          {/* Commander & Unit Info */}
          <div>
            <div className="text-[11px] font-mono text-emerald-400 uppercase tracking-widest bg-emerald-950/60 px-2 py-0.5 rounded-full border border-emerald-800/60 inline-block mb-1">
              {rescueUnit.id}
            </div>
            <h2 className="text-lg font-bold text-white">{rescueUnit.commander}</h2>
            <p className="text-xs text-slate-300">{rescueUnit.name}</p>
            <p className="text-[11px] text-slate-400 mt-0.5">{rescueUnit.stationLocation}</p>
          </div>

          {/* Call Status & Timer */}
          <div className="bg-slate-950/90 border border-slate-800 px-4 py-2 rounded-xl w-full flex items-center justify-between text-xs font-mono">
            <div className="flex items-center gap-1.5">
              <span className="text-slate-400">Status:</span>
              <span className={`font-bold ${
                callStatus === 'CONNECTED' 
                  ? 'text-emerald-400' 
                  : callStatus === 'RINGING' 
                  ? 'text-amber-400' 
                  : 'text-sky-400'
              }`}>
                {callStatus === 'CONNECTED' ? 'CONNECTED' : callStatus === 'RINGING' ? 'RADIO RINGING...' : 'INITIALIZING VOIP...'}
              </span>
            </div>
            <div className="font-bold text-white tracking-widest">
              {callStatus === 'CONNECTED' ? formatTimer(callSeconds) : '--:--'}
            </div>
          </div>

          {/* Live Waveform Indicator (Simulated) */}
          {callStatus === 'CONNECTED' && (
            <div className="flex items-center justify-center gap-1 h-8 w-full py-1">
              {[40, 75, 90, 60, 30, 85, 95, 70, 45, 80, 65, 90, 50, 75].map((h, i) => (
                <span
                  key={i}
                  className="w-1 bg-emerald-400 rounded-full transition-all duration-150 animate-pulse"
                  style={{
                    height: `${Math.max(15, (h * (isMuted ? 0.2 : 1)) % 100)}%`,
                    animationDelay: `${i * 0.08}s`,
                  }}
                />
              ))}
            </div>
          )}

          {/* Ward Allocation & Emergency Briefing Card */}
          <div className="w-full text-left bg-slate-950/60 border border-slate-800/80 rounded-xl p-3 space-y-1.5 text-xs">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-slate-400 flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-rose-400" />
                Target Ward:
              </span>
              <b className="text-white">{ward.name}</b>
            </div>
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-slate-400 flex items-center gap-1">
                <Users className="w-3.5 h-3.5 text-sky-400" />
                Evacuees Allocated:
              </span>
              <b className="text-emerald-300 font-mono">{ward.population.toLocaleString()} civilians</b>
            </div>
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-slate-400 flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-amber-400" />
                Unit Arrival ETA:
              </span>
              <b className="text-amber-300 font-mono">{rescueUnit.etaMinutes} Minutes</b>
            </div>
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-slate-400 flex items-center gap-1">
                <Radio className="w-3.5 h-3.5 text-indigo-400" />
                VHF Frequency:
              </span>
              <b className="text-indigo-300 font-mono">{rescueUnit.radioFrequency}</b>
            </div>
          </div>

          {/* Quick Direct Cellular & Radio Actions */}
          <div className="grid grid-cols-2 gap-2 w-full">
            <a
              id="link-direct-tel-call"
              href={`tel:${rescueUnit.phone.replace(/\s+/g, '')}`}
              className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 flex items-center justify-center gap-1.5 text-xs font-bold transition-all shadow"
            >
              <Phone className="w-3.5 h-3.5 text-emerald-400" />
              <span>Direct Phone Dial</span>
              <ExternalLink className="w-3 h-3 text-slate-400 ml-0.5" />
            </a>

            <button
              onClick={handleSendFlashCoords}
              className={`px-3 py-2 rounded-xl border flex items-center justify-center gap-1.5 text-xs font-bold transition-all ${
                transmittedLog
                  ? 'bg-emerald-950 border-emerald-500 text-emerald-300'
                  : 'bg-indigo-950/60 hover:bg-indigo-900 border-indigo-700/60 text-indigo-200'
              }`}
            >
              {transmittedLog ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Telemetry Pushed!</span>
                </>
              ) : (
                <>
                  <MessageSquare className="w-3.5 h-3.5 text-indigo-400" />
                  <span>Push GPS Data</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Footer Call Controls */}
        <div className="bg-slate-950 px-6 py-4 border-t border-slate-800 flex items-center justify-around">
          {/* Mute Button */}
          <button
            onClick={() => setIsMuted(!isMuted)}
            className={`p-3 rounded-full border transition-all ${
              isMuted
                ? 'bg-rose-950/70 border-rose-500 text-rose-300'
                : 'bg-slate-800 border-slate-700 text-slate-300 hover:text-white'
            }`}
            title={isMuted ? 'Unmute microphone' : 'Mute microphone'}
          >
            {isMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
          </button>

          {/* End Call Button */}
          <button
            id="btn-end-rescue-call"
            onClick={handleEndCall}
            className="px-6 py-3 rounded-full bg-rose-600 hover:bg-rose-500 text-white font-bold flex items-center gap-2 shadow-lg shadow-rose-950/80 transition-all transform active:scale-95"
          >
            <PhoneOff className="w-5 h-5" />
            <span className="text-xs">End SAR Call</span>
          </button>

          {/* Speaker Button */}
          <button
            onClick={() => setIsSpeakerOn(!isSpeakerOn)}
            className={`p-3 rounded-full border transition-all ${
              isSpeakerOn
                ? 'bg-emerald-950/70 border-emerald-500 text-emerald-300'
                : 'bg-slate-800 border-slate-700 text-slate-300 hover:text-white'
            }`}
            title={isSpeakerOn ? 'Speaker On' : 'Speaker Off'}
          >
            {isSpeakerOn ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
          </button>
        </div>
      </div>
    </div>
  );
};
