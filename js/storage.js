// Progress, statistics, achievements. Everything stays on the device.
import { BIRD_COLORS, OUTFITS } from './rewards.js';
import { LESSONS, cleanSongs } from './lessons.js';

export const KEY = 'pitchybird.v1';
const LOG_DAYS = 60;
const RECENT = 10; // how many of the latest tries decide whether a note is "tricky"

export const DAILY_GOAL = 15;

const songs = LESSONS.filter((l) => l.world === 'songs');
export const ACHIEVEMENTS = [
  { id: 'first', icon: '🐤', az: 'İlk uçuş', en: 'First flight', test: (s) => s.games >= 1 },
  { id: 'streak10', icon: '🔥', az: '10 keçid ardıcıl', en: '10 gates in a row', test: (s) => s.bestStreak >= 10 },
  { id: 'stars3', icon: '🌟', az: 'İlk 3 ulduz', en: 'First 3 stars', test: (s) => Object.values(s.stars).some((v) => v >= 3) },
  { id: 'melody', icon: '🎵', az: 'İlk mahnı', en: 'First song', test: (s) => songs.some((l) => s.stars[l.id] > 0) },
  { id: 'hold', icon: '🎈', az: '5 saniyəlik uzun nota', en: '5-second long note', test: (s) => Object.values(s.hold).some((v) => v >= 5) },
  { id: 'ear', icon: '👂', az: 'İti qulaq: səhvsiz oyun', en: 'Sharp ears: a perfect quiz', test: (s) => s.quiz.perfect >= 1 },
  { id: 'plan', icon: '🧩', az: 'Tam məşq: üç addım bir gündə', en: 'Full practice: three steps in a day', test: (s) => s.plan.full >= 1 },
  { id: 'gates100', icon: '💯', az: '100 keçid', en: '100 gates', test: (s) => s.cleared >= 100 },
  { id: 'days3', icon: '📅', az: '3 gün ardıcıl', en: '3 days in a row', test: (s) => s.days.streak >= 3 },
  { id: 'days7', icon: '🏆', az: '7 gün ardıcıl', en: '7 days in a row', test: (s) => s.days.streak >= 7 },
  { id: 'gates500', icon: '🦅', az: '500 keçid', en: '500 gates', test: (s) => s.cleared >= 500 },
  { id: 'gold', icon: '🥇', az: 'İlk qızıl medal', en: 'First gold medal', test: (s) => Object.values(s.medals).some((v) => v >= 3) },
  { id: 'songs', icon: '🎼', az: 'Bütün mahnılar', en: 'Every song', test: (s) => songs.every((l) => s.stars[l.id] > 0) },
];

export function defaults(lang = 'az') {
  return {
    settings: { lang, names: 'solfege', level: 'easy', practice: false, listen: true, tone: 'long', sound: true, hints: 'board', tuning: 440, anyOctave: false, unlockAll: false },
    look: { color: 'yellow', outfit: 'none' },
    metronome: { bpm: 72, beats: 4 },
    tutorial: false,
    games: 0, cleared: 0, bestStreak: 0,
    stars: {}, medals: {}, best: {}, notes: {}, hold: {}, quiz: { perfect: 0 },
    days: { last: '', streak: 0 },
    log: {}, // day → { gates, precise, seconds, tries }
    plan: { day: '', done: [], full: 0 }, // today's three steps, and on how many days all were done
    achievements: [],
    songs: [], // the player's own songs: { id, name, notes, beats }
  };
}

const ALLOWED = {
  lang: ['az', 'en'], names: ['solfege', 'letters'], level: ['easy', 'medium', 'hard'], tuning: [440, 441, 442],
  practice: [true, false], listen: [true, false], tone: ['short', 'long', 'always'], sound: [true, false], hints: ['board', 'staff', 'off'], anyOctave: [true, false], unlockAll: [true, false],
};
const count = (v, max = 1e7) => (Number.isFinite(v) && v > 0 ? Math.min(v, max) : 0);
const whole = (v, max) => Math.floor(count(v, max));
/** Keeps the entries whose key fits and passes each value through fix(). */
const cleanMap = (map, keyOk, fix) => Object.fromEntries(Object.entries(map).filter(([k]) => keyOk.test(k)).map(([k, v]) => [k, fix(v)]));
const ID = /^[\w-]{1,40}$/;
const MIDI = /^\d{2,3}$/;
const DAY = /^\d{4}-\d\d-\d\d$/;
const isObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export function addDays(key, n) {
  const d = new Date(key + 'T12:00:00');
  d.setDate(d.getDate() + n);
  return dayKey(d);
}

export function load(storage, lang, key = KEY) {
  const base = defaults(lang);
  let saved = null;
  try { saved = JSON.parse(storage.getItem(key)); } catch { /* corrupted or blocked storage: start fresh */ }
  if (!isObject(saved)) return base;
  // Take only fields of the expected shape, so an old or damaged save can never break the app.
  for (const [field, value] of Object.entries(base)) {
    const v = saved[field];
    if (Array.isArray(value)) { if (Array.isArray(v)) base[field] = v; }
    else if (isObject(value)) { if (isObject(v)) base[field] = { ...value, ...v }; }
    else if (typeof v === typeof value) base[field] = v;
  }
  const clean = defaults(lang);
  for (const [key, options] of Object.entries(ALLOWED)) if (!options.includes(base.settings[key])) base.settings[key] = clean.settings[key];
  base.songs = cleanSongs(base.songs);
  for (const field of ['games', 'cleared', 'bestStreak']) base[field] = whole(base[field]);
  base.stars = cleanMap(base.stars, ID, (v) => whole(v, 3));
  base.medals = cleanMap(base.medals, ID, (v) => whole(v, 3));
  base.best = cleanMap(base.best, ID, (v) => whole(v));
  base.hold = cleanMap(base.hold, MIDI, (v) => count(v, 3600));
  base.notes = cleanMap(base.notes, MIDI, (v) => ({ hit: whole(v?.hit), miss: whole(v?.miss), recent: String(v?.recent ?? '').replace(/[^01]/g, '').slice(-RECENT), ...(Number.isFinite(v?.off) ? { off: v.off } : {}) }));
  base.log = cleanMap(base.log, DAY, (v) => ({ gates: whole(v?.gates), precise: whole(v?.precise), seconds: count(v?.seconds, 86400), tries: whole(v?.tries ?? v?.gates) }));
  base.quiz = { perfect: whole(base.quiz.perfect) };
  base.days = DAY.test(base.days.last) ? { last: base.days.last, streak: whole(base.days.streak) } : clean.days;
  base.plan = { day: DAY.test(base.plan.day) ? base.plan.day : '', done: PLAN.filter((p) => [].concat(base.plan.done).includes(p)), full: whole(base.plan.full) };
  base.achievements = base.achievements.filter((a) => typeof a === 'string');
  const { metronome: m } = base;
  if (!(m.bpm >= 40 && m.bpm <= 208) || ![2, 3, 4].includes(m.beats)) base.metronome = clean.metronome;
  if (!BIRD_COLORS.some((c) => c.id === base.look.color)) base.look.color = 'yellow';
  if (!OUTFITS.some((o) => o.id === base.look.outfit)) base.look.outfit = 'none';
  return base;
}

export function save(storage, state, key = KEY) {
  try { storage.setItem(key, JSON.stringify(state)); } catch { /* private mode */ }
}

export const totalStars = (state) => LESSONS.reduce((sum, l) => sum + (state.stars[l.id] || 0), 0);

export function recordNote(state, midi, ok, cents = null) {
  const n = state.notes[midi] = state.notes[midi] || { hit: 0, miss: 0, recent: '' };
  n[ok ? 'hit' : 'miss']++;
  if (cents !== null) n.off = Math.round(n.off === undefined ? cents : n.off * 0.6 + cents * 0.4);
  n.recent = ((n.recent || '') + (ok ? '1' : '0')).slice(-RECENT);
}

/** Adds practice to today's log and keeps the day streak. */
export function recordPractice(state, { gates = 0, precise = 0, seconds = 0, tries = gates }, today = dayKey()) {
  const day = state.log[today] = state.log[today] || { gates: 0, precise: 0, seconds: 0, tries: 0 };
  day.gates += gates;
  day.precise += precise;
  day.seconds += seconds;
  day.tries += tries;
  for (const key of Object.keys(state.log)) if (key < addDays(today, -LOG_DAYS)) delete state.log[key];
  if (gates > 0 && state.days.last !== today) {
    state.days.streak = state.days.last === addDays(today, -1) ? state.days.streak + 1 : 1;
    state.days.last = today;
  }
}

/** The streak still alive today: it is lost once a whole day is skipped. */
export const currentStreak = (state, today = dayKey()) => (state.days.last >= addDays(today, -1) ? state.days.streak : 0);

/** A good practice in three short steps. */
export const PLAN = ['tuner', 'hold', 'lesson'];
export const planDone = (state, today = dayKey()) => (state.plan.day === today ? state.plan.done : []);
/** Ticks off a step of today's practice; true when it was the last one. */
export function planStep(state, step, today = dayKey()) {
  const done = planDone(state, today);
  if (done.includes(step)) return false;
  state.plan = { ...state.plan, day: today, done: [...done, step] };
  if (state.plan.done.length < PLAN.length) return false;
  state.plan.full++;
  return true;
}

export const goalReached = (state, today = dayKey()) => (state.log[today]?.gates || 0) >= DAILY_GOAL;

export function awardNew(state) {
  const fresh = ACHIEVEMENTS.filter((a) => !state.achievements.includes(a.id) && a.test(state));
  state.achievements.push(...fresh.map((a) => a.id));
  return fresh;
}

/** 1 bronze, 2 silver, 3 gold: the hardest level on which a lesson got 3 stars. */
export const MEDALS = ['', '🥉', '🥈', '🥇'];
const LEVEL_ORDER = ['easy', 'medium', 'hard'];
const lesson3 = (game) => !!game.lesson.notes && game.stars === 3;

/** Applies a finished (or abandoned) round; returns newly unlocked achievements. */
export function recordGame(state, game, today = dayKey()) {
  state.games++;
  state.cleared += game.cleared;
  state.bestStreak = Math.max(state.bestStreak, game.bestStreak);
  const id = game.lesson.id;
  if (!game.practice && !game.lesson.extra) {
    state.stars[id] = Math.max(state.stars[id] || 0, game.stars);
    if (lesson3(game)) state.medals[id] = Math.max(state.medals[id] || 0, LEVEL_ORDER.indexOf(game.levelName) + 1);
    state.best[id] = Math.max(state.best[id] || 0, game.score);
  }
  recordPractice(state, { gates: game.cleared, precise: game.precise, seconds: game.seconds, tries: game.passed }, today);
  return awardNew(state);
}

const REST_AFTER = 20 * 60;
/** Small hands need a break: true when today's practice has just passed another 20 minutes. */
export const restDue = (before, now) => Math.floor(now / REST_AFTER) > Math.floor(before / REST_AFTER);
export const secondsToday = (state, today = dayKey()) => state.log[today]?.seconds || 0;

/** Notes missed most in the latest tries, worst first. */
export function weakNotes(state, limit = 3) {
  return Object.entries(state.notes)
    .map(([midi, v]) => {
      const recent = v.recent || '';
      const miss = [...recent].filter((r) => r === '0').length;
      return { midi: Number(midi), rate: recent ? miss / recent.length : 0, miss, off: v.off ?? 0 };
    })
    .filter((w) => w.miss > 0)
    .sort((a, b) => b.rate - a.rate || b.miss - a.miss)
    .slice(0, limit);
}

/** Totals for the seven days ending at `end`, plus one entry per day (oldest first). */
export function weekSummary(state, end = dayKey()) {
  const days = Array.from({ length: 7 }, (_, i) => {
    const key = addDays(end, i - 6);
    return { key, ...(state.log[key] || { gates: 0, precise: 0, seconds: 0, tries: 0 }) };
  });
  const sum = (k) => days.reduce((total, d) => total + d[k], 0);
  return { days, gates: sum('gates'), precise: sum('precise'), tries: sum('tries'), seconds: sum('seconds'), active: days.filter((d) => d.gates > 0).length };
}
