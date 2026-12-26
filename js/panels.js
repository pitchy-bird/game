// Dialogs: tutorial, settings, awards, wardrobe and the weekly report.
import { VERSION, $, t, state, settings, persist, resetProgress, label, local, nav, profiles, playerName, switchProfile, addProfile, renameProfile, deleteProfile, starsOf, restore, leanText, onString } from './app.js';
import { exportCode, PROFILES_MAX } from './profiles.js';
import { modal, closeModal, toast, confetti } from './ui.js';
import { BIRD_COLORS, OUTFITS } from './rewards.js';
import { weakLesson, cleanName } from './lessons.js';
import { setTuning } from './notes.js';
import { forgetCalibration } from './audio.js';
import * as store from './storage.js';
import { rounds, forget } from './trace.js';

const done = () => { closeModal(); nav.refresh(); };

/** Checks achievements outside a round and shows a short message. */
export function newlyAwarded() {
  for (const a of store.awardNew(state)) toast(`${a.icon} ${t('newAward')} ${local(a)}`);
}

/** Ticks off a step of today's practice and cheers after the last one. */
export function stepDone(step) {
  if (!store.planStep(state, step)) return;
  confetti();
  toast(`🧩 ${t('planDone')}`);
}

/* ---------- tutorial ---------- */

export function openTutorial(step = 0) {
  const pages = t('tut');
  const finish = () => { state.tutorial = true; persist(); done(); };
  const [title, text] = pages[step];
  const art = ['<canvas class="mascot large" data-mood="sing"></canvas>', '<div class="updown"><canvas class="mascot" data-mood="sing"></canvas></div>', '<div class="big">⭐⭐⭐</div><canvas class="mascot" data-outfit="crown" data-color="blue"></canvas>'][step];
  modal(`${art}<h2>${title}</h2><p>${text}</p><div class="dots">${pages.map((_, i) => `<i class="${i === step ? 'on' : ''}"></i>`).join('')}</div>`,
    step < pages.length - 1 ? [[t('skip'), finish], [`${t('next')} →`, () => openTutorial(step + 1), true]] : [[t('start'), finish, true]],
    step ? () => openTutorial(step - 1) : finish);
}

/* ---------- settings ---------- */

export function openSettings() {
  const yesNo = [[true, t('on')], [false, t('off')]];
  const groups = [
    ['language', 'lang', [['az', 'Azərbaycan'], ['en', 'English']]],
    ['names', 'names', [['solfege', t('solfege')], ['letters', t('letters')]]],
    ['level', 'level', [['easy', t('easy')], ['medium', t('medium')], ['hard', t('hard')]]],
    ['mode', 'practice', [[false, t('game')], [true, t('practice')]], 'practiceWhy'],
    ['listen', 'listen', yesNo],
    ['tone', 'tone', ['short', 'long', 'always'].map((v) => [v, t('tones')[v]]), 'toneSetting'],
    ['hints', 'hints', [['board', t('board')], ['staff', t('staff')], ['off', t('off')]]],
    ['sound', 'sound', yesNo],
    ['tuning', 'tuning', [[440, '440'], [441, '441'], [442, '442']]],
    ['anyOctave', 'anyOctave', yesNo, 'anyOctaveWhy'],
    ['unlockAll', 'unlockAll', yesNo],
  ];
  const scroll = $('sheet').querySelector('.settings') ? $('sheet').scrollTop : 0;
  modal(`<h2>${t('settings')}</h2><div class="actions top"><button class="btn" id="players">👥 ${t('players')}</button><button class="btn" id="transfer">📲 ${t('transferShort')}</button></div><div class="settings"></div><div class="actions"><button class="btn" id="recalibrate">${t('recalibrate')}</button><button class="btn" id="testReport">📋 ${t('testReport')}</button><button class="btn danger" id="reset">${t('reset')}</button></div><p class="note">Pitchy Bird ${VERSION}</p>`, [[t('close'), done, true]], done);
  for (const [title, key, options, why] of groups) {
    const wrap = document.createElement('div');
    wrap.className = 'setting';
    wrap.setAttribute('role', 'group');
    wrap.setAttribute('aria-label', t(title));
    wrap.innerHTML = `<b>${t(title)}</b><div class="seg"></div>${why ? `<small>${t(why)}</small>` : ''}`;
    for (const [value, text] of options) {
      const b = document.createElement('button');
      b.textContent = text;
      b.dataset.set = `${key}:${value}`;
      b.setAttribute('aria-pressed', String(settings[key] === value));
      b.onclick = () => {
        settings[key] = value;
        setTuning(settings.tuning);
        persist();
        nav.refresh();
        openSettings();
        $('sheet').querySelector(`[data-set="${key}:${value}"]`).focus({ preventScroll: true });
      };
      wrap.querySelector('.seg').append(b);
    }
    $('sheet').querySelector('.settings').append(wrap);
  }
  $('players').onclick = openPlayers;
  $('transfer').onclick = openTransfer;
  $('testReport').onclick = openTestReport;
  $('recalibrate').onclick = () => { forgetCalibration(); toast(t('recalibrated')); };
  $('reset').onclick = () => modal(`<div class="big">🗑️</div><p>${t('resetSure')}</p>`,
    [[t('resetYes'), () => { resetProgress(); forget(); done(); }], [t('cancel'), openSettings, true]], openSettings);
  $('sheet').scrollTop = scroll;
}

/* ---------- players and moving to another device ---------- */

export function openPlayers() {
  const nameOf = (p) => p.name || t('player');
  modal(`<h2>👥 ${t('players')}</h2><p class="note">🔒 ${t('playersWhy')}</p>
    <div class="players">${profiles.list.map((p) => `<button class="chip" data-player="${p.id}" aria-pressed="${p.id === profiles.active}">🐤 ${nameOf(p)} <small>⭐ ${starsOf(p.id)}</small></button>`).join('')}</div>
    <label class="setting"><b>${t('myName')}</b><input class="field" id="myName" maxlength="24" autocomplete="off" value="${playerName()}"></label>
    ${profiles.list.length < PROFILES_MAX ? `<label class="setting"><b>${t('newPlayer')}</b><span class="inline"><input class="field" id="newName" maxlength="24" autocomplete="off" placeholder="${t('nameHint')}"><button class="btn" id="addPlayer">➕</button></span></label>` : ''}
    ${profiles.list.length > 1 ? `<div class="actions"><button class="btn danger" id="deletePlayer">🗑️ ${t('deletePlayer').replace('{n}', playerName() || t('player'))}</button></div>` : ''}`,
  [[t('close'), done, true]], done);
  $('sheet').querySelectorAll('[data-player]').forEach((b) => { b.onclick = () => (b.dataset.player === profiles.active ? done() : switchProfile(b.dataset.player)); });
  $('myName').onchange = () => { renameProfile(cleanName($('myName').value)); openPlayers(); };
  if ($('addPlayer')) $('addPlayer').onclick = () => {
    const name = cleanName($('newName').value);
    if (name) addProfile(name);
    else $('newName').focus();
  };
  if ($('deletePlayer')) $('deletePlayer').onclick = () => modal(`<div class="big">🗑️</div><p>${t('resetSure')}</p>`, [[t('resetYes'), deleteProfile], [t('cancel'), openPlayers, true]], openPlayers);
}

async function copy(field) {
  field.select();
  try { await navigator.clipboard.writeText(field.value); } catch { document.execCommand('copy'); }
  toast(t('copied'));
}

async function copyText(text) {
  const field = document.createElement('textarea');
  field.value = text;
  field.readOnly = true;
  field.className = 'unseen';
  $('sheet').append(field);
  await copy(field);
  field.remove();
}

/* ---------- test report for the developer ---------- */

export function openTestReport() {
  const list = rounds();
  modal(`<h2>📋 ${t('testReport')}</h2><p>${t(list.length ? 'testReportWhy' : 'testReportEmpty')}</p>
    ${list.length ? `<textarea class="field code" id="reportOut" readonly rows="10" aria-label="${t('testReport')}"></textarea><button class="btn primary" id="copyReport">📋 ${t('copy')}</button>` : ''}`, [[t('close'), openSettings]], openSettings);
  if (!list.length) return;
  $('reportOut').value = [`Pitchy Bird ${VERSION} ${navigator.userAgent}`, ...list].join('\n\n');
  $('copyReport').onclick = () => copy($('reportOut'));
}

function openTransfer() {
  modal(`<h2>📲 ${t('transfer')}</h2><p>${t('transferWhy')}</p>
    <label class="setting"><b>${t('transferOut')}</b><textarea class="field code" id="codeOut" readonly rows="3">${exportCode(state)}</textarea></label>
    <button class="btn" id="copyCode">📋 ${t('copy')}</button>
    <label class="setting"><b>${t('transferIn')}</b><textarea class="field code" id="codeIn" rows="3" autocomplete="off" spellcheck="false"></textarea></label>
    <button class="btn" id="useCode">📥 ${t('restore')}</button>`, [[t('close'), done, true]], done);
  $('copyCode').onclick = () => copy($('codeOut'));
  $('useCode').onclick = () => { if (!restore($('codeIn').value)) toast(t('codeBad')); };
}

/* ---------- awards ---------- */

export function openAwards() {
  const items = store.ACHIEVEMENTS.map((a) => {
    const got = state.achievements.includes(a.id);
    return `<li class="${got ? '' : 'locked'}"><span>${a.icon} ${local(a)}</span><span>${got ? '✅' : '🔒'}</span></li>`;
  }).join('');
  modal(`<h2>${t('awards')}</h2><p>${state.achievements.length} / ${store.ACHIEVEMENTS.length}</p><ul class="list">${items}</ul>`, [[t('close'), closeModal, true]]);
}

/* ---------- tricky notes ---------- */

export function openTricky() {
  const weak = store.weakNotes(state, 4);
  if (!weak.length) return modal(`<div class="big">🎯</div><h2>${t('tricky')}</h2><p>${t('noStats')}</p>`, [[t('close'), closeModal, true]]);
  modal(`<div class="big">🎯</div><h2>${t('tricky')}</h2><p>${t('trickyWhy')}</p><ul class="leans">${weak.map((w) => `<li><b>${label(w.midi)}</b> <small>${onString(w.midi)}</small> ${leanText(w.off)}</li>`).join('')}</ul>`,
    [[t('close'), closeModal], [t('go'), () => nav.start(weakLesson(weak.map((w) => w.midi))), true]]);
}

/* ---------- wardrobe ---------- */

export function openWardrobe() {
  const stars = store.totalStars(state);
  const scroll = $('sheet').querySelector('.wear') ? $('sheet').scrollTop : 0;
  const group = (title, key, items) => `<h3>${t(title)}</h3><div class="wear">${items.map((r) => {
    const open = stars >= r.stars;
    const look = key === 'color' ? `data-color="${r.id}" data-outfit="none"` : `data-outfit="${r.id}"`;
    return `<button data-wear="${key}:${r.id}" aria-pressed="${state.look[key] === r.id}" ${open ? '' : 'disabled'}><canvas class="mascot" ${look}></canvas><b>${local(r)}</b>${open ? '' : `<small>🔒 ${t('need').replace('{n}', r.stars)}</small>`}</button>`;
  }).join('')}</div>`;
  modal(`<h2>${t('wardrobe')}</h2><canvas class="mascot large" data-mood="sing"></canvas><p>⭐ ${stars} · ${t('wardrobeHow')}</p>${group('colors', 'color', BIRD_COLORS)}${group('outfits', 'outfit', OUTFITS)}`, [[t('close'), done, true]], done);
  $('sheet').querySelectorAll('[data-wear]').forEach((b) => {
    b.onclick = () => {
      const [key, id] = b.dataset.wear.split(':');
      state.look[key] = id;
      persist();
      openWardrobe();
      $('sheet').querySelector(`[data-wear="${key}:${id}"]`).focus({ preventScroll: true });
    };
  });
  $('sheet').scrollTop = scroll;
}

/* ---------- weekly report ---------- */

export function openReport() {
  const today = store.dayKey();
  const w = store.weekSummary(state, today);
  const before = store.weekSummary(state, store.addDays(today, -7));
  const minutes = (s) => (s > 0 && s < 60 ? '<1' : String(Math.round(s / 60)));
  const most = Math.max(60, ...w.days.map((d) => d.seconds));
  const names = t('week');
  const bars = w.days.map((d) => {
    const name = names[(new Date(d.key + 'T12:00:00').getDay() + 6) % 7];
    return `<li><span class="value">${d.seconds > 0 ? minutes(d.seconds) : ''}</span><i style="--h:${d.seconds / most}"></i><small>${name}</small></li>`;
  }).join('');
  const weak = store.weakNotes(state, 5).map((n) => `<li><span>🎯 ${label(n.midi)} <small>${onString(n.midi)}</small> ${leanText(n.off)}</span><span>${Math.round((1 - n.rate) * 100)}% ${t('accuracy')}</span></li>`).join('');
  const tile = (value, name) => `<div><dt>${name}</dt><dd>${value}</dd></div>`;
  const body = w.seconds || w.gates
    ? `<h3>${t('thisWeek')}</h3><dl class="tiles">${tile(minutes(w.seconds), t('minutes'))}${tile(`${w.active}/7`, t('active'))}${tile(w.tries ? Math.round((w.precise / w.tries) * 100) + '%' : '–', t('accuracy'))}</dl>
      <h3>${t('perDay')}</h3><ol class="bars">${bars}</ol>
      ${before.seconds ? `<p>${t('lastWeek')}: ${minutes(before.seconds)} ${t('minutes')}, ${before.active}/7 ${t('active')}</p>` : ''}`
    : `<p>${t('reportEmpty')}</p>`;
  modal(`<h2>${t('report')}</h2><p class="note">🔒 ${t('reportFor')}</p>${body}${weak ? `<h3>${t('tricky')}</h3><ul class="list">${weak}</ul>` : ''}
    ${w.seconds || w.gates ? `<button class="btn" id="copyWeek">📋 ${t('reportCopy')}</button>` : ''}`, [[t('close'), closeModal, true]]);
  if (!$('copyWeek')) return;
  $('copyWeek').onclick = async () => {
    await copyText(weekText(w, today));
    $('copyWeek')?.focus();
  };
}

/** The week in a few plain lines, to send to the teacher. */
function weekText(w, today) {
  const minutes = (s) => (s > 0 && s < 60 ? '<1' : String(Math.round(s / 60)));
  const weak = store.weakNotes(state, 5).map((n) => `${label(n.midi)} (${[onString(n.midi), leanText(n.off)].filter(Boolean).join(', ')})`).join(', ');
  return [
    `🎻 Pitchy Bird: ${[playerName(), `${w.days[0].key} – ${today}`].filter(Boolean).join(', ')}`,
    `${minutes(w.seconds)} ${t('minutes')}, ${w.active}/7 ${t('active')}, ${w.gates} ${t('gatesDone')}`,
    w.tries ? `${t('accuracy')}: ${Math.round((w.precise / w.tries) * 100)}%` : '',
    `⭐ ${store.totalStars(state)}`,
    weak ? `${t('tricky')}: ${weak}` : '',
  ].filter(Boolean).join('\n');
}
