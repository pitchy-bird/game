// Note maths, naming, violin fingering and staff position. Pure functions, no DOM.
let a4 = 440;
export const setTuning = (hz) => { a4 = hz; };
const SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const SOLFEGE = ['Do', 'Do#', 'Re', 'Re#', 'Mi', 'Fa', 'Fa#', 'Sol', 'Sol#', 'Lya', 'Lya#', 'Si'];
const SOLFEGE_EN = ['Do', 'Do#', 'Re', 'Re#', 'Mi', 'Fa', 'Fa#', 'Sol', 'Sol#', 'La', 'La#', 'Ti'];

export const freqToMidi = (f) => 69 + 12 * Math.log2(f / a4);
export const midiToFreq = (m) => a4 * 2 ** ((m - 69) / 12);

export function parseNote(name) {
  const m = /^([A-G]#?)(\d)$/.exec(name);
  if (!m) throw new Error('Bad note: ' + name);
  return SHARP.indexOf(m[1]) + (Number(m[2]) + 1) * 12;
}

const pitchClass = (r) => ((r % 12) + 12) % 12;

/** style: 'letters' | 'solfege'; lang: 'az' | 'en' */
export function noteName(midi, style = 'letters', lang = 'az') {
  const r = Math.round(midi);
  const i = pitchClass(r);
  if (style === 'solfege') return (lang === 'en' ? SOLFEGE_EN : SOLFEGE)[i];
  return SHARP[i] + (Math.floor(r / 12) - 1);
}

/** How far the played pitch is from the target, in cents (+ = sharp). */
export const centsOff = (freq, targetMidi) => (freqToMidi(freq) - targetMidi) * 100;

/** Moves a pitch by whole octaves to land as close to the target as possible. */
export const nearestOctave = (freq, targetMidi) => freq * 2 ** Math.round((targetMidi - freqToMidi(freq)) / 12);

export const STRINGS_MIDI = [55, 62, 69, 76]; // G3 D4 A4 E5

/** First-position fingering: the open string to use, finger 0–4 and whether it sits low or high. */
export function fingering(midi) {
  const string = [...STRINGS_MIDI].reverse().find((s) => s <= midi) ?? STRINGS_MIDI[0];
  const [finger, place] = [[0, ''], [1, 'low'], [1, ''], [2, 'low'], [2, ''], [3, ''], [3, 'high'], [4, '']][midi - string] || [4, ''];
  return { string, finger, place };
}

/** Diatonic steps above the bottom staff line (E4 = 0), and whether the note needs a sharp. */
export function staffPosition(midi) {
  const i = pitchClass(midi);
  const letter = 'CDEFGAB'.indexOf(SHARP[i][0]);
  return { step: letter + 7 * (Math.floor(midi / 12) - 1) - 30, sharp: SHARP[i].length > 1 };
}
