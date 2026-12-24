// Captures store screenshots (1080 × 1920) in both languages and draws the 1024 × 500 feature graphic.
import { mkdir } from 'node:fs/promises';
import { launch } from '../tests/helpers.mjs';
import { dayKey, addDays } from '../js/storage.js';

const app = await launch(8110);
const today = dayKey();
const log = Object.fromEntries([[-9, 500], [-6, 380], [-5, 610], [-3, 540], [-2, 900], [-1, 720], [0, 460]].map(([d, seconds]) => [addDays(today, d), { gates: 24, precise: 20, seconds, tries: 26 }]));
const progress = (lang) => ({
  settings: { lang, names: lang === 'az' ? 'solfege' : 'letters' }, look: { color: 'blue', outfit: 'party' }, medals: { open: 3, dlow: 2, alow: 1 },
  songs: [{ id: 'my-1', name: lang === 'az' ? 'Mənim mahnım' : 'My song', notes: [62, 64, 66, 69, 66, 64, 62, 62], beats: [1, 1, 1, 1, 1, 1, 1, 2] }], games: 21, cleared: 240, bestStreak: 14,
  plan: { day: today, done: ['tuner', 'hold'], full: 3 },
  stars: { open: 3, dlow: 3, alow: 3, glow: 2, dmaj: 3, gmaj: 2, amaj: 2, clair: 3 }, days: { last: today, streak: 4 }, log, achievements: ['first', 'streak10', 'stars3', 'melody', 'hold', 'gates100', 'days3'],
  notes: { 66: { hit: 9, miss: 3, recent: '1101101101' }, 73: { hit: 6, miss: 4, recent: '0110101011' } },
});
const phone = { width: 360, height: 640 };

async function capture(lang) {
  const out = `store/${lang}`;
  await mkdir(out, { recursive: true });
  const open = async () => (await app.open(phone, { deviceScaleFactor: 3, saved: progress(lang) })).page;
  const shot = (page, name) => page.screenshot({ path: `${out}/${name}.jpg`, type: 'jpeg', quality: 88 });
  const mic = (page) => page.click('#sheet .primary');
  await Promise.all([
    (async () => {
      const page = await open();
      await page.waitForTimeout(700);
      await shot(page, '1-home');
      await page.locator('.world').first().scrollIntoViewIfNeeded();
      await page.evaluate(() => document.querySelector('.world').scrollIntoView());
      await shot(page, '3-path');
      for (const [tool, name] of [['wardrobe', '5-outfits'], ['report', '6-report']]) {
        await page.click(`[data-tool="${tool}"]`);
        await page.waitForTimeout(500);
        await shot(page, name);
        await page.keyboard.press('Escape');
      }
      await page.click('[data-song="my-1"]');
      await page.click('#sheet .actions .btn >> nth=0'); // edit
      await page.waitForTimeout(400);
      await shot(page, '7-own-song');
    })(),
    (async () => {
      const page = await open();
      await page.click('#continueBtn');
      await mic(page);
      await page.waitForSelector('#sheet .modes');
      await page.click('#sheet > .actions .primary');
      await page.waitForFunction(() => /^3\//.test(document.getElementById('score').textContent), null, { timeout: 40000 });
      await page.waitForTimeout(250);
      await shot(page, '2-play');
    })(),
    (async () => {
      const page = await open();
      await page.click('[data-tool="hold"]');
      await mic(page);
      await page.waitForSelector('#balloon');
      await page.waitForFunction(() => Number(document.getElementById('holdTime').textContent) > 3);
      await shot(page, '4-long-note');
    })(),
  ]);
}
await capture('az');
await capture('en');

const { page } = await app.open({ width: 1024, height: 500 });
await page.evaluate(async () => {
  const { drawBird } = await import('/js/bird.js');
  document.body.innerHTML = '<canvas width="1024" height="500" style="position:fixed;inset:0"></canvas>';
  const c = document.querySelector('canvas').getContext('2d');
  const sky = c.createLinearGradient(0, 0, 0, 500);
  sky.addColorStop(0, '#1d55c9');
  sky.addColorStop(1, '#143a8c');
  c.fillStyle = sky;
  c.fillRect(0, 0, 1024, 500);
  c.fillStyle = '#3a74ea';
  c.beginPath(); c.arc(960, 20, 190, 0, 7); c.fill();
  c.beginPath(); c.arc(60, 520, 170, 0, 7); c.fill();
  c.strokeStyle = 'rgba(255,255,255,.28)';
  c.lineWidth = 4;
  for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo(0, 170 + i * 42); c.bezierCurveTo(340, 110 + i * 42, 680, 240 + i * 42, 1024, 160 + i * 42); c.stroke(); }
  c.save(); c.translate(250, 260); c.rotate(-0.12); c.scale(6, 6);
  drawBird(c, { color: 'yellow', outfit: 'headphones', singing: true, time: 1 });
  c.restore();
  const logo = new Image();
  logo.src = '/icons/logo.svg';
  await logo.decode();
  c.drawImage(logo, 505, 62, 92, 108);
  c.font = '900 104px Nunito';
  c.fillStyle = '#fff'; c.fillText('Pitchy', 510, 285);
  c.fillStyle = '#ffb05c'; c.fillText('Bird', 510, 385);
});
await page.screenshot({ path: 'store/feature.png' });
console.log(app.errors);
await app.close();
