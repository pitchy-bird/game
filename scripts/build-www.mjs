// Copies the web app into www/ for Capacitor.
import { cp, rm, mkdir } from 'node:fs/promises';

await rm('www', { recursive: true, force: true });
await mkdir('www');
for (const p of ['index.html', 'privacy.html', 'manifest.webmanifest', 'sw.js', 'css', 'js', 'icons', 'fonts']) await cp(p, `www/${p}`, { recursive: true });
