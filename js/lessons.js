// Lessons (scales and public-domain melodies), worlds and difficulty levels.
import { parseNote, noteName } from './notes.js';

/** "D4 A4:2" → notes with their length in beats (1 when omitted). */
function seq(text) {
  const parts = text.split(' ').map((p) => p.split(':'));
  return { notes: parts.map(([n]) => parseNote(n)), beats: parts.map(([, b]) => Number(b || 1)) };
}

export const WORLDS = [
  { id: 'steps', icon: '🌱', az: 'İlk addımlar', en: 'First steps' },
  { id: 'fingers', icon: '🖐️', az: 'Barmaq məşqləri', en: 'Finger exercises' },
  { id: 'scales', icon: '🌈', az: 'Qammalar', en: 'Scales' },
  { id: 'songs', icon: '🎵', az: 'Mahnılar', en: 'Songs' },
  { id: 'pieces', icon: '🎻', az: 'Parçalar', en: 'Pieces' },
  { id: 'sky', icon: '🌙', az: 'Sonsuz səma', en: 'Endless sky' },
];

// A lesson opens with a star in the one before it, or in the one named by `after`.
export const LESSONS = [
  { id: 'open', world: 'steps', icon: '🎻', ...seq('D4 A4 D4 A4 G3 D4 A4 E5 A4 D4'), az: 'Açıq simlər', en: 'Open strings' },
  { id: 'dlow', world: 'steps', icon: '🐣', ...seq('D4 E4 F#4 G4 F#4 E4 D4 F#4 G4 A4 G4 D4'), az: 'Re simi', en: 'D string' },
  { id: 'alow', world: 'steps', icon: '🐥', ...seq('A4 B4 C#5 D5 C#5 B4 A4 C#5 D5 E5 D5 A4'), az: 'Lya simi', en: 'A string' },
  { id: 'glow', world: 'steps', icon: '🐻', ...seq('G3 A3 B3 C4 B3 A3 G3 B3 C4 D4 C4 G3'), az: 'Sol simi', en: 'G string' },
  { id: 'elow', world: 'steps', icon: '🦜', ...seq('E5 F#5 G#5 A5 G#5 F#5 E5 G#5 A5 B5 A5 E5'), az: 'Mi simi', en: 'E string' },
  { id: 'first', world: 'fingers', after: 'alow', icon: '☝️', ...seq('D4 E4 E4 D4 A4 B4 B4 A4 D4 E4 A4 B4 A4 D4'), az: 'Birinci barmaq', en: 'First finger' },
  { id: 'second', world: 'fingers', icon: '✌️', ...seq('D4 E4 F#4 F#4 E4 D4 A4 B4 C#5 C#5 B4 A4 F#4 D4'), az: 'İkinci barmaq', en: 'Second finger' },
  { id: 'third', world: 'fingers', icon: '🤟', ...seq('D4 G4 D4 F#4 G4 D4 A4 D5 A4 C#5 D5 A4 G4 D4'), az: 'Üçüncü barmaq', en: 'Third finger' },
  { id: 'rhythm', world: 'fingers', icon: '🥁', ...seq('D4:2 D4 D4 E4:2 E4 E4 F#4:2 F#4 F#4 G4:2 G4 G4 A4:4'), az: 'Uzun və qısa', en: 'Long and short' },
  { id: 'skips', world: 'fingers', icon: '🐸', ...seq('D4 F#4 E4 G4 F#4 A4 G4 B4 A4 C#5 B4 D5 A4 F#4 D4'), az: 'Tullanan notalar', en: 'Skipping notes' },
  { id: 'cross', world: 'fingers', icon: '🦘', ...seq('D4 A4 E4 B4 F#4 C#5 G4 D5 G4 C#5 F#4 B4 E4 A4 D4'), az: 'Simdən simə', en: 'String to string' },
  { id: 'lowtwo', world: 'fingers', icon: '🐌', ...seq('A4 B4 C5 B4 A4 C5 A4 D4 E4 F4 E4 D4 F4 D4'), az: 'Aşağı ikinci barmaq', en: 'Low second finger' },
  { id: 'dmaj', world: 'scales', after: 'elow', icon: '🌞', ...seq('D4 E4 F#4 G4 A4 B4 C#5 D5 C#5 B4 A4 G4 F#4 E4 D4'), az: 'Re major', en: 'D major' },
  { id: 'gmaj', world: 'scales', icon: '🐳', ...seq('G3 A3 B3 C4 D4 E4 F#4 G4 F#4 E4 D4 C4 B3 A3 G3'), az: 'Sol major', en: 'G major' },
  { id: 'amaj', world: 'scales', icon: '🦊', ...seq('A3 B3 C#4 D4 E4 F#4 G#4 A4 G#4 F#4 E4 D4 C#4 B3 A3'), az: 'Lya major', en: 'A major' },
  { id: 'darp', world: 'scales', icon: '🪜', ...seq('D4 F#4 A4 D5 A4 F#4 D4 G3 B3 D4 G4 D4 B3 G3'), az: 'Arpeciolar', en: 'Arpeggios' },
  { id: 'cmaj', world: 'scales', icon: '🐼', ...seq('C4 D4 E4 F4 G4 A4 B4 C5 B4 A4 G4 F4 E4 D4 C4'), az: 'Do major', en: 'C major' },
  { id: 'amin', world: 'scales', icon: '🦉', ...seq('A3 B3 C4 D4 E4 F4 G4 A4 G4 F4 E4 D4 C4 B3 A3'), az: 'Lya minor', en: 'A minor' },
  { id: 'gmaj2', world: 'scales', icon: '🏔️', ...seq('G3 A3 B3 C4 D4 E4 F#4 G4 A4 B4 C5 D5 E5 F#5 G5 F#5 E5 D5 C5 B4 A4 G4 F#4 E4 D4 C4 B3 A3 G3'), az: 'Sol major, iki oktava', en: 'G major, two octaves' },
  { id: 'buns', world: 'songs', after: 'dmaj', icon: '🥐', ...seq('F#4:2 E4:2 D4:4 F#4:2 E4:2 D4:4 D4 D4 D4 D4 E4 E4 E4 E4 F#4:2 E4:2 D4:4'), az: 'İsti kökələr', en: 'Hot Cross Buns' },
  { id: 'clair', world: 'songs', icon: '🌛', ...seq('G4 G4 G4 A4 B4:2 A4:2 G4 B4 A4 A4 G4:4'), az: 'Ay işığında', en: 'Au clair de la lune' },
  { id: 'twinkle', world: 'songs', icon: '⭐', ...seq('D4 D4 A4 A4 B4 B4 A4:2 G4 G4 F#4 F#4 E4 E4 D4:2'), az: 'Parılda, ulduzum', en: 'Twinkle, Twinkle' },
  { id: 'mary', world: 'songs', icon: '🐑', ...seq('F#4 E4 D4 E4 F#4 F#4 F#4:2 E4 E4 E4:2 F#4 A4 A4:2 F#4 E4 D4 E4 F#4 F#4 F#4 F#4 E4 E4 F#4 E4 D4:4'), az: 'Balaca quzu', en: 'Mary Had a Little Lamb' },
  { id: 'hans', world: 'songs', icon: '🎒', ...seq('A4 F#4 F#4:2 G4 E4 E4:2 D4 E4 F#4 G4 A4 A4 A4:2 A4 F#4 F#4:2 G4 E4 E4:2 D4 F#4 A4 A4 D4:4'), az: 'Balaca Hans', en: 'Little Hans' },
  { id: 'ode', world: 'songs', icon: '🎉', ...seq('F#4 F#4 G4 A4 A4 G4 F#4 E4 D4 D4 E4 F#4 F#4:1.5 E4:0.5 E4:2'), az: 'Sevinc nəğməsi', en: 'Ode to Joy' },
  { id: 'farm', world: 'songs', icon: '🚜', ...seq('G4 G4 G4 D4 E4 E4 D4:2 B4 B4 A4 A4 G4:3 D4 G4 G4 G4 D4 E4 E4 D4:2 B4 B4 A4 A4 G4:4'), az: 'Qoca fermer', en: 'Old MacDonald' },
  { id: 'london', world: 'songs', icon: '🌉', ...seq('A4:1.5 B4:0.5 A4 G4 F#4 G4 A4:2 E4 F#4 G4:2 F#4 G4 A4:2 A4:1.5 B4:0.5 A4 G4 F#4 G4 A4:2 E4:2 A4:2 F#4 D4:3'), az: 'London körpüsü', en: 'London Bridge' },
  { id: 'jingle', world: 'songs', icon: '🔔', ...seq('F#4 F#4 F#4:2 F#4 F#4 F#4:2 F#4 A4 D4:1.5 E4:0.5 F#4:4 G4 G4 G4:1.5 G4:0.5 G4 F#4 F#4 F#4:0.5 F#4:0.5 F#4 E4 E4 F#4 E4:2 A4:2'), az: 'Zınqırovlar', en: 'Jingle Bells' },
  { id: 'jacques', world: 'songs', icon: '⏰', ...seq('G4 A4 B4 G4 G4 A4 B4 G4 B4 C5 D5:2 B4 C5 D5:2 D5:0.5 E5:0.5 D5:0.5 C5:0.5 B4 G4 D5:0.5 E5:0.5 D5:0.5 C5:0.5 B4 G4 G4 D4 G4:2 G4 D4 G4:2'), az: 'Yakop qardaş', en: 'Frère Jacques' },
  { id: 'birthday', world: 'songs', icon: '🎂', ...seq('D4:0.75 D4:0.25 E4 D4 G4 F#4:2 D4:0.75 D4:0.25 E4 D4 A4 G4:2 D4:0.75 D4:0.25 D5 B4 G4 F#4 E4 C5:0.75 C5:0.25 B4 G4 A4 G4:2'), az: 'Ad günün mübarək', en: 'Happy Birthday' },
  { id: 'boat', world: 'songs', icon: '🚣', ...seq('D4:1.5 D4:1.5 D4 E4:0.5 F#4:1.5 F#4 E4:0.5 F#4 G4:0.5 A4:3 D5:0.5 D5:0.5 D5:0.5 A4:0.5 A4:0.5 A4:0.5 F#4:0.5 F#4:0.5 F#4:0.5 D4:0.5 D4:0.5 D4:0.5 A4 G4:0.5 F#4 E4:0.5 D4:3'), az: 'Qayıq', en: 'Row Your Boat' },
  { id: 'yankee', world: 'songs', icon: '🎩', ...seq('G4 G4 A4 B4 G4 B4 A4 D4 G4 G4 A4 B4 G4:2 F#4:2 G4 G4 A4 B4 C5 B4 A4 G4 F#4 D4 E4 F#4 G4:2 G4:2'), az: 'Yanki Dudl', en: 'Yankee Doodle' },
  { id: 'saints', world: 'songs', icon: '🎺', ...seq('D4 F#4 G4 A4:5 D4 F#4 G4 A4:5 D4 F#4 G4 A4:2 F#4:2 D4:2 F#4:2 E4:5 F#4 F#4 E4 D4:3 D4 F#4:2 A4 A4 A4 G4:4 F#4 G4 A4:2 F#4:2 D4:2 E4:2 D4:4'), az: 'Şən orkestr', en: 'When the Saints' },
  { id: 'ode2', world: 'pieces', after: 'twinkle', icon: '🎶', ...seq('E4 E4 F#4 D4 E4 F#4:0.5 G4:0.5 F#4 D4 E4 F#4:0.5 G4:0.5 F#4 E4 D4 E4 A3:2 F#4 F#4 G4 A4 A4 G4 F#4 E4 D4 D4 E4 F#4 E4:1.5 D4:0.5 D4:2'), az: 'Bethoven: Sevinc nəğməsi', en: 'Beethoven: Ode to Joy' },
  { id: 'aura', world: 'pieces', icon: '🍃', ...seq('D4 G4 F#4 G4 A4 E4 A4:2 G4 F#4 E4 F#4 G4:4 D4 G4 F#4 G4 A4 E4 A4:2 G4 F#4 E4 F#4 G4:4'), az: 'Pulton: Aura Li', en: 'Poulton: Aura Lee' },
  { id: 'canon', world: 'pieces', icon: '🕊️', ...seq('F#5:2 E5:2 D5:2 C#5:2 B4:2 A4:2 B4:2 C#5:2 D5:2 C#5:2 B4:2 A4:2 G4:2 F#4:2 G4:2 E4:2 D4:4'), az: 'Paxelbel: Kanon', en: 'Pachelbel: Canon' },
  { id: 'lullaby', world: 'pieces', icon: '😴', ...seq('F#4:0.5 F#4:0.5 A4:1.5 F#4:0.5 F#4 A4:2 F#4:0.5 A4:0.5 D5 C#5:1.5 B4:0.5 B4 A4 E4:0.5 F#4:0.5 G4 E4 E4:0.5 F#4:0.5 G4:2 E4:0.5 G4:0.5 C#5:0.5 B4:0.5 A4 C#5 D5:3'), az: 'Brams: Layla', en: 'Brahms: Lullaby' },
  { id: 'minuet', world: 'pieces', icon: '💃', ...seq('D5 G4:0.5 A4:0.5 B4:0.5 C5:0.5 D5 G4 G4 E5 C5:0.5 D5:0.5 E5:0.5 F#5:0.5 G5 G4 G4 C5 D5:0.5 C5:0.5 B4:0.5 A4:0.5 B4 C5:0.5 B4:0.5 A4:0.5 G4:0.5 A4 B4:0.5 A4:0.5 G4:0.5 F#4:0.5 G4:3'), az: 'Petsold: Menuet', en: 'Petzold: Minuet' },
  { id: 'free', world: 'sky', icon: '🚀', notes: null, pool: seq('G3 A3 B3 C4 D4 E4 F#4 G4 A4 B4 C5 D5 E5').notes, az: 'Sonsuz uçuş', en: 'Endless flight' },
];

/** The lesson that must earn a star first; null for the very first one. Endless flight takes a star from any lesson. */
export const lessonBefore = (l) => LESSONS.find((o) => o.id === l.after) || LESSONS[LESSONS.indexOf(l) - 1] || null;

/** A personal lesson made of the notes the child misses most. */
export function weakLesson(midis, random = Math.random) {
  const notes = [];
  while (notes.length < 12) {
    const options = midis.length > 1 ? midis.filter((m) => m !== notes[notes.length - 1]) : midis;
    notes.push(options[Math.floor(random() * options.length)]);
  }
  return { id: 'weak', world: 'steps', icon: '🎯', notes, beats: notes.map(() => 1), extra: true, az: 'Çətin notalar', en: 'Tricky notes' };
}

/* ---------- the player's own songs ---------- */

export const SONG_MIN = 3;
export const SONG_MAX = 64;
export const SONGS_MAX = 20;
const LOWEST = 55; // G3, the open G string
const HIGHEST = 83; // B5, fourth finger on the E string
const okNote = (n) => Number.isInteger(n) && n >= LOWEST && n <= HIGHEST;
const okBeat = (b) => typeof b === 'number' && b >= 0.25 && b <= 8;

/** Names end up in the page, so keep them short and free of markup. */
export const cleanName = (name) => String(name ?? '').replace(/[<>&"'`]/g, '').trim().slice(0, 24);

/** [[62, 1], [64, 2]] → "D4 E4:2", the format used to pass songs on. */
export const songCode = (items) => items.map(([n, b]) => noteName(n) + (b === 1 ? '' : ':' + b)).join(' ');

/** Reads a song code; null when anything in it is wrong. */
export function parseSong(code) {
  try {
    const { notes, beats } = seq(code.trim().replace(/♯/g, '#').split(/[\s,]+/).map((p) => p[0]?.toUpperCase() + p.slice(1)).join(' '));
    if (notes.length < SONG_MIN || notes.length > SONG_MAX || !notes.every(okNote) || !beats.every(okBeat)) return null;
    return notes.map((n, i) => [n, beats[i]]);
  } catch {
    return null;
  }
}

/** Keeps only well-formed songs from saved data. */
export const cleanSongs = (songs) => songs
  .filter((s) => s && typeof s.id === 'string' && /^my-[a-z0-9]+$/.test(s.id) && Array.isArray(s.notes) && Array.isArray(s.beats)
    && s.notes.length === s.beats.length && s.notes.length >= SONG_MIN && s.notes.length <= SONG_MAX && s.notes.every(okNote) && s.beats.every(okBeat))
  .map((s) => ({ id: s.id, name: cleanName(s.name) || '🎼', notes: s.notes, beats: s.beats }))
  .slice(0, SONGS_MAX);

export const songLesson = (song) => ({ id: song.id, world: 'songs', icon: '🎼', notes: song.notes, beats: song.beats, extra: true, az: song.name, en: song.name });

// gap: opening height in semitones; speed: world units per second; spacing: distance between gates;
// tolerance: how many cents off still counts as in tune.
// settled: seconds in tune after which the bird keeps its height even when the sound stops.
export const LEVELS = {
  easy: { gap: 6.5, speed: 95, spacing: 340, lives: 5, tolerance: 45, settled: 0.25 },
  medium: { gap: 4.6, speed: 125, spacing: 310, lives: 3, tolerance: 30, settled: 0.35 },
  hard: { gap: 3.4, speed: 150, spacing: 290, lives: 3, tolerance: 20, settled: 0.5 },
};

/** Visible pitch range for a lesson: zoom in so small ranges are easier to aim at. */
export function rangeFor(lesson) {
  const notes = lesson.notes || lesson.pool;
  let lo = Math.min(...notes) - 2.5;
  let hi = Math.max(...notes) + 2.5;
  const MIN_SPAN = 14;
  if (hi - lo < MIN_SPAN) {
    const pad = (MIN_SPAN - (hi - lo)) / 2;
    lo -= pad;
    hi += pad;
  }
  return { lo, hi };
}
