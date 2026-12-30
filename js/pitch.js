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

const LOWEST = midiToFreq(STRINGS_MIDI[0]) * 0.95; // an untuned open G string
const G_STRING_TOP = 290; // Hz
const FADE = 0.9; // how much of the last moment still counts
const ROUGH = 0.45;
const MIXED = 0.3; // above this share a second string sounds along and shifts the reading
const REST = 0.3; // share of the sound that must remain after a string is taken out
let scratch = new Float32Array(0);
let small = new Float32Array(0);

/** Averages neighbouring samples: the search for the period needs only a fraction of them. */
function thin(buf, by) {
  if (by === 1) return buf;
  const n = Math.floor(buf.length / by);
  if (small.length !== n) small = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let sum = 0;
    for (let k = 0; k < by; k++) sum += buf[i * by + k];
    small[i] = sum;
  }
  return small;
}

/** How much the sound differs from itself `lag` samples later. */
function difference(buf, lag, win) {
  let sum = 0;
  for (let i = 0; i < win; i++) {
    const x = buf[i] - buf[i + lag];
    sum += x * x;
  }
  return sum;
}

export function detectPitch(buf, sampleRate, { gate = 0.01, threshold = 0.15, minHz = MIN_HZ, rough = 0 } = {}) {
  if (rms(buf) < gate) return -1;
  // First a coarse search for the period with fewer samples, then its exact length with all of them.
  const by = Math.max(1, Math.floor(sampleRate / 22000));
  const coarse = thin(buf, by);
  const maxTau = Math.min(Math.floor(sampleRate / by / minHz) + 2, coarse.length >> 1);
  const minTau = Math.max(2, Math.floor(sampleRate / by / MAX_HZ));
  const win = coarse.length - maxTau;
  if (scratch.length < maxTau) scratch = new Float32Array(maxTau);
  const d = scratch;
  d[0] = 1;
  let running = 0;
  let tau = -1;
  for (let t = 1; t < maxTau; t++) {
    const sum = difference(coarse, t, win);
    running += sum;
    d[t] = running ? (sum * t) / running : 1;
    // The first dip below the threshold is the period: stop once it starts to rise again.
    if (t > minTau && d[t] >= d[t - 1] && bottom(d, t - 1) < threshold) {
      tau = t - 1;
      break;
    }
  }
  if (tau < 0 && rough) tau = deepest(d, minTau, maxTau, rough);
  if (tau < 0) return -1;
  const freq = sampleRate / exact(buf, tau * by, by);
  return freq >= minHz && freq <= MAX_HZ ? freq : -1;
}

/** Depth of a dip whose lowest point may lie between two samples. */
function bottom(d, t) {
  const [a, b, c] = [d[t - 1], d[t], d[t + 1]];
  const den = a - 2 * b + c;
  return a > b && den > 0 ? b - (a - c) ** 2 / (8 * den) : b;
}

/** The lowest point near `tau`, between samples. */
function exact(buf, tau, by) {
  const win = buf.length - tau - by - 2;
  const near = [];
  for (let t = tau - by - 1; t <= tau + by + 1; t++) near.push(difference(buf, t, win));
  let k = 1;
  for (let i = 1; i < near.length - 1; i++) if (near[i] < near[k]) k = i;
  const [a, b, c] = [near[k - 1], near[k], near[k + 1]];
  const den = a - 2 * b + c;
  return tau - by - 1 + k + (den > 0 ? Math.max(-1, Math.min(1, (a - c) / (2 * den))) : 0);
}

/** A scratchy bow leaves no clean dip: take the deepest one, or an earlier one that is almost as deep. */
function deepest(d, from, to, limit) {
  let least = limit;
  for (let t = from + 1; t < to - 1; t++) if (d[t] < least) least = d[t];
  if (least === limit) return -1;
  for (let t = from + 1; t < to - 1; t++) if (bottom(d, t) <= least + 0.05 && d[t] <= d[t - 1] && d[t] <= d[t + 1]) return t;
  return -1;
}

const HOLD = 0.11; // seconds a note is kept through a gap

export class PitchTracker {
  constructor() { this.reset(); }

  reset() {
    this.history = [];
    this.silent = 0;
    this.value = -1;
  }

  /** Feed a raw frequency (or -1) and the seconds since the last one; returns the stable frequency (or -1). */
  push(freq, dt = 1 / 60) {
    if (freq <= 0) {
      this.silent += dt;
      if (this.silent > HOLD) this.reset();
      return this.value;
    }
    this.silent = 0;
    this.history.push(freqToMidi(freq));
    while (this.history.length > (dt > 0.03 ? 3 : 5)) this.history.shift();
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
  constructor() { this.alone = {}; this.low = null; this.reset(null); }

  reset(string) { Object.assign(this, { string, odd: 0, even: 0, frames: 0 }); }

  /** Even against odd overtones, averaged over the last quarter of a second or so. */
  weigh(string, odd, even) {
    if (string !== this.string) this.reset(string);
    this.odd = this.odd * 0.87 + odd;
    this.even = this.even * 0.87 + even;
    this.frames++;
    return Math.sqrt(this.even / this.odd);
  }

  /**
   * Phones hardly hear the deepest notes of the G string: what is left sounds an octave higher.
   * True when `freq` is really such a low note: its odd overtones still stand out from the sound around them.
   * One moment may deceive, so the last few are added up and the longer the note, the less is needed.
   */
  isLow(buf, sampleRate, freq) {
    const hz = freq / 2;
    if (hz < LOWEST || hz > G_STRING_TOP) return false;
    if (!this.low || Math.abs(centsOff(freq, this.low.midi)) > 70) this.low = { midi: freqToMidi(freq), odd: [0, 0, 0, 0], around: [0, 0, 0, 0], main: 0, frames: 0 };
    const { odd, around } = this.low;
    this.low.frames++;
    this.low.main = this.low.main * FADE + Math.max(power(buf, sampleRate, freq), power(buf, sampleRate, freq * 2));
    let found = 0;
    const enough = 2.5 + 6.5 / (1 + this.low.frames / 6);
    for (let i = 0; i < 4; i++) { // overtones 1, 3, 5 and 7
      const k = i * 2 + 1;
      odd[i] = odd[i] * FADE + power(buf, sampleRate, hz * k);
      around[i] = around[i] * FADE + (power(buf, sampleRate, hz * (k - 0.5)) + power(buf, sampleRate, hz * (k + 0.5))) / 2;
      if (odd[i] > around[i] * enough && odd[i] > this.low.main * 0.0008) found++;
    }
    return found >= 2;
  }

  /** An open string was heard alone, at `freq`. */
  learn(string, buf, sampleRate, freq) {
    const ratio = this.weigh(string, ...split(buf, sampleRate / freq));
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

/** Power of one frequency (Goertzel, with a Hann window). */
function power(buf, sampleRate, hz) {
  const turn = (2 * Math.PI * hz) / sampleRate;
  const step = 2 * Math.cos(turn);
  const fade = (2 * Math.PI) / (buf.length - 1);
  let a = 0;
  let b = 0;
  for (let i = 0; i < buf.length; i++) {
    const now = buf[i] * (1 - Math.cos(fade * i)) + step * a - b;
    b = a;
    a = now;
  }
  return a * a + b * b - step * a * b;
}

/** detectPitch for a violin: also right about the lowest notes. */
export function detectViolin(buf, sampleRate, options) {
  const freq = detectPitch(buf, sampleRate, options);
  return freq > 0 && (options?.ear || new Ear()).isLow(buf, sampleRate, freq) ? freq / 2 : freq;
}

/** The open string may be a little out of tune: the period that removes the most, and what remains. */
function tuneOut(buf, sampleRate, string) {
  let best = null;
  let least = Infinity;
  for (let cents = -36; cents <= 36; cents += 6) {
    const period = sampleRate / midiToFreq(string + cents / 100);
    const left = remainder(buf, period);
    if (left < least) { least = left; best = period; }
  }
  return [best, least];
}

/**
 * Like detectPitch, but forgives the commonest slip of beginners: the bow also touches the next open string.
 * If the plain result is not the expected note, each neighbouring open string is taken out of the sound
 * and the remainder is listened to again. Only a remainder that really is the expected note counts.
 * `options.ear` (an Ear) remembers how this violin sounds.
 */
export function detectNote(buf, sampleRate, midi, options = {}) {
  const plain = detectPitch(buf, sampleRate, options);
  const level = rms(buf);
  const off = plain > 0 ? centsOff(plain, midi) : Infinity;
  const near = Math.abs(off) < 100;
  if (near && remainder(buf, sampleRate / plain) < level * MIXED) {
    if (options.ear && STRINGS_MIDI.includes(midi)) options.ear.learn(midi, buf, sampleRate, plain);
    return plain;
  }
  if (level < (options.gate ?? 0.01)) return plain;
  if (plain > 0 && !near && (options.ear || new Ear()).isLow(buf, sampleRate, plain)) return plain / 2;
  if (Math.abs(off - 1200) < 60 && alternates(buf, sampleRate / plain)) return plain / 2;
  const at = STRINGS_MIDI.indexOf(fingering(midi).string);
  // Third finger: the note is an octave above the lower open string, so both share all overtones.
  if (STRINGS_MIDI[at - 1] === midi - 12 && Math.abs(off + 1200) < 60) return upperOctave(buf, sampleRate, midi, plain, options);
  for (const string of [STRINGS_MIDI[at - 1], STRINGS_MIDI[at + 1]]) {
    if (!string || string === midi) continue;
    const [period, least] = tuneOut(buf, sampleRate, string);
    if (least < level * REST) continue; // it was only the open string
    const alone = { ...options, gate: 0, threshold: 0.25 };
    const freq = detectPitch(without(buf, period), sampleRate, alone);
    if (freq <= 0 || Math.abs(centsOff(freq, midi)) >= 100) continue;
    // Both share some overtones, which pulls the string's period: measure it again without the note.
    const cleaner = tuneOut(without(buf, sampleRate / freq).slice(), sampleRate, string)[0];
    const again = detectPitch(without(buf, cleaner), sampleRate, alone);
    return again > 0 && Math.abs(centsOff(again, midi)) < 100 ? again : freq;
  }
  if (plain > 0) return plain;
  const rough = detectPitch(buf, sampleRate, { ...options, rough: ROUGH });
  return rough > 0 && Math.abs(centsOff(rough, midi)) < 250 ? rough : -1; // further away it is a guess
}

/** Noise gate from ambient RMS samples recorded while the player is quiet. */
export function gateFromNoise(samples) {
  if (!samples.length) return 0.01;
  const sorted = [...samples].sort((a, b) => a - b);
  const p80 = sorted[Math.floor(sorted.length * 0.8)];
  return Math.min(0.05, Math.max(0.006, p80 * 2.5));
}
