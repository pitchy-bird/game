import test from 'node:test';
import assert from 'node:assert/strict';
import { Game, TOP, BOTTOM, BIRD_R } from '../js/game.js';
import { LESSONS, LEVELS, rangeFor } from '../js/lessons.js';
import { midiToFreq } from '../js/notes.js';
import { load, save, recordGame, recordNote, weakNotes, defaults } from '../js/storage.js';

const DT = 1 / 60;
/** Plays a perfect (or silent) round. */
function play(game, perfect = true, seconds = 200) {
  for (let i = 0; i < seconds / DT && !game.over; i++) {
    const t = game.target;
    game.update(DT, perfect && t ? midiToFreq(t.note) : -1);
  }
  return game;
}

test('a perfect player wins every lesson on every level with 3 stars', () => {
  for (const lesson of LESSONS.filter((l) => l.notes))
    for (const level of Object.keys(LEVELS))
      for (const width of [340, 800, 1400]) {
        const g = play(new Game({ lesson, level, width }));
        assert.ok(g.won, `${lesson.id} ${level} ${width}`);
        assert.equal(g.cleared, lesson.notes.length, `${lesson.id} ${level} ${width}`);
        assert.equal(g.stars, 3);
      }
});

test('silence loses all lives and earns no stars', () => {
  const g = play(new Game({ lesson: LESSONS[0], level: 'medium' }), false);
  assert.ok(g.over && !g.won);
  assert.equal(g.lives, 0);
  assert.equal(g.stars, 0);
});

test('practice mode never ends in a loss and gives no stars', () => {
  const g = play(new Game({ lesson: LESSONS[0], practice: true }), false);
  assert.ok(g.over && g.won);
  assert.equal(g.lives, LEVELS.easy.lives);
  assert.equal(g.stars, 0);
});

test('endless mode keeps spawning', () => {
  const g = play(new Game({ lesson: LESSONS.at(-1) }), true, 120);
  assert.ok(!g.over && g.cleared > 20);
});

test('hold freezes the bird; position stays in bounds', () => {
  const g = new Game({ lesson: LESSONS[0] });
  const y = g.y;
  g.update(1, -1, true);
  assert.equal(g.y, y);
  for (let i = 0; i < 600; i++) g.update(DT, 5000);
  assert.ok(g.y >= TOP + BIRD_R - 0.1 && g.y <= BOTTOM);
});

test('every lesson note is inside its visible range and violin range', () => {
  for (const l of LESSONS) {
    const { lo, hi } = rangeFor(l);
    for (const n of l.notes || l.pool) assert.ok(n > lo && n < hi && n >= 55 && n <= 76, `${l.id} ${n}`);
  }
});

test('progress is saved, day streak counts, corrupted data is ignored', () => {
  const mem = new Map();
  const storage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };
  const s = load(storage, 'az');
  const g = play(new Game({ lesson: LESSONS[0] }));
  const fresh = recordGame(s, g, '2027-01-01');
  assert.ok(fresh.some((a) => a.id === 'first') && fresh.some((a) => a.id === 'stars3'));
  recordGame(s, g, '2027-01-02');
  assert.equal(s.days.streak, 2);
  assert.equal(s.days.today, g.cleared);
  recordGame(s, g, '2027-01-05');
  assert.equal(s.days.streak, 1);
  save(storage, s);
  assert.equal(load(storage).games, 3);
  mem.set('pitchybird.v1', '{oops');
  assert.deepEqual(load(storage), defaults());
});

test('weak notes are ranked by miss rate', () => {
  const s = defaults();
  recordNote(s, 69, true); recordNote(s, 69, false); recordNote(s, 62, false); recordNote(s, 64, true);
  assert.deepEqual(weakNotes(s).map((w) => w.midi), [62, 69]);
});

test('playing a neighbouring or out-of-tune note never earns 3 stars', () => {
  for (const level of Object.keys(LEVELS))
    for (const off of [1, -1, 0.6]) {
      const g = new Game({ lesson: LESSONS[2], level });
      for (let i = 0; i < 12000 && !g.over; i++) g.update(DT, midiToFreq(g.target.note + off));
      assert.ok(g.stars < 3, `${level} ${off}`);
      assert.ok(g.precise <= 1, `${level} ${off}: ${g.precise}`);
    }
});
