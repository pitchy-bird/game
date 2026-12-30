import test from 'node:test';
import { Trace } from '../js/trace.js';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { STRINGS } from '../js/i18n.js';
import { Game, TOP, BOTTOM, BIRD_R } from '../js/game.js';
import { LESSONS, LEVELS, WORLDS, rangeFor, weakLesson, parseSong, songCode, songLesson, cleanSongs } from '../js/lessons.js';
import { midiToFreq } from '../js/notes.js';
import { load, save, recordGame, recordNote, recordPractice, weakNotes, defaults, currentStreak, totalStars, weekSummary, awardNew, planStep, planDone, restDue, secondsToday } from '../js/storage.js';
import { loadProfiles, saveProfiles, removeProfile, profileKey, exportCode, importCode } from '../js/profiles.js';
import { newRewards } from '../js/rewards.js';

const DT = 1 / 60;
/** Plays a perfect (or silent) round. */
function play(game, perfect = true, seconds = 200) {
  for (let i = 0; i < seconds / DT && !game.over; i++) {
    const t = game.target;
    game.update(DT, perfect && t ? midiToFreq(t.note) : -1);
  }
  return game;
}

test('a perfect player wins every lesson on every level with 3 stars', () => {
  for (const lesson of LESSONS.filter((l) => l.notes))
    for (const level of Object.keys(LEVELS))
      for (const width of [340, 800, 1400]) {
        const g = play(new Game({ lesson, level, width }));
        assert.ok(g.won, `${lesson.id} ${level} ${width}`);
        assert.equal(g.cleared, lesson.notes.length, `${lesson.id} ${level} ${width}`);
        assert.equal(g.stars, 3);
      }
});

test('silence loses all lives and earns no stars', () => {
  const g = play(new Game({ lesson: LESSONS[0], level: 'medium' }), false);
  assert.ok(g.over && !g.won);
  assert.equal(g.lives, 0);
  assert.equal(g.stars, 0);
});

test('practice waits for the note, helps, and never costs a heart', () => {
  const g = new Game({ lesson: LESSONS[0], practice: true });
  const first = g.target;
  for (let i = 0; i < 12 / DT; i++) g.update(DT, -1);
  assert.equal(g.target, first);
  assert.ok(g.waiting && g.events.some((e) => e.type === 'help'));
  play(g);
  assert.ok(g.won);
  assert.equal(g.cleared, g.total);
  assert.equal(g.lives, LEVELS.easy.lives);
  assert.equal(g.stars, 0);
});

test('practice lets a stuck child through in the end', () => {
  const g = play(new Game({ lesson: LESSONS[0], practice: true }), false, 400);
  assert.ok(g.over && g.won);
  assert.equal(g.precise, 0);
});

test('longer notes leave more room before their own gate', () => {
  const g = new Game({ lesson: LESSONS.find((l) => l.id === 'twinkle'), width: 4000 });
  for (let i = 0; i < 60; i++) g.update(DT, -1);
  const gap = (i) => Math.round(g.gates[i + 1].x - g.gates[i].x);
  assert.equal(gap(0), LEVELS.easy.spacing * 0.75);
  assert.equal(gap(5), Math.round(LEVELS.easy.spacing * 0.75 * 1.5)); // the seventh note lasts two beats
  assert.equal(gap(6), LEVELS.easy.spacing * 0.75);
  const exercise = new Game({ lesson: LESSONS[0], width: 4000 });
  for (let i = 0; i < 60; i++) exercise.update(DT, -1);
  assert.equal(Math.round(exercise.gates[1].x - exercise.gates[0].x), LEVELS.easy.spacing);
});

test('practice opens a gate only after a long bow, which may be changed on the way', () => {
  const g = new Game({ lesson: LESSONS[0], practice: true });
  const first = g.target;
  const right = midiToFreq(first.note);
  const run = (seconds, freq, doubt = false) => { for (let i = 0; i < seconds / DT; i++) g.update(DT, freq, false, doubt); };
  run(4, -1); // the gate has arrived and waits
  run(1.5, right);
  run(0.3, -1, true); // the bow turns: what was played stays, but the app's own note proves nothing
  run(0.2, right);
  run(0.1, -1, true);
  assert.ok(first.inTune > 1.4 && first.inTune < 1.6 && g.waiting, String(first.inTune));
  run(1.2, right);
  assert.ok(!g.waiting && !first.done);
  run(2, -1);
  assert.ok(first.done && !first.hit);
  assert.ok(!g.events.some((e) => e.type === 'help'));
});

test('practice never stops for a child who plays at once', () => {
  for (const level of Object.keys(LEVELS))
    for (const id of ['darp', 'twinkle'])
      for (const lead of [0, 1.9, 3.3])
        for (const width of [340, 520, 1400]) {
          const g = new Game({ lesson: LESSONS.find((l) => l.id === id), level, practice: true, lead, width });
          let aim = null;
          let since = 0;
          let slowest = Infinity;
          while (!g.over && g.seconds < 400) {
            if (g.target !== aim) { aim = g.target; since = 0; }
            since += DT;
            const listening = since < Math.max(0.5, lead);
            g.update(DT, listening ? -1 : midiToFreq(aim.note), lead > 0 && listening);
            slowest = Math.min(slowest, g.moved / DT / g.level.speed);
          }
          assert.ok(g.won && g.cleared === g.total, `${level} ${id} ${lead} ${width}`);
          assert.ok(slowest > 0.6, `${level} ${id} ${lead} ${width}: ${slowest}`);
        }
});

test('the next note but one is not enough to pass, a slip after a full bow does no harm', () => {
  for (const level of Object.keys(LEVELS)) {
    const wrong = new Game({ lesson: LESSONS[3], level }); // A for B, as a real player did
    wrong.target.note = 59;
    wrong.target.y = wrong.yFor(59);
    const gate = wrong.target;
    for (let i = 0; i < 1200 && !gate.done && !wrong.over; i++) wrong.update(DT, midiToFreq(57));
    assert.ok(gate.hit, level);
    const slip = new Game({ lesson: LESSONS[2], level });
    const first = slip.target;
    for (let i = 0; i < 1200 && !first.done; i++) slip.update(DT, midiToFreq(first.inTune < first.need ? first.note : first.note - 12));
    assert.ok(first.done && !first.hit, `${level} slip`);
  }
});

test('lessons are well formed', () => {
  assert.equal(new Set(LESSONS.map((l) => l.id)).size, LESSONS.length);
  for (const l of LESSONS) {
    assert.ok(WORLDS.some((w) => w.id === l.world), l.id);
    if (l.notes) assert.ok(l.beats.length === l.notes.length && l.beats.every((b) => b > 0), l.id);
  }
  const w = weakLesson([62, 64]);
  assert.equal(w.notes.length, 12);
  assert.ok(play(new Game({ lesson: w })).won);
  assert.ok(play(new Game({ lesson: weakLesson([66]) })).won);
});

test('endless mode keeps spawning', () => {
  const g = play(new Game({ lesson: LESSONS.at(-1) }), true, 120);
  assert.ok(!g.over && g.cleared > 20);
});

test('hold freezes the bird; position stays in bounds', () => {
  const g = new Game({ lesson: LESSONS[0] });
  const y = g.y;
  g.update(1, -1, true);
  assert.equal(g.y, y);
  for (let i = 0; i < 600; i++) g.update(DT, 5000);
  assert.ok(g.y >= TOP + BIRD_R - 0.1 && g.y <= BOTTOM);
});

test('every lesson note is inside its visible range and violin range', () => {
  for (const l of LESSONS) {
    const { lo, hi } = rangeFor(l);
    for (const n of l.notes || l.pool) assert.ok(n > lo && n < hi && n >= 55 && n <= 83, `${l.id} ${n}`);
  }
});

test('progress is saved, day streak counts, corrupted data is ignored', () => {
  const mem = new Map();
  const storage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };
  const s = load(storage, 'az');
  const g = play(new Game({ lesson: LESSONS[0] }));
  const fresh = recordGame(s, g, '2027-01-01');
  assert.ok(fresh.some((a) => a.id === 'first') && fresh.some((a) => a.id === 'stars3'));
  recordGame(s, g, '2027-01-02');
  assert.equal(s.days.streak, 2);
  assert.equal(s.log['2027-01-02'].gates, g.cleared);
  assert.equal(currentStreak(s, '2027-01-03'), 2);
  assert.equal(currentStreak(s, '2027-01-04'), 0);
  recordGame(s, g, '2027-01-05');
  assert.equal(s.days.streak, 1);
  save(storage, s);
  assert.equal(load(storage).games, 3);
  for (const bad of ['{oops', '[]', '7', 'null']) {
    mem.set('pitchybird.v1', bad);
    assert.deepEqual(load(storage), defaults());
  }
  mem.set('pitchybird.v1', JSON.stringify({ games: 'x', stars: [], log: 3, settings: { level: 'insane', lang: 'en' }, look: { color: '?' } }));
  const repaired = load(storage);
  assert.deepEqual([repaired.games, repaired.settings.level, repaired.settings.lang, repaired.look.color], [0, 'easy', 'en', 'yellow']);
  assert.deepEqual(repaired.stars, {});
});

test('a round without a single gate does not count as a day of practice', () => {
  const s = defaults();
  recordGame(s, play(new Game({ lesson: LESSONS[0] }), false), '2027-01-01');
  assert.equal(s.days.streak, 0);
});

test('weekly summary covers seven days across a month border; old days are dropped', () => {
  const s = defaults();
  recordPractice(s, { gates: 5, precise: 4, seconds: 60 }, '2026-12-20');
  recordPractice(s, { gates: 10, precise: 5, seconds: 90, tries: 12 }, '2026-12-28');
  recordPractice(s, { gates: 1, precise: 1, seconds: 30 }, '2027-01-02');
  const w = weekSummary(s, '2027-01-02');
  assert.deepEqual([w.gates, w.precise, w.seconds, w.tries, w.active, w.days.length], [11, 6, 120, 13, 2, 7]);
  assert.equal(w.days[0].key, '2026-12-27');
  recordPractice(s, { gates: 1 }, '2027-03-15');
  assert.deepEqual(Object.keys(s.log), ['2027-03-15']);
});

test('weak notes follow the latest tries, so practice clears them', () => {
  const s = defaults();
  recordNote(s, 69, true); recordNote(s, 69, false); recordNote(s, 62, false); recordNote(s, 64, true);
  assert.deepEqual(weakNotes(s).map((w) => w.midi), [62, 69]);
  for (let i = 0; i < 10; i++) recordNote(s, 62, true);
  assert.deepEqual(weakNotes(s).map((w) => w.midi), [69]);
});

test('extra lessons give no stars; rewards unlock once', () => {
  const s = defaults();
  recordGame(s, play(new Game({ lesson: weakLesson([62]) })), '2027-01-01');
  assert.equal(totalStars(s), 0);
  recordGame(s, play(new Game({ lesson: LESSONS[0] })), '2027-01-01');
  assert.equal(totalStars(s), 3);
  assert.deepEqual(newRewards(0, 3).map((r) => r.id), ['party']);
  assert.deepEqual(newRewards(3, 3), []);
  assert.deepEqual(awardNew(s), []);
});

test('playing a neighbouring or out-of-tune note never earns 3 stars', () => {
  for (const level of Object.keys(LEVELS))
    for (const off of [1, -1, 0.6]) {
      const g = new Game({ lesson: LESSONS[2], level });
      for (let i = 0; i < 12000 && !g.over; i++) g.update(DT, midiToFreq(g.target.note + off));
      assert.ok(g.stars < 3, `${level} ${off}`);
      assert.ok(g.precise <= 1, `${level} ${off}: ${g.precise}`);
    }
});

test('the offline list names every app file', () => {
  const sw = readFileSync('sw.js', 'utf8');
  for (const dir of ['js', 'css', 'fonts'])
    for (const file of readdirSync(dir)) if (!file.endsWith('.txt')) assert.ok(sw.includes(`'${dir}/${file}'`), `${dir}/${file}`);
  const { version } = JSON.parse(readFileSync('package.json', 'utf8'));
  assert.ok(sw.includes(`pitchybird-${version}'`));
  assert.ok(readFileSync('js/app.js', 'utf8').includes(`VERSION = '${version}'`));
});

test('both languages have the same texts', () => {
  assert.deepEqual(Object.keys(STRINGS.az).sort(), Object.keys(STRINGS.en).sort());
  for (const [key, value] of Object.entries(STRINGS.az)) if (Array.isArray(value)) assert.equal(value.length, STRINGS.en[key].length, key);
});

test('own songs: codes round-trip, bad input is refused, saved data is cleaned', () => {
  const items = [[62, 1], [66, 0.5], [83, 2]];
  assert.equal(songCode(items), 'D4 F#4:0.5 B5:2');
  assert.deepEqual(parseSong(' d4, f#4:0.5\n b5:2 '), items);
  for (const bad of ['', 'D4 E4', 'D4 E4 H4', 'D4 E4 C6', 'D4 E4 F4:99', 'D4 E4 F4:x', 'D4 E4 F3', Array(70).fill('D4').join(' ')]) assert.equal(parseSong(bad), null, bad);
  const song = { id: 'my-1', name: '<b>Lay "lay"</b>', notes: [62, 64, 66], beats: [1, 1, 2] };
  const cleaned = cleanSongs([song, null, { ...song, id: '" onclick="' }, { ...song, notes: [1, 2, 3] }, { ...song, beats: [1] }]);
  assert.deepEqual(cleaned.map((s) => s.name), ['bLay lay/b']);
  const g = play(new Game({ lesson: songLesson(cleaned[0]) }));
  assert.ok(g.won && g.stars === 3);
});

test('the three steps of a practice are ticked off once a day', () => {
  const s = defaults();
  assert.equal(planStep(s, 'hold', '2027-01-01'), false);
  assert.equal(planStep(s, 'hold', '2027-01-01'), false);
  assert.equal(planStep(s, 'tuner', '2027-01-01'), false);
  assert.equal(planStep(s, 'lesson', '2027-01-01'), true);
  assert.equal(planStep(s, 'lesson', '2027-01-01'), false);
  assert.ok(awardNew(s).some((a) => a.id === 'plan'));
  assert.deepEqual(planDone(s, '2027-01-02'), []);
  planStep(s, 'lesson', '2027-01-02');
  assert.deepEqual([planDone(s, '2027-01-02'), s.plan.full], [['lesson'], 1]);
  const damaged = load({ getItem: () => JSON.stringify({ plan: { day: '2027-01-02', done: ['x', 'hold'], full: -3 } }) });
  assert.deepEqual(damaged.plan, { day: '2027-01-02', done: ['hold'], full: 0 });
});

test('a break is suggested after every 20 minutes of a day', () => {
  assert.equal(restDue(0, 1199), false);
  assert.equal(restDue(1190, 1230), true);
  assert.equal(restDue(1230, 1400), false);
  assert.equal(restDue(2390, 2410), true);
  assert.equal(secondsToday(defaults()), 0);
});

test('medals follow the hardest level with 3 stars', () => {
  const s = defaults();
  const round = (level) => recordGame(s, play(new Game({ lesson: LESSONS[0], level })));
  round('easy');
  assert.equal(s.medals.open, 1);
  assert.ok(round('hard').some((a) => a.id === 'gold'));
  round('medium');
  assert.equal(s.medals.open, 3);
});

test('profiles keep separate progress and survive damaged data', () => {
  const mem = new Map();
  const storage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v), removeItem: (k) => mem.delete(k) };
  assert.deepEqual(loadProfiles(storage), { active: 'main', list: [{ id: 'main', name: '' }] });
  assert.deepEqual(loadProfiles(null).active, 'main');
  let p = { active: 'b1', list: [{ id: 'main', name: 'Aylin' }, { id: 'b1', name: 'Murad' }] };
  saveProfiles(storage, p);
  assert.deepEqual(loadProfiles(storage), p);
  const s = defaults();
  s.games = 5;
  save(storage, s, profileKey('b1'));
  assert.equal(load(storage, 'az').games, 0);
  assert.equal(load(storage, 'az', profileKey('b1')).games, 5);
  p = removeProfile(storage, p, 'b1');
  assert.deepEqual([p.active, p.list.length, mem.has(profileKey('b1'))], ['main', 1, false]);
  mem.set('pitchybird.profiles', '{"active":"x","list":[{"id":"<b>"},null,{"id":"ok","name":"<i>"}]}');
  assert.deepEqual(loadProfiles(storage), { active: 'main', list: [{ id: 'main', name: '' }, { id: 'ok', name: 'i' }] });
});

test('transfer codes round-trip and refuse anything else', () => {
  const s = defaults();
  s.stars.open = 3;
  s.songs = [{ id: 'my-1', name: 'Şəlalə', notes: [62, 64, 66], beats: [1, 1, 1] }];
  assert.deepEqual(JSON.parse(importCode(' ' + exportCode(s).replace(/(.{40})/g, '$1\n'))), s);
  for (const bad of ['', 'PB1.', 'PB1.!!!', 'hello', exportCode(s).slice(0, -9), 'PB1.' + btoa('{}')]) assert.equal(importCode(bad), null, bad.slice(0, 20));
});

test('damaged values inside saved progress are repaired', () => {
  const read = (saved) => load({ getItem: () => JSON.stringify(saved) }, 'az');
  for (const junk of ['x', -5, 1e12, null, [1], { a: 1 }, true]) {
    const s = read({ stars: { open: junk, '<b>': 3 }, notes: { 66: junk }, log: { '2026-01-05': junk, nope: {} }, days: { last: junk, streak: junk }, hold: { 62: junk }, games: junk });
    assert.ok(s.stars.open >= 0 && s.stars.open <= 3);
    assert.equal(Object.keys(s.stars).length, 1);
    assert.equal(typeof s.notes[66].recent, 'string');
    assert.deepEqual(Object.keys(s.log), ['2026-01-05']);
    assert.deepEqual(s.days, { last: '', streak: 0 });
    assert.ok(s.games >= 0 && s.hold[62] >= 0);
  }
  const good = defaults();
  Object.assign(good, { games: 4, stars: { open: 3 }, medals: { open: 1 }, best: { open: 195 }, hold: { 62: 4.5 }, notes: { 66: { hit: 2, miss: 1, recent: '101' } }, log: { '2026-01-05': { gates: 9, precise: 7, seconds: 61.5, tries: 11 } }, days: { last: '2026-01-05', streak: 2 }, achievements: ['first'] });
  assert.deepEqual(read(good), good);
});

test('a long bow earns the third star, a short one only passes, and a wrong note after it does not', () => {
  const round = (level, bow, after) => {
    const g = new Game({ lesson: LESSONS[0], level, width: 650 });
    let aim = null;
    let t = 0;
    while (!g.over && g.seconds < 300) {
      if (g.target !== aim) { aim = g.target; t = 0; }
      t += 1 / 60;
      const midi = t < 0.3 ? 0 : t < 0.3 + bow ? aim.note : after(aim.note);
      g.update(1 / 60, midi ? midiToFreq(midi) : -1);
    }
    return g;
  };
  for (const level of ['easy', 'medium', 'hard']) {
    const { bow } = LEVELS[level];
    assert.equal(round(level, bow, () => 0).stars, 3, level);
    assert.equal(round(level, bow + 0.1, (n) => n + 7).stars, 3, level);
    assert.equal(round(level, bow / 2, () => 0).stars, 2, level);
    assert.equal(round(level, bow / 2, (n) => n + 7).won, false, level);
  }
});

test('the code stays readable for browsers from 2020 (Chrome 80, Safari 14)', () => {
  const files = readdirSync(new URL('../js/', import.meta.url)).filter((f) => f !== 'compat.js').map((f) => [f, readFileSync(new URL(`../js/${f}`, import.meta.url), 'utf8')]);
  files.push(['style.css', readFileSync(new URL('../css/style.css', import.meta.url), 'utf8')]);
  const newer = /\|\|=|\?\?=|&&=|\.at\(|\.replaceAll\(|structuredClone|\.findLast|Object\.hasOwn|\.toSorted|\(\?<|\binset:|:has\(|aspect-ratio|\ddvh/;
  for (const [name, text] of files) assert.equal(newer.exec(text)?.[0], undefined, name);
});

test('weak notes remember whether the child plays flat or sharp', () => {
  for (const [cents, sign] of [[-38, -1], [38, 1]]) {
    const s = defaults();
    const g = new Game({ lesson: LESSONS[0], level: 'medium' });
    while (!g.over && g.seconds < 200) {
      g.update(DT, midiToFreq(g.target.note + cents / 100));
      for (const e of g.events.splice(0)) if (e.type === 'pass' || e.type === 'hit') recordNote(s, e.note, !!e.precise, e.cents);
    }
    const weak = weakNotes(s);
    assert.ok(weak.length && weak.every((w) => Math.sign(w.off) === sign && Math.abs(w.off - cents) < 3), JSON.stringify(weak));
  }
});

test('a violin that is out of tune is told apart from a wrong finger', () => {
  const round = (off) => {
    const g = new Game({ lesson: LESSONS[1], level: 'easy' });
    while (!g.over && g.seconds < 200) g.update(DT, midiToFreq(g.target.note + off(g.target.note) / 100));
    return g.mistuned;
  };
  assert.ok(Math.abs(round(() => -30) + 30) < 2);
  assert.ok(Math.abs(round(() => 25) - 25) < 2);
  assert.equal(round(() => 5), 0);
  assert.equal(round((n) => (n === 66 ? -35 : 2)), 0);
});

test('the test report tells what was asked for and what was heard', () => {
  const g = new Game({ lesson: LESSONS[1], level: 'easy', practice: true });
  const trace = new Trace('round', 45);
  const play = (seconds, note, deaf = false) => {
    for (let s = 0; s < seconds; s += DT) {
      const freq = note ? midiToFreq(note) : -1;
      trace.frame(DT, g.target, { freq, level: note ? 0.1 : 0.004, deaf });
      g.update(DT, freq, deaf);
    }
  };
  const first = g.target;
  play(0.5, 0, true);
  play(1, 0);
  play(1, first.note + 7);
  for (let i = 0; i < 2000 && g.target === first; i++) play(DT, first.note + 0.1);
  const text = trace.text(['device']);
  const row = text.split('\n').find((l) => l.startsWith('1 '));
  assert.match(text, /^# round\ndevice\nframes \d+ fps 60 ms 17\/17\/17\n/);
  assert.match(row, /^1 D4 ok .*right \d+ from 2\d\d\d \| cents \+10~0 \| other A4 1\d\d\d \| silent 1\d\d\d deaf 5\d\d breaks 0 \| level 0\.100\/0\.004$/);
});
