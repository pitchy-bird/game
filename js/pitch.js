// YIN pitch detector plus a small tracker that removes jitter and octave glitches.
import { freqToMidi, midiToFreq } from './notes.js';

export const MIN_HZ = 150;
export const MAX_HZ = 1100;
export const LOW_VOICE_HZ = 75; // when any octave is accepted

export function rms(buf) {
  let s = 0;
  for (let i = 0; i < buf.length; i++) s += buf[i] * buf[i];
  return Math.sqrt(s / buf.length);
}

let scratch = new Float32Array(0);

export function detectPitch(buf, sampleRate, { gate = 0.01, threshold = 0.15, minHz = MIN_HZ } = {}) {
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
  if (tau < 0) return -1;
  const a = d[tau - 1], b = d[tau], c = d[tau + 1];
  const den = a - 2 * b + c;
  const refined = den ? tau + (a - c) / (2 * den) : tau;
  const freq = sampleRate / refined;
  return freq >= minHz && freq <= MAX_HZ ? freq : -1;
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
    if (now < n.at + 15) { n.before ||= same; return; } // the child is already playing it: nothing to learn
    if (!same) return;
    if (!n.before) this.lag = Math.max(Math.min(now - n.at, 600), this.lag * 0.8);
    this.note = null;
  }

  /** How long to stay deaf after the note has ended. */
  margin(outputLatency = 0) { return Math.max(120 + outputLatency, this.lag + 90); }
}

/** Noise gate from ambient RMS samples recorded while the player is quiet. */
export function gateFromNoise(samples) {
  if (!samples.length) return 0.01;
  const sorted = [...samples].sort((a, b) => a - b);
  const p80 = sorted[Math.floor(sorted.length * 0.8)];
  return Math.min(0.05, Math.max(0.006, p80 * 2.5));
}
