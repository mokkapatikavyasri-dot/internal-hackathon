// Browser-based Web Speech API synthesis for NDRF Tactical Disaster Alerts

import { DispatchLog } from '../types';
import { playEmergencyPulseTone, playBroadcastDispatchChime } from './audioSiren';

export interface SpeakAlertOptions {
  log: DispatchLog;
  language: 'EN' | 'HI';
  includeChime?: boolean;
  onStart?: () => void;
  onEnd?: () => void;
  onError?: (err: any) => void;
}

let currentUtterance: SpeechSynthesisUtterance | null = null;

export function isSpeechSynthesisSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
}

export function stopSpeechAlert() {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
      currentUtterance = null;
    } catch (e) {
      console.warn('Speech cancellation error:', e);
    }
  }
}

// Clean text for natural speech synthesis
function sanitizeTextForSpeech(text: string): string {
  return text
    .replace(/[🚨⚡🌧️🌦️⚠️]/g, '') // remove emojis
    .replace(/\[.*?\]/g, '') // remove bracketed prefixes like [NDRF MANUAL CAP BROADCAST]
    .replace(/\s+/g, ' ')
    .trim();
}

function getBestVoice(language: 'EN' | 'HI'): SpeechSynthesisVoice | null {
  if (!isSpeechSynthesisSupported()) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices || voices.length === 0) return null;

  if (language === 'HI') {
    // Look for Hindi voice
    const hindiVoice = voices.find(
      (v) => v.lang.startsWith('hi') || v.lang.includes('IN') && (v.name.toLowerCase().includes('hindi') || v.name.toLowerCase().includes('lekha') || v.name.toLowerCase().includes('kalpana'))
    ) || voices.find((v) => v.lang.startsWith('hi'));
    
    if (hindiVoice) return hindiVoice;
  }

  // Look for Indian English or standard English voice
  const indianEnglish = voices.find(
    (v) => (v.lang === 'en-IN' || v.lang.startsWith('en_IN')) || (v.lang.startsWith('en') && v.name.toLowerCase().includes('india'))
  );
  if (indianEnglish && language === 'EN') return indianEnglish;

  const defaultEnglish = voices.find((v) => v.lang.startsWith('en'));
  return defaultEnglish || voices[0] || null;
}

export function speakDispatchAlert({
  log,
  language,
  includeChime = true,
  onStart,
  onEnd,
  onError,
}: SpeakAlertOptions) {
  if (!isSpeechSynthesisSupported()) {
    console.warn('Web Speech API is not supported in this browser environment.');
    return;
  }

  try {
    // 1. Cancel ongoing speech
    stopSpeechAlert();

    // 2. Play warning alert tone or chime first if requested
    if (includeChime) {
      if (log.threatLevel === 'CRITICAL') {
        playEmergencyPulseTone();
      } else {
        playBroadcastDispatchChime();
      }
    }

    // 3. Format message with verbal preamble
    let spokenText = '';
    const cleanEn = sanitizeTextForSpeech(log.messageEn);
    const cleanHi = sanitizeTextForSpeech(log.messageHi);

    if (language === 'HI') {
      spokenText = `सावधान! आपातकालीन चेतावनी। ${log.wardName} के लिए रेड अलर्ट। ${cleanHi}`;
    } else {
      spokenText = `Alert! Urgent NDRF Emergency Broadcast. ${log.wardName}. ${cleanEn}`;
    }

    // Small delay to let the initial audio tone start smoothly
    setTimeout(() => {
      try {
        const utterance = new SpeechSynthesisUtterance(spokenText);
        currentUtterance = utterance;

        utterance.lang = language === 'HI' ? 'hi-IN' : 'en-IN';
        utterance.rate = language === 'HI' ? 0.9 : 0.95; // Slightly slower for clear emergency announcements
        utterance.pitch = 1.05;
        utterance.volume = 1.0;

        const voice = getBestVoice(language);
        if (voice) {
          utterance.voice = voice;
          utterance.lang = voice.lang;
        }

        utterance.onstart = () => {
          if (onStart) onStart();
        };

        utterance.onend = () => {
          currentUtterance = null;
          if (onEnd) onEnd();
        };

        utterance.onerror = (e) => {
          currentUtterance = null;
          if (onError) onError(e);
        };

        window.speechSynthesis.speak(utterance);
      } catch (err) {
        console.warn('Speech synthesis speak error:', err);
        if (onError) onError(err);
      }
    }, includeChime ? 350 : 50);
  } catch (error) {
    console.warn('Speech synthesis execution failed:', error);
    if (onError) onError(error);
  }
}
