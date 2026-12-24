import test from 'node:test';
import assert from 'node:assert/strict';
import { detectPitch, detectNote, detectOver, Ear, PitchTracker, EchoGuard, DroneEcho, gateFromNoise } from '../js/pitch.js';
import { parseNote, midiToFreq, noteName, centsOff, fingering, staffPosition, setTuning, nearestOctave } from '../js/notes.js';

const SR = 48000;
// Violin-like: strong upper harmonics, which is what causes octave errors.
function tone(freq, { n = 2048, sr = SR, harmonics = [1, 0.8, 0.5, 0.3], amp = 0.3, noise = 0 } = {}) {
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
  const total = harmonics.reduce((a, b) => a + b, 0);
  return Float32Array.from({ length: n }, (_, i) =>
    harmonics.reduce((s, h, k) => s + h * Math.sin((2 * Math.PI * freq * (k + 1) * i) / sr), 0) * (amp / total) + rnd() * noise);
}

test('every semitone G3..B5 is within 5 cents, at 44.1 and 48 kHz', () => {
  for (const sr of [44100, 48000])
    for (let m = parseNote('G3'); m <= parseNote('B5'); m++) {
      const f = detectPitch(tone(midiToFreq(m), { sr }), sr);
      assert.ok(Math.abs(centsOff(f, m)) < 5, `${noteName(m)} @${sr}: got ${f}`);
    }
});

test('weak fundamental and noise do not cause octave errors', () => {
  const f = detectPitch(tone(196, { harmonics: [0.3, 1, 0.7], noise: 0.01 }), SR);
  assert.ok(Math.abs(f - 196) < 2, String(f));
});

test('silence and pure noise give no pitch', () => {
  assert.equal(detectPitch(new Float32Array(2048), SR), -1);
  assert.equal(detectPitch(tone(440, { amp: 0, noise: 0.1 }), SR), -1);
});

test('tracker ignores a single glitch and releases after silence', () => {
  const t = new PitchTracker();
  for (let i = 0; i < 5; i++) t.push(440);
  assert.ok(Math.abs(t.push(880) - 440) < 1);
  for (let i = 0; i < 7; i++) t.push(-1);
  assert.equal(t.value, -1);
});

test('tracker follows a real note change quickly', () => {
  const t = new PitchTracker();
  for (let i = 0; i < 5; i++) t.push(440);
  let v;
  for (let i = 0; i < 3; i++) v = t.push(587.33);
  assert.ok(Math.abs(v - 587.33) < 1);
});

test('noise gate is clamped', () => {
  assert.equal(gateFromNoise([0, 0, 0]), 0.006);
  assert.equal(gateFromNoise([0.5, 0.5]), 0.05);
  assert.ok(Math.abs(gateFromNoise([0.008, 0.008]) - 0.02) < 1e-9);
});

test('note names', () => {
  assert.equal(noteName(69), 'A4');
  assert.equal(noteName(69, 'solfege', 'az'), 'Lya');
  assert.equal(noteName(69, 'solfege', 'en'), 'La');
});

test('vibrato (±20 cents, 6 Hz) stays on the right note', () => {
  const t = new PitchTracker();
  for (let frame = 0; frame < 60; frame++) {
    const f = 440 * 2 ** ((20 * Math.sin((2 * Math.PI * 6 * frame) / 60)) / 1200);
    const v = t.push(detectPitch(tone(f), SR));
    assert.ok(Math.abs(centsOff(v, 69)) < 30, String(v));
  }
});

test('one detection is fast enough for 60 fps', () => {
  const buf = tone(196);
  const start = performance.now();
  for (let i = 0; i < 50; i++) detectPitch(buf, SR);
  assert.ok((performance.now() - start) / 50 < 8);
});

test('first-position fingering and staff position', () => {
  const f = (n) => { const { string, finger, place } = fingering(parseNote(n)); return [noteName(string), finger, place].join(' ').trim(); };
  assert.equal(f('D4'), 'D4 0');
  assert.equal(f('E4'), 'D4 1');
  assert.equal(f('F#4'), 'D4 2');
  assert.equal(f('C5'), 'A4 2 low');
  assert.equal(f('G#4'), 'D4 3 high');
  assert.equal(f('A4'), 'A4 0');
  assert.equal(f('B5'), 'E5 4');
  assert.deepEqual(['E4', 'G4', 'F#5', 'D4', 'G3', 'C5'].map((n) => staffPosition(parseNote(n)).step), [0, 2, 8, -1, -5, 5]);
  assert.equal(staffPosition(parseNote('F#5')).sharp, true);
});

test('concert pitch can be changed', () => {
  setTuning(442);
  assert.equal(midiToFreq(69), 442);
  setTuning(440);
  assert.equal(midiToFreq(69), 440);
});

test('any octave: a low voice is matched to the target note', () => {
  const freq = midiToFreq(parseNote('D3') + 0.2);
  assert.ok(Math.abs(centsOff(nearestOctave(freq, parseNote('D4')), parseNote('D4')) - 20) < 0.01);
  assert.equal(nearestOctave(440, 69), 440);
  const buf = Float32Array.from({ length: 2048 }, (_, i) => 0.2 * Math.sin((2 * Math.PI * 98 * i) / 48000) + 0.1 * Math.sin((4 * Math.PI * 98 * i) / 48000));
  assert.equal(detectPitch(buf, 48000), -1);
  assert.ok(Math.abs(detectPitch(buf, 48000, { minHz: 75 }) - 98) < 0.5);
});

test('the echo guard learns the delay of the app\'s own note', () => {
  const g = new EchoGuard();
  assert.equal(g.margin(), 120);
  g.begin(440, 1000);
  for (const [t, f] of [[1000, -1], [1100, -1], [1200, 300], [1300, 441], [1400, 440]]) g.hear(f, t);
  assert.equal(g.lag, 300);
  assert.equal(g.margin(), 390);
  g.begin(440, 5000); // the child is still playing the same note
  for (const t of [5005, 5030]) g.hear(440, t);
  assert.equal(g.lag, 300);
  g.begin(440, 9000); // headphones: nothing comes back
  g.hear(-1, 9400);
  assert.equal(g.lag, 300);
});

test('a note still counts when the bow also touches the next open string', () => {
  const mix = (a, b, share) => tone(midiToFreq(parseNote(a))).map((v, i) => v + share * tone.cache[b][i]);
  tone.cache = Object.fromEntries(['G3', 'D4', 'A4', 'E5'].map((n) => [n, tone(midiToFreq(parseNote(n)) * 1.004)])); // 7 cents sharp
  for (const [n, open] of [['A3', 'D4'], ['B3', 'D4'], ['E4', 'A4'], ['F#4', 'A4'], ['G4', 'A4'], ['A4', 'D4'], ['B4', 'E5'], ['D5', 'E5'], ['F#5', 'A4']]) {
    const midi = parseNote(n);
    const f = detectNote(mix(n, open, 0.6), SR, midi);
    assert.ok(Math.abs(centsOff(f, midi)) < 20, `${n} with ${open}: ${f}`);
  }
  assert.ok(Math.abs(centsOff(detectNote(mix('D5', 'D4', 0.4), SR, parseNote('D5')), parseNote('D5'))) < 20); // an octave above the open string
  // Wrong playing stays wrong: the open string alone, both open strings, a neighbouring finger.
  for (const [n, sound] of [['E4', tone.cache.D4], ['D5', tone.cache.D4], ['A5', tone.cache.A4], ['E4', mix('D4', 'A4', 0.8)], ['F#4', mix('G4', 'A4', 0.5)], ['B4', mix('A4', 'E5', 0.8)], ['C#5', mix('C5', 'E5', 0.5)]]) {
    const f = detectNote(sound, SR, parseNote(n));
    assert.ok(f < 0 || Math.abs(centsOff(f, parseNote(n))) > 60, `${n}: ${f}`);
  }
});

test('the third finger over its own open string is judged by how that open string sounds on this violin', () => {
  const G3 = parseNote('G3');
  const G4 = parseNote('G4');
  const alone = tone(midiToFreq(G3), { harmonics: [1, 0.5, 0.6, 0.2] });
  const third = tone(midiToFreq(G4), { harmonics: [1, 0.6, 0.4], amp: 0.25 });
  const both = alone.map((v, i) => v + third[i]);
  const heard = (ear, sound) => { let f; for (let i = 0; i < 20; i++) f = detectNote(sound, SR, G4, { ear }); return Math.round((centsOff(f, G3)) / 100); };
  assert.equal(heard(new Ear(), both), 0); // unknown violin: rather the open string
  const ear = new Ear();
  for (let i = 0; i < 40; i++) detectNote(alone, SR, G3, { ear });
  assert.equal(heard(ear, both), 12);
  assert.equal(heard(ear, alone), 0);
  // A violin whose open string has a loud second overtone must not get its third finger for free.
  const bright = tone(midiToFreq(G3), { harmonics: [0.4, 1, 0.3, 0.4] });
  const second = new Ear();
  for (let i = 0; i < 40; i++) detectNote(bright, SR, G3, { ear: second });
  assert.equal(heard(second, bright), 0);
});

test('a sung note with a very loud second overtone is not taken for the higher octave', () => {
  const sr = 48000;
  const sound = (parts, noise) => {
    let seed = 7;
    const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 - 0.5; };
    return Float32Array.from({ length: 2048 }, (_, i) => noise * random() + parts.reduce((sum, [hz, a]) => sum + a * Math.sin((2 * Math.PI * hz * i) / sr), 0));
  };
  const b4 = midiToFreq(71);
  const sung = sound([[b4, 0.02], [b4 * 2, 0.12], [b4 * 3, 0.01]], 0.01);
  assert.ok(Math.abs(centsOff(detectNote(sung, sr, 71), 71)) < 20);
  const higher = sound([[b4 * 2, 0.12], [b4 * 4, 0.05]], 0.05);
  assert.ok(Math.abs(centsOff(detectNote(higher, sr, 71), 83)) < 20);
});

test('a note the app keeps sounding is told apart from the child', () => {
  const echo = new DroneEcho();
  const hear = (loudness, from, to, freq = 440) => { for (let t = from; t < to; t += 16) echo.hear(freq, loudness, t, 120); };
  echo.begin(440, 0);
  hear(0.001, 0, 100);
  assert.equal(echo.ready, false);
  hear(0.03, 100, 700);
  assert.equal(echo.ready, true);
  assert.ok(echo.gate > 0.03 && echo.gate < 0.06);
  echo.begin(440, 1000); // the child is already playing: measured too loud, corrected at the first pause
  hear(0.2, 1000, 2000);
  assert.ok(echo.gate > 0.2);
  hear(0.03, 2000, 3000);
  assert.ok(echo.gate < 0.06);

  const mix = (child, share) => tone(440).map((v, i) => v * share + tone(child)[i]);
  assert.ok(Math.abs(centsOff(detectOver(mix(440, 0.4), SR, 69), 69)) < 5);
  const wrong = detectOver(mix(midiToFreq(62), 0.5), SR, 69);
  assert.ok(Math.abs(centsOff(wrong, 62)) < 40, String(wrong));
});
