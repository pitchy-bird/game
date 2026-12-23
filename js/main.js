import { Game, BIRD_X } from './game.js';
import { LESSONS } from './lessons.js';
import { noteName, midiToFreq, centsOff, freqToMidi } from './notes.js';
import { STRINGS } from './i18n.js';
import * as store from './storage.js';
import * as audio from './audio.js';
import { Renderer } from './render.js';

const $ = (id) => document.getElementById(id);
const CARD_COLORS = ['#ffd966', '#8ee6a8', '#ffadc6', '#9edcff', '#cdbbff', '#ffc08a', '#a8f0e3'];

let storageArea = null;
try { storageArea = window.localStorage; } catch { /* blocked */ }
const state = store.load(storageArea, navigator.language?.startsWith('en') ? 'en' : 'az');
const settings = state.settings;
const persist = () => store.save(storageArea, state);
const t = (key) => STRINGS[settings.lang]?.[key] ?? STRINGS.az[key];
const label = (midi) => noteName(midi, settings.names, settings.lang);

const renderer = new Renderer($('game'));
let game = null;
let lesson = null;
let paused = true;
let raf = 0;
let last = 0;
let lastTarget = null;
let wakeLock = null;

/* ---------- home ---------- */

const unlocked = (i) => i === 0 || (LESSONS[i].id === 'free' ? Object.values(state.stars).some((s) => s > 0) : (state.stars[LESSONS[i - 1].id] || 0) > 0);
const starText = (n) => '⭐'.repeat(n) + '☆'.repeat(3 - n);

function renderHome() {
  document.documentElement.lang = settings.lang;
  document.querySelectorAll('[data-t]').forEach((el) => { el.textContent = t(el.dataset.t); });
  const today = state.days.last === store.dayKey() ? state.days.today : 0;
  $('dailyBar').style.width = Math.min(100, (today / store.DAILY_GOAL) * 100) + '%';
  $('dailyText').textContent = `${today} / ${store.DAILY_GOAL} ${t('gates')}${today >= store.DAILY_GOAL ? ' 🎉' : ''}`;
  $('streak').textContent = `🔥 ${state.days.streak} ${t('days')}`;
  $('lessons').replaceChildren(...LESSONS.map((l, i) => {
    const b = document.createElement('button');
    b.className = 'lesson';
    b.dataset.id = l.id;
    b.style.setProperty('--c', CARD_COLORS[i % CARD_COLORS.length]);
    b.disabled = !unlocked(i);
    if (b.disabled) b.title = t('locked');
    const sub = l.id === 'free' ? `${t('score')}: ${state.best.free || 0}` : starText(state.stars[l.id] || 0);
    b.innerHTML = `<span class="icon">${b.disabled ? '🔒' : l.icon}</span><span class="name">${l[settings.lang]}</span><span class="stars">${sub}</span>`;
    b.onclick = () => startLesson(l);
    return b;
  }));
}

/* ---------- modal ---------- */

function modal(html, actions = []) {
  $('sheet').innerHTML = html;
  const bar = document.createElement('div');
  bar.className = 'actions';
  for (const [text, fn, primary] of actions) {
    const b = document.createElement('button');
    b.className = 'btn' + (primary ? ' primary' : '');
    b.textContent = text;
    b.onclick = fn;
    bar.append(b);
  }
  $('sheet').append(bar);
  $('modal').hidden = false;
  bar.querySelector('.primary')?.focus();
}
const closeModal = () => { $('modal').hidden = true; };

function openSettings() {
  const groups = [
    ['language', 'lang', [['az', 'Azərbaycan'], ['en', 'English']]],
    ['names', 'names', [['solfege', t('solfege')], ['letters', t('letters')]]],
    ['level', 'level', [['easy', t('easy')], ['medium', t('medium')], ['hard', t('hard')]]],
    ['mode', 'practice', [[false, t('game')], [true, t('practice')]]],
    ['listen', 'listen', [[true, t('on')], [false, t('off')]]],
    ['sound', 'sound', [[true, t('on')], [false, t('off')]]],
  ];
  modal(`<h2>${t('settings')}</h2>`, [[t('close'), () => { closeModal(); renderHome(); }, true]]);
  const frag = document.createDocumentFragment();
  for (const [title, key, options] of groups) {
    const wrap = document.createElement('div');
    wrap.className = 'setting';
    wrap.innerHTML = `<b>${t(title)}</b><div class="seg"></div>`;
    for (const [value, text] of options) {
      const b = document.createElement('button');
      b.textContent = text;
      b.dataset.set = `${key}:${value}`;
      b.setAttribute('aria-pressed', String(settings[key] === value));
      b.onclick = () => { settings[key] = value; persist(); renderHome(); openSettings(); };
      wrap.lastChild.append(b);
    }
    frag.append(wrap);
  }
  $('sheet').querySelector('h2').after(frag);
}

function openAwards() {
  const awards = store.ACHIEVEMENTS.map((a) => `<li class="${state.achievements.includes(a.id) ? '' : 'locked'}"><span>${a.icon} ${a[settings.lang]}</span><span>${state.achievements.includes(a.id) ? '✅' : '🔒'}</span></li>`).join('');
  const weak = store.weakNotes(state, 5).map((w) => `<li><span>🎯 ${label(w.midi)}</span><span>${Math.round(w.rate * 100)}%</span></li>`).join('');
  modal(`<h2>${t('awards')}</h2><ul class="list">${awards}</ul><p>${weak ? t('weak') : t('noStats')}</p><ul class="list">${weak}</ul>`,
    [[t('close'), closeModal, true]]);
}

/* ---------- play ---------- */

function startLesson(l) {
  lesson = l;
  if (audio.isOpen() && audio.isCalibrated()) return begin();
  modal(`<div class="big">🎤</div><h2>${t('ready')}</h2><p>${t('micWhy')}</p>`,
    [[t('menu'), goHome], [t('micStart'), prepareMic, true]]);
}

let session = 0; // cancels a pending mic setup when the player leaves

async function prepareMic() {
  const mine = ++session;
  try {
    await audio.openMic();
  } catch (err) {
    const text = err?.name === 'NotAllowedError' ? t('micDenied') : t('micError');
    modal(`<div class="big">🙉</div><p>${text}</p>`, [[t('menu'), goHome], [t('restart'), prepareMic, true]]);
    return;
  }
  if (mine !== session) return audio.closeMic();
  if (!audio.isCalibrated()) {
    modal(`<div class="big">🤫</div><h2>${t('quiet')}</h2><p>${t('quietWhy')}</p>`);
    await audio.calibrate();
    if (mine !== session) return;
  }
  modal(`<div class="big">${lesson.icon}</div><h2>${lesson[settings.lang]}</h2><p>${t('howto')}</p>`,
    [[t('menu'), goHome], [t('go'), begin, true]]);
}

/** Keeps what was practised even when a round is left unfinished. */
function abandon() {
  if (game && game.passed > 0) store.recordGame(state, game);
  persist();
  game = null;
}

async function begin() {
  abandon();
  audio.resume();
  closeModal();
  $('home').hidden = true;
  $('play').hidden = false;
  renderer.resize();
  renderer.sparks = [];
  game = new Game({ lesson, level: settings.level, practice: settings.practice, width: renderer.width });
  lastTarget = null;
  paused = false;
  last = performance.now();
  cancelAnimationFrame(raf);
  raf = requestAnimationFrame(frame);
  try { wakeLock = await navigator.wakeLock?.request('screen'); } catch { /* not allowed */ }
}

const hear = (midi) => audio.playNotes([midiToFreq(midi)]);

function frame(now) {
  if (paused || !game) return;
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  const target = game.target;
  if (target && target !== lastTarget) {
    lastTarget = target;
    $('game').dataset.target = target.note;
    if (settings.listen) hear(target.note);
  }
  const freq = audio.readPitch();
  const listening = audio.isMuted();
  game.update(dt, freq, listening);

  for (const e of game.events.splice(0)) {
    if (e.type === 'pass') { store.recordNote(state, e.note, e.precise); if (e.precise) renderer.burst(BIRD_X, game.y); }
    if (e.type === 'hit') { store.recordNote(state, e.note, false); navigator.vibrate?.(120); }
    if (e.type === 'end') {
      hud(freq, listening);
      renderer.draw(game, { time: now / 1000, dt, label, singing: freq > 0 });
      return finish();
    }
  }
  renderer.draw(game, { time: now / 1000, dt, label, singing: freq > 0 });
  hud(freq, listening);
  raf = requestAnimationFrame(frame);
}

function hud(freq, listening) {
  $('hearts').textContent = game.practice ? '🧘' : '❤️'.repeat(game.lives);
  $('score').textContent = game.lesson.notes ? `${game.passed}/${game.total} · ⭐${game.score}` : `⭐${game.score}`;
  const target = game.target;
  let hint = listening ? t('listening') : t('silent');
  let cents = null;
  if (freq > 0 && target) {
    cents = centsOff(freq, target.note);
    hint = Math.abs(cents) <= game.level.tolerance ? t('great') : cents < 0 ? t('higher') : t('lower');
    if (Math.abs(cents) > game.level.tolerance && Math.abs(cents) < 100) hint += ` (${Math.round(Math.abs(cents))} ${t('cents')})`;
  }
  $('heard').textContent = freq > 0 ? label(freqToMidi(freq)) : '—';
  $('hint').textContent = hint;
  $('needle').style.left = 50 + Math.max(-50, Math.min(50, cents ?? 0)) + '%';
}

function finish() {
  paused = true;
  const record = !game.practice && game.score > (state.best[lesson.id] || 0);
  const fresh = store.recordGame(state, game);
  persist();
  const g = game;
  game = null;
  if (settings.sound) audio.playNotes((g.won ? [72, 76, 79, 84] : [67, 62]).map(midiToFreq), 0.22, 0.2);
  const weak = store.weakNotes(state).map((w) => label(w.midi)).join(', ');
  const index = LESSONS.indexOf(lesson);
  const next = LESSONS[index + 1];
  const actions = [[t('menu'), goHome], [t('restart'), begin, !(g.stars && next)]];
  if (g.stars && next) actions.push([`${next.icon} ▶`, () => { closeModal(); startLesson(next); }, true]);
  modal(`<div class="big">${g.won ? (g.practice ? '🧘' : starText(g.stars)) : '💪'}</div>
    <h2>${g.won ? t('win') : t('lose')}</h2>
    <p>${t('score')}: ${g.score}${record ? ' · 🏅 ' + t('record') : ''}<br>${t('cleared')}: ${g.cleared}${lesson.notes ? ' / ' + g.total : ''}<br>🎯 ${t('inTune')}: ${g.precise}</p>
    ${weak ? `<p>${t('weak')} <b>${weak}</b></p>` : ''}
    ${fresh.map((a) => `<p>${a.icon} ${t('newAward')} <b>${a[settings.lang]}</b></p>`).join('')}`, actions);
}

function pause() {
  if (!game || paused) return;
  paused = true;
  cancelAnimationFrame(raf);
  modal(`<h2>${t('paused')}</h2>`, [
    [t('menu'), goHome],
    [t('restart'), begin],
    [t('resume'), () => { audio.resume(); closeModal(); paused = false; last = performance.now(); raf = requestAnimationFrame(frame); }, true],
  ]);
}

function goHome() {
  session++;
  abandon();
  paused = true;
  cancelAnimationFrame(raf);
  audio.closeMic();
  wakeLock?.release?.().catch(() => {});
  closeModal();
  $('play').hidden = true;
  $('home').hidden = false;
  renderHome();
}

$('openSettings').onclick = openSettings;
$('openAwards').onclick = openAwards;
$('pauseBtn').onclick = pause;
$('listenBtn').onclick = () => { const g = game?.target; if (g && !paused) hear(g.note); };
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') pause(); });
window.addEventListener('resize', () => {
  if ($('play').hidden) return;
  renderer.resize();
  if (game) {
    game.width = renderer.width;
    if (paused) renderer.draw(game, { time: 0, dt: 0, label, singing: false });
  }
});

renderHome();
if ('serviceWorker' in navigator && !window.Capacitor) navigator.serviceWorker.register('sw.js').catch(() => {});
