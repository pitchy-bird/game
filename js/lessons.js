// Lessons (scales and public-domain melodies), worlds and difficulty levels.
import { parseNote } from './notes.js';

/** "D4 A4:2" → notes with their length in beats (1 when omitted). */
function seq(text) {
  const parts = text.split(' ').map((p) => p.split(':'));
  return { notes: parts.map(([n]) => parseNote(n)), beats: parts.map(([, b]) => Number(b || 1)) };
}

export const WORLDS = [
  { id: 'steps', icon: '🌱', az: 'İlk addımlar', en: 'First steps' },
  { id: 'scales', icon: '🌈', az: 'Qammalar', en: 'Scales' },
  { id: 'songs', icon: '🎵', az: 'Mahnılar', en: 'Songs' },
  { id: 'sky', icon: '🌙', az: 'Sonsuz səma', en: 'Endless sky' },
];

export const LESSONS = [
  { id: 'open', world: 'steps', icon: '🎻', ...seq('D4 A4 D4 A4 G3 D4 A4 E5 A4 D4'), az: 'Açıq simlər', en: 'Open strings' },
  { id: 'dlow', world: 'steps', icon: '🐣', ...seq('D4 E4 F#4 G4 F#4 E4 D4 F#4 G4 A4 G4 D4'), az: 'Re simi', en: 'D string' },
  { id: 'alow', world: 'steps', icon: '🐥', ...seq('A4 B4 C#5 D5 C#5 B4 A4 C#5 D5 E5 D5 A4'), az: 'Lya simi', en: 'A string' },
  { id: 'glow', world: 'steps', icon: '🐻', ...seq('G3 A3 B3 C4 B3 A3 G3 B3 C4 D4 C4 G3'), az: 'Sol simi', en: 'G string' },
  { id: 'dmaj', world: 'scales', icon: '🌞', ...seq('D4 E4 F#4 G4 A4 B4 C#5 D5 C#5 B4 A4 G4 F#4 E4 D4'), az: 'Re major', en: 'D major' },
  { id: 'gmaj', world: 'scales', icon: '🐳', ...seq('G3 A3 B3 C4 D4 E4 F#4 G4 F#4 E4 D4 C4 B3 A3 G3'), az: 'Sol major', en: 'G major' },
  { id: 'amaj', world: 'scales', icon: '🦊', ...seq('A3 B3 C#4 D4 E4 F#4 G#4 A4 G#4 F#4 E4 D4 C#4 B3 A3'), az: 'Lya major', en: 'A major' },
  { id: 'clair', world: 'songs', icon: '🌛', ...seq('G4 G4 G4 A4 B4:2 A4:2 G4 B4 A4 A4 G4:4'), az: 'Ay işığında', en: 'Au clair de la lune' },
  { id: 'twinkle', world: 'songs', icon: '⭐', ...seq('D4 D4 A4 A4 B4 B4 A4:2 G4 G4 F#4 F#4 E4 E4 D4:2'), az: 'Parılda, ulduzum', en: 'Twinkle, Twinkle' },
  { id: 'mary', world: 'songs', icon: '🐑', ...seq('F#4 E4 D4 E4 F#4 F#4 F#4:2 E4 E4 E4:2 F#4 A4 A4:2 F#4 E4 D4 E4 F#4 F#4 F#4 F#4 E4 E4 F#4 E4 D4:4'), az: 'Balaca quzu', en: 'Mary Had a Little Lamb' },
  { id: 'ode', world: 'songs', icon: '🎉', ...seq('F#4 F#4 G4 A4 A4 G4 F#4 E4 D4 D4 E4 F#4 F#4:1.5 E4:0.5 E4:2'), az: 'Sevinc nəğməsi', en: 'Ode to Joy' },
  { id: 'london', world: 'songs', icon: '🌉', ...seq('A4:1.5 B4:0.5 A4 G4 F#4 G4 A4:2 E4 F#4 G4:2 F#4 G4 A4:2 A4:1.5 B4:0.5 A4 G4 F#4 G4 A4:2 E4:2 A4:2 F#4 D4:3'), az: 'London körpüsü', en: 'London Bridge' },
  { id: 'jingle', world: 'songs', icon: '🔔', ...seq('F#4 F#4 F#4:2 F#4 F#4 F#4:2 F#4 A4 D4:1.5 E4:0.5 F#4:4 G4 G4 G4:1.5 G4:0.5 G4 F#4 F#4 F#4:0.5 F#4:0.5 F#4 E4 E4 F#4 E4:2 A4:2'), az: 'Zınqırovlar', en: 'Jingle Bells' },
  { id: 'jacques', world: 'songs', icon: '⏰', ...seq('G4 A4 B4 G4 G4 A4 B4 G4 B4 C5 D5:2 B4 C5 D5:2 D5:0.5 E5:0.5 D5:0.5 C5:0.5 B4 G4 D5:0.5 E5:0.5 D5:0.5 C5:0.5 B4 G4 G4 D4 G4:2 G4 D4 G4:2'), az: 'Yakop qardaş', en: 'Frère Jacques' },
  { id: 'birthday', world: 'songs', icon: '🎂', ...seq('D4:0.75 D4:0.25 E4 D4 G4 F#4:2 D4:0.75 D4:0.25 E4 D4 A4 G4:2 D4:0.75 D4:0.25 D5 B4 G4 F#4 E4 C5:0.75 C5:0.25 B4 G4 A4 G4:2'), az: 'Ad günün mübarək', en: 'Happy Birthday' },
  { id: 'free', world: 'sky', icon: '🚀', notes: null, pool: seq('G3 A3 B3 C4 D4 E4 F#4 G4 A4 B4 C5 D5 E5').notes, az: 'Sonsuz uçuş', en: 'Endless flight' },
];

/** A personal lesson made of the notes the child misses most. */
export function weakLesson(midis, random = Math.random) {
  const notes = [];
  while (notes.length < 12) {
    const options = midis.length > 1 ? midis.filter((m) => m !== notes.at(-1)) : midis;
    notes.push(options[Math.floor(random() * options.length)]);
  }
  return { id: 'weak', world: 'steps', icon: '🎯', notes, beats: notes.map(() => 1), extra: true, az: 'Çətin notalar', en: 'Tricky notes' };
}

// gap: opening height in semitones; speed: world units per second; spacing: distance between gates;
// tolerance: how many cents off still counts as in tune.
export const LEVELS = {
  easy: { gap: 6.5, speed: 95, spacing: 340, lives: 5, tolerance: 45 },
  medium: { gap: 4.6, speed: 125, spacing: 310, lives: 3, tolerance: 30 },
  hard: { gap: 3.2, speed: 165, spacing: 280, lives: 3, tolerance: 20 },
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
