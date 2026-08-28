// Web Audio API emergency tactical siren synthesizer

let audioCtx: AudioContext | null = null;
let sirenOscillator: OscillatorNode | null = null;
let sirenGain: GainNode | null = null;
let sirenInterval: any = null;

function getAudioContext(): AudioContext {
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    audioCtx = new AudioContextClass();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
  return audioCtx;
}

/**
 * High-Impact Dual-Frequency Emergency Pulse Siren (NDRF / Tactical Alert Tone)
 * Produces an authoritative warble and siren burst
 */
export function playEmergencyPulseTone() {
  try {
    const ctx = getAudioContext();
    const now = ctx.currentTime;

    // Dual oscillator warning blast (880Hz -> 580Hz with sub-harmonic 220Hz)
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain = ctx.createGain();

    osc1.type = 'sawtooth';
    osc1.frequency.setValueAtTime(920, now);
    osc1.frequency.exponentialRampToValueAtTime(460, now + 0.3);
    osc1.frequency.linearRampToValueAtTime(820, now + 0.55);
    osc1.frequency.exponentialRampToValueAtTime(380, now + 0.85);

    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(460, now);
    osc2.frequency.exponentialRampToValueAtTime(230, now + 0.3);
    osc2.frequency.linearRampToValueAtTime(410, now + 0.55);
    osc2.frequency.exponentialRampToValueAtTime(190, now + 0.85);

    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.9);

    osc1.connect(gain);
    osc2.connect(gain);
    gain.connect(ctx.destination);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 0.9);
    osc2.stop(now + 0.9);
  } catch (e) {
    console.warn('Audio tone error:', e);
  }
}

/**
 * 4-Tone Major Arpeggio Radio Broadcast Chime
 */
export function playBroadcastDispatchChime() {
  try {
    const ctx = getAudioContext();
    const notes = [523.25, 659.25, 783.99, 1046.5]; // C5, E5, G5, C6 arpeggio
    notes.forEach((freq, index) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, ctx.currentTime + index * 0.08);

      gain.gain.setValueAtTime(0.18, ctx.currentTime + index * 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + index * 0.08 + 0.35);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(ctx.currentTime + index * 0.08);
      osc.stop(ctx.currentTime + index * 0.08 + 0.4);
    });
  } catch (e) {
    console.warn('Chime error:', e);
  }
}

/**
 * Tactical Radio Click & Static Burst Effect before voice announcements
 */
export function playRadioClickStatic() {
  try {
    const ctx = getAudioContext();
    const now = ctx.currentTime;

    // Short burst of white noise for realistic radio squelch
    const bufferSize = ctx.sampleRate * 0.08;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const output = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      output[i] = (Math.random() * 2 - 1) * 0.15;
    }

    const whiteNoise = ctx.createBufferSource();
    whiteNoise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1800;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);

    whiteNoise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    whiteNoise.start(now);
  } catch (e) {
    console.warn('Radio static error:', e);
  }
}
