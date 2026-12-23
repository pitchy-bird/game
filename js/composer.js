// "Write your own song": a fingerboard of buttons turns a teacher's melody into a lesson.
import { $, t, state, persist, label, nav } from './app.js';
import { openTool } from './tools.js';
import { modal, closeModal } from './ui.js';
import { toast } from './panels.js';
import { songLesson, songCode, parseSong, cleanName, SONG_MIN, SONG_MAX, SONGS_MAX } from './lessons.js';
import { STRINGS_MIDI, midiToFreq } from './notes.js';
import * as audio from './audio.js';

const LENGTHS = [[0.5, '½'], [1, '1'], [2, '2'], [4, '4']];

let draft = { items: [], name: '' }; // an unsaved new song survives a tap on "back"

/** Opens the editor for a new song, or for a saved one. */
export function openComposer(song = null) {
  if (!song && state.songs.length >= SONGS_MAX) return toast(t('songsFull'));
  let items = song ? song.notes.map((n, i) => [n, song.beats[i]]) : draft.items;
  let length = 1;

  const board = STRINGS_MIDI.map((open) => `<div class="string-row">${Array.from({ length: 7 }, (_, i) => `<button data-midi="${open + i}" class="${i ? '' : 'open'}">${label(open + i)}</button>`).join('')}</div>`).join('');
  openTool(t('composer'), `<input id="songName" class="field" maxlength="24" placeholder="${t('songName')}" aria-label="${t('songName')}">
    <div class="card"><div class="song-notes" id="songNotes"></div>
      <div class="row"><button class="chip" id="songPlay">🔊</button><small id="songCount"></small><button class="chip" id="songUndo" aria-label="${t('undo')}">⌫</button></div></div>
    <div class="setting"><b>${t('noteLength')}</b><div class="seg" id="songLength">${LENGTHS.map(([v, text]) => `<button data-length="${v}">${text}</button>`).join('')}</div></div>
    <div class="board" role="group" aria-label="${t('composerHow')}">${board}</div>
    <p class="note">${t('composerHow')}</p>
    <button class="btn primary wide" id="songSave">${t('save')}</button>
    <label class="setting"><b>${t('songCode')}</b><input id="songCode" class="field" autocomplete="off" autocapitalize="off" spellcheck="false"><small>${t('songCodeWhy')}</small></label>
    ${song ? `<button class="btn danger wide" id="songDelete">${t('songDelete')}</button>` : ''}`, {
    onLeave() { if (!song) draft = { items, name: $('songName').value }; },
  });
  $('songName').value = song ? song.name : draft.name;

  const paint = () => {
    $('songNotes').innerHTML = items.map(([n, b], i) => `<button data-index="${i}" style="flex-grow:${b}" aria-label="${label(n)}, ${t('remove')}">${label(n)}${b === 1 ? '' : `<small>${LENGTHS.find(([v]) => v === b)?.[1] ?? b}</small>`}</button>`).join('') || `<span class="note">${t('songEmpty')}</span>`;
    $('songNotes').scrollTop = $('songNotes').scrollHeight;
    $('songCount').textContent = `${items.length} / ${SONG_MAX}`;
    $('songSave').disabled = items.length < SONG_MIN;
    $('songUndo').disabled = $('songPlay').disabled = !items.length;
    $('songCode').value = songCode(items);
    $('songLength').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.length) === length)));
  };
  $('toolBody').querySelectorAll('[data-midi]').forEach((b) => {
    b.onclick = () => {
      const midi = Number(b.dataset.midi);
      audio.stopNotes();
      audio.playNotes([midiToFreq(midi)], 0.4);
      if (items.length >= SONG_MAX) return toast(t('songLong'));
      items.push([midi, length]);
      paint();
    };
  });
  $('songNotes').onclick = (e) => {
    const b = e.target.closest('[data-index]');
    if (b) { items.splice(Number(b.dataset.index), 1); paint(); }
  };
  $('songLength').querySelectorAll('button').forEach((b) => { b.onclick = () => { length = Number(b.dataset.length); paint(); }; });
  $('songUndo').onclick = () => { items.pop(); paint(); };
  $('songPlay').onclick = () => { audio.stopNotes(); audio.playNotes(items.map(([n]) => midiToFreq(n)), 0.42, 0.3, items.map(([, b]) => b)); };
  $('songCode').onchange = () => {
    const parsed = parseSong($('songCode').value);
    if (parsed) items = parsed;
    else toast(t('songBad'));
    paint();
  };
  $('songSave').onclick = () => {
    const saved = { id: song?.id || `my-${Date.now().toString(36)}`, name: cleanName($('songName').value) || `${t('mySong')} ${state.songs.length + (song ? 0 : 1)}`, notes: items.map(([n]) => n), beats: items.map(([, b]) => b) };
    if (song) state.songs[state.songs.findIndex((s) => s.id === song.id)] = saved;
    else state.songs.push(saved);
    persist();
    nav.home();
    if (!song) draft = { items: [], name: '' };
    toast(`🎼 ${saved.name}: ${t('saved')}`);
  };
  if (song) $('songDelete').onclick = () => modal(`<p>${t('songDeleteSure')}</p>`, [
    [t('resetYes'), () => { state.songs = state.songs.filter((s) => s.id !== song.id); persist(); nav.home(); }],
    [t('cancel'), closeModal, true]]);
  paint();
}

/** Tapping a saved song: play it or change it. */
export function openSong(song) {
  modal(`<div class="big">🎼</div><h2>${song.name}</h2><p>${song.notes.length} ${t('notesWord')}</p>`,
    [[`✏️ ${t('edit')}`, () => { closeModal(); openComposer(song); }], [t('go'), () => nav.start(songLesson(song)), true]]);
}
