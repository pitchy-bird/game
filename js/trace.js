// Test report: what the app asked for and what it heard, as text for the developer. Numbers only, never sound.
import { freqToMidi, centsOff, noteName } from './notes.js';

const KEY = 'pitchybird.report';
const ROUNDS = 6;

const ms = (seconds) => Math.round(seconds * 1000);
const signed = (n) => (n > 0 ? '+' : '') + Math.round(n);
const median = (list) => (list.length ? [...list].sort((a, b) => a - b)[list.length >> 1] : 0);
const loud = (list) => median(list).toFixed(3);

/** Follows one round, frame by frame. Pure: gets everything it needs from the caller. */
export class Trace {
  constructor(title, tolerance) {
    this.title = title;
    this.tolerance = tolerance;
    this.rows = [];
    this.frames = [];
    this.gate = null;
  }

  /** `gate` is the one the child aims at; `deaf` means the app was sounding the note itself. */
  frame(dt, gate, { freq, level, deaf }) {
    if (this.frames.length < 40000) this.frames.push(dt * 1000);
    if (!gate) return;
    if (gate !== this.gate) {
      this.gate = gate;
      this.rows.push({ gate, time: 0, right: 0, wrong: {}, silent: 0, deaf: 0, first: null, cents: [], loud: [], quiet: [], breaks: 0, was: false });
    }
    const row = this.rows[this.rows.length - 1];
    row.time += dt;
    if (deaf) { row.deaf += dt; return; }
    const heard = freq > 0;
    if (row.was && !heard) row.breaks++;
    row.was = heard;
    if (!heard) { row.silent += dt; row.quiet.push(level); return; }
    row.loud.push(level);
    const cents = centsOff(freq, gate.note);
    if (Math.abs(cents) < 100) row.cents.push(cents);
    if (Math.abs(cents) <= this.tolerance) {
      row.right += dt;
      row.first = row.first ?? row.time;
    } else {
      const note = Math.round(freqToMidi(freq));
      row.wrong[note] = (row.wrong[note] || 0) + dt;
    }
  }

  line(row, i) {
    const { gate } = row;
    const result = !gate.done ? 'left' : gate.hit ? 'HIT' : gate.heard ? 'ok' : 'silent';
    const mean = row.cents.reduce((sum, c) => sum + c, 0) / (row.cents.length || 1);
    const spread = Math.sqrt(row.cents.reduce((sum, c) => sum + (c - mean) ** 2, 0) / (row.cents.length || 1));
    const wrong = Object.entries(row.wrong).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([n, s]) => `${noteName(Number(n))} ${ms(s)}`);
    return [
      `${i + 1} ${noteName(gate.note)} ${result} ${row.time.toFixed(1)}s`,
      `right ${ms(row.right)}${row.first === null ? '' : ` from ${ms(row.first)}`}`,
      row.cents.length ? `cents ${signed(mean)}~${Math.round(spread)}` : '',
      wrong.length ? `other ${wrong.join(' ')}` : '',
      `silent ${ms(row.silent)} deaf ${ms(row.deaf)} breaks ${row.breaks}`,
      `level ${loud(row.loud)}/${loud(row.quiet)}`,
    ].filter(Boolean).join(' | ');
  }

  /** The whole round; `extra` holds lines about the device and the microphone. */
  text(extra = []) {
    const f = [...this.frames].sort((a, b) => a - b);
    const at = (share) => Math.round(f[Math.floor((f.length - 1) * share)] || 0);
    const seconds = f.reduce((sum, x) => sum + x, 0) / 1000;
    return [`# ${this.title}`, ...extra, `frames ${f.length} fps ${(f.length / (seconds || 1)).toFixed(0)} ms ${at(0.5)}/${at(0.95)}/${at(1)}`, ...this.rows.map((r, i) => this.line(r, i))].join('\n');
  }
}

/* ---------- the last rounds, kept on this device ---------- */

export function rounds() {
  try {
    const list = JSON.parse(localStorage.getItem(KEY));
    return Array.isArray(list) ? list.filter((r) => typeof r === 'string') : [];
  } catch { return []; }
}
export function keep(text) {
  try { localStorage.setItem(KEY, JSON.stringify([...rounds(), text].slice(-ROUNDS))); } catch { /* private mode */ }
}
export function forget() {
  try { localStorage.removeItem(KEY); } catch { /* blocked */ }
}
