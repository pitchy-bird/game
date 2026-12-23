// Microphone capture, calibration and the reference tone.
import { detectPitch, rms, gateFromNoise, PitchTracker } from './pitch.js';

let ctx = null;
let stream = null;
let analyser = null;
let buf = null;
let gate = null;
let mutedUntil = 0;
const tracker = new PitchTracker();

export const isOpen = () => !!stream;
export const isCalibrated = () => gate !== null;
export const isMuted = () => performance.now() < mutedUntil;
export const resume = () => { context(); };

function context() {
  ctx ||= new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export async function openMic() {
  if (stream) return;
  const ac = context(); // created inside the click, which iOS requires
  const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
  if (stream) return s.getTracks().forEach((t) => t.stop()); // double tap
  stream = s;
  analyser = ac.createAnalyser();
  analyser.fftSize = 2048;
  ac.createMediaStreamSource(s).connect(analyser);
  buf = new Float32Array(analyser.fftSize);
  tracker.reset();
}

export function closeMic() {
  stream?.getTracks().forEach((t) => t.stop());
  stream = analyser = null;
}

export async function calibrate(ms = 1800) {
  const samples = [];
  const end = performance.now() + ms;
  while (performance.now() < end && analyser) {
    await new Promise((r) => setTimeout(r, 50));
    analyser?.getFloatTimeDomainData(buf);
    samples.push(rms(buf));
  }
  gate = gateFromNoise(samples);
}

/** Current stable frequency in Hz, or -1. */
export function readPitch() {
  if (!analyser || isMuted()) return -1;
  analyser.getFloatTimeDomainData(buf);
  return tracker.push(detectPitch(buf, ctx.sampleRate, { gate: gate ?? 0.01 }));
}

function voice(freq, start, dur, volume) {
  const ac = context();
  const amp = ac.createGain();
  amp.gain.setValueAtTime(0.0001, start);
  amp.gain.exponentialRampToValueAtTime(volume, start + 0.03);
  amp.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  amp.connect(ac.destination);
  const osc = ac.createOscillator();
  osc.type = 'triangle';
  osc.frequency.value = freq;
  osc.connect(amp);
  osc.start(start);
  osc.stop(start + dur);
}

/** Plays notes one after another; the microphone ignores itself meanwhile. */
export function playNotes(freqs, dur = 0.45, volume = 0.25) {
  const ac = context();
  freqs.forEach((f, i) => voice(f, ac.currentTime + i * dur * 0.8, dur, volume));
  mutedUntil = performance.now() + ((freqs.length - 1) * dur * 0.8 + dur + 0.12) * 1000;
  tracker.reset();
}
