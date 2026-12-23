// Note maths and naming. Pure functions, no DOM.
export const A4 = 440;
const SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const SOLFEGE = ['Do', 'Do#', 'Re', 'Re#', 'Mi', 'Fa', 'Fa#', 'Sol', 'Sol#', 'Lya', 'Lya#', 'Si'];
const SOLFEGE_EN = ['Do', 'Do#', 'Re', 'Re#', 'Mi', 'Fa', 'Fa#', 'Sol', 'Sol#', 'La', 'La#', 'Ti'];

export const freqToMidi = (f) => 69 + 12 * Math.log2(f / A4);
export const midiToFreq = (m) => A4 * 2 ** ((m - 69) / 12);

export function parseNote(name) {
  const m = /^([A-G]#?)(\d)$/.exec(name);
  if (!m) throw new Error('Bad note: ' + name);
  return SHARP.indexOf(m[1]) + (Number(m[2]) + 1) * 12;
}

/** style: 'letters' | 'solfege'; lang: 'az' | 'en' */
export function noteName(midi, style = 'letters', lang = 'az') {
  const r = Math.round(midi);
  const i = ((r % 12) + 12) % 12;
  if (style === 'solfege') return (lang === 'en' ? SOLFEGE_EN : SOLFEGE)[i];
  return SHARP[i] + (Math.floor(r / 12) - 1);
}

/** How far the played pitch is from the target, in cents (+ = sharp). */
export const centsOff = (freq, targetMidi) => (freqToMidi(freq) - targetMidi) * 100;
