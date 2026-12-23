// Game simulation: time-based, no DOM, so it can be unit tested.
import { freqToMidi, centsOff } from './notes.js';
import { LEVELS, rangeFor } from './lessons.js';

export const WORLD_H = 600;
export const TOP = 40;
export const BOTTOM = 560;
export const BIRD_X = 150;
export const BIRD_R = 18;
export const GATE_W = 70;
const IN_TUNE_SECONDS = 0.15; // long enough that sliding past the note does not count

export class Game {
  constructor({ lesson, level = 'easy', practice = false, width = 800, random = Math.random }) {
    this.lesson = lesson;
    this.level = LEVELS[level];
    this.practice = practice;
    this.width = width;
    this.random = random;
    this.range = rangeFor(lesson);
    this.semitone = (BOTTOM - TOP) / (this.range.hi - this.range.lo);
    this.gapPx = Math.max(this.level.gap * this.semitone, BIRD_R * 2 + 24);
    this.gates = [];
    this.spawned = 0;
    this.passed = 0;
    this.cleared = 0;
    this.precise = 0;
    this.streak = 0;
    this.bestStreak = 0;
    this.score = 0;
    this.lives = this.level.lives;
    this.y = (TOP + BOTTOM) / 2;
    this.targetY = this.y;
    this.over = false;
    this.won = false;
    this.events = [];
    this.spawn(Math.max(width * 0.75, BIRD_X + 320));
  }

  get total() {
    return this.lesson.notes ? this.lesson.notes.length : Infinity;
  }

  yFor(midi) {
    const m = Math.min(this.range.hi, Math.max(this.range.lo, midi));
    return BOTTOM - (m - this.range.lo) * this.semitone;
  }

  spawn(x) {
    if (this.spawned >= this.total) return;
    let note;
    if (this.lesson.notes) note = this.lesson.notes[this.spawned];
    else note = this.lesson.pool[Math.floor(this.random() * this.lesson.pool.length)];
    this.gates.push({ x, note, y: this.yFor(note), done: false, hit: false, inTune: 0 });
    this.spawned++;
  }

  /** The gate the player is currently aiming for. */
  get target() {
    return this.gates.find((g) => !g.done) || null;
  }

  /** dt in seconds, freq in Hz or -1. hold=true keeps the bird still (note being played to the child). */
  update(dt, freq, hold = false) {
    if (this.over) return;
    if (freq > 0 && !hold) this.targetY = this.yFor(freqToMidi(freq));
    else if (!hold) this.targetY += 110 * dt;
    this.targetY = Math.min(BOTTOM - BIRD_R, Math.max(TOP + BIRD_R, this.targetY));
    this.y += (this.targetY - this.y) * (1 - Math.exp(-11 * dt));

    const aim = this.target;
    if (aim && freq > 0 && !hold && Math.abs(centsOff(freq, aim.note)) <= this.level.tolerance) aim.inTune += dt;

    const dx = this.level.speed * dt;
    for (const g of this.gates) g.x -= dx;
    const last = this.gates[this.gates.length - 1];
    if (last && last.x < this.width + GATE_W - this.level.spacing) this.spawn(last.x + this.level.spacing);

    for (const g of this.gates) {
      if (g.done) continue;
      const overlaps = BIRD_X + BIRD_R > g.x && BIRD_X - BIRD_R < g.x + GATE_W;
      if (overlaps && !g.hit && (this.y - BIRD_R < g.y - this.gapPx / 2 || this.y + BIRD_R > g.y + this.gapPx / 2)) {
        g.hit = true;
        this.streak = 0;
        if (!this.practice) this.lives--;
        this.events.push({ type: 'hit', note: g.note });
        if (this.lives <= 0) {
          g.done = true;
          this.passed++;
          this.finish(false);
          return;
        }
      }
      if (g.x + GATE_W < BIRD_X - BIRD_R) {
        g.done = true;
        this.passed++;
        if (!g.hit) {
          this.cleared++;
          this.streak++;
          this.bestStreak = Math.max(this.bestStreak, this.streak);
          const precise = g.inTune >= IN_TUNE_SECONDS;
          if (precise) this.precise++;
          this.score += 10 + Math.min(this.streak - 1, 10) + (precise ? 5 : 0);
          this.events.push({ type: 'pass', note: g.note, precise });
        }
        if (this.passed >= this.total) this.finish(true);
      }
    }
    this.gates = this.gates.filter((g) => g.x > -GATE_W - 20);
  }

  finish(won) {
    this.over = true;
    this.won = won;
    this.events.push({ type: 'end', won });
  }

  /** 0–3 stars, by share of gates cleared; the third also needs notes in tune. Practice earns none. */
  get stars() {
    if (this.practice) return 0;
    const ratio = this.lesson.notes ? this.cleared / this.total : Math.min(1, this.cleared / 20);
    if (this.lesson.notes && !this.won) return 0;
    const inTune = this.cleared && this.precise / this.cleared >= 0.8;
    return ratio >= 0.95 && inTune ? 3 : ratio >= 0.75 ? 2 : ratio >= 0.5 ? 1 : 0;
  }
}
