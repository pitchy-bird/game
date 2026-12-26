// Shared app state: saved progress, settings, texts and navigation hooks.
import { noteName, setTuning, fingering } from './notes.js';
import { STRINGS } from './i18n.js';
import { loadProfiles, saveProfiles, profileKey, removeProfile, importCode } from './profiles.js';
import * as store from './storage.js';

export const VERSION = '0.8.0';

let area = null;
try { area = window.localStorage; } catch { /* blocked */ }

export let profiles = loadProfiles(area);
const key = profileKey(profiles.active);
export const playerName = () => profiles.list.find((p) => p.id === profiles.active).name;

export const state = store.load(area, navigator.language?.startsWith('en') ? 'en' : 'az', key);
export const { settings } = state;
setTuning(settings.tuning);

export const persist = () => store.save(area, state, key);
export function resetProgress() {
  const { settings: keep } = state;
  Object.assign(state, store.defaults(), { settings: keep, tutorial: true });
  persist();
}

/** Advice for a note that is usually played flat or sharp; empty when it is close. */
export const leanText = (cents) => (Math.abs(cents) < 12 ? '' : t(cents < 0 ? 'higher' : 'lower'));

/** Switches the player; a reload starts every module with the right progress. */
export function switchProfile(id) {
  saveProfiles(area, { ...profiles, active: id });
  location.reload();
}
export function addProfile(name) {
  const id = Date.now().toString(36);
  const fresh = store.defaults(settings.lang);
  Object.assign(fresh.settings, { names: settings.names, tuning: settings.tuning });
  store.save(area, fresh, profileKey(id));
  profiles = { active: id, list: [...profiles.list, { id, name }] };
  switchProfile(id);
}
/** Stars of any player on this device. */
export const starsOf = (id) => store.totalStars(id === profiles.active ? state : store.load(area, settings.lang, profileKey(id)));
export function renameProfile(name) {
  profiles = { ...profiles, list: profiles.list.map((p) => (p.id === profiles.active ? { ...p, name } : p)) };
  saveProfiles(area, profiles);
}
export function deleteProfile() {
  saveProfiles(area, removeProfile(area, profiles, profiles.active));
  location.reload();
}
/** Replaces this player's progress with a transfer code; false when the code is not valid. */
export function restore(code) {
  const json = importCode(code);
  if (!json) return false;
  try { area.setItem(key, json); } catch { return false; }
  location.reload();
  return true;
}

export const $ = (id) => document.getElementById(id);
export const t = (key) => STRINGS[settings.lang][key] ?? STRINGS.az[key] ?? key;
export const label = (midi) => noteName(midi, settings.names, settings.lang);
export const local = (item) => item[settings.lang];
export const starText = (n) => '⭐'.repeat(n) + '☆'.repeat(3 - n);

/** "Re": the string a note is played on. */
export const stringName = (midi) => label(fingering(midi).string).replace(/\d/, '');
export const onString = (midi) => t('string').replace('{n}', stringName(midi));
/** "Re 2": string and finger, short enough for a gate. */
export const place = (midi) => `${stringName(midi)} ${fingering(midi).finger}`;

/** What to change: the pitch, or the string when it is the right note in the wrong octave. */
export function advice(cents, note) {
  const octaves = Math.round(cents / 1200);
  if (octaves && Math.abs(cents - octaves * 1200) < 100) return `${octaves < 0 ? '⬆️' : '⬇️'} ${t('playOn').replace('{n}', stringName(note))}`;
  return t(cents < 0 ? 'higher' : 'lower');
}

/** "Re simi · 2-ci barmaq (aşağı)" */
export function fingerText(midi) {
  const { finger, place } = fingering(midi);
  const on = onString(midi);
  return `${on} · ${t('fingers')[finger]}${place ? ` (${t(place)})` : ''}`;
}

/** The note the player should produce now; also exposed for tests and assistive tools. */
export function setTarget(midi) {
  if (midi == null) delete document.body.dataset.target;
  else document.body.dataset.target = midi;
}

/** Filled in by main.js so screens can reach each other without import cycles. */
export const nav = { home: () => {}, start: () => {} };
