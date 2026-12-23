// Drives the installed debug APK on a connected device or emulator (needs adb).
// Findings are printed as GitHub annotations so they can be read without downloading artifacts.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdir } from 'node:fs/promises';
import { fakeMic } from './helpers.mjs';

const { _android } = createRequire(import.meta.url)('playwright');
const PKG = 'io.github.pitchybird.game';
const note = (text) => console.log(`::notice title=android::${text}`);
await mkdir('test-results', { recursive: true });

const [device] = await _android.devices();
assert.ok(device, 'no device');
device.setDefaultTimeout(60000);
const sh = async (cmd) => (await device.shell(cmd)).toString();
const shot = (name) => device.screenshot({ path: `test-results/android-${name}.png` });
const foreground = async () => (await sh('dumpsys activity activities')).split('\n').find((l) => /ResumedActivity/.test(l)) || '';

let step = 'start';
try {
  await sh(`pm grant ${PKG} android.permission.RECORD_AUDIO`);
  await sh(`am start -W -n ${PKG}/.MainActivity`);
  const page = await (await device.webView({ pkg: PKG })).page();
  page.setDefaultTimeout(60000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const primary = () => page.click('#sheet > .actions:last-child .primary');
  const visible = (selector) => page.locator(selector).isVisible();

  step = 'tutorial';
  for (let i = 0; i < 3; i++) await primary();
  await page.waitForSelector('#modal', { state: 'hidden' });
  await shot('home');
  const info = await page.evaluate(() => {
    const s = getComputedStyle(document.documentElement);
    return { ua: navigator.userAgent.match(/Chrome\/\d+/)?.[0], size: [innerWidth, innerHeight], top: s.getPropertyValue('--safe-area-inset-top'), bottom: s.getPropertyValue('--safe-area-inset-bottom'), barTop: document.querySelector('.hero h1').getBoundingClientRect().top, overflow: document.documentElement.scrollWidth - innerWidth, screen: typeof window.PitchyScreen };
  });
  note(JSON.stringify(info));
  assert.equal(info.screen, 'object');
  assert.equal(info.overflow, 0);

  step = 'real microphone, tuner';
  await page.click('[data-tool="tuner"]');
  await primary();
  await page.waitForFunction(() => document.getElementById('dial') || document.querySelector('#sheet .actions button'));
  if (!(await visible('#dial'))) { note('after calibration: ' + (await page.textContent('#sheet'))); await page.locator('#sheet .actions button').first().click(); }
  await page.waitForSelector('#dial');
  await shot('tuner');

  step = 'back button leaves the tool';
  await device.input.press('Back');
  await page.waitForSelector('#home', { state: 'visible' });

  step = 'a lesson with a synthetic violin';
  await page.evaluate(`(${fakeMic})()`);
  await page.click('#continueBtn');
  await primary();
  await page.waitForFunction(() => document.querySelector('#sheet .modes') || document.querySelectorAll('#sheet .actions button').length === 2);
  if (!(await visible('#sheet .modes'))) await page.locator('#sheet .actions button').first().click();
  await page.waitForSelector('#sheet .modes');
  await primary();
  await page.waitForFunction(() => /^[1-9]\//.test(document.getElementById('score').textContent));
  await shot('play');
  assert.match(await sh('dumpsys window'), /KEEP_SCREEN_ON/);
  const fps = await page.evaluate(() => new Promise((done) => { let n = 0; const t0 = performance.now(); (function f() { n++; if (performance.now() - t0 > 2000) done(Math.round(n / 2)); else requestAnimationFrame(f); })(); }));
  note(`fps in game: ${fps}; score ${await page.textContent('#score')}`);

  step = 'back button pauses, home button closes the microphone';
  await device.input.press('Back');
  await page.waitForSelector('#sheet', { state: 'visible' });
  assert.match(await foreground(), new RegExp(PKG));
  await primary();
  await device.input.press('Home');
  await new Promise((r) => setTimeout(r, 1500));
  await sh(`am start -W -n ${PKG}/.MainActivity`);
  await page.waitForFunction(() => !document.hidden);
  assert.equal(await visible('#modal'), true);
  await page.locator('#sheet .actions button').first().click();
  await page.waitForSelector('#home', { state: 'visible' });

  step = 'back on the home screen leaves the app';
  await page.waitForTimeout(500);
  await device.input.press('Back');
  await new Promise((r) => setTimeout(r, 1500));
  assert.doesNotMatch(await foreground(), new RegExp(PKG));
  assert.deepEqual(errors, []);
  note('ANDROID OK');
} catch (e) {
  await shot('failure').catch(() => {});
  console.log(`::error title=android::${step}: ${String(e.stack || e).slice(0, 1500).replace(/\n/g, '%0A')}`);
  process.exitCode = 1;
}
await device.close();
