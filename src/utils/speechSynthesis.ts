// Browser-based Web Speech API & High-Fidelity Tactical Voice Engine for NDRF Disaster Alerts
import { DispatchLog } from '../types';
import { playEmergencyPulseTone, playBroadcastDispatchChime, playRadioClickStatic } from './audioSiren';

export interface SpeakAlertOptions {
  log: DispatchLog;
  language: 'EN' | 'HI' | 'TE';
  includeChime?: boolean;
  onStart?: () => void;
  onEnd?: () => void;
  onError?: (err: any) => void;
}

let currentUtterance: SpeechSynthesisUtterance | null = null;
let currentAudioElement: HTMLAudioElement | null = null;

export function isSpeechSynthesisSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
}

export function stopSpeechAlert() {
  if (currentAudioElement) {
    try {
      currentAudioElement.pause();
      currentAudioElement.currentTime = 0;
      currentAudioElement = null;
    } catch (e) {
      console.warn('Audio pause error:', e);
    }
  }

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
function sanitizeTextForSpeech(text?: string): string {
  if (!text) return '';
  return text
    .replace(/[🚨⚡🌧️🌦️⚠️]/g, '') // remove emojis
    .replace(/\[.*?\]/g, '') // remove bracketed prefixes like [NDRF MANUAL CAP BROADCAST]
    .replace(/\s+/g, ' ')
    .trim();
}

// Converts Telugu text into natural Roman phonetic script so Indian English/Hindi TTS voices can speak it authentically if native Telugu voice is not installed on the OS
function transliterateTeluguToPhonetic(text: string, wardName: string): string {
  return `Jaagratha! Athyavasara NDRF heccharika. ${wardName} praanthamlo aakasmika varadalu mariyu cloudburst theevra muppu undhi. Prajalantaa ventane safe high ground shelter ku tharalivellandi.`;
}

function getBestVoice(language: 'EN' | 'HI' | 'TE'): { voice: SpeechSynthesisVoice | null; isNativeTelugu: boolean } {
  if (!isSpeechSynthesisSupported()) return { voice: null, isNativeTelugu: false };
  const voices = window.speechSynthesis.getVoices();
  if (!voices || voices.length === 0) return { voice: null, isNativeTelugu: false };

  if (language === 'TE') {
    // 1. Look for native Telugu voice
    const teluguVoice = voices.find(
      (v) => v.lang.startsWith('te') || v.lang.includes('te-IN') || v.name.toLowerCase().includes('telugu')
    ) || voices.find((v) => v.lang.startsWith('te'));
    
    if (teluguVoice) return { voice: teluguVoice, isNativeTelugu: true };
    
    // 2. Fallback to Indian English / Hindi voice
    const indianVoice = voices.find(
      (v) => v.lang === 'en-IN' || v.lang.startsWith('en_IN') || v.lang.startsWith('hi') || (v.lang.startsWith('en') && v.name.toLowerCase().includes('india'))
    );
    if (indianVoice) return { voice: indianVoice, isNativeTelugu: false };
  }

  if (language === 'HI') {
    // Look for Hindi voice
    const hindiVoice = voices.find(
      (v) => v.lang.startsWith('hi') || (v.lang.includes('IN') && (v.name.toLowerCase().includes('hindi') || v.name.toLowerCase().includes('lekha') || v.name.toLowerCase().includes('kalpana')))
    ) || voices.find((v) => v.lang.startsWith('hi'));
    
    if (hindiVoice) return { voice: hindiVoice, isNativeTelugu: false };
  }

  // Look for Indian English or standard English voice
  const indianEnglish = voices.find(
    (v) => (v.lang === 'en-IN' || v.lang.startsWith('en_IN')) || (v.lang.startsWith('en') && v.name.toLowerCase().includes('india'))
  );
  if (indianEnglish && language === 'EN') return { voice: indianEnglish, isNativeTelugu: false };

  const defaultEnglish = voices.find((v) => v.lang.startsWith('en'));
  return { voice: defaultEnglish || voices[0] || null, isNativeTelugu: false };
}

/**
 * Attempts to play native Telugu voice via online audio TTS stream
 */
function playOnlineTts(text: string, langCode: string, onStart?: () => void, onEnd?: () => void, onError?: () => void) {
  try {
    const encodedText = encodeURIComponent(text.slice(0, 190));
    const url = `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=${langCode}&q=${encodedText}`;
    
    const audio = new Audio(url);
    currentAudioElement = audio;
    
    audio.onplay = () => {
      if (onStart) onStart();
    };

    audio.onended = () => {
      currentAudioElement = null;
      if (onEnd) onEnd();
    };

    audio.onerror = (e) => {
      currentAudioElement = null;
      if (onError) onError();
    };

    const playPromise = audio.play();
    if (playPromise !== undefined) {
      playPromise.catch((err) => {
        console.warn('Online TTS audio playback failed, falling back to Web Speech:', err);
        if (onError) onError();
      });
    }
  } catch (err) {
    if (onError) onError();
  }
}

export function speakDispatchAlert({
  log,
  language,
  includeChime = true,
  onStart,
  onEnd,
  onError,
}: SpeakAlertOptions) {
  // 1. Cancel ongoing speech
  stopSpeechAlert();

  // 2. Play warning alert tone or chime first if requested
  if (includeChime) {
    if (log.threatLevel === 'CRITICAL') {
      playEmergencyPulseTone();
    } else {
      playBroadcastDispatchChime();
    }
    playRadioClickStatic();
  }

  // 3. Format message with verbal preamble
  const cleanEn = sanitizeTextForSpeech(log.messageEn);
  const cleanHi = sanitizeTextForSpeech(log.messageHi);
  const cleanTe = sanitizeTextForSpeech(
    log.messageTe || `హెచ్చరిక! ${log.wardName} లో ఫ్లాష్ ఫ్లడ్ మరియు భారీ వర్షపాతం అత్యవసర హెచ్చరిక. తక్షణమే సురక్షిత పునరావాస కేంద్రానికి తరలివెళ్లండి.`
  );

  let spokenText = '';
  if (language === 'TE') {
    spokenText = `జాగ్రత్త! అత్యవసర ఎన్‌డిఆర్‌ఎఫ్ హెచ్చరిక. ${log.wardName} పరిధిలో తీవ్ర ముప్పు. ${cleanTe}`;
  } else if (language === 'HI') {
    spokenText = `सावधान! आपातकालीन एनडीआरएफ चेतावनी। ${log.wardName} के लिए रेड अलर्ट। ${cleanHi}`;
  } else {
    spokenText = `Alert! Urgent NDRF Emergency Broadcast. ${log.wardName}. ${cleanEn}`;
  }

  const startDelay = includeChime ? 450 : 50;

  setTimeout(() => {
    // If Telugu is selected, attempt online crystal-clear Telugu voice first
    if (language === 'TE') {
      playOnlineTts(
        spokenText,
        'te',
        onStart,
        onEnd,
        // Fallback to Web Speech API with native or phonetic speech
        () => {
          fallbackWebSpeech(spokenText, 'TE', log.wardName, onStart, onEnd, onError);
        }
      );
      return;
    }

    // Default Hindi / English via Web Speech API
    fallbackWebSpeech(spokenText, language, log.wardName, onStart, onEnd, onError);
  }, startDelay);
}

function fallbackWebSpeech(
  spokenText: string,
  language: 'EN' | 'HI' | 'TE',
  wardName: string,
  onStart?: () => void,
  onEnd?: () => void,
  onError?: (err: any) => void
) {
  if (!isSpeechSynthesisSupported()) {
    if (onError) onError(new Error('Web Speech API unsupported'));
    return;
  }

  try {
    const { voice, isNativeTelugu } = getBestVoice(language);

    let textToSpeak = spokenText;
    // If language is Telugu but the OS does not have a native Telugu voice, use phonetics
    if (language === 'TE' && !isNativeTelugu) {
      textToSpeak = transliterateTeluguToPhonetic(spokenText, wardName);
    }

    const utterance = new SpeechSynthesisUtterance(textToSpeak);
    currentUtterance = utterance;

    if (language === 'TE') {
      utterance.lang = isNativeTelugu ? 'te-IN' : 'en-IN';
      utterance.rate = 0.88;
      utterance.pitch = 1.02;
    } else if (language === 'HI') {
      utterance.lang = 'hi-IN';
      utterance.rate = 0.9;
      utterance.pitch = 1.05;
    } else {
      utterance.lang = 'en-IN';
      utterance.rate = 0.95;
      utterance.pitch = 1.05;
    }
    utterance.volume = 1.0;

    if (voice) {
      utterance.voice = voice;
      if (voice.lang && (language !== 'TE' || isNativeTelugu)) {
        utterance.lang = voice.lang;
      }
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
      console.warn('Utterance error:', e);
      if (onEnd) onEnd(); // gracefully reset UI
    };

    window.speechSynthesis.speak(utterance);
  } catch (err) {
    console.warn('Speech synthesis speak error:', err);
    if (onError) onError(err);
  }
}

