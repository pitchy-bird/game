// Several children can share one device: each profile keeps its own progress.
import { cleanName } from './lessons.js';
import { KEY } from './storage.js';

const LIST_KEY = 'pitchybird.profiles';
export const PROFILES_MAX = 12;
const MAIN = { id: 'main', name: '' };

/** { active, list: [{ id, name }] }; the first profile always exists. */
export function loadProfiles(storage) {
  let saved = null;
  try { saved = JSON.parse(storage.getItem(LIST_KEY)); } catch { /* blocked or damaged */ }
  const list = (Array.isArray(saved?.list) ? saved.list : [])
    .filter((p) => p && typeof p.id === 'string' && /^[a-z0-9]{1,16}$/.test(p.id))
    .map((p) => ({ id: p.id, name: cleanName(p.name) }))
    .slice(0, PROFILES_MAX);
  if (!list.some((p) => p.id === MAIN.id)) list.unshift({ ...MAIN });
  return { active: list.some((p) => p.id === saved?.active) ? saved.active : MAIN.id, list };
}

export function saveProfiles(storage, profiles) {
  try { storage.setItem(LIST_KEY, JSON.stringify(profiles)); } catch { /* private mode */ }
}

/** Where a profile's progress lives; the main one keeps the original key. */
export const profileKey = (id) => (id === MAIN.id ? KEY : `${KEY}.${id}`);

export function removeProfile(storage, profiles, id) {
  try { storage.removeItem(profileKey(id)); } catch { /* blocked */ }
  const list = profiles.list.filter((p) => p.id !== id);
  if (!list.some((p) => p.id === MAIN.id)) list.unshift({ ...MAIN });
  return { active: profiles.active === id ? list[0].id : profiles.active, list };
}

const PREFIX = 'PB1.';
/** Progress as one line of text, for moving to another device. */
export const exportCode = (state) => PREFIX + btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(state))));

/** The saved JSON inside a code, or null when it is not one of ours. */
export function importCode(code) {
  try {
    const text = code.replace(/\s+/g, '');
    if (!text.startsWith(PREFIX)) return null;
    const json = new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(atob(text.slice(PREFIX.length)), (c) => c.charCodeAt(0)));
    const data = JSON.parse(json);
    return data && typeof data === 'object' && data.stars && data.settings ? json : null;
  } catch {
    return null;
  }
}
