// Microphone capture, calibration and the reference tone.
import { detectPitch, detectNote, rms, MIN_HZ, LOW_VOICE_HZ, gateFromNoise, PitchTracker, EchoGuard } from './pitch.js';
import { nearestOctave } from './notes.js';

let ctx = null;
let stream = null;
let analyser = null;
let source = null;
let buf = null;
let gate = null;
let soundEnd = -Infinity; // when our own notes end
const echo = new EchoGuard();
let sounding = []; // notes scheduled or playing
let onLost = null;
const NOISY = 0.045;
const tracker = new PitchTracker();

export const isOpen = () => !!stream;
export const isCalibrated = () => gate !== null;
export const isMuted = () => performance.now() < soundEnd + echo.margin((ctx?.outputLatency || 0) * 1000);
export const resume = () => { context(); };
/** Called when the microphone is unplugged or taken away while in use. */
export const onMicLost = (fn) => { onLost = fn; };
export const forgetCalibration = () => { gate = null; };

function context() {
  ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state !== 'running') ctx.resume(); // also 'interrupted' on iOS
  return ctx;
}

export async function openMic() {
  if (stream) return;
  const ac = context(); // created inside the click, which iOS requires
  const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
  if (stream) return s.getTracks().forEach((t) => t.stop()); // double tap
  stream = s;
  s.getTracks().forEach((t) => { t.onended = () => { if (stream === s) { closeMic(); onLost?.(); } }; });
  analyser = ac.createAnalyser();
  analyser.fftSize = 2048;
  source = ac.createMediaStreamSource(s);
  source.connect(analyser);
  buf = new Float32Array(analyser.fftSize);
  tracker.reset();
}

export function closeMic() {
  const s = stream;
  stream = analyser = null;
  s?.getTracks().forEach((t) => t.stop());
  source?.disconnect();
  source = null;
}

/** Measures the room; resolves to true when it is too noisy for reliable listening. */
export async function calibrate(ms = 1800) {
  const samples = [];
  const end = performance.now() + ms;
  while (performance.now() < end && analyser) {
    await new Promise((r) => setTimeout(r, 50));
    analyser?.getFloatTimeDomainData(buf);
    samples.push(rms(buf));
  }
  gate = gateFromNoise(samples);
  return gate >= NOISY;
}

/**
 * Current stable frequency in Hz, or -1.
 * `aim` is the MIDI note the player is asked for; it helps when the bow touches a second string.
 * With `anyOctave` the note counts in every octave, so low voices can sing along.
 */
export function readPitch(aim = null, anyOctave = false) {
  if (!analyser) return -1;
  analyser.getFloatTimeDomainData(buf);
  const options = { gate: gate ?? 0.01, minHz: anyOctave ? LOW_VOICE_HZ : MIN_HZ };
  if (isMuted()) { echo.hear(detectPitch(buf, ctx.sampleRate, options), performance.now()); return -1; }
  const single = aim === null || anyOctave;
  const freq = tracker.push(single ? detectPitch(buf, ctx.sampleRate, options) : detectNote(buf, ctx.sampleRate, aim, options));
  return freq > 0 && anyOctave && aim !== null ? nearestOctave(freq, aim) : freq;
}

// Overtones of a soft bowed string: also audible on small phone speakers.
const PARTIALS = [0, 1, 0.55, 0.4, 0.2, 0.14, 0.08, 0.05];
let wave = null;

function voice(freq, start, dur, volume) {
  const ac = context();
  wave = wave || ac.createPeriodicWave(new Float32Array(PARTIALS.length), new Float32Array(PARTIALS));
  const amp = ac.createGain();
  amp.gain.setValueAtTime(0.0001, start);
  amp.gain.exponentialRampToValueAtTime(volume, start + 0.04);
  amp.gain.setValueAtTime(volume, start + Math.max(0.05, dur * 0.6));
  amp.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  amp.connect(ac.destination);
  const osc = ac.createOscillator();
  osc.setPeriodicWave(wave);
  osc.frequency.value = freq;
  osc.connect(amp);
  osc.start(start);
  osc.stop(start + dur);
  sounding.push(osc);
  osc.onended = () => { sounding = sounding.filter((o) => o !== osc); };
}

/**
 * Plays notes one after another; the microphone ignores itself meanwhile.
 * `beats` gives each note its own length. Returns the total length in seconds.
 */
export function playNotes(freqs, dur = 0.45, volume = 0.3, beats = null) {
  const ac = context();
  let at = 0;
  let end = 0;
  freqs.forEach((f, i) => {
    const length = dur * (beats?.[i] ?? 1);
    voice(f, ac.currentTime + 0.02 + at, Math.max(0.12, length), volume);
    end = at + Math.max(0.12, length);
    at += beats ? length : length * 0.8;
  });
  soundEnd = performance.now() + (end + 0.02) * 1000;
  if (freqs.length === 1) echo.begin(freqs[0], performance.now() + 20);
  tracker.reset();
  return end;
}

/** The audio clock in seconds, for scheduling. */
export const clock = () => context().currentTime;

/** One metronome click at an exact time on the audio clock. */
export function click(at, accent) {
  const ac = context();
  const amp = ac.createGain();
  amp.gain.setValueAtTime(accent ? 0.6 : 0.35, at);
  amp.gain.exponentialRampToValueAtTime(0.0001, at + 0.06);
  amp.connect(ac.destination);
  const osc = ac.createOscillator();
  osc.frequency.value = accent ? 1600 : 1000;
  osc.connect(amp);
  osc.start(at);
  osc.stop(at + 0.07);
}

export function stopNotes() {
  for (const o of sounding.splice(0)) { try { o.stop(); } catch { /* not started */ } }
  soundEnd = Math.min(soundEnd, performance.now());
}
