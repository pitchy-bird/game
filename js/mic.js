// Asks for the microphone, measures the room, then hands over to a game or tool.
import { onAway, isAway, inFront } from './away.js';
import { $, t, nav } from './app.js';
import { modal, closeModal } from './ui.js';
import * as audio from './audio.js';

let away = false; // closed because the app went to the background
let session = 0; // cancels a pending setup when the player leaves

export function cancelMic() {
  away = false;
  session++;
  audio.closeMic();
}

/** Runs next() once the microphone is open and calibrated. */
export function withMic(next) {
  if (audio.isOpen() && audio.isCalibrated()) return next();
  if (audio.isCalibrated()) return again(next);
  modal(`<div class="big">🎤</div><h2>${t('ready')}</h2><p>${t('micWhy')}</p><p class="note">🔒 ${t('privacy')}</p>`,
    [[t('menu'), nav.home], [t('micStart'), () => prepare(next), true]], nav.home);
}

let opening = false;
/** The player has agreed and the room is measured: no more questions until the app is opened anew. */
async function again(next) {
  if (opening) return; // tapped twice
  opening = true;
  try { await prepare(next); } finally { opening = false; }
}

async function prepare(next) {
  const mine = ++session;
  $('sheet').querySelectorAll('button').forEach((b) => { b.disabled = b.classList.contains('primary'); });
  try {
    await audio.openMic();
    if (isAway()) { // the player left while the permission question was open
      audio.closeMic();
      await inFront();
      await audio.openMic();
    }
  } catch (err) {
    if (mine !== session) return;
    const text = { NotAllowedError: 'micDenied', SecurityError: 'micDenied', NotFoundError: 'micMissing' }[err?.name] || 'micError';
    return modal(`<canvas class="mascot" data-mood="sad"></canvas><p>${t(text)}</p>`, [[t('menu'), nav.home], [t('tryAgain'), () => prepare(next), true]], nav.home);
  }
  if (mine !== session) return audio.closeMic();
  if (audio.isCalibrated()) { closeModal(); return next(); }
  await measure(next, mine);
}

async function measure(next, mine) {
  modal(`<div class="big">🤫</div><h2>${t('quiet')}</h2><p>${t('quietWhy')}</p><div class="bar"><i class="fill"></i></div>`, [], nav.home);
  const noisy = await audio.calibrate();
  if (mine !== session) return;
  if (!noisy) { closeModal(); return next(); }
  modal(`<div class="big">📢</div><h2>${t('noisy')}</h2><p>${t('noisyWhy')}</p>`,
    [[t('playAnyway'), () => { closeModal(); next(); }], [t('tryAgain'), () => measure(next, mine), true]], nav.home);
}


// Never listen in the background; pick the microphone up again when the player returns.
onAway(() => {
  away = audio.isOpen();
  if (away) audio.closeMic();
}, () => {
  if (!away) return;
  away = false;
  audio.openMic().catch(nav.micLost);
});
