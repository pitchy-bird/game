// Tells the other modules when the app leaves the screen and when it returns.
// Two sources: the page itself and, in the Android app, MainActivity. Whichever comes first counts.
const watchers = [];
let away = false;

/** leave() runs when the app goes to the background, back() when it is in front again. */
export const onAway = (leave, back = null) => watchers.push([leave, back]);

/** Resolves when the app is in front (at once if it already is). */
export const inFront = () => (away ? new Promise((done) => { waiting.push(done); }) : Promise.resolve());
export const isAway = () => away;
const waiting = [];

function set(value) {
  if (value === away) return;
  away = value;
  for (const [leave, back] of watchers) (value ? leave : back)?.();
  if (!value) waiting.splice(0).forEach((done) => done());
}

document.addEventListener('visibilitychange', () => set(document.hidden));
window.addEventListener('pitchy-away', () => set(true));
window.addEventListener('pitchy-back', () => set(false));
