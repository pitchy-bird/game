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
const WAIT_AT = BIRD_X + 70; // practice: a gate stops here until its note is played
const WAIT_IN_TUNE = 0.35;
const HELP_EVERY = 5; // seconds of waiting before the note is played again
const GIVE_UP = 15;

/** Average cents above (+) or below (-) the note; null when it was hardly played. */
const lean = (gate) => (gate.frames >= 12 ? gate.sum / gate.frames : null);

export class Game {
  constructor({ lesson, level = 'easy', practice = false, width = 800, random = Math.random }) {
    this.lesson = lesson;
    this.levelName = level;
    this.leans = {}; // note → average cents in this round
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
    this.seconds = 0;
    this.waiting = false;
    this.spawn(Math.min(BIRD_X + 620, Math.max(width * 0.75, BIRD_X + 320)));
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
    this.gates.push({ x, note, y: this.yFor(note), done: false, hit: false, inTune: 0, waited: 0, heard: false, sum: 0, frames: 0 });
    this.spawned++;
  }

  /** Distance to the next gate: longer notes leave more room, so melodies keep their rhythm. */
  get spacing() {
    const beats = this.lesson.beats?.[this.spawned - 1] ?? 1;
    return this.level.spacing * Math.min(2, Math.max(1, 1 + (beats - 1) * 0.5));
  }

  /** Endless flight slowly speeds up. */
  get speed() {
    return this.level.speed * (this.lesson.notes ? 1 : 1 + Math.min(0.4, this.passed * 0.008));
  }

  /** The gate the player is currently aiming for. */
  get target() {
    return this.gates.find((g) => !g.done) || null;
  }

  /**
   * dt in seconds, freq in Hz or -1. hold=true keeps the bird still (note being played to the child).
   * doubt=true: what was heard a moment ago may have been the app itself, so a gate must be earned in one go.
   */
  update(dt, freq, hold = false, doubt = false) {
    if (this.over) return;
    this.seconds += dt;
    if (doubt && this.target?.inTune < WAIT_IN_TUNE) this.target.inTune = 0;
    if (freq > 0 && !hold) this.targetY = this.yFor(freqToMidi(freq));
    else if (this.target?.inTune >= this.level.settled) this.targetY = this.target.y; // played well, then silence: a bow or a plucked string runs out
    else if (!hold) this.targetY += 110 * dt;
    this.targetY = Math.min(BOTTOM - BIRD_R, Math.max(TOP + BIRD_R, this.targetY));
    this.y += (this.targetY - this.y) * (1 - Math.exp(-11 * dt));

    const aim = this.target;
    if (aim && freq > 0 && !hold) aim.heard = true;
    if (aim && freq > 0 && !hold && Math.abs(centsOff(freq, aim.note)) <= this.level.tolerance) aim.inTune += dt;

    // Steady playing close to the note shows whether the child tends to be flat or sharp.
    const cents = aim && freq > 0 && !hold ? centsOff(freq, aim.note) : null;
    if (cents !== null && Math.abs(cents) < 150 && Math.abs(cents - this.lastCents) < 15) { aim.sum += cents; aim.frames++; }
    this.lastCents = cents ?? NaN;

    let dx = this.speed * dt;
    this.waiting = false;
    if (this.practice && aim) {
      if (aim.inTune >= WAIT_IN_TUNE) this.y = this.targetY = this.y + (aim.y - this.y) * (1 - Math.exp(-9 * dt)); // played: glide through
      else if (aim.waited < GIVE_UP && aim.x - dx < WAIT_AT) {
        this.waiting = true;
        dx = 0;
        if (!hold) {
          const before = Math.floor(aim.waited / HELP_EVERY);
          aim.waited += dt;
          if (Math.floor(aim.waited / HELP_EVERY) > before && aim.waited < GIVE_UP) this.events.push({ type: 'help', note: aim.note });
        }
      }
    }
    for (const g of this.gates) g.x -= dx;
    const last = this.gates[this.gates.length - 1];
    if (last && last.x < this.width) this.spawn(last.x + this.spacing);

    for (const g of this.gates) {
      if (g.done) continue;
      const leaning = lean(g);
      if (leaning !== null) this.leans[g.note] = leaning;
      const overlaps = BIRD_X + BIRD_R > g.x && BIRD_X - BIRD_R < g.x + GATE_W;
      if (overlaps && !g.hit && (this.y - BIRD_R < g.y - this.gapPx / 2 || this.y + BIRD_R > g.y + this.gapPx / 2)) {
        g.hit = true;
        this.streak = 0;
        if (!this.practice) this.lives--;
        this.events.push({ type: 'hit', note: g.note, cents: lean(g) });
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
        if (!g.hit && !g.heard) this.streak = 0; // drifted through in silence: no harm, no points
        else if (!g.hit) {
          this.cleared++;
          this.streak++;
          this.bestStreak = Math.max(this.bestStreak, this.streak);
          const precise = g.inTune >= IN_TUNE_SECONDS;
          if (precise) this.precise++;
          const points = 10 + Math.min(this.streak - 1, 10) + (precise ? 5 : 0);
          this.score += points;
          this.events.push({ type: 'pass', note: g.note, cents: lean(g), precise, points, streak: this.streak });
        }
        if (this.passed >= this.total) this.finish(true);
      }
    }
    this.gates = this.gates.filter((g) => g.x > -GATE_W - 20);
  }

  /** Average cents when every note of the round leans the same way: the violin, not the child, is off. Otherwise 0. */
  get mistuned() {
    const all = Object.values(this.leans);
    const mean = all.reduce((sum, c) => sum + c, 0) / all.length;
    return all.length >= 3 && Math.abs(mean) >= 15 && all.every((c) => c * mean > 0 && Math.abs(c) >= 8) ? mean : 0;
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
