// Plays the real app in Chromium with a synthetic "violin" as the microphone.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdir } from 'node:fs/promises';
import { serve } from '../scripts/serve.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const server = await serve(8099);
const URL_ = 'http://127.0.0.1:8099/';
await mkdir('test-results', { recursive: true });

const fakeMic = () => {
  window.__mode = 'follow'; // 'follow' plays the target note, 'silent' plays nothing
  navigator.mediaDevices.getUserMedia = async () => {
    const ac = new AudioContext();
    const osc = ac.createOscillator();
    osc.type = 'sawtooth';
    const amp = ac.createGain();
    amp.gain.value = 0;
    const out = ac.createMediaStreamDestination();
    osc.connect(amp).connect(out);
    osc.start();
    await ac.resume();
    setInterval(() => {
      const t = Number(document.getElementById('game').dataset.target);
      const playing = window.__mode === 'follow' && t && !document.getElementById('play').hidden;
      amp.gain.value = playing ? 0.3 : 0;
      if (t) osc.frequency.value = 440 * 2 ** ((t - 69) / 12);
    }, 30);
    return out.stream;
  };
};

const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const errors = [];
async function open(viewport, options = {}) {
  const context = await browser.newContext({ viewport, locale: 'az-AZ', ...options });
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.addInitScript(fakeMic);
  await page.goto(URL_);
  return { context, page };
}
const shot = (page, name) => page.screenshot({ path: `test-results/${name}.png` });
const startFirstLesson = async (page) => {
  await page.click('[data-id="open"]');
  await page.click('#sheet .btn.primary'); // microphone
  await page.locator('#sheet .btn.primary').click(); // fly (after calibration)
};

try {
  // Phone: win a whole lesson, unlock the next one, progress survives reload.
  const { context, page } = await open({ width: 390, height: 760 }, { hasTouch: true });
  assert.equal(await page.locator('.lesson').count(), 7);
  assert.equal(await page.locator('.lesson:disabled').count(), 6);
  await shot(page, '1-home');
  await startFirstLesson(page);
  await page.waitForTimeout(3500);
  await shot(page, '2-play');
  await page.click('#pauseBtn');
  const frozen = await page.textContent('#score');
  await page.waitForTimeout(1500);
  assert.equal(await page.textContent('#score'), frozen);
  await page.click('#sheet .btn.primary');
  await page.waitForSelector('#sheet .big', { timeout: 90000 });
  await shot(page, '3-result');
  const result = await page.textContent('#sheet');
  assert.match(result, /⭐⭐⭐/, result);
  assert.match(result, /10 \/ 10/, result);
  await page.locator('#sheet .btn', { hasText: 'Menyu' }).click();
  assert.equal(await page.locator('.lesson:disabled').count(), 4);
  await page.reload();
  assert.equal(await page.locator('[data-id="open"] .stars').textContent(), '⭐⭐⭐');
  await shot(page, '4-home-after');

  // Settings and awards.
  await page.click('#openSettings');
  await page.click('[data-set="lang:en"]');
  await page.click('[data-set="names:letters"]');
  await shot(page, '5-settings');
  await page.click('#sheet .btn.primary');
  assert.equal((await page.textContent('#openSettings')).includes('Settings'), true);
  await page.click('#openAwards');
  await shot(page, '6-awards');
  await page.click('#sheet .btn.primary');

  // Offline: the installed app must load without a network.
  await page.evaluate(() => navigator.serviceWorker.ready);
  await context.setOffline(true);
  await page.reload();
  assert.equal(await page.locator('.lesson').count(), 7);
  await context.setOffline(false);
  await context.close();

  // Desktop: silence loses the round; leaving mid-game is clean.
  const desk = await open({ width: 1280, height: 720 });
  await startFirstLesson(desk.page);
  await desk.page.evaluate(() => { window.__mode = 'silent'; });
  await desk.page.waitForTimeout(3000);
  await shot(desk.page, '7-desktop');
  await desk.page.waitForSelector('#sheet .big', { timeout: 90000 });
  assert.match(await desk.page.textContent('#sheet'), /Az qaldı/);
  await desk.page.locator('#sheet .btn', { hasText: 'Yenidən' }).click();
  await desk.page.click('#pauseBtn');
  await desk.page.locator('#sheet .btn', { hasText: 'Menyu' }).click();
  assert.equal(await desk.page.locator('#home').isVisible(), true);
  await desk.context.close();

  // Microphone refused: a readable message, no crash.
  const denied = await browser.newContext({ locale: 'az-AZ' });
  const p = await denied.newPage();
  await p.addInitScript(() => { navigator.mediaDevices.getUserMedia = async () => { throw new DOMException('no', 'NotAllowedError'); }; });
  await p.goto(URL_);
  await p.click('[data-id="open"]');
  await p.click('#sheet .btn.primary');
  assert.match(await p.textContent('#sheet'), /icazə verilmədi/);
  await denied.close();

  assert.deepEqual(errors, []);
  console.log('E2E OK');
} finally {
  await browser.close();
  server.close();
}
