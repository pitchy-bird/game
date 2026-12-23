// Metronome with a hopping bird. Clicks are scheduled ahead on the audio clock, so they never drift.
import { $, t, state, persist } from './app.js';
import { openTool } from './tools.js';
import { click, clock } from './audio.js';

const MIN = 40;
const MAX = 208;
const AHEAD = 0.15; // seconds scheduled in advance

export function openMetronome() {
  const m = state.metronome;
  let on = false;
  let beat = 0;
  let nextAt = 0;
  let shown = []; // clicks waiting to be displayed

  const paint = () => {
    $('bpm').textContent = m.bpm;
    $('bpmRange').value = m.bpm;
    $('metroToggle').textContent = on ? t('stop') : `▶ ${t('start')}`;
    $('metroBeats').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.beats) === m.beats)));
    $('metroDots').innerHTML = '<i></i>'.repeat(m.beats);
  };
  const setBpm = (v) => { m.bpm = Math.min(MAX, Math.max(MIN, Math.round(v))); paint(); };

  openTool(t('metronome'), `<div class="card metro">
      <canvas class="mascot large" id="metroBird"></canvas>
      <div class="metro-dots" id="metroDots"></div>
      <div class="metro-bpm"><button class="round" id="bpmDown" aria-label="-4">−</button><div><b id="bpm"></b><small>${t('bpm')}</small></div><button class="round" id="bpmUp" aria-label="+4">+</button></div>
      <input type="range" id="bpmRange" min="${MIN}" max="${MAX}" aria-label="${t('bpm')}">
      <div class="seg" id="metroBeats">${[2, 3, 4].map((n) => `<button data-beats="${n}">${n}/4</button>`).join('')}</div>
    </div><button class="btn primary wide" id="metroToggle"></button>`, {
    onLeave: persist,
    tick() {
      if (!on) return;
      const now = clock();
      if (nextAt < now - 0.5) nextAt = now + 0.05; // back from the background: skip the missed clicks
      while (nextAt < now + AHEAD) {
        click(nextAt, beat === 0);
        shown.push({ at: nextAt, beat });
        beat = (beat + 1) % m.beats;
        nextAt += 60 / m.bpm;
      }
      while (shown.length && shown[0].at <= now) {
        const { beat: b } = shown.shift();
        [...$('metroDots').children].forEach((d, i) => d.classList.toggle('on', i === b));
        $('metroBird').classList.toggle('hop');
        $('metroBird').dataset.mood = b === 0 ? 'sing' : '';
      }
    },
  });
  $('bpmDown').onclick = () => setBpm(m.bpm - 4);
  $('bpmUp').onclick = () => setBpm(m.bpm + 4);
  $('bpmRange').oninput = (e) => setBpm(Number(e.target.value));
  $('metroBeats').querySelectorAll('button').forEach((b) => { b.onclick = () => { m.beats = Number(b.dataset.beats); beat = 0; paint(); }; });
  $('metroToggle').onclick = () => {
    on = !on;
    beat = 0;
    shown = [];
    nextAt = clock() + 0.08;
    paint();
  };
  paint();
}
