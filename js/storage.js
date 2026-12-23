// Progress, statistics, achievements. Everything stays on the device.
const KEY = 'pitchybird.v1';

export const DAILY_GOAL = 15;

export const ACHIEVEMENTS = [
  { id: 'first', icon: '🐤', az: 'İlk uçuş', en: 'First flight', test: (s) => s.games >= 1 },
  { id: 'streak10', icon: '🔥', az: '10 dəqiq nota ardıcıl', en: '10 in a row', test: (s) => s.bestStreak >= 10 },
  { id: 'stars3', icon: '🌟', az: 'İlk 3 ulduz', en: 'First 3 stars', test: (s) => Object.values(s.stars).some((v) => v >= 3) },
  { id: 'gates100', icon: '💯', az: '100 keçid', en: '100 gates', test: (s) => s.cleared >= 100 },
  { id: 'days3', icon: '📅', az: '3 gün ardıcıl', en: '3 days in a row', test: (s) => s.days.streak >= 3 },
  { id: 'melody', icon: '🎵', az: 'İlk mahnı', en: 'First song', test: (s) => (s.stars.twinkle || 0) > 0 || (s.stars.ode || 0) > 0 },
];

export function defaults(lang = 'az') {
  return {
    settings: { lang, names: 'solfege', level: 'easy', practice: false, listen: true, sound: true },
    games: 0, cleared: 0, bestStreak: 0,
    stars: {}, best: {}, notes: {},
    days: { last: '', streak: 0, today: 0 },
    achievements: [],
  };
}

export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export function load(storage, lang) {
  const base = defaults(lang);
  try {
    const saved = JSON.parse(storage.getItem(KEY));
    if (saved && typeof saved === 'object') {
      return { ...base, ...saved, settings: { ...base.settings, ...saved.settings }, days: { ...base.days, ...saved.days } };
    }
  } catch { /* corrupted or blocked storage: start fresh */ }
  return base;
}

export function save(storage, state) {
  try { storage.setItem(KEY, JSON.stringify(state)); } catch { /* private mode */ }
}

export function recordNote(state, midi, ok) {
  const n = (state.notes[midi] ||= { hit: 0, miss: 0 });
  n[ok ? 'hit' : 'miss']++;
}

/** Applies a finished (or abandoned) round; returns newly unlocked achievements. */
export function recordGame(state, game, today = dayKey()) {
  state.games++;
  state.cleared += game.cleared;
  state.bestStreak = Math.max(state.bestStreak, game.bestStreak);
  const id = game.lesson.id;
  if (!game.practice) {
    state.stars[id] = Math.max(state.stars[id] || 0, game.stars);
    state.best[id] = Math.max(state.best[id] || 0, game.score);
  }
  const d = state.days;
  if (d.last !== today) {
    const y = new Date(today + 'T12:00:00');
    y.setDate(y.getDate() - 1);
    d.streak = d.last === dayKey(y) ? d.streak + 1 : 1;
    d.today = 0;
    d.last = today;
  }
  d.today += game.cleared;
  const fresh = ACHIEVEMENTS.filter((a) => !state.achievements.includes(a.id) && a.test(state));
  state.achievements.push(...fresh.map((a) => a.id));
  return fresh;
}

/** Notes the player misses most (at least one miss), worst first. */
export function weakNotes(state, limit = 3) {
  return Object.entries(state.notes)
    .filter(([, v]) => v.miss > 0)
    .map(([midi, v]) => ({ midi: Number(midi), rate: v.miss / (v.hit + v.miss), miss: v.miss }))
    .sort((a, b) => b.rate - a.rate || b.miss - a.miss)
    .slice(0, limit);
}
