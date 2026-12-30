import test from 'node:test';
import assert from 'node:assert/strict';
import { detectPitch, detectViolin, detectNote, Ear, PitchTracker, gateFromNoise } from '../js/pitch.js';
import { EchoGuard, OwnNote } from '../js/echo.js';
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

test('the tracker reacts as fast on a phone that draws few frames', () => {
  const t = new PitchTracker();
  const frames = (freq, wanted, dt) => { for (let i = 1; ; i++) { const v = t.push(freq, dt); if (wanted < 0 ? v < 0 : Math.abs(v - wanted) < 1) return i; } };
  frames(440, 440, 0.07);
  t.push(440, 0.07);
  t.push(440, 0.07);
  assert.ok(Math.abs(t.push(880, 0.07) - 440) < 1); // one glitch is still ignored
  t.push(440, 0.07);
  assert.ok(frames(587.33, 587.33, 0.07) <= 2);
  assert.ok(frames(-1, -1, 0.07) <= 3);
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
  const heard = (ear, sound) => { let f; for (let i = 0; i < 20; i++) f = detectNote(sound, SR, G4, { ear }); return Math.abs(Math.round(centsOff(f, G3) / 100)); };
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

test('a note the app keeps sounding is taken out, and what is left is the child', () => {
  const FRAME = 800; // samples between two looks, 60 a second
  const own = (i, f = 440, level = 0.03) => level * (Math.sin((2 * Math.PI * f * i) / SR) + 0.6 * Math.sin((4 * Math.PI * f * i) / SR + 1) + 0.4 * Math.sin((6 * Math.PI * f * i) / SR + 2));
  /** A bowed note is never quite steady. */
  const bowed = (f, level) => { let phase = 0; return Float32Array.from({ length: SR * 4 }, (_, i) => { phase += (2 * Math.PI * f * (1 + 0.003 * Math.sin((2 * Math.PI * 5 * i) / SR))) / SR; return level * (1 + 0.1 * Math.sin(i / 3000)) * (Math.sin(phase) + 0.7 * Math.sin(2 * phase + 2) + 0.5 * Math.sin(3 * phase)); }); };
  let clock = 0;
  const listen = (sound, from = 0, note = new OwnNote()) => {
    if (!from) note.begin(440, SR, 0);
    const heard = [];
    for (let i = from + 2048; i < from + SR * 1.5; i += FRAME) {
      const left = note.hear(Float32Array.from({ length: 2048 }, (_, k) => sound(i - 2048 + k)), clock += (FRAME / SR) * 1000, 120);
      heard.push(left ? detectPitch(left, SR, { gate: 0.006 }) : -1);
    }
    return { note, heard };
  };
  const { note, heard } = listen((i) => own(i));
  assert.equal(note.ready, true);
  assert.ok(heard.every((f) => f < 0));
  const later = SR * 2;
  // Softer than the app, right or wrong: the child is heard.
  for (const [midi, level] of [[69, 0.018], [69, 0.1], [62, 0.018], [71, 0.03]]) {
    const child = bowed(midiToFreq(midi), level);
    const f = listen((i) => own(i) + child[i], later, note).heard.slice(20);
    assert.ok(f.filter((x) => x > 0 && Math.abs(centsOff(x, midi)) < 20).length > f.length * 0.9, `${midi} at ${level}`);
    listen((i) => own(i), later, note); // and silence again
  }
  // The volume was turned up: a moment of doubt, too short to open a gate (0.35 s), then silence.
  const loud = listen((i) => own(i, 440, 0.09), later, note).heard;
  assert.ok(loud.filter((f) => f > 0).length < 60 * 0.25, String(loud.filter((f) => f > 0).length));
  assert.ok(loud.slice(20).every((f) => f < 0));
});

test('a low note whose fundamental the phone hardly hears is not taken for the higher octave', () => {
  let seed = 3;
  const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 - 0.5; };
  /** Twenty looks at one tone, 60 a second; `odd` is what the phone leaves of the odd overtones. */
  const listen = (midi, odd, look) => {
    const hz = midiToFreq(midi);
    const all = Float32Array.from({ length: 2048 + 800 * 20 }, (_, i) => 0.01 * random() + [1, 1, 0.8, 0.6, 0.5, 0.4, 0.3, 0.2].reduce((sum, a, k) => sum + 0.1 * a * (k % 2 ? 1 : odd) * Math.sin((2 * Math.PI * hz * (k + 1) * i) / SR + k), 0));
    const ear = new Ear();
    return Array.from({ length: 20 }, (_, i) => look(all.slice(i * 800, i * 800 + 2048), ear));
  };
  for (const midi of [55, 57, 59, 60]) // the G string
    for (const aim of [null, midi, 62]) {
      const heard = listen(midi, 0.1, (buf, ear) => (aim === null ? detectViolin(buf, SR, { ear }) : detectNote(buf, SR, aim, { ear })));
      assert.ok(heard.slice(5).every((f) => Math.abs(centsOff(f, midi)) < 20), `${midi} for ${aim}`);
    }
  assert.ok(centsOff(listen(55, 0.1, (buf) => detectPitch(buf, SR))[10], 55) > 1100); // what it looks like at first sight
  for (const midi of [67, 69, 71, 72]) { // the same notes an octave higher stay there
    const heard = listen(midi, 1, (buf, ear) => detectNote(buf, SR, midi - 12, { ear }));
    assert.ok(heard.every((f) => Math.abs(centsOff(f, midi)) < 20), `${midi}`);
  }
});
