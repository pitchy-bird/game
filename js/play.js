// A round of the game: intro, loop, HUD, pause and result.
import { onAway } from './away.js';
import { Game, BIRD_X } from './game.js';
import { LESSONS } from './lessons.js';
import { midiToFreq, centsOff, freqToMidi } from './notes.js';
import { VERSION, $, t, state, settings, persist, label, local, starText, fingerText, place, onString, advice, setTarget, nav, leanText } from './app.js';
import { modal, closeModal, show, screen, confetti } from './ui.js';
import { withMic } from './mic.js';
import { isUnlocked, nextLesson } from './home.js';
import { newRewards } from './rewards.js';
import { staffSvg, boardSvg } from './staff.js';
import * as store from './storage.js';
import * as audio from './audio.js';
import { Trace, keep } from './trace.js';
import { Renderer } from './render.js';

const COUNTDOWN = 3;
const TONES = ['short', 'long', 'always'];
let renderer = null;
let game = null;
let lesson = null;
let paused = true;
let countdown = 0;
let raf = 0;
let last = 0;
let lastTarget = null;
let wakeLock = null;
let trace = null;

export function startLesson(l) {
  lesson = l;
  withMic(intro);
}

function intro() {
  modal(`<div class="big">${lesson.icon}</div><h2>${local(lesson)}</h2><p>${t(settings.practice ? 'howtoPractice' : 'howto')}</p>
    <div class="seg modes">${[false, true].map((p) => `<button data-mode="${p}" aria-pressed="${settings.practice === p}">${p ? '🧘 ' + t('practice') : '🎮 ' + t('game')}</button>`).join('')}</div>
    ${settings.practice ? `<div class="setting" role="group" aria-label="${t('tone')}"><b>${t('tone')}</b><div class="seg">${TONES.map((v) => `<button data-tone="${v}" aria-pressed="${settings.listen && settings.tone === v}">${t('tones')[v]}</button>`).join('')}</div><small>${settings.listen ? t('toneWhy')[settings.tone] : t('toneMuted')}</small></div>` : ''}
    ${lesson.notes ? `<button class="btn" id="melody">${t('melody')}</button>` : ''}`,
  [[t('menu'), nav.home], [t('go'), begin, true]], nav.home);
  $('sheet').querySelectorAll('[data-mode]').forEach((b) => {
    b.onclick = () => { settings.practice = b.dataset.mode === 'true'; persist(); audio.stopNotes(); intro(); };
  });
  $('sheet').querySelectorAll('[data-tone]').forEach((b) => {
    b.onclick = () => { Object.assign(settings, { tone: b.dataset.tone, listen: true }); persist(); audio.stopNotes(); intro(); };
  });
  const button = $('melody');
  if (!button) return;
  let timer = 0;
  button.onclick = () => {
    clearTimeout(timer);
    if (button.dataset.on) { audio.stopNotes(); idle(); return; }
    const seconds = audio.playNotes(lesson.notes.map(midiToFreq), 0.42, 0.3, lesson.beats);
    button.dataset.on = '1';
    button.textContent = t('stop');
    timer = setTimeout(idle, seconds * 1000);
  };
  const idle = () => { delete button.dataset.on; button.textContent = t('melody'); };
}

/** Files the test report of the round (js/trace.js). */
function report() {
  if (trace?.rows.length) {
    const screenSize = `${window.innerWidth}x${window.innerHeight}@${window.devicePixelRatio} quality ${renderer.quality.toFixed(2)}`;
    keep(trace.text([audio.soundInfo(), screenSize]));
  }
  trace = null;
}

/** Keeps what was practised even when a round is left unfinished. */
function abandon() {
  report();
  if (game && game.passed > 0) store.recordGame(state, game);
  persist();
  game = null;
}

function leave() {
  abandon();
  paused = true;
  cancelAnimationFrame(raf);
  audio.stopNotes();
  setTarget(null);
  keepAwake(false);
}

function begin() {
  abandon();
  audio.stopNotes();
  audio.resume();
  if (screen() !== 'play') show('play', { onLeave: leave, onBack: pause });
  closeModal();
  $('nextNote').replaceChildren();
  $('nextNote').hidden = settings.hints === 'off';
  showMute();
  renderer = renderer || new Renderer($('game'));
  renderer.reset();
  fit();
  const lead = settings.listen && settings.tone !== 'always' ? PRACTICE_NOTE[settings.tone] + ECHO : 0;
  game = new Game({ lesson, level: settings.level, practice: settings.practice, lead, width: renderer.width });
  lastTarget = null;
  const mode = settings.practice ? `practice ${settings.listen ? settings.tone : 'muted'}` : `game ${settings.listen ? 'listen' : 'muted'}`;
  trace = new Trace(`${VERSION} ${new Date().toTimeString().slice(0, 5)} ${lesson.id} ${settings.level} ${mode}${settings.anyOctave ? ' any-octave' : ''} A${settings.tuning}`, game.level.tolerance);
  run(COUNTDOWN);
  keepAwake(true);
}

/** Nobody touches the screen while playing the violin. */
async function keepAwake(on) {
  window.PitchyScreen?.keepOn(on); // Android app
  try {
    if (on) wakeLock = await navigator.wakeLock?.request('screen');
    else { await wakeLock?.release(); wakeLock = null; }
  } catch { /* not allowed or not supported */ }
}

function run(seconds) {
  paused = false;
  countdown = seconds;
  last = performance.now();
  cancelAnimationFrame(raf);
  raf = requestAnimationFrame(frame);
}

function fit() {
  renderer.reserved = $('play').clientHeight - $('panel').offsetTop + 6;
  renderer.resize();
  if (game) game.width = renderer.width;
}

const PRACTICE_NOTE = { short: 1.4, long: 2.8 }; // seconds
const ECHO = 0.5; // seconds after it in which the app does not listen yet

/** Sounds the wanted note. In the game it is always short, because the gates do not wait. */
function hear(midi) {
  const freq = midiToFreq(midi);
  if (!game?.practice) audio.playNotes([freq]);
  else if (settings.tone === 'always' && settings.listen) audio.startDrone(freq);
  else audio.playNotes([freq], PRACTICE_NOTE[settings.tone] || PRACTICE_NOTE.long);
}

/** Turns the notes off or on in the middle of a round; the choice is remembered. */
function mute(off) {
  settings.listen = !off;
  persist();
  showMute();
  audio.stopNotes();
  if (!off && lastTarget && game?.target === lastTarget) hear(lastTarget.note);
}
function showMute() {
  $('muteBtn').textContent = settings.listen ? '🔊' : '🔇';
  $('muteBtn').setAttribute('aria-pressed', String(!settings.listen));
}

function draw(now, dt, freq) {
  renderer.draw(game, { time: now / 1000, dt, label, place, singing: freq > 0, look: state.look, countdown });
}

function showHint(midi) {
  if (settings.hints === 'off') return;
  $('nextNote').innerHTML = `${(settings.hints === 'staff' ? staffSvg : boardSvg)(midi)}<span><b>${label(midi)}</b><small>${fingerText(midi)}</small></span>`;
  $('nextNote').title = t('changeHint');
}

function aim(target) {
  lastTarget = target;
  setTarget(target.note);
  showHint(target.note);
  if (settings.listen) hear(target.note);
  else audio.stopDrone();
}

function frame(now) {
  if (paused || !game) return;
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  const real = now - last;
  renderer.adapt(real);
  last = now;
  const freq = audio.readPitch(game.target?.note, settings.anyOctave);
  if (countdown > 0) {
    countdown -= dt;
    if (countdown <= 1 && game.target && game.target !== lastTarget) aim(game.target); // hear the first note just before take-off
    draw(now, dt, freq);
    hud(freq, audio.isMuted());
    raf = requestAnimationFrame(frame);
    return;
  }
  if (game.target && game.target !== lastTarget) aim(game.target);
  const listening = audio.isMuted();
  trace?.frame(real / 1000, game.target, { freq, level: audio.loudness(), deaf: listening });
  game.update(dt, freq, listening, audio.onlyOwnNote());

  let over = false;
  for (const e of game.events.splice(0)) {
    if (e.type === 'pass') {
      store.recordNote(state, e.note, e.precise, e.cents);
      renderer.say(e.precise ? `${t('perfect')} +${e.points}` : `+${e.points}`, BIRD_X + 40, game.y - 45, e.precise ? '#8dffb8' : '#fff');
      if (e.precise) renderer.burst(BIRD_X, game.y);
      if (e.streak % 5 === 0) renderer.say(`🔥 ${e.streak} ${t('combo')}`, BIRD_X + 60, game.y - 90, '#ffc933');
    }
    if (e.type === 'hit') {
      store.recordNote(state, e.note, false, e.cents);
      if (!game.practice) {
        renderer.hurt = 0.6;
        navigator.vibrate?.(120);
      }
    }
    if (e.type === 'help' && settings.listen) hear(e.note);
    if (e.type === 'end') over = true;
  }
  draw(now, dt, freq);
  hud(freq, listening);
  if (over) finish();
  else raf = requestAnimationFrame(frame);
}

const shown = {};
/** Touches the page only when something changed: every touch costs a slow phone a new layout. */
function put(id, value) {
  if (shown[id] === value) return;
  shown[id] = value;
  if (id === 'lessonBar' || id === 'needle') $(id).style.transform = value;
  else $(id).textContent = value;
}

function hud(freq, listening) {
  put('hearts', game.practice ? '🧘' : '❤️'.repeat(game.lives) || '💔');
  put('score', game.lesson.notes ? `${game.passed}/${game.total} · ⭐${game.score}` : `⭐${game.score}`);
  put('lessonBar', game.lesson.notes ? `scaleX(${(game.passed / game.total).toFixed(3)})` : 'scaleX(0)');
  const target = game.target;
  let hint = t(listening ? 'listening' : game.waiting ? 'waiting' : 'silent');
  let cents = null;
  if (freq > 0 && target) {
    cents = centsOff(freq, target.note);
    hint = Math.abs(cents) <= game.level.tolerance ? t(target.inTune < target.need ? 'keep' : 'great') : advice(cents, target.note);
    if (Math.abs(cents) > game.level.tolerance && Math.abs(cents) < 100) hint += ` (${Math.round(Math.abs(cents))} ${t('cents')})`;
  }
  put('heard', freq > 0 ? label(freqToMidi(freq)) : '—');
  put('hint', hint);
  put('needle', `translateX(${Math.round(Math.max(-48, Math.min(48, cents ?? 0)))}%)`);
  $('needle').classList.toggle('off', cents === null);
}

function finish() {
  paused = true;
  report();
  const g = game;
  const record = !g.practice && !lesson.extra && g.score > (state.best[lesson.id] || 0);
  const before = store.totalStars(state);
  const goalBefore = store.goalReached(state);
  const medalBefore = state.medals[lesson.id] || 0;
  const wholePlan = g.cleared > 0 && store.planStep(state, 'lesson');
  const practised = store.secondsToday(state);
  const fresh = store.recordGame(state, g);
  const rest = store.restDue(practised, store.secondsToday(state));
  const medal = (state.medals[lesson.id] || 0) > medalBefore ? state.medals[lesson.id] : 0;
  const gifts = newRewards(before, store.totalStars(state));
  persist();
  game = null;
  setTarget(null);
  audio.stopNotes();
  const good = g.won || !lesson.notes;
  if (settings.sound) audio.playNotes((good ? [72, 76, 79, 84] : [67, 62]).map(midiToFreq), 0.22, 0.25);
  const goal = !goalBefore && store.goalReached(state);
  if (g.stars === 3 || gifts.length || goal || wholePlan) confetti();
  const mistuned = settings.anyOctave ? 0 : g.mistuned; // a singer has no strings to tune
  const weak = store.weakNotes(state).map((w) => `<li><b>${label(w.midi)}</b> <small>${onString(w.midi)}</small> ${leanText(w.off)}</li>`).join('');
  const following = LESSONS[LESSONS.indexOf(lesson) + 1];
  const next = lesson.extra || !lesson.notes || !g.stars ? null : isUnlocked(following) ? following : nextLesson();
  const actions = [[t('menu'), nav.home]];
  if (!good || (!g.practice && lesson.notes && !g.stars)) actions.push([t('startPractice'), () => { settings.practice = true; persist(); begin(); }]);
  const forStars = g.practice && lesson.notes && !lesson.extra; // practice gives none: lead back to the game
  actions.push([t('restart'), begin, !next && !forStars]);
  if (forStars) actions.push([`⭐ ${t('playForStars')}`, () => { settings.practice = false; persist(); begin(); }, true]);
  if (next) actions.push([`${next.icon} ${t('next')}`, () => { lesson = next; intro(); }, true]);
  const title = !lesson.notes ? 'flightOver' : !g.won ? 'lose' : g.practice ? 'practiceDone' : 'win';
  const tip = !g.won && lesson.notes ? 'tipPractice' : !g.practice && lesson.notes && !lesson.extra && g.stars < 3 ? 'tipStars' : medal === 1 ? 'tipSilver' : medal === 2 ? 'tipGold' : null;
  modal(`<div class="big stars-${g.stars}">${g.practice ? '🧘' : good ? starText(g.stars) : ''}</div>
    <canvas class="mascot" data-mood="${good ? 'sing' : 'sad'}"></canvas>
    <h2>${t(title)}</h2>
    <dl class="tiles"><div><dt>${t('score')}</dt><dd>${g.score}</dd></div><div><dt>${t('cleared')}</dt><dd>${g.cleared}${lesson.notes ? '/' + g.total : ''}</dd></div><div><dt>${t('inTune')}</dt><dd>${g.precise}</dd></div></dl>
    ${rest ? `<p class="gift">🧸 <b>${t('rest')}</b></p>` : ''}
    ${goal ? `<p class="gift">🎉 ${t('dailyGoal')}: <b>${t('goalDone')}</b></p>` : ''}
    ${wholePlan ? `<p class="gift">🧩 <b>${t('planDone')}</b></p>` : ''}
    ${medal ? `<p class="gift">${store.MEDALS[medal]} <b>${t('medals')[medal]}</b></p>` : ''}
    ${record ? `<p class="gift">🏅 <b>${t('record')}</b></p>` : ''}
    ${gifts.map((r) => `<p class="gift">🎁 ${t('newReward')} <b>${local(r)}</b></p>`).join('')}
    ${fresh.map((a) => `<p class="gift">${a.icon} ${t('newAward')} <b>${local(a)}</b></p>`).join('')}
    ${tip ? `<p>${t(tip)}</p>` : ''}
    ${mistuned ? `<p>${t(mistuned < 0 ? 'allFlat' : 'allSharp')}</p><button class="btn" id="goTune">🎻 ${t('tuner')}</button>` : ''}
    ${weak && !mistuned ? `<p>${t('weak')}</p><ul class="leans">${weak}</ul>` : ''}`, actions, nav.home);
  if ($('goTune')) $('goTune').onclick = () => { closeModal(); nav.tuner(); };
}

export function pause() {
  if (!game || paused) return;
  paused = true;
  cancelAnimationFrame(raf);
  audio.stopNotes();
  const resume = () => { audio.resume(); closeModal(); keepAwake(true); run(Math.max(countdown, 1.5)); if (game.practice && settings.listen && settings.tone === 'always' && game.target === lastTarget) hear(lastTarget.note); };
  modal(`<h2>${t('paused')}</h2>`, [[t('menu'), nav.home], [t('restart'), begin], [t('resume'), resume, true]], resume);
}

$('pauseBtn').onclick = pause;
$('nextNote').onclick = () => {
  settings.hints = settings.hints === 'staff' ? 'board' : 'staff';
  persist();
  if (lastTarget) showHint(lastTarget.note);
};
$('muteBtn').onclick = () => { if (!paused) mute(settings.listen); };
$('listenBtn').onclick = () => { const g = game?.target; if (g && !paused) hear(g.note); };
onAway(pause);
window.addEventListener('resize', () => {
  if (screen() !== 'play' || !renderer) return;
  fit();
  if (game && paused) draw(0, 0, -1);
});
