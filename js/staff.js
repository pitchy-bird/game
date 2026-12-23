// A small music staff with one note, as inline SVG.
import { staffPosition } from './notes.js';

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
