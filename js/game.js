// Game simulation: time-based, no DOM, so it can be unit tested.
import { freqToMidi, centsOff } from './notes.js';
import { LEVELS, rangeFor } from './lessons.js';

export const WORLD_H = 600;
export const TOP = 40;
export const BOTTOM = 560;
export const BIRD_X = 150;
export const BIRD_R = 18;
export const GATE_W = 70;
const PRECISE = 0.8; // share of the ring that makes a gate precise: a short bow passes, but earns less
const SETTLED = 0.3; // seconds in tune after which silence no longer makes the bird sink
const OPEN_AT = BIRD_X + BIRD_R + 6; // practice: here a gate must be open
const LEFT = BIRD_X - BIRD_R - GATE_W; // here a gate is behind the bird
const BRAKE = 6; // practice: how softly a gate stops, per second
const PRACTICE_BOW = 2.5; // seconds in tune that open a gate in practice
const PROOF = 0.35; // practice: this much in one go before it counts (see `doubt`)
const GLIDE = 1.5; // practice: an opened gate is passed a little faster
const THINK = 0.6; // practice: seconds to find a note that is not played first
const HELP_EVERY = 5; // seconds of waiting before the note is played again
const GIVE_UP = 15;

/** Average cents above (+) or below (-) the note; null when it was hardly played. */
const lean = (gate) => (gate.frames >= 12 ? gate.sum / gate.frames : null);

export class Game {
  /** lead: practice: seconds in which each note is played to the child before it is their turn. */
  constructor({ lesson, level = 'easy', practice = false, lead = 0, width = 800, random = Math.random }) {
    this.lead = Math.max(THINK, lead);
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
    this.moved = 0; // how far the world moved in the last update
    this.rhythmic = !!lesson.beats?.some((b) => b !== lesson.beats[0]);
    this.spawn(practice ? LEFT + this.spacing : Math.min(BIRD_X + 620, Math.max(width * 0.75, BIRD_X + 320)));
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
    const need = this.practice ? PRACTICE_BOW : (this.level.bow * this.level.speed) / this.speed;
    this.gates.push({ x, note, y: this.yFor(note), need: need * this.share(this.spawned), done: false, hit: false, inTune: 0, run: 0, waited: 0, heard: false, sum: 0, frames: 0 });
    this.spawned++;
  }

  /** How long note `i` lasts: exercises have full bows, melodies keep their rhythm with shorter and longer ones. */
  share(i) {
    return this.rhythmic ? 0.75 * Math.min(2, Math.max(1, 1 + (this.lesson.beats[i] - 1) * 0.5)) : 1;
  }

  /**
   * Distance to the next gate. Its note is played on the way there, so its own length decides.
   * In practice it is just far enough to listen and then play one full bow without ever stopping.
   */
  get spacing() {
    const share = this.share(Math.min(this.spawned, this.total - 1));
    return this.practice ? OPEN_AT - LEFT + this.speed / BRAKE + (this.lead + PRACTICE_BOW * share) * this.speed : this.level.spacing * share;
  }

  /** Practice: where a gate waits. It comes closer while its note sounds, so whoever plays keeps flying. */
  stopFor(gate) {
    const played = gate.inTune + (gate.run < PROOF ? gate.run : 0);
    return OPEN_AT + Math.max(0, gate.need - played) * this.speed;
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
    const aim = this.target;
    const plays = freq > 0 && !hold;
    const right = plays && !!aim && Math.abs(centsOff(freq, aim.note)) <= this.level.tolerance;
    if (aim && doubt) aim.run = 0;
    if (aim && plays) aim.heard = true;
    if (right) {
      const before = aim.run;
      const proof = this.practice ? PROOF : 0;
      aim.run += dt;
      if (aim.run >= proof) aim.inTune += before < proof ? aim.run : dt;
    }
    const earned = !!aim && aim.inTune >= aim.need;

    if (earned) this.targetY = aim.y; // a full bow: glide through, whatever comes after it
    else if (plays) this.targetY = this.yFor(freqToMidi(freq));
    else if (aim?.inTune >= SETTLED) this.targetY = aim.y; // the bow turns or runs out
    else if (!hold) this.targetY += 110 * dt;
    this.targetY = Math.min(BOTTOM - BIRD_R, Math.max(TOP + BIRD_R, this.targetY));
    this.y += (this.targetY - this.y) * (1 - Math.exp(-11 * dt));

    // Steady playing close to the note shows whether the child tends to be flat or sharp.
    const cents = aim && freq > 0 && !hold ? centsOff(freq, aim.note) : null;
    if (cents !== null && Math.abs(cents) < 150 && Math.abs(cents - this.lastCents) < 15) { aim.sum += cents; aim.frames++; }
    this.lastCents = cents ?? NaN;

    let dx = this.speed * dt;
    this.waiting = false;
    if (this.practice && aim) {
      if (earned) dx *= GLIDE;
      else if (aim.waited < GIVE_UP) {
        const room = Math.max(0, aim.x - this.stopFor(aim));
        dx = Math.min(dx, room * (1 - Math.exp(-BRAKE * dt)));
        this.waiting = !right && room < 10;
        if (this.waiting && !hold) { // never interrupts a child who is playing the note
          const before = Math.floor(aim.waited / HELP_EVERY);
          aim.waited += dt;
          if (Math.floor(aim.waited / HELP_EVERY) > before && aim.waited < GIVE_UP) this.events.push({ type: 'help', note: aim.note });
        }
      }
    }
    this.moved = dx;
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
      if (g.x < LEFT) {
        g.done = true;
        this.passed++;
        if (!g.hit && !g.heard) this.streak = 0; // drifted through in silence: no harm, no points
        else if (!g.hit) {
          this.cleared++;
          this.streak++;
          this.bestStreak = Math.max(this.bestStreak, this.streak);
          const precise = g.inTune >= g.need * PRECISE;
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
