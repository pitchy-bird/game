// Quizzes that need no microphone: which sound is higher, and naming notes on the staff.
import { $, t, state, settings, persist, label, nav } from './app.js';
import { confetti } from './ui.js';
import { openTool } from './tools.js';
import { newlyAwarded } from './panels.js';
import { midiToFreq, parseNote } from './notes.js';
import { staffSvg } from './staff.js';
import * as store from './storage.js';
import * as audio from './audio.js';

const QUESTIONS = 8;
const POOL = {
  easy: ['G3', 'D4', 'E4', 'F#4', 'G4', 'A4', 'B4'],
  medium: ['G3', 'A3', 'B3', 'C4', 'D4', 'E4', 'F#4', 'G4', 'A4', 'B4', 'C#5', 'D5'],
  hard: ['G3', 'A3', 'B3', 'C4', 'D4', 'E4', 'F#4', 'G4', 'G#4', 'A4', 'B4', 'C5', 'D5', 'E5', 'F#5', 'G5', 'A5', 'B5'],
};
const INTERVALS = { easy: [12, 7, 5, 4], medium: [7, 5, 4, 2], hard: [4, 3, 2, 1] }; // shrink as the quiz goes on

const any = (list) => list[Math.floor(Math.random() * list.length)];
const shuffle = (list) => list.map((v) => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map(([, v]) => v);

export function openQuiz() {
  openTool(t('quiz'), `<p>${t('quizHow')}</p>
    <button class="card choice" id="quizEar"><span>👂</span><b>${t('quizEar')}</b><small>${t('quizEarWhy')}</small></button>
    <button class="card choice" id="quizRead"><span>🎼</span><b>${t('quizRead')}</b><small>${t('quizReadWhy')}</small></button>`);
  $('quizEar').onclick = () => run('ear');
  $('quizRead').onclick = () => run('read');
}

function run(kind) {
  let n = 0;
  let right = 0;
  let timer = 0;
  let previous = null;
  const started = performance.now();
  openTool(t(kind === 'ear' ? 'quizEar' : 'quizRead'), '<div class="progress quiz-bar"><i id="quizBar"></i></div><div class="card question" id="question"></div>', { onLeave: () => clearTimeout(timer) });

  function ask() {
    $('quizBar').style.transform = `scaleX(${n / QUESTIONS})`;
    if (n === QUESTIONS) return result();
    const q = kind === 'ear' ? ear() : read();
    $('question').innerHTML = `${q.html}<div class="answers of-${q.options.length}">${q.options.map(([value, text]) => `<button class="btn" data-answer="${value}">${text}</button>`).join('')}</div><p id="verdict" aria-live="polite">&nbsp;</p>`;
    if ($('replay')) $('replay').onclick = q.play;
    q.play?.();
    const buttons = [...$('question').querySelectorAll('[data-answer]')];
    $('question').dataset.right = q.answer; // for tests
    for (const b of buttons) b.onclick = () => {
      buttons.forEach((x) => { x.disabled = true; });
      const ok = b.dataset.answer === String(q.answer);
      if (ok) right++;
      b.classList.add(ok ? 'good' : 'bad');
      buttons.find((x) => x.dataset.answer === String(q.answer)).classList.add('good');
      $('verdict').textContent = ok ? `✅ ${t('right')}` : t('wrong').replace('{n}', q.name);
      if (kind === 'read' && settings.sound) audio.playNotes([midiToFreq(q.answer)], 0.6);
      n++;
      timer = setTimeout(ask, ok ? 1100 : 2300);
    };
  }

  function ear() {
    const gap = INTERVALS[settings.level][Math.floor((n / QUESTIONS) * 4)];
    const low = 60 + Math.floor(Math.random() * 10);
    const up = Math.random() < 0.5;
    const pair = up ? [low, low + gap] : [low + gap, low];
    return {
      html: `<div class="big">🐤 🐤</div><h2>${t('which')}</h2><button class="chip" id="replay">${t('replay')}</button>`,
      options: [[1, '1️⃣ ' + t('first')], [2, '2️⃣ ' + t('second')]],
      answer: up ? 2 : 1,
      name: t(up ? 'second' : 'first'),
      play: () => { audio.stopNotes(); audio.playNotes(pair.map(midiToFreq), 0.9); },
    };
  }

  function read() {
    const pool = POOL[settings.level].map(parseNote);
    const midi = any(pool.filter((m) => m !== previous));
    previous = midi;
    // Never offer two answers with the same name (Sol and Sol an octave apart).
    const others = [];
    for (const m of shuffle(pool)) if (label(m) !== label(midi) && !others.some((o) => label(o) === label(m))) others.push(m);
    return {
      html: `${staffSvg(midi)}<h2>${t('whichNote')}</h2>`,
      options: shuffle([midi, ...others.slice(0, settings.level === 'easy' ? 2 : 3)]).map((m) => [m, label(m)]),
      answer: midi,
      name: label(midi),
    };
  }

  function result() {
    if (right === QUESTIONS) { state.quiz.perfect++; confetti(); }
    store.recordPractice(state, { gates: right, precise: right, seconds: (performance.now() - started) / 1000, tries: QUESTIONS });
    newlyAwarded();
    persist();
    $('question').innerHTML = `<div class="big">${right === QUESTIONS ? '🏆' : right >= QUESTIONS / 2 ? '🎉' : '💪'}</div><canvas class="mascot" data-mood="sing"></canvas><h2>${t('quizDone').replace('{n}', QUESTIONS).replace('{k}', right)}</h2>
      <div class="actions"><button class="btn" id="quizMenu">${t('menu')}</button><button class="btn primary" id="quizAgain">${t('holdAgain')}</button></div>`;
    $('quizMenu').onclick = nav.home;
    $('quizAgain').onclick = () => run(kind);
  }
  ask();
}
