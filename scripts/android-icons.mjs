// Pre-renders launcher icons into resources/android/ (run after changing icon.svg).
import { readFile, mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const svg = await readFile('icons/icon.svg', 'utf8');
const browser = await chromium.launch();
const page = await browser.newPage();
for (const [dir, k] of [['mdpi', 1], ['hdpi', 1.5], ['xhdpi', 2], ['xxhdpi', 3], ['xxxhdpi', 4]]) {
  const out = `resources/android/mipmap-${dir}`;
  await mkdir(out, { recursive: true });
  // legacy icons are 48dp; the adaptive foreground is 108dp with the art inside the safe zone
  for (const [name, dp, art] of [['ic_launcher', 48, 48], ['ic_launcher_round', 48, 48], ['ic_launcher_foreground', 108, 66]]) {
    const size = Math.round(dp * k), inner = Math.round(art * k);
    await page.setViewportSize({ width: size, height: size });
    const radius = name === 'ic_launcher_round' ? '50%' : '0';
    await page.setContent(`<style>body{margin:0;width:${size}px;height:${size}px;display:grid;place-items:center}svg{width:${inner}px;height:${inner}px;display:block;border-radius:${radius}}</style>${svg}`);
    await page.screenshot({ path: `${out}/${name}.png`, omitBackground: true });
  }
}
await browser.close();
