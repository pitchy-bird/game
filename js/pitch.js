// YIN pitch detector plus a small tracker that removes jitter and octave glitches.
import { freqToMidi, midiToFreq, centsOff, fingering, STRINGS_MIDI } from './notes.js';

export const MIN_HZ = 150;
export const MAX_HZ = 1100;
export const LOW_VOICE_HZ = 75; // when any octave is accepted

export function rms(buf) {
  let s = 0;
  for (let i = 0; i < buf.length; i++) s += buf[i] * buf[i];
  return Math.sqrt(s / buf.length);
}

const ROUGH = 0.45;
const REST = 0.3; // share of the sound that must remain after a string is taken out
let scratch = new Float32Array(0);

export function detectPitch(buf, sampleRate, { gate = 0.01, threshold = 0.15, minHz = MIN_HZ, rough = 0 } = {}) {
  if (rms(buf) < gate) return -1;
  const maxTau = Math.min(Math.floor(sampleRate / minHz) + 2, buf.length >> 1);
  const minTau = Math.max(2, Math.floor(sampleRate / MAX_HZ));
  const win = buf.length - maxTau;
  if (scratch.length < maxTau) scratch = new Float32Array(maxTau);
  const d = scratch;
  d[0] = 1;
  let running = 0;
  let tau = -1;
  for (let t = 1; t < maxTau; t++) {
    let sum = 0;
    for (let i = 0; i < win; i++) {
      const x = buf[i] - buf[i + t];
      sum += x * x;
    }
    running += sum;
    d[t] = running ? (sum * t) / running : 1;
    // The first dip below the threshold is the period: stop once it starts to rise again.
    if (t > minTau && d[t - 1] < threshold && d[t] >= d[t - 1]) {
      tau = t - 1;
      break;
    }
  }
  if (tau < 0 && rough) tau = deepest(d, minTau, maxTau, rough);
  if (tau < 0) return -1;
  const a = d[tau - 1], b = d[tau], c = d[tau + 1];
  const den = a - 2 * b + c;
  const refined = den ? tau + (a - c) / (2 * den) : tau;
  const freq = sampleRate / refined;
  return freq >= minHz && freq <= MAX_HZ ? freq : -1;
}

/** A scratchy bow leaves no clean dip: take the deepest one, or an earlier one that is almost as deep. */
function deepest(d, from, to, limit) {
  let least = limit;
  for (let t = from + 1; t < to - 1; t++) if (d[t] < least) least = d[t];
  if (least === limit) return -1;
  for (let t = from + 1; t < to - 1; t++) if (d[t] <= least + 0.05 && d[t] <= d[t - 1] && d[t] <= d[t + 1]) return t;
  return -1;
}

export class PitchTracker {
  constructor({ size = 5, holdFrames = 6 } = {}) {
    this.size = size;
    this.holdFrames = holdFrames;
    this.reset();
  }

  reset() {
    this.history = [];
    this.silent = 0;
    this.value = -1;
  }

  /** Feed a raw frequency (or -1); returns the stable frequency (or -1). */
  push(freq) {
    if (freq <= 0) {
      if (++this.silent > this.holdFrames) this.reset();
      return this.value;
    }
    this.silent = 0;
    this.history.push(freqToMidi(freq));
    if (this.history.length > this.size) this.history.shift();
    const sorted = [...this.history].sort((x, y) => x - y);
    const median = sorted[sorted.length >> 1];
    const prev = this.value > 0 ? freqToMidi(this.value) : null;
    // Follow real note changes at once, smooth only small wobbles.
    const next = prev === null || Math.abs(median - prev) > 1 ? median : prev + (median - prev) * 0.4;
    this.value = midiToFreq(next);
    return this.value;
  }
}

let rest = new Float32Array(0);

/** Removes one steady tone and its overtones (x[n] - x[n - period]); returns what is left. */
function without(buf, period) {
  const whole = Math.floor(period);
  const part = period - whole;
  const n = buf.length - whole - 1;
  if (rest.length !== n) rest = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const j = i + 1; // j + whole is "now", j and j - 1 are one period earlier
    rest[i] = buf[j + whole] - buf[j] * (1 - part) - buf[j - 1] * part;
  }
  return rest;
}

/** Loudness of without(), estimated from every fifth sample. */
function remainder(buf, period) {
  const whole = Math.floor(period);
  const part = period - whole;
  let sum = 0;
  let count = 0;
  for (let i = whole + 1; i < buf.length; i += 5, count++) {
    const x = buf[i] - buf[i - whole] * (1 - part) - buf[i - whole - 1] * part;
    sum += x * x;
  }
  return Math.sqrt(sum / count);
}

/**
 * Tells an open string alone from the same string with the note an octave higher (third finger) on top of it.
 * Alone, its odd overtones are strong; when the higher note really sounds, the even ones win. How strong they are
 * depends on the violin and the phone, so it is learned whenever the child plays the open string itself.
 */
export class Ear {
  constructor() { this.alone = {}; this.reset(null); }

  reset(string) { Object.assign(this, { string, odd: 0, even: 0, frames: 0 }); }

  /** Even against odd overtones, averaged over the last quarter of a second or so. */
  weigh(string, odd, even) {
    if (string !== this.string) this.reset(string);
    this.odd = this.odd * 0.87 + odd;
    this.even = this.even * 0.87 + even;
    this.frames++;
    return Math.sqrt(this.even / this.odd);
  }

  /** The open string alone was asked for and heard. */
  learn(string, odd, even) {
    const ratio = this.weigh(string, odd, even);
    if (this.frames < 10) return; // the first touch of the bow
    const known = this.alone[string] ?? { ratio, frames: 0 };
    known.ratio += (ratio - known.ratio) * Math.max(0.03, 1 / (known.frames + 1));
    known.frames++;
    this.alone[string] = known;
  }

  /** Above this the higher note is there too. The starting values are just above what recordings of single strings reach. */
  limit(string) {
    const known = this.alone[string];
    return known?.frames >= 20 ? Math.min(4, Math.max(1.25, known.ratio * 1.6)) : { 55: 1.5, 62: 2.2, 69: 2.2 }[string];
  }
}

/** Loudness of the odd and of the even overtones of a tone; the even ones are left in `rest`. */
function split(buf, period) {
  const half = period / 2;
  const whole = Math.floor(half);
  const part = half - whole;
  const n = buf.length - whole - 1;
  if (rest.length !== n) rest = new Float32Array(n);
  let odd = 0;
  let even = 0;
  for (let i = 0; i < n; i++) {
    const now = buf[i + 1 + whole];
    const before = buf[i + 1] * (1 - part) + buf[i] * part;
    odd += (now - before) ** 2;
    rest[i] = now + before;
    even += rest[i] ** 2;
  }
  return [odd, even];
}

/** `low` is the open string that was heard; returns the note an octave higher when that sounds too. */
function upperOctave(buf, sampleRate, midi, low, options) {
  const ear = options.ear || new Ear();
  if (ear.weigh(midi - 12, ...split(buf, sampleRate / low)) < ear.limit(midi - 12)) return low;
  const freq = detectPitch(rest, sampleRate, { ...options, gate: 0 });
  return freq > 0 && Math.abs(centsOff(freq, midi)) < 100 ? freq : low;
}

/**
 * Some vowels have a second overtone far louder than the note itself and read an octave high.
 * Then neighbouring periods differ but every second one is the same. In a real higher note
 * neighbours are the same, and in noise the second one differs just as much.
 */
function alternates(buf, period) {
  const start = Math.ceil(period * 2) + 1;
  const ago = (i, time) => {
    const whole = Math.floor(time);
    return buf[i - whole] + (buf[i - whole - 1] - buf[i - whole]) * (time - whole);
  };
  let one = 0;
  let two = 0;
  let sum = 0;
  for (let i = start; i < buf.length; i++) {
    const before = ago(i, period);
    one += (buf[i] - before) ** 2;
    two += (buf[i] - ago(i, period * 2)) ** 2;
    sum += (buf[i] + before) ** 2;
  }
  return one > 0.12 ** 2 * sum && two < 0.4 * one;
}

/**
 * Like detectPitch, but forgives the commonest slip of beginners: the bow also touches the next open string.
 * If the plain result is not the expected note, each neighbouring open string is taken out of the sound
 * and the remainder is listened to again. Only a remainder that really is the expected note counts.
 * `options.ear` (an Ear) remembers how this violin sounds.
 */
export function detectNote(buf, sampleRate, midi, options = {}) {
  const plain = detectPitch(buf, sampleRate, options);
  if (plain > 0 && Math.abs(centsOff(plain, midi)) < 100) {
    if (options.ear && STRINGS_MIDI.includes(midi)) options.ear.learn(midi, ...split(buf, sampleRate / plain));
    return plain;
  }
  const level = rms(buf);
  if (level < (options.gate ?? 0.01)) return plain;
  if (plain > 0 && Math.abs(centsOff(plain, midi + 12)) < 60 && alternates(buf, sampleRate / plain)) return plain / 2;
  const at = STRINGS_MIDI.indexOf(fingering(midi).string);
  // Third finger: the note is an octave above the lower open string, so both share all overtones.
  if (plain > 0 && STRINGS_MIDI[at - 1] === midi - 12 && Math.abs(centsOff(plain, midi - 12)) < 60) return upperOctave(buf, sampleRate, midi, plain, options);
  for (const string of [STRINGS_MIDI[at - 1], STRINGS_MIDI[at + 1]]) {
    if (!string || string === midi) continue;
    // The string may be a little out of tune: take the period that removes the most.
    let best = null;
    let least = Infinity;
    for (let cents = -36; cents <= 36; cents += 6) {
      const period = sampleRate / midiToFreq(string + cents / 100);
      const left = remainder(buf, period);
      if (left < least) { least = left; best = period; }
    }
    if (least < level * REST) continue; // it was only the open string
    const freq = detectPitch(without(buf, best), sampleRate, { ...options, gate: 0, threshold: 0.25 });
    if (freq > 0 && Math.abs(centsOff(freq, midi)) < 100) return freq;
  }
  if (plain > 0) return plain;
  const rough = detectPitch(buf, sampleRate, { ...options, rough: ROUGH });
  return rough > 0 && Math.abs(centsOff(rough, midi)) < 250 ? rough : -1; // further away it is a guess
}

/** Like detectPitch while the app itself sounds `midi`: a wrong note must not be hidden by the app's right one. */
export function detectOver(buf, sampleRate, midi, options = {}) {
  const plain = detectPitch(buf, sampleRate, options);
  if (rms(buf) < (options.gate ?? 0.01)) return -1;
  if (plain > 0 && Math.abs(centsOff(plain, midi)) < 100) return plain;
  const freq = detectPitch(without(buf, sampleRate / midiToFreq(midi)), sampleRate, { ...options, gate: 0, threshold: 0.25 });
  return freq > 0 ? freq : plain;
}

/**
 * Learns how late the app's own note comes back through the microphone (slow phones, Bluetooth speakers),
 * so that the echo is never taken for the child's playing. Times are in milliseconds.
 */
export class EchoGuard {
  constructor() { this.lag = 0; this.note = null; }

  /** A reference note starts at `at`. */
  begin(freq, at) { this.note = { midi: freqToMidi(freq), at, before: false }; }

  /** Raw pitch heard while the note plays. */
  hear(freq, now) {
    const n = this.note;
    if (!n) return;
    const same = freq > 0 && Math.abs(freqToMidi(freq) - n.midi) < 0.6;
    if (now < n.at + 15) { n.before = n.before || same; return; } // the child is already playing it: nothing to learn
    if (!same) return;
    if (!n.before) this.lag = Math.max(Math.min(now - n.at, 600), this.lag * 0.8);
    this.note = null;
  }

  /** How long to stay deaf after the note has ended. */
  margin(outputLatency = 0) { return Math.max(120 + outputLatency, this.lag + 90); }
}

/**
 * Practice can keep the wanted note sounding while the child plays. Without headphones the microphone hears it too,
 * so its loudness is measured when it starts, and only something clearly louder counts as the child.
 * Times are in milliseconds.
 */
export class DroneEcho {
  constructor() { this.level = 0; this.ready = true; }

  begin(freq, at) { Object.assign(this, { midi: freqToMidi(freq), at, samples: [], ready: false }); }

  /** What the microphone hears, frame by frame. `delay` is how late the sound comes back. */
  hear(freq, loudness, now, delay) {
    const from = this.ready ? now - 500 : this.at + delay;
    this.samples.push({ now, loudness, other: freq > 0 && Math.abs(freqToMidi(freq) - this.midi) > 0.6 });
    if (!this.ready) {
      if (now < from + 400) return;
      const own = this.samples.filter((s) => s.now >= from && !s.other).map((s) => s.loudness).sort((a, b) => a - b);
      if (own.length > 4) this.level = own[own.length >> 1]; // else the child was playing something else: keep the last value
      this.ready = true;
      this.samples = [];
      return;
    }
    // The child was already playing when it was measured: correct it at the first pause.
    while (this.samples[0].now < from) this.samples.shift();
    const loudest = Math.max(...this.samples.map((s) => s.loudness));
    if (now - this.samples[0].now > 450 && loudest < this.level * 0.75) this.level = loudest;
  }

  /** The child must be louder than this. */
  get gate() { return this.level * 1.5; }
}

/** Noise gate from ambient RMS samples recorded while the player is quiet. */
export function gateFromNoise(samples) {
  if (!samples.length) return 0.01;
  const sorted = [...samples].sort((a, b) => a - b);
  const p80 = sorted[Math.floor(sorted.length * 0.8)];
  return Math.min(0.05, Math.max(0.006, p80 * 2.5));
}
