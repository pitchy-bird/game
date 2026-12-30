// Microphone capture, calibration and the reference tone.
import { detectPitch, detectViolin, detectNote, rms, MIN_HZ, LOW_VOICE_HZ, gateFromNoise, PitchTracker, Ear } from './pitch.js';
import { EchoGuard, OwnNote } from './echo.js';
import { nearestOctave, centsOff, STRINGS_MIDI } from './notes.js';

let ctx = null;
let stream = null;
let analyser = null;
let source = null;
let buf = null;
let gate = null;
let soundEnd = -Infinity; // when our own notes end
const echo = new EchoGuard();
const own = new OwnNote();
let drone = null; // the note that keeps sounding in practice: { freq, osc, amp }
let droneVolume = 0.2;
const LOUD_ECHO = 0.03; // a drone heard louder than this would drown the child
let sounding = []; // notes scheduled or playing
let onLost = null;
const NOISY = 0.045;
const tracker = new PitchTracker();
const ear = new Ear(); // what this violin's open strings sound like
let lastRead = 0;
let level = 0; // loudness of the latest frame

export const isOpen = () => !!stream;
export const isCalibrated = () => gate !== null;
const echoDelay = () => echo.margin((ctx?.outputLatency || 0) * 1000);
export const isMuted = () => performance.now() < soundEnd + echoDelay() || (!!drone && !own.ready);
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
  level = rms(buf);
  const options = { ear, gate: gate ?? 0.01, minHz: anyOctave ? LOW_VOICE_HZ : MIN_HZ };
  const now = performance.now();
  const dt = Math.min(0.2, (now - lastRead) / 1000);
  lastRead = now;
  if (echo.note && (drone || isMuted())) echo.hear(detectPitch(buf, ctx.sampleRate, options), now);
  let sound = buf;
  if (drone) sound = withoutDrone(now);
  if (isMuted()) return -1;
  if (drone && own.alone) tracker.reset();
  // What is left of the app's own note must not pass for the wanted note behind another string.
  const single = aim === null || anyOctave || (drone && sound && rms(sound) < own.level * 3);
  const plain = aim === null && !anyOctave ? detectViolin : detectPitch;
  const heard = !sound ? -1 : single ? plain(sound, ctx.sampleRate, options) : detectNote(sound, ctx.sampleRate, aim, options);
  if (heard > 0 && aim === null) { // tuning: a good moment to learn how the open strings sound
    const string = STRINGS_MIDI.find((m) => Math.abs(centsOff(heard, m)) < 60);
    if (string) ear.learn(string, sound, ctx.sampleRate, heard);
  }
  const freq = tracker.push(heard, dt);
  return freq > 0 && anyOctave && aim !== null ? nearestOctave(freq, aim) : freq;
}

/** True when the microphone certainly hears nothing but the note this app keeps sounding. */
export const onlyOwnNote = () => !!drone && own.alone;

/** Loudness of the latest frame, for the test report. */
export const loudness = () => level;
/** One line about the microphone and the sound output, for the test report. */
export function soundInfo() {
  const s = stream?.getAudioTracks()[0]?.getSettings?.() || {};
  const n = (v, digits = 3) => (typeof v === 'number' ? v.toFixed(digits) : '?');
  return `gate ${n(gate)} rate ${ctx?.sampleRate} latency ${n(ctx?.outputLatency)} echo ${n(echo.lag, 0)}ms drone ${n(own.level)}@${n(droneVolume, 2)} strings ${Object.entries(ear.alone).map(([m, a]) => `${m}:${n(a.ratio, 2)}`).join(' ') || '-'} agc ${s.autoGainControl} ns ${s.noiseSuppression} ec ${s.echoCancellation}`;
}

/** The child's part of the frame while the app keeps a note sounding; null when there is none. */
function withoutDrone(now) {
  const learning = !own.ready;
  const left = own.hear(buf, now, echo.lag ? echoDelay() : 400, (gate ?? 0.01) / 2.5); // the delay is not known yet: allow for a slow phone
  if (learning && own.ready && own.level > LOUD_ECHO * 1.2 && droneVolume > 0.06) {
    droneVolume = Math.max(0.05, (droneVolume * LOUD_ECHO) / own.level);
    drone.amp.gain.setTargetAtTime(droneVolume, ctx.currentTime, 0.03);
    own.begin(drone.freq, ctx.sampleRate, now + 100); // learn the softer sound
  }
  return left;
}

// Overtones of a soft bowed string: also audible on small phone speakers.
const PARTIALS = [0, 1, 0.55, 0.4, 0.2, 0.14, 0.08, 0.05];
let wave = null;

function oscillator(freq) {
  const ac = context();
  wave = wave || ac.createPeriodicWave(new Float32Array(PARTIALS.length), new Float32Array(PARTIALS));
  const osc = ac.createOscillator();
  osc.setPeriodicWave(wave);
  osc.frequency.value = freq;
  return osc;
}

/** Keeps a note sounding until stopDrone(); the microphone goes on listening for the child. */
export function startDrone(freq) {
  if (drone?.freq === freq) return;
  stopDrone();
  const ac = context();
  const amp = ac.createGain();
  amp.gain.setValueAtTime(0.0001, ac.currentTime);
  amp.gain.exponentialRampToValueAtTime(droneVolume, ac.currentTime + 0.08);
  const osc = oscillator(freq);
  osc.connect(amp).connect(ac.destination);
  osc.start();
  drone = { freq, osc, amp };
  const now = performance.now();
  echo.begin(freq, now + 20);
  own.begin(freq, ac.sampleRate, now + 100);
  tracker.reset();
}

export function stopDrone() {
  if (!drone) return;
  const { osc, amp } = drone;
  drone = null;
  amp.gain.cancelScheduledValues(ctx.currentTime);
  amp.gain.setTargetAtTime(0, ctx.currentTime, 0.03);
  osc.stop(ctx.currentTime + 0.2);
  soundEnd = Math.max(soundEnd, performance.now() + 100); // its echo is still on the way
}

function voice(freq, start, dur, volume) {
  const ac = context();
  const amp = ac.createGain();
  amp.gain.setValueAtTime(0.0001, start);
  amp.gain.exponentialRampToValueAtTime(volume, start + 0.04);
  amp.gain.setValueAtTime(volume, start + Math.max(0.05, dur * 0.6, dur - 0.4));
  amp.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  amp.connect(ac.destination);
  const osc = oscillator(freq);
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
  stopDrone();
  for (const o of sounding.splice(0)) { try { o.stop(); } catch { /* not started */ } }
  soundEnd = Math.min(soundEnd, performance.now());
}
