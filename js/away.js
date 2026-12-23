// Tells the other modules when the app leaves the screen and when it returns.
// Two sources: the page itself and, in the Android app, MainActivity. Whichever comes first counts.
const watchers = [];
let away = false;

/** leave() runs when the app goes to the background, back() when it is in front again. */
export const onAway = (leave, back = null) => watchers.push([leave, back]);

function set(value) {
  if (value === away) return;
  away = value;
  for (const [leave, back] of watchers) (value ? leave : back)?.();
}

document.addEventListener('visibilitychange', () => set(document.hidden));
window.addEventListener('pitchy-away', () => set(true));
window.addEventListener('pitchy-back', () => set(false));
