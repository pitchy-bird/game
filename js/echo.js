// The microphone also hears the app. These two classes keep the app's own notes apart from the child's playing.
import { freqToMidi } from './notes.js';
import { rms } from './pitch.js';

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

const PARTS = 9; // overtones followed
const TURN = Math.PI * 2;
const LEARN = 600; // ms at most
const APART = 150; // ms between two moments that are compared
const STEADY = 0.04; // in silence a machine's note changes less than this between them, a bowed or sung one more
const LASTING = 50; // ms: a bowed note can also stand still for a moment
const CHILD = 0.35; // what is left after taking the own note out must reach this share of it

/**
 * Practice can keep the wanted note sounding while the child plays. Without headphones the microphone hears both.
 * The app's note always comes back with the same overtones, only shifted in time, so its shape is learned
 * and taken out of the sound; what is left is the child. A sound as steady as only a machine can make is
 * the app itself, even after the phone was moved or its volume changed: then the shape is learned anew.
 */
export class OwnNote {
  constructor() { this.level = 0; this.ready = true; this.alone = false; }

  /** The note starts to sound at `at` (ms). */
  begin(freq, sampleRate, at) {
    const parts = Math.min(PARTS, Math.floor(sampleRate / 2 / freq));
    const zeros = () => new Float64Array(parts * 2); // cosine and sine part of every overtone
    Object.assign(this, { step: (TURN * freq) / sampleRate, parts, at, shape: zeros(), now: zeros(), past: [], since: at, frames: 0, ready: false, level: 0 });
  }

  /**
   * Takes the app's note out of one microphone frame. Returns what is left, or null when there is only the app
   * (or it is still being learned). `delay` is how late the sound comes back, `noise` how loud the room is.
   */
  hear(buf, now, delay, noise = 0.003) {
    this.alone = false; // certainly nothing but the app's note
    if (now < this.at + delay) return null;
    this.analyse(buf);
    this.past.push({ now, sound: this.now.slice() });
    while (this.past.length > 1 && this.past[1].now <= now - APART) this.past.shift();
    const loudness = rms(buf);
    const limit = Math.min(0.1, STEADY + (0.25 * noise) / Math.max(noise, loudness));
    // Several moments, because vibrato and the beating of two notes come round again after a while.
    const same = [0, 0.4, 0.7].every((part) => this.difference(this.past[Math.floor(this.past.length * part)].sound) < limit);
    const foreign = loudness ** 2 - (2 * noise) ** 2 > 1.3 * this.power; // sound between the overtones of the own note
    if (this.past[0].now > now - APART || !same || foreign) this.since = now;
    const steady = this.alone = now - this.since >= LASTING;
    if (!this.ready) {
      this.learn(steady ? 1 : 1 / ++this.frames);
      if (!steady && now < this.at + delay + LEARN) return null;
      this.ready = true;
      return null;
    }
    if (steady) {
      this.learn(0.3);
      return null;
    }
    this.remove(buf);
    return rms(this.left) < this.level * CHILD ? null : this.left;
  }

  /** Overtones of this frame and their loudness, squared. */
  analyse(buf) {
    const n = buf.length;
    this.power = 0;
    if (this.window?.length !== n) this.window = Float32Array.from({ length: n }, (_, i) => ((1 - Math.cos((TURN * (i + 0.5)) / n)) * 2) / n);
    for (let h = 0; h < this.parts; h++) {
      const c = Math.cos(this.step * (h + 1));
      const s = Math.sin(this.step * (h + 1));
      let x = 1;
      let y = 0;
      let a = 0;
      let b = 0;
      for (let i = 0; i < n; i++) {
        const v = buf[i] * this.window[i];
        a += v * x;
        b += v * y;
        const next = x * c - y * s;
        y = x * s + y * c;
        x = next;
      }
      this.now[2 * h] = a;
      this.now[2 * h + 1] = b;
      this.power += (a * a + b * b) / 2;
    }
  }

  /** The phase by which `shape` must be shifted to fit this frame best. */
  shift(shape) {
    const fit = (angle) => {
      let sum = 0;
      for (let h = 0; h < this.parts; h++) {
        const c = Math.cos(angle * (h + 1));
        const s = Math.sin(angle * (h + 1));
        const [a, b] = [shape[2 * h], shape[2 * h + 1]];
        sum += (a * c - b * s) * this.now[2 * h] + (a * s + b * c) * this.now[2 * h + 1];
      }
      return sum;
    };
    const steps = 6 * this.parts;
    let best = 0;
    let most = -Infinity;
    const attempt = (angle) => { const f = fit(angle); if (f > most) { most = f; best = angle; } };
    for (let i = 0; i < steps; i++) attempt((TURN * i) / steps);
    for (let d = TURN / steps / 2; d > 0.002; d /= 2) { const at = best; attempt(at - d); attempt(at + d); }
    return best;
  }

  /** Share of `shape` that changed until this frame. */
  difference(shape) {
    const angle = this.shift(shape);
    let changed = 0;
    let whole = 0;
    for (let h = 0; h < this.parts; h++) {
      const c = Math.cos(angle * (h + 1));
      const s = Math.sin(angle * (h + 1));
      const [a, b] = [shape[2 * h], shape[2 * h + 1]];
      changed += (this.now[2 * h] - (a * c - b * s)) ** 2 + (this.now[2 * h + 1] - (a * s + b * c)) ** 2;
      whole += a * a + b * b;
    }
    return Math.sqrt(changed / (whole || 1));
  }

  /** Moves the learned shape towards this frame. */
  learn(rate) {
    const angle = this.shift(this.shape);
    let power = 0;
    for (let h = 0; h < this.parts; h++) {
      const c = Math.cos(angle * (h + 1));
      const s = Math.sin(angle * (h + 1));
      const [a, b] = [this.now[2 * h], this.now[2 * h + 1]];
      this.shape[2 * h] += (a * c + b * s - this.shape[2 * h]) * rate;
      this.shape[2 * h + 1] += (b * c - a * s - this.shape[2 * h + 1]) * rate;
      power += this.shape[2 * h] ** 2 + this.shape[2 * h + 1] ** 2;
    }
    this.level = Math.sqrt(power / 2);
  }

  /** Leaves the frame without the app's note in `left`. */
  remove(buf) {
    const n = buf.length;
    if (this.left?.length !== n) this.left = new Float32Array(n);
    this.left.set(buf);
    const angle = this.shift(this.shape);
    for (let h = 0; h < this.parts; h++) {
      const turn = angle * (h + 1);
      const [a, b] = [this.shape[2 * h], this.shape[2 * h + 1]];
      let x = a * Math.cos(turn) - b * Math.sin(turn);
      let y = a * Math.sin(turn) + b * Math.cos(turn);
      const c = Math.cos(this.step * (h + 1));
      const s = Math.sin(this.step * (h + 1));
      for (let i = 0; i < n; i++) {
        this.left[i] -= x;
        const next = x * c + y * s;
        y = y * c - x * s;
        x = next;
      }
    }
  }
}
