// Screens, dialogs, the system back button and the animated mascot.
import { $, state } from './app.js';
import { drawBird } from './bird.js';

const SCREENS = ['home', 'play', 'tool'];
const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
let current = 'home';
let leaveScreen = null;
let dialogBack = null;
let returnFocus = null;

export const screen = () => current;

/** Shows a screen; `onLeave` runs when another one replaces it, `onBack` handles the back button. */
export function show(name, { onLeave = null, onBack = null } = {}) {
  const leave = leaveScreen;
  leaveScreen = null;
  leave?.();
  current = name;
  leaveScreen = onLeave;
  screenBack = onBack;
  for (const id of SCREENS) $(id).hidden = id !== name;
  document.querySelector('.confetti')?.remove();
  window.scrollTo(0, 0);
  syncHistory();
}
let screenBack = null;

/* ---------- dialog ---------- */

/** actions: [text, handler, primary?]; back: what the back button and Escape do. */
export function modal(html, actions = [], back = closeModal) {
  if ($('modal').hidden) returnFocus = document.activeElement;
  $('sheet').innerHTML = html;
  $('sheet').scrollTop = 0;
  const bar = document.createElement('div');
  bar.className = 'actions';
  for (const [text, fn, primary] of actions) {
    const b = document.createElement('button');
    b.className = 'btn' + (primary ? ' primary' : '');
    b.textContent = text;
    b.onclick = fn;
    bar.append(b);
  }
  if (actions.length) $('sheet').append(bar);
  $('sheet').setAttribute('aria-label', $('sheet').querySelector('h2, p')?.textContent || 'Pitchy Bird');
  $('modal').hidden = false;
  dialogBack = back;
  for (const id of SCREENS) $(id).inert = true;
  (bar.querySelector('.primary') || $('sheet')).focus({ preventScroll: true });
  syncHistory();
}

export function closeModal() {
  $('modal').hidden = true;
  dialogBack = null;
  for (const id of SCREENS) $(id).inert = false;
  if (returnFocus?.isConnected) returnFocus.focus({ preventScroll: true });
  returnFocus = null;
  syncHistory();
}

/* ---------- back button ---------- */

// One extra history entry exists while there is something to go back from.
let guarded = false;
let ignorePop = false;
function syncHistory() {
  const needed = current !== 'home' || !$('modal').hidden;
  if (needed && !guarded) {
    history.pushState({ pitchy: 1 }, '');
    guarded = true;
  } else if (!needed && guarded) {
    // Dialogs often replace each other or lead to a screen: wait for the dust to settle.
    queueMicrotask(() => {
      if (!guarded || current !== 'home' || !$('modal').hidden) return;
      guarded = false;
      ignorePop = true;
      history.back();
    });
  }
}
function goBack() {
  if (!$('modal').hidden) dialogBack?.();
  else screenBack?.();
}
window.addEventListener('popstate', () => {
  if (ignorePop) { ignorePop = false; syncHistory(); return; }
  guarded = false;
  goBack();
  syncHistory();
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') goBack(); });

/* ---------- mascot ---------- */

/** Animates every visible <canvas class="mascot">; data-color / data-outfit override the player's look. */
function paint(now) {
  for (const canvas of document.querySelectorAll('canvas.mascot')) {
    const size = canvas.clientWidth;
    if (!size) continue;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const pixels = Math.round(size * dpr);
    if (canvas.width !== pixels || canvas.height !== pixels) canvas.width = canvas.height = pixels; // a new canvas is 300 × 150
    const c = canvas.getContext('2d');
    const time = calm.matches ? 0 : now / 1000;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, canvas.width, canvas.height);
    const k = canvas.width / 100;
    c.setTransform(k * 1.15, 0, 0, k * 1.15, canvas.width * 0.46, canvas.width * (0.65 + Math.sin(time * 2.6) * 0.03));
    const { color = state.look.color, outfit = state.look.outfit, mood } = canvas.dataset;
    drawBird(c, { color, outfit, time, singing: mood === 'sing', sad: mood === 'sad' });
  }
}
let lastPaint = 0;
(function loop(now) {
  if (now - lastPaint > 30 && (current !== 'play' || !$('modal').hidden)) { lastPaint = now; paint(now); }
  requestAnimationFrame(loop);
})(0);

/** A short message at the bottom. */
export function toast(text) {
  document.querySelector('.toast')?.remove();
  const el = document.createElement('div');
  el.className = 'toast';
  el.setAttribute('role', 'status');
  el.textContent = text;
  document.body.append(el);
  setTimeout(() => el.remove(), 3500);
}

/** Paper confetti over the dialog. */
export function confetti() {
  if (calm.matches) return;
  const box = document.createElement('div');
  box.className = 'confetti';
  box.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < 36; i++) {
    const p = document.createElement('i');
    p.style.cssText = `left:${Math.random() * 100}%;background:${['#ff7a1a', '#3f7cff', '#ffc933', '#22b56b', '#ff5d8f'][i % 5]};animation-delay:${Math.random() * 0.6}s;animation-duration:${1.8 + Math.random() * 1.4}s`;
    box.append(p);
  }
  document.body.append(box);
  setTimeout(() => box.remove(), 4200);
}
