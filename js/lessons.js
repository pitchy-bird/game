// Lessons (scales and public-domain melodies) and difficulty levels.
import { parseNote } from './notes.js';

const seq = (s) => s.split(' ').map(parseNote);

export const LESSONS = [
  { id: 'open', icon: '🎻', notes: seq('D4 A4 D4 A4 G3 D4 A4 E5 A4 D4'), az: 'Açıq simlər', en: 'Open strings' },
  { id: 'dlow', icon: '🐣', notes: seq('D4 E4 F#4 G4 F#4 E4 D4 F#4 G4 A4 G4 D4'), az: 'İlk barmaqlar', en: 'First fingers' },
  { id: 'dmaj', icon: '🌈', notes: seq('D4 E4 F#4 G4 A4 B4 C#5 D5 C#5 B4 A4 G4 F#4 E4 D4'), az: 'Re major qamması', en: 'D major scale' },
  { id: 'gmaj', icon: '🐳', notes: seq('G3 A3 B3 C4 D4 E4 F#4 G4 F#4 E4 D4 C4 B3 A3 G3'), az: 'Sol major qamması', en: 'G major scale' },
  { id: 'twinkle', icon: '⭐', notes: seq('D4 D4 A4 A4 B4 B4 A4 G4 G4 F#4 F#4 E4 E4 D4'), az: 'Parılda, ulduzum', en: 'Twinkle, Twinkle' },
  { id: 'ode', icon: '🎉', notes: seq('F#4 F#4 G4 A4 A4 G4 F#4 E4 D4 D4 E4 F#4 F#4 E4 E4'), az: 'Sevinc nəğməsi', en: 'Ode to Joy' },
  { id: 'free', icon: '♾️', notes: null, pool: seq('G3 A3 B3 C4 D4 E4 F#4 G4 A4 B4 C5 D5 E5'), az: 'Sonsuz uçuş', en: 'Endless flight' },
];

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
