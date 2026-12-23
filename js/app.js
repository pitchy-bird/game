// Shared app state: saved progress, settings, texts and navigation hooks.
import { noteName, setTuning, fingering } from './notes.js';
import { STRINGS } from './i18n.js';
import * as store from './storage.js';

let area = null;
try { area = window.localStorage; } catch { /* blocked */ }

export const state = store.load(area, navigator.language?.startsWith('en') ? 'en' : 'az');
export const { settings } = state;
setTuning(settings.tuning);

export const persist = () => store.save(area, state);
export function resetProgress() {
  const { settings: keep } = state;
  Object.assign(state, store.defaults(), { settings: keep, tutorial: true });
  persist();
}

export const $ = (id) => document.getElementById(id);
export const t = (key) => STRINGS[settings.lang][key] ?? STRINGS.az[key] ?? key;
export const label = (midi) => noteName(midi, settings.names, settings.lang);
export const local = (item) => item[settings.lang];
export const starText = (n) => '⭐'.repeat(n) + '☆'.repeat(3 - n);

/** "Re simi · 2-ci barmaq (aşağı)" */
export function fingerText(midi) {
  const { string, finger, place } = fingering(midi);
  const on = t('string').replace('{n}', label(string).replace(/\d/, ''));
  return `${on} · ${t('fingers')[finger]}${place ? ` (${t(place)})` : ''}`;
}

/** The note the player should produce now; also exposed for tests and assistive tools. */
export function setTarget(midi) {
  if (midi == null) delete document.body.dataset.target;
  else document.body.dataset.target = midi;
}

/** Filled in by main.js so screens can reach each other without import cycles. */
export const nav = { home: () => {}, start: () => {} };
