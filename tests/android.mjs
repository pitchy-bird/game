// Drives the installed debug APK on a connected device or emulator (needs adb).
// Findings are printed as GitHub annotations so they can be read without downloading artifacts.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { deflateSync, crc32 } from 'node:zlib';
import { fakeMic } from './helpers.mjs';

const { _android } = createRequire(import.meta.url)('playwright');
const PKG = 'io.github.pitchybird.game';
const note = (text) => console.log(`::notice title=android::${text}`);

const [device] = await _android.devices();
assert.ok(device, 'no device');
device.setDefaultTimeout(60000);
const sh = async (cmd) => (await device.shell(cmd)).toString();

/** Prints a third-size screenshot to the log as base64 (between "shot:" markers). */
async function shot(name) {
  const raw = await device.shell('screencap');
  const [w, h] = [raw.readUInt32LE(0), raw.readUInt32LE(4)];
  const head = raw.length - w * h * 4;
  const at = head + (20 * w + (w >> 1)) * 4;
  if (name === 'home') note(`status bar colour: ${raw.subarray(at, at + 3).toString('hex')}`);
  const [W, H] = [Math.floor(w / 3), Math.floor(h / 3)];
  const rows = Buffer.alloc((W * 3 + 1) * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) for (let c = 0; c < 3; c++) {
    let sum = 0;
    for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) sum += raw[head + ((y * 3 + j) * w + x * 3 + i) * 4 + c];
    rows[y * (W * 3 + 1) + 1 + x * 3 + c] = sum / 9;
  }
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]);
    const out = Buffer.alloc(body.length + 8);
    out.writeUInt32BE(data.length, 0);
    body.copy(out, 4);
    out.writeUInt32BE(crc32(body), body.length + 4);
    return out;
  };
  const size = Buffer.alloc(13);
  size.writeUInt32BE(W, 0);
  size.writeUInt32BE(H, 4);
  size.set([8, 2, 0, 0, 0], 8);
  const png = Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), chunk('IHDR', size), chunk('IDAT', deflateSync(rows, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
  for (const line of png.toString('base64').match(/.{1,3000}/g)) console.log(`shot:${name}:${line}`);
}
const foreground = async () => (await sh('dumpsys activity activities')).split('\n').find((l) => /ResumedActivity/.test(l)) || '';
/** Presses a key. A frozen launcher's "isn't responding" window would swallow it, so that app is closed first. */
async function press(key) {
  for (let i = 0; i < 20; i++) {
    const frozen = (await sh('dumpsys window windows')).match(/Application Not Responding: ([\w.]+)/)?.[1];
    if (!frozen) break;
    assert.notEqual(frozen, PKG, 'the game itself stopped responding');
    note(`closing ${frozen}, which stopped responding`);
    await sh(`am force-stop ${frozen}`);
    await new Promise((r) => setTimeout(r, 1000));
  }
  await sh(`input keyevent KEYCODE_${key}`);
}
/** Waits until another app is in front; slow emulators need many seconds for that. */
async function away() {
  for (let i = 0; i < 40; i++) {
    const front = await foreground();
    if (front && !front.includes(PKG)) return new Promise((r) => setTimeout(r, 3000));
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new Error('the app is still in front: ' + await foreground());
}

let step = 'start';
try {
  await sh('settings put global hide_error_dialogs 1'); // "Pixel Launcher isn't responding" on slow emulators
  await sh(`pm grant ${PKG} android.permission.RECORD_AUDIO`);
  await sh(`am start -W -n ${PKG}/.MainActivity`);
  const page = await (await device.webView({ pkg: PKG })).page();
  page.setDefaultTimeout(60000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const primary = () => page.click('#sheet > .actions:last-child .primary');
  /** Waits for the end of the room measurement; an emulator may count as noisy. */
  const ready = async (selector) => {
    await page.waitForFunction((x) => document.querySelector(x) || /📢|🙉|sad/.test(document.getElementById('sheet').innerHTML), selector);
    if (await page.locator(selector).count()) return;
    note('microphone dialog: ' + (await page.textContent('#sheet')));
    await page.locator('#sheet .actions button').first().click();
    await page.waitForSelector(selector);
  };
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

  step = 'back button leaves a tool';
  await page.click('[data-tool="metronome"]');
  await page.waitForSelector('#metroToggle');
  await press('BACK');
  await page.waitForSelector('#home', { state: 'visible' });

  step = 'a lesson with a synthetic violin';
  const realMic = await page.evaluateHandle(() => navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices));
  await page.evaluate(`(${fakeMic})()`);
  await page.click('#continueBtn');
  await primary();
  await ready('#sheet .modes');
  await primary();
  await page.waitForFunction(() => /^[1-9]\//.test(document.getElementById('score').textContent));
  await shot('play');
  assert.match(await sh('dumpsys window'), /KEEP_SCREEN_ON/);
  const fps = await page.evaluate(() => new Promise((done) => { let n = 0; const t0 = performance.now(); (function f() { n++; if (performance.now() - t0 > 2000) done(Math.round(n / 2)); else requestAnimationFrame(f); })(); }));
  note(`fps in game: ${fps}; score ${await page.textContent('#score')}`);

  step = 'back button pauses, home button closes the microphone';
  await press('BACK');
  await page.waitForSelector('#sheet', { state: 'visible' });
  assert.match(await foreground(), new RegExp(PKG));
  await primary();
  await page.evaluate(() => { window.__seen = []; for (const [on, e] of [[document, 'visibilitychange'], [window, 'pitchy-away'], [window, 'pitchy-back']]) on.addEventListener(e, () => window.__seen.push(e + (e[0] === 'v' ? ':' + document.visibilityState : ''))); });
  await press('HOME');
  await away();
  await sh(`am start -W -n ${PKG}/.MainActivity`);
  await page.waitForFunction(() => !document.hidden && window.__seen.includes('pitchy-back'), null, { polling: 500 });
  note(`visibility: ${await page.evaluate(() => window.__seen.join())}`);
  assert.equal(await visible('#modal'), true);
  await page.locator('#sheet .actions button').first().click();
  await page.waitForSelector('#home', { state: 'visible' });

  step = 'back on the home screen leaves the app';
  await page.waitForTimeout(500);
  await press('BACK');
  await away();
  assert.deepEqual(errors, []);
  note('ANDROID OK');

  // Last, because an emulator without a sound device can crash here.
  step = 'real microphone';
  await sh(`am start -W -n ${PKG}/.MainActivity`);
  await page.waitForFunction(() => !document.hidden);
  await page.evaluate((mic) => { navigator.mediaDevices.getUserMedia = mic; }, realMic);
  await page.click('[data-tool="tuner"]'); // the microphone was allowed before: no question again
  await ready('#dial');
  await shot('tuner');
  note('real microphone OK');
} catch (e) {
  const soft = step === 'real microphone';
  if (!soft) await shot('failure').catch(() => {});
  console.log(`::${soft ? 'warning' : 'error'} title=android::${step}: ${String(e.stack || e).slice(0, 1500).replace(/\n/g, '%0A')}`);
  if (!soft) process.exitCode = 1;
  // An app crash shows up here; nothing at all means that the emulator itself has died.
  console.log('crash log:', await Promise.race([sh('logcat -d -b crash -t 80').catch(() => 'device gone'), new Promise((r) => setTimeout(r, 8000, 'device gone'))]));
}
await device.close().catch(() => {});
process.exit();
