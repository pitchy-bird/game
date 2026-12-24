// Home screen: mascot, daily goal, flight path and tools.
import { $, t, state, settings, local, starText, nav, playerName } from './app.js';
import { LESSONS, WORLDS, lessonBefore } from './lessons.js';
import { toast } from './ui.js';
import * as store from './storage.js';

const CURVE = [50, 74, 62, 32, 26, 48]; // x of path stops, in percent
const STEP = 118; // vertical distance between stops
const COLORS = { steps: '#2f9e5e', fingers: '#0f8a94', scales: '#d95f02', songs: '#7450e0', pieces: '#c2335f', sky: '#1c2a7a' };

export function isUnlocked(l) {
  const before = lessonBefore(l);
  if (!before || settings.unlockAll || state.stars[l.id] > 0) return true;
  if (l.id === 'free') return Object.values(state.stars).some((s) => s > 0);
  return state.stars[before.id] > 0;
}
export const nextLesson = () => LESSONS.find((l) => isUnlocked(l) && !state.stars[l.id]) || LESSONS.find((l) => l.notes && state.stars[l.id] < 3) || LESSONS[LESSONS.length - 1];

let tip = -1;
export function nextTip() {
  const tips = t('tapMe');
  tip = (tip + 1) % tips.length;
  $('bubble').textContent = tips[tip];
}

function greeting(today, streak) {
  if (today >= store.DAILY_GOAL) return t('greetDone');
  const name = playerName();
  if (name && !state.games) return t('greetName').replace('{n}', name);
  if (streak >= 2) return t('greetStreak').replace('{n}', streak);
  return state.games ? (name ? t('greetNameBack').replace('{n}', name) : t('greetBack')) : t('greet');
}

const PLAN_ICONS = { tuner: '🎻', hold: '🎈', lesson: '🎵' };
/** Three steps of a good practice; each leads to its screen. */
function plan(today, lesson) {
  const done = store.planDone(state, today);
  const next = store.PLAN.find((step) => !done.includes(step));
  $('plan').hidden = !state.games; // the very first minute is for flying
  $('plan').setAttribute('aria-label', t('plan'));
  $('plan').replaceChildren(...store.PLAN.map((step) => {
    const b = document.createElement('button');
    b.className = (done.includes(step) ? 'done' : '') + (step === next ? 'next-step' : '');
    b.dataset.step = step;
    b.innerHTML = `<span>${done.includes(step) ? '✅' : PLAN_ICONS[step]}</span>${t('planSteps')[step]}`;
    b.onclick = step === 'lesson' ? lesson : nav[step];
    return b;
  }));
}

function week(today) {
  const weekday = (new Date(today + 'T12:00:00').getDay() + 6) % 7; // Monday first
  $('week').replaceChildren(...t('week').map((name, i) => {
    const li = document.createElement('li');
    const done = (state.log[store.addDays(today, i - weekday)]?.gates || 0) > 0;
    li.className = (i === weekday ? 'today ' : '') + (done ? 'done' : '');
    li.innerHTML = `<small>${name}</small><span>${done ? '🔥' : ''}</span>`;
    li.setAttribute('aria-label', `${name}: ${done ? '✓' : '–'}`);
    return li;
  }));
}

const unfolded = {}; // worlds the player opened or closed

function world(w, current) {
  const items = LESSONS.filter((l) => l.world === w.id);
  const section = document.createElement('details'); // a world that is still locked stays folded, so the page is short
  section.className = 'world';
  section.open = unfolded[w.id] ?? items.some(isUnlocked);
  section.ontoggle = () => { unfolded[w.id] = section.open; };
  section.style.setProperty('--w', COLORS[w.id]);
  const earned = items.reduce((n, l) => n + (state.stars[l.id] || 0), 0);
  section.innerHTML = `<summary><h3><span>${w.icon} ${local(w)}</span><span>${items.some(isUnlocked) ? `⭐ ${earned}/${items.length * 3}` : '🔒'}</span></h3></summary><div class="trail" style="height:${items.length * STEP + 26}px"></div>`;
  const trail = section.lastChild;
  const points = items.map((_, k) => [items.length === 1 ? 50 : CURVE[k % CURVE.length], k * STEP + 48]);
  if (points.length > 1) {
    const d = points.map(([x, y], k) => (k ? `C${points[k - 1][0]} ${y - STEP / 2} ${x} ${y - STEP / 2} ${x} ${y}` : `M${x} ${y}`)).join(' ');
    trail.innerHTML = `<svg viewBox="0 0 100 ${items.length * STEP + 26}" preserveAspectRatio="none" aria-hidden="true"><path d="${d}" vector-effect="non-scaling-stroke"/></svg>`;
  }
  items.forEach((l, k) => {
    const open = isUnlocked(l);
    const locked = open ? '' : t('locked').replace('{n}', local(l.id === 'free' ? LESSONS[0] : lessonBefore(l)));
    const b = document.createElement('button');
    b.className = 'lesson' + (l === current ? ' current' : '') + (state.stars[l.id] === 3 ? ' gold' : '');
    b.dataset.id = l.id;
    b.style.left = points[k][0] + '%';
    b.style.top = k * STEP + 'px';
    b.setAttribute('aria-disabled', String(!open));
    const stars = state.stars[l.id] || 0;
    const sub = l.id === 'free' ? `🏅 ${state.best.free || 0}` : open ? starText(stars) : '';
    b.setAttribute('aria-label', `${local(l)}${open ? `, ${stars}/3 ${t('stars')}` : `, ${locked}`}`);
    b.innerHTML = `<span class="dot">${open ? l.icon : '🔒'}${state.medals[l.id] ? `<i class="medal">${store.MEDALS[state.medals[l.id]] || ''}</i>` : ''}</span><span class="name">${local(l)}</span><span class="stars">${sub}</span>`;
    b.onclick = () => (open ? nav.start(l) : toast(`🔒 ${locked}`));
    trail.append(b);
  });
  return section;
}

function mySongs() {
  const section = document.createElement('section');
  section.className = 'world';
  section.style.setProperty('--w', '#b8336a');
  section.innerHTML = `<h3><span>🎼 ${t('mySongs')}</span></h3><div class="songs"></div>`;
  const add = (icon, name, open, id) => {
    const b = document.createElement('button');
    b.className = 'chip';
    b.dataset.song = id;
    b.textContent = `${icon} ${name}`;
    b.onclick = open;
    section.lastChild.append(b);
  };
  for (const song of state.songs) add('🎵', song.name, () => nav.openSong(song), song.id);
  add('➕', t('newSong'), () => nav.newSong(), 'new');
  return section;
}

export function renderHome() {
  document.documentElement.lang = settings.lang;
  document.querySelectorAll('[data-t]').forEach((el) => { el.textContent = t(el.dataset.t); });
  for (const [id, key] of [['openSettings', 'settings'], ['pauseBtn', 'pauseBtn'], ['listenBtn', 'listenBtn'], ['muteBtn', 'muteBtn'], ['toolBack', 'back']]) $(id).setAttribute('aria-label', t(key));
  const today = store.dayKey();
  const done = state.log[today]?.gates || 0;
  const streak = store.currentStreak(state, today);
  $('dailyBar').style.width = Math.min(100, (done / store.DAILY_GOAL) * 100) + '%';
  $('dailyText').textContent = done >= store.DAILY_GOAL ? `🎉 ${t('goalDone')}` : `${done} / ${store.DAILY_GOAL} ${t('gates')}`;
  $('streak').textContent = `🔥 ${streak}`;
  $('streak').setAttribute('aria-label', `${streak} ${t('days')}`);
  $('totalStars').textContent = `⭐ ${store.totalStars(state)}`;
  $('bubble').textContent = greeting(done, streak);
  week(today);
  plan(today, () => nav.start(nextLesson()));
  const current = nextLesson();
  $('continueBtn').textContent = `${t(state.games ? 'continue' : 'start')} ${current.icon} ${local(current)}`;
  $('continueBtn').onclick = () => nav.start(current);
  $('lessons').replaceChildren(...WORLDS.map((w) => world(w, current)), mySongs());
  $('tools').setAttribute('aria-label', t('tools'));
  $('tools').replaceChildren(...nav.tools.map(([id, icon, open]) => {
    const b = document.createElement('button');
    b.className = 'tile';
    b.dataset.tool = id;
    b.innerHTML = `<span>${icon}</span>${t(id)}`;
    b.onclick = open;
    return b;
  }));
}
