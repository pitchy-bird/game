// Entry point: connects the screens.
import './compat.js';
import { $, t, state, nav } from './app.js';
import { show, closeModal, modal, screen } from './ui.js';
import { renderHome, nextTip } from './home.js';
import { startLesson } from './play.js';
import { cancelMic } from './mic.js';
import { openTuner, openHold } from './tools.js';
import { openQuiz } from './quiz.js';
import { openMetronome } from './metronome.js';
import { openSettings, openAwards, openWardrobe, openReport, openTutorial, openTricky } from './panels.js';
import { openComposer, openSong } from './composer.js';
import { onMicLost } from './audio.js';

nav.start = startLesson;
nav.refresh = renderHome;
nav.tuner = openTuner;
nav.hold = openHold;
nav.newSong = () => openComposer();
nav.openSong = openSong;
nav.home = () => {
  cancelMic();
  show('home');
  closeModal();
  renderHome();
};
nav.tools = [
  ['tuner', '🎻', openTuner],
  ['hold', '🎈', openHold],
  ['quiz', '👂', openQuiz],
  ['metronome', '🥁', openMetronome],
  ['tricky', '🎯', openTricky],
  ['wardrobe', '👒', openWardrobe],
  ['awards', '🏆', openAwards],
  ['report', '📊', openReport],
];

$('openSettings').onclick = openSettings;
$('mascotBtn').onclick = nextTip;
$('toolBack').onclick = () => nav.home();
nav.micLost = () => {
  if (screen() !== 'home') modal(`<div class="big">🎤</div><p>${t('micLost')}</p>`, [[t('menu'), nav.home, true]], nav.home);
};
onMicLost(nav.micLost);

renderHome();
document.body.dataset.ready = '1'; // see old.js
if (!state.tutorial) openTutorial();
if ('serviceWorker' in navigator && !window.Capacitor) navigator.serviceWorker.register('sw.js').catch(() => {});
