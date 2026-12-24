// Offline support. Bump VERSION when any listed file changes.
const VERSION = 'pitchybird-0.7.0';
const FILES = [
  './', 'index.html', 'privacy.html', 'manifest.webmanifest', 'css/style.css',
  'js/app.js', 'js/audio.js', 'js/away.js', 'js/bird.js', 'js/compat.js', 'js/composer.js', 'js/echo.js', 'js/game.js', 'js/home.js', 'js/i18n.js', 'js/lessons.js', 'js/main.js', 'js/metronome.js', 'js/mic.js', 'js/notes.js', 'js/old.js', 'js/panels.js', 'js/pitch.js', 'js/play.js', 'js/profiles.js', 'js/quiz.js', 'js/render.js', 'js/rewards.js', 'js/staff.js', 'js/storage.js', 'js/tools.js', 'js/trace.js', 'js/ui.js',
  'icons/icon.svg', 'icons/logo.svg', 'icons/icon-192.png', 'icons/icon-512.png',
  'fonts/nunito-latin-700-normal.woff2', 'fonts/nunito-latin-900-normal.woff2',
  'fonts/music-subset.woff2',
  'fonts/nunito-latin-ext-700-normal.woff2', 'fonts/nunito-latin-ext-900-normal.woff2',
];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((hit) => hit || fetch(e.request)));
});
