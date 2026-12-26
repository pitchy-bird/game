// Two pictures of a note as inline SVG: on the music staff and on the violin fingerboard.
import { staffPosition, fingering, STRINGS_MIDI } from './notes.js';

/** Every string has its colour, on the gates and on the fingerboard: light, dark. */
export const STRING_COLORS = { 55: ['#3cc883', '#1b9457'], 62: ['#5b8dff', '#2f5fd0'], 69: ['#ff8f3f', '#e06200'], 76: ['#ff7fa6', '#d94a78'] };
export const stringColor = (midi) => STRING_COLORS[fingering(midi).string];

const GAP = 10; // between staff lines
const BASE = 62; // y of the bottom line (E4)

export function staffSvg(midi) {
  const { step, sharp } = staffPosition(midi);
  const y = BASE - (step * GAP) / 2;
  const line = (x1, x2, ly, w = 1.4) => `<line x1="${x1}" x2="${x2}" y1="${ly}" y2="${ly}" stroke="#14224d" stroke-width="${w}"/>`;
  let svg = '';
  for (let i = 0; i < 5; i++) svg += line(4, 104, BASE - i * GAP);
  for (let s = -2; s >= step; s -= 2) svg += line(64, 92, BASE - (s * GAP) / 2);
  for (let s = 10; s <= step; s += 2) svg += line(64, 92, BASE - (s * GAP) / 2);
  const up = step < 4;
  svg += `<text x="8" y="${BASE - GAP}" font-family="Music" font-size="40" fill="#14224d">\u{1D11E}</text>`;
  if (sharp) svg += `<text x="54" y="${y + 6}" font-family="Music" font-size="24" fill="#14224d">\u266F</text>`;
  svg += `<ellipse cx="78" cy="${y}" rx="7" ry="5" transform="rotate(-20 78 ${y})" fill="#e85d00"/>`;
  svg += `<line x1="${up ? 84.4 : 71.6}" x2="${up ? 84.4 : 71.6}" y1="${y}" y2="${up ? y - 32 : y + 32}" stroke="#e85d00" stroke-width="2"/>`;
  return `<svg class="staff" viewBox="0 -6 108 100" aria-hidden="true">${svg}</svg>`;
}

/** Four strings seen from the front (G D A E), with tapes for the usual finger places and a dot where to press. */
export function boardSvg(midi) {
  const { string, finger } = fingering(midi);
  const x = (i) => 24 + i * 16;
  const y = (semitones) => 14 + semitones * 11;
  let svg = `<path d="M14 14h68l6 86H8z" fill="#3a2a20"/><rect x="12" y="10" width="72" height="6" rx="3" fill="#fff" stroke="#9aa6c4"/>`;
  for (const s of [2, 4, 5, 7]) svg += `<line x1="14" x2="82" y1="${y(s)}" y2="${y(s)}" stroke="#fff" stroke-width="1.5" opacity=".45"/>`;
  STRINGS_MIDI.forEach((s, i) => { svg += `<line x1="${x(i)}" x2="${x(i)}" y1="8" y2="100" stroke="${s === string ? STRING_COLORS[s][0] : '#d5dbea'}" stroke-width="${s === string ? 4 : 2.6 - i * 0.5}"/>`; });
  const i = STRINGS_MIDI.indexOf(string);
  const at = finger ? y(midi - string) : 13;
  svg += `<circle cx="${x(i)}" cy="${at}" r="${finger ? 10 : 9}" fill="${finger ? '#e85d00' : '#fff'}" stroke="${finger ? '#fff' : '#e85d00'}" stroke-width="${finger ? 2 : 4}"/>`;
  svg += `<text x="${x(i)}" y="${at + 5}" text-anchor="middle" font-size="14" font-weight="900" fill="${finger ? '#fff' : '#14224d'}">${finger}</text>`;
  return `<svg class="board-pic" viewBox="4 0 88 100" aria-hidden="true">${svg}</svg>`;
}
