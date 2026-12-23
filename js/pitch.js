// YIN pitch detector plus a small tracker that removes jitter and octave glitches.
import { freqToMidi, midiToFreq } from './notes.js';

export const MIN_HZ = 150;
export const MAX_HZ = 1100;

export function rms(buf) {
  let s = 0;
  for (let i = 0; i < buf.length; i++) s += buf[i] * buf[i];
  return Math.sqrt(s / buf.length);
}

export function detectPitch(buf, sampleRate, { gate = 0.01, threshold = 0.15 } = {}) {
  if (rms(buf) < gate) return -1;
  const maxTau = Math.min(Math.floor(sampleRate / MIN_HZ) + 2, buf.length >> 1);
  const minTau = Math.max(2, Math.floor(sampleRate / MAX_HZ));
  const win = buf.length - maxTau;
  const d = new Float32Array(maxTau);
  d[0] = 1;
  let running = 0;
  for (let tau = 1; tau < maxTau; tau++) {
    let sum = 0;
    for (let i = 0; i < win; i++) {
      const x = buf[i] - buf[i + tau];
      sum += x * x;
    }
    running += sum;
    d[tau] = running ? (sum * tau) / running : 1;
  }
  let tau = -1;
  for (let t = minTau; t < maxTau - 1; t++) {
    if (d[t] < threshold) {
      while (t + 1 < maxTau - 1 && d[t + 1] < d[t]) t++;
      tau = t;
      break;
    }
  }
  if (tau < 0) return -1;
  const a = d[tau - 1], b = d[tau], c = d[tau + 1];
  const den = a - 2 * b + c;
  const refined = den ? tau + (a - c) / (2 * den) : tau;
  const freq = sampleRate / refined;
  return freq >= MIN_HZ && freq <= MAX_HZ ? freq : -1;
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

/** Noise gate from ambient RMS samples recorded while the player is quiet. */
export function gateFromNoise(samples) {
  if (!samples.length) return 0.01;
  const sorted = [...samples].sort((a, b) => a - b);
  const p80 = sorted[Math.floor(sorted.length * 0.8)];
  return Math.min(0.05, Math.max(0.006, p80 * 2.5));
}
