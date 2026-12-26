// Microphone tools: violin tuner and the long-note balloon.
import { $, t, state, settings, persist, label, fingerText, advice, setTarget, nav } from './app.js';
import { show, confetti } from './ui.js';
import { withMic } from './mic.js';
import { LEVELS } from './lessons.js';
import { STRINGS_MIDI, midiToFreq, freqToMidi, centsOff, parseNote } from './notes.js';
import { newlyAwarded, stepDone } from './panels.js';
import { staffSvg, boardSvg, stringColor } from './staff.js';
import * as store from './storage.js';
import * as audio from './audio.js';

const TUNED_CENTS = 5;

/** Opens the tool screen; tick(dt, freq) runs every frame until the player leaves. */
export function openTool(title, html, { tick = null, onLeave = null, aim = () => null, anyOctave = false } = {}) {
  let raf = 0;
  let last = performance.now();
  show('tool', {
    onBack: nav.home,
    onLeave() {
      cancelAnimationFrame(raf);
      audio.stopNotes();
      setTarget(null);
      onLeave?.();
      $('toolBody').replaceChildren();
    },
  });
  $('toolTitle').textContent = title; // after show(): leaving the previous tool clears the body
  $('toolBody').innerHTML = html;
  if (!tick) return;
  const loop = (now) => {
    const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
    last = now;
    raf = requestAnimationFrame(loop); // first, so tick() may leave the screen
    tick(dt, audio.readPitch(aim(), anyOctave));
  };
  raf = requestAnimationFrame(loop);
}

/* ---------- tuner ---------- */

export const openTuner = () => withMic(() => {
  let chosen = null; // null: follow whichever string is played
  let steady = 0;
  const tuned = new Set();
  const buttons = () => $('strings').querySelectorAll('button');
  const paintButtons = () => buttons().forEach((b) => {
    const midi = Number(b.dataset.string) || null;
    b.setAttribute('aria-pressed', String(midi === chosen));
    b.classList.toggle('ok', tuned.has(midi));
  });
  openTool(t('tuner'), `<p>${t('tunerHow')}</p>
    <div class="strings" id="strings"><button data-string="">${t('auto')}</button>${STRINGS_MIDI.map((m) => `<button data-string="${m}" style="--string: ${stringColor(m)[0]}">${label(m)}</button>`).join('')}</div>
    <div class="card dial" id="dial"><div class="dial-note" id="dialNote">—</div><div class="meter big-meter"><i id="dialNeedle" class="off"></i></div><div class="dial-cents" id="dialCents">&nbsp;</div><p id="dialHint" aria-live="polite">${t('silent')}</p></div>
    <button class="btn wide" id="hearString">🔊 ${t('playString')}</button>
    <p class="note">⚠️ ${t('tunerSafe')}</p>`, {
    aim: () => chosen,
    tick(dt, freq) {
      const has = freq > 0;
      const midi = has ? freqToMidi(freq) : 0;
      const target = chosen ?? STRINGS_MIDI.reduce((a, b) => (Math.abs(b - midi) < Math.abs(a - midi) ? b : a));
      const cents = has ? centsOff(freq, target) : 0;
      const ok = has && Math.abs(cents) <= TUNED_CENTS;
      steady = ok ? steady + dt : 0;
      $('dial').classList.toggle('ok', ok);
      $('dialNeedle').classList.toggle('off', !has);
      $('dialNeedle').style.left = 50 + Math.max(-48, Math.min(48, cents)) + '%';
      $('dialNote').textContent = has || chosen ? label(target) : '—';
      $('dialCents').textContent = has && Math.abs(cents) < 100 ? `${cents > 0 ? '+' : ''}${Math.round(cents)} ${t('cents')}` : '\u00a0';
      const hint = t(audio.isMuted() ? 'listening' : !has ? 'silent' : ok ? 'tuned' : Math.abs(cents) > 250 ? 'far' : cents < 0 ? 'tighten' : 'loosen');
      if (tuned.size < STRINGS_MIDI.length && $('dialHint').textContent !== hint) $('dialHint').textContent = hint;
      if (steady > 0.6 && !tuned.has(target)) {
        tuned.add(target);
        stepDone('tuner');
        persist();
        paintButtons();
        if (tuned.size === STRINGS_MIDI.length) {
          $('dialHint').textContent = t('allTuned');
          confetti();
        }
      }
    },
  });
  buttons().forEach((b) => { b.onclick = () => { chosen = Number(b.dataset.string) || null; steady = 0; setTarget(chosen); paintButtons(); }; });
  $('hearString').onclick = () => audio.playNotes([midiToFreq(chosen ?? 69)], 1.6);
  paintButtons();
});

/* ---------- long note ---------- */

const HOLD_NOTES = ['G3', 'D4', 'E4', 'F#4', 'G4', 'A4', 'B4', 'C#5', 'D5', 'E5'].map(parseNote);
const HOLD_SECONDS = { easy: 4, medium: 6, hard: 9 };
const FORGIVE = 0.35; // a shorter wobble does not burst the balloon

export const openHold = () => withMic(() => {
  const goal = HOLD_SECONDS[settings.level];
  const { tolerance } = LEVELS[settings.level];
  let note = parseNote('D4');
  let held = 0;
  let slip = 0;
  let wobble = [];
  let done = false;

  const pick = (midi) => {
    note = midi;
    held = slip = 0;
    wobble = [];
    done = false;
    setTarget(note);
    $('holdNotes').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.note) === note)));
    $('holdNote').innerHTML = `${boardSvg(note)}${staffSvg(note)}<span><b>${label(note)}</b><small>${fingerText(note)}</small></span>`;
    $('balloon').className = '';
    $('holdAgain').hidden = true;
    $('holdHint').textContent = t('holdStart');
    best();
    audio.playNotes([midiToFreq(note)], 0.9);
  };
  const best = () => { $('holdBest').textContent = `${t('best')}: ${(state.hold[note] || 0).toFixed(1)} ${t('seconds')}`; };
  /** Ends one attempt; keeps the best time and today's practice. */
  const attempt = (won) => {
    if (held >= 0.5) {
      state.hold[note] = Math.max(state.hold[note] || 0, Math.round(held * 10) / 10);
      store.recordPractice(state, { gates: won ? 1 : 0, precise: won ? 1 : 0, seconds: held, tries: 1 });
      if (won) stepDone('hold');
      newlyAwarded();
      persist();
    }
  };

  openTool(t('hold'), `<p>${t('holdHow').replace('{n}', goal)}</p>
    <div class="strings notes" id="holdNotes" role="group" aria-label="${t('holdPick')}">${HOLD_NOTES.map((m) => `<button data-note="${m}" style="--string: ${stringColor(m)[0]}">${label(m)}</button>`).join('')}</div>
    <div class="card hold"><div class="next" id="holdNote"></div><div class="sky"><div id="balloon"><span></span></div><canvas class="mascot" id="holdBird"></canvas></div>
      <div class="hold-time" id="holdTime">0.0</div><p id="holdHint"></p><small id="holdBest"></small></div>
    <button class="btn primary wide" id="holdAgain" hidden>${t('holdAgain')}</button>`, {
    onLeave() { if (!done) attempt(false); },
    aim: () => note,
    anyOctave: settings.anyOctave,
    tick(dt, freq) {
      if (done || audio.isMuted()) return;
      const cents = freq > 0 ? centsOff(freq, note) : null;
      if (cents !== null && Math.abs(cents) <= tolerance) {
        held += dt;
        slip = 0;
        wobble.push(cents);
        $('holdHint').textContent = t('great');
      } else {
        if (held > 0) slip += dt;
        $('holdHint').textContent = cents === null ? t(held ? 'silent' : 'holdStart') : advice(cents, note);
        if (slip > FORGIVE) {
          attempt(false);
          best();
          held = slip = 0;
          wobble = [];
        }
      }
      $('holdBird').dataset.mood = cents !== null && slip === 0 && held > 0 ? 'sing' : '';
      $('holdTime').textContent = held.toFixed(1);
      $('balloon').style.setProperty('--grow', Math.min(1, held / goal));
      if (held < goal) return;
      done = true;
      attempt(true);
      best();
      const mean = wobble.reduce((a, b) => a + b, 0) / wobble.length;
      const spread = Math.sqrt(wobble.reduce((a, b) => a + (b - mean) ** 2, 0) / wobble.length);
      $('balloon').className = 'away';
      $('holdHint').textContent = `${t('holdWin')} ${t('steady')}: ±${Math.round(spread)} ${t('cents')}`;
      $('holdAgain').hidden = false;
      confetti();
      if (settings.sound) audio.playNotes([72, 76, 79].map(midiToFreq), 0.2, 0.25);
    },
  });
  $('holdNotes').querySelectorAll('button').forEach((b) => { b.onclick = () => { if (!done) attempt(false); pick(Number(b.dataset.note)); }; });
  $('holdAgain').onclick = () => pick(note);
  pick(note);
});
