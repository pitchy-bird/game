// Plays the real app in Chromium with a synthetic "violin". Independent scenarios run side by side.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { launch, engine, fakeMic, loopMic } from './helpers.mjs';

await mkdir('test-results', { recursive: true });
const app = await launch(8099);
const PHONE = { width: 390, height: 760 };
const shot = (page, name) => page.screenshot({ path: `test-results/${name}.png` });
const primary = (page) => page.click('#sheet > .actions:last-child .primary');
const button = (page, text) => page.locator('#sheet .btn', { hasText: text }).click();
const saved = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('pitchybird.v1')));
/** From home: microphone, room measurement, intro, take-off. */
async function start(page, id) {
  await page.click(`[data-id="${id}"]`);
  await primary(page);
  await page.waitForSelector('#sheet .modes');
  await primary(page);
}
const result = (page) => page.waitForSelector('#sheet .tiles', { timeout: 100000 });

const scenarios = {
  async 'tutorial, winning a lesson, saved progress'() {
    const { context, page } = await app.open(PHONE, { hasTouch: true, saved: { tutorial: false } });
    for (let i = 0; i < 3; i++) await primary(page);
    assert.equal(await page.locator('#modal').isVisible(), false);
    assert.equal(await page.locator('[data-id]:not([aria-disabled="true"])').count(), 1);
    await shot(page, 'home');
    await page.click('#continueBtn');
    await page.goBack(); // the system back button closes the dialog
    assert.equal(await page.locator('#modal').isVisible(), false);
    await start(page, 'open');
    await page.waitForTimeout(6500);
    await shot(page, 'play');
    assert.match(await page.textContent('#nextNote'), /simi/);
    assert.equal(await page.locator('#nextNote .board-pic').count(), 1);
    await page.click('#nextNote');
    assert.equal(await page.locator('#nextNote .staff').count(), 1);
    await page.goBack(); // back pauses the game instead of leaving it
    const frozen = await page.textContent('#score');
    await page.waitForTimeout(1200);
    assert.equal(await page.textContent('#score'), frozen);
    await primary(page);
    await result(page);
    await shot(page, 'result');
    const text = await page.textContent('#sheet');
    assert.match(text, /⭐⭐⭐/, text);
    assert.match(text, /10\/10/, text);
    assert.match(text, /Bayram papağı/, text); // first outfit
    await button(page, 'Menyu');
    assert.equal(await page.locator('[data-id]:not([aria-disabled="true"])').count(), 3); // next lesson and endless flight
    await page.reload();
    assert.match(await page.textContent('[data-id="open"] .stars'), /⭐⭐⭐/);
    assert.equal(await page.locator('#modal').isVisible(), false);
    await page.click('#openSettings');
    await page.click('#testReport');
    assert.match(await page.inputValue('#reportOut'), /^Pitchy Bird [\s\S]+ open easy game listen[\s\S]+\ngate 0\.\d+ rate [\s\S]+\n10 D4 ok /);
    await page.click('#copyReport');
    await shot(page, 'report');
    await page.goBack();
    await page.waitForFunction(() => document.querySelector('#sheet .settings') && history.state);
    await page.goBack();
    await page.click('[data-tool="wardrobe"]');
    await page.click('[data-wear="outfit:party"]');
    assert.equal(await page.locator('[data-wear="outfit:crown"]').isDisabled(), true);
    assert.equal((await saved(page)).look.outfit, 'party');
    await context.close();
  },

  async 'settings, dialogs, offline'() {
    const { context, page } = await app.open(PHONE, { saved: { stars: { open: 2 }, games: 1 } });
    await page.click('#openSettings');
    await page.click('[data-set="lang:en"]');
    await page.click('[data-set="names:letters"]');
    await page.click('[data-set="tuning:442"]');
    await page.click('[data-set="unlockAll:true"]');
    await shot(page, 'settings');
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('.lesson[aria-disabled="true"]').count(), 0);
    assert.match(await page.textContent('#tools'), /Tuner/);
    for (const id of ['tricky', 'awards', 'report', 'wardrobe']) {
      await page.click(`[data-tool="${id}"]`);
      assert.equal(await page.locator('#modal').isVisible(), true, id);
      await primary(page);
      assert.equal(await page.locator('#modal').isVisible(), false, id);
    }
    await page.evaluate(() => navigator.serviceWorker.ready);
    if (engine !== 'webkit') await context.setOffline(true); // Playwright's WebKit cannot reload offline
    await page.reload();
    assert.ok(await page.locator('.lesson').count() > 10);
    await page.click('footer a');
    assert.match(await page.textContent('h1'), /Məxfilik/);
    await page.goBack();
    await context.setOffline(false);
    await page.click('#openSettings');
    await page.click('#reset');
    await page.locator('#sheet .btn', { hasText: 'Yes, erase' }).click();
    const s = await saved(page);
    assert.deepEqual([s.stars, s.games, s.settings.lang], [{}, 0, 'en']);
    await context.close();
  },

  async 'silence loses the round, then practice waits'() {
    const { context, page } = await app.open({ width: 1280, height: 720 }, { saved: { settings: { level: 'hard' } } });
    await page.click('[data-id="open"]');
    await primary(page);
    await page.waitForSelector('#sheet .modes');
    await page.click('#melody');
    await page.waitForTimeout(500);
    await page.evaluate(() => { window.__mode = 'silent'; });
    await primary(page);
    await result(page);
    assert.match(await page.textContent('#sheet'), /Az qaldı/);
    await button(page, 'Məşq et');
    await page.waitForTimeout(9000);
    assert.match(await page.textContent('#hint'), /gözləyirəm|Dinlə/);
    assert.match(await page.textContent('#score'), /^0\//);
    await page.evaluate(() => { window.__mode = 'follow'; });
    await page.waitForFunction(() => /^[1-9]/.test(document.getElementById('score').textContent), null, { timeout: 15000 });
    await shot(page, 'practice');
    await page.click('#pauseBtn');
    await button(page, 'Menyu');
    assert.equal(await page.locator('#home').isVisible(), true);
    await context.close();
  },

  async 'tuner, long note, quiz'() {
    const { context, page } = await app.open(PHONE, { saved: { games: 1 } });
    await page.click('.next-step'); // the first step of the daily practice is tuning
    await primary(page);
    await page.waitForSelector('#dial');
    // Android reports the background directly: the microphone must close, then come back.
    const micState = () => page.evaluate(() => window.__stream.getTracks()[0].readyState);
    await page.evaluate(() => window.dispatchEvent(new Event('pitchy-away')));
    assert.equal(await micState(), 'ended');
    await page.evaluate(() => window.dispatchEvent(new Event('pitchy-back')));
    await page.waitForFunction(() => window.__stream.getTracks()[0].readyState === 'live');
    await page.evaluate(() => { window.__mode = 68.8; });
    await page.waitForFunction(() => /Aşağıdır/.test(document.getElementById('dialHint').textContent));
    for (const midi of [55, 62, 69, 76]) {
      await page.evaluate((m) => { window.__mode = m; }, midi);
      await page.waitForSelector(`[data-string="${midi}"].ok`, { timeout: 8000 });
    }
    assert.match(await page.textContent('#dialHint'), /Skripka kökləndi/);
    await shot(page, 'tuner');
    await page.goBack();
    assert.equal(await page.locator('#home').isVisible(), true);

    await page.evaluate(() => { window.__mode = 'follow'; });
    await page.dblclick('[data-tool="hold"]'); // no second question about the microphone, and a double tap is harmless
    await page.waitForSelector('#holdAgain:not([hidden])', { timeout: 15000 });
    await shot(page, 'hold');
    assert.ok((await saved(page)).hold[62] >= 4);
    await page.click('#toolBack');
    assert.equal(await page.locator('#plan .done').count(), 2); // only the lesson is left
    await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (text) => { window.__copied = text; } } }));
    await page.click('[data-tool="report"]');
    await page.click('#copyWeek');
    assert.match(await page.evaluate(() => window.__copied), /^🎻 Pitchy Bird: [\s\S]+\n.+dəqiqə, 1\/7 məşq günü, 1 keçid\n/);
    assert.equal(await page.locator('.unseen').count(), 0);
    await shot(page, 'week');
    await page.keyboard.press('Escape');

    await page.click('[data-tool="metronome"]');
    await page.click('#bpmUp');
    await page.click('[data-beats="3"]');
    await page.click('#metroToggle');
    await page.waitForSelector('#metroDots i.on:nth-child(3)', { timeout: 5000 });
    await shot(page, 'metronome');
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('canvas.mascot')].filter((c) => c.clientWidth && c.width !== c.height).map((c) => c.id)), []);
    await page.click('#toolBack');
    assert.deepEqual((await saved(page)).metronome, { bpm: 76, beats: 3 });

    await page.click('[data-tool="quiz"]');
    await page.click('#quizRead');
    await shot(page, 'quiz');
    for (let i = 0; i < 8; i++) {
      await page.waitForSelector('[data-answer]:not(:disabled)');
      await page.click(`[data-answer="${await page.getAttribute('#question', 'data-right')}"]`);
    }
    await page.waitForSelector('#quizMenu');
    assert.match(await page.textContent('#question'), /8 sualdan 8/);
    assert.ok((await saved(page)).achievements.includes('ear'));
    await page.click('#quizMenu');

    await page.evaluate(() => { window.__mode = 'silent'; });
    await page.click('[data-tool="quiz"]');
    await page.click('#quizPlay');
    await page.waitForFunction(() => document.body.dataset.target); // the microphone opens first
    await page.evaluate(() => { window.__mode = Number(document.body.dataset.target) + 12; });
    await page.waitForFunction(() => /⬇️ (Sol|Re|Lya) simində çal/.test(document.getElementById('verdict').textContent)); // right note, wrong octave
    await page.click('#sightHelp'); // the first one with help, the rest without
    assert.match(await page.textContent('#sightFinger'), /sim/);
    await page.evaluate(() => { window.__mode = 'follow'; });
    await page.waitForSelector('#quizMenu', { timeout: 40000 });
    assert.match(await page.textContent('#question'), /8 sualdan 7/);
    await page.click('#quizMenu');
    await context.close();
  },

  async 'writing and playing your own song'() {
    const { context, page } = await app.open(PHONE);
    await page.click('[data-song="new"]');
    assert.equal(await page.locator('#songSave').isDisabled(), true);
    await page.fill('#songName', 'Layla & <i>');
    for (const midi of [62, 64, 66]) await page.click(`[data-midi="${midi}"]`);
    await page.click('[data-length="2"]');
    await page.click('[data-midi="69"]');
    assert.equal(await page.inputValue('#songCode'), 'D4 E4 F#4 A4:2');
    await page.click('#toolBack'); // leaving by mistake keeps the draft
    await page.click('[data-song="new"]');
    assert.equal(await page.inputValue('#songCode'), 'D4 E4 F#4 A4:2');
    assert.equal(await page.inputValue('#songName'), 'Layla & <i>');
    await page.click('[data-index="0"]');
    await page.fill('#songCode', 'nonsense');
    await page.locator('#songCode').blur();
    assert.equal(await page.inputValue('#songCode'), 'E4 F#4 A4:2');
    await shot(page, 'composer');
    await page.click('#songSave');
    await page.reload();
    const song = page.locator('.songs .chip').first();
    assert.match(await song.textContent(), /Layla {2}i/);
    await song.click();
    await primary(page);
    await primary(page);
    await page.waitForSelector('#sheet .modes');
    await primary(page);
    await result(page);
    assert.match(await page.textContent('#sheet'), /3\/3/);
    await button(page, 'Menyu');
    await page.locator('.songs .chip').first().click();
    await button(page, 'Dəyiş');
    await page.click('#songDelete');
    await button(page, 'Bəli, sil');
    assert.equal(await page.locator('.songs .chip').count(), 1);
    await context.close();
  },

  async 'players and moving progress'() {
    const { context, page } = await app.open(PHONE, { saved: { stars: { open: 3 }, games: 2 } });
    const sheet = async (id) => { await page.click('#openSettings'); await page.click(id); };
    await sheet('#transfer');
    const code = await page.inputValue('#codeOut');
    await page.fill('#codeIn', 'wrong');
    await page.click('#useCode');
    assert.match(await page.textContent('.toast'), /düzgün deyil/);
    await page.keyboard.press('Escape');
    await sheet('#players');
    await page.fill('#newName', 'Aylin');
    await Promise.all([page.waitForEvent('load'), page.click('#addPlayer')]);
    await page.click('#sheet .btn >> nth=0'); // skip the tutorial
    assert.match(await page.textContent('#bubble'), /Aylin/);
    assert.match(await page.textContent('#totalStars'), /0/);
    await sheet('#players');
    assert.deepEqual(await page.locator('[data-player] small').allTextContents(), ['⭐ 3', '⭐ 0']);
    await shot(page, 'players');
    await page.keyboard.press('Escape');
    await sheet('#transfer');
    await page.fill('#codeIn', code);
    await Promise.all([page.waitForEvent('load'), page.click('#useCode')]);
    assert.match(await page.textContent('#totalStars'), /3/);
    await sheet('#players');
    await page.click('#deletePlayer');
    await Promise.all([page.waitForEvent('load'), button(page, 'Bəli, sil')]);
    assert.match(await page.textContent('#totalStars'), /3/);
    await context.close();
  },

  async 'leaving while the microphone opens'() {
    const slow = `(${fakeMic})(); { const open = MediaDevices.prototype.getUserMedia; window.__opened = 0; MediaDevices.prototype.getUserMedia = async () => { await new Promise((r) => setTimeout(r, 600)); window.__opened++; return open(); }; }`;
    const { context, page } = await app.open(PHONE, { mic: { content: slow } });
    await page.click('[data-tool="tuner"]');
    await page.click('#sheet .primary');
    await page.waitForTimeout(100);
    await page.evaluate(() => window.dispatchEvent(new Event('pitchy-away')));
    await page.waitForFunction(() => window.__stream?.getTracks()[0].readyState === 'ended');
    await page.waitForTimeout(800);
    assert.equal(await page.evaluate(() => window.__opened), 1);
    await page.evaluate(() => window.dispatchEvent(new Event('pitchy-back')));
    await page.waitForSelector('#dial');
    assert.equal(await page.evaluate(() => window.__stream.getTracks()[0].readyState), 'live');
    await context.close();
  },

  async 'a violin out of tune is offered the tuner, a singer is not'() {
    await Promise.all([false, true].map(async (anyOctave) => {
      const { context, page } = await app.open(PHONE, { saved: { settings: { level: 'medium', anyOctave } } });
      await page.evaluate(() => setInterval(() => { // every note 36 cents flat
        const target = Number(document.body.dataset.target);
        window.__mode = target ? target - 0.36 : 'silent';
      }, 20));
      await page.click('[data-id="open"]');
      await page.click('#sheet .primary');
      await page.waitForSelector('#sheet .modes');
      await page.click('#sheet > .actions .primary');
      await page.waitForSelector('#sheet .tiles', { timeout: 80000 });
      assert.equal(await page.locator('#goTune').count(), anyOctave ? 0 : 1);
      if (!anyOctave) {
        await page.click('#goTune');
        await page.waitForSelector('#dial');
      }
      await context.close();
    }));
  },

  async 'practice: a short, long or non-stop note, which never opens the gate by itself'() {
    await Promise.all(['short', 'long', 'always'].map(async (tone) => {
      const { context, page } = await app.open(PHONE, { mic: loopMic, saved: { settings: { practice: true } } });
      const score = () => page.textContent('#score');
      const loudness = () => page.evaluate(() => window.__loudness());
      await page.click('[data-id="open"]');
      await primary(page);
      await page.waitForSelector('#sheet .modes');
      assert.equal(await page.getAttribute('[data-tone="long"]', 'aria-pressed'), 'true');
      await page.click(`[data-tone="${tone}"]`);
      if (tone === 'always') await shot(page, 'practice-tone');
      await page.click('#sheet > .actions .primary');
      await page.waitForFunction(() => window.__loudness?.() > 0.01);
      for (const [wait, at, sounding] of [[900, 0.9, true], [1200, 2.1, tone !== 'short'], [1900, 4, tone === 'always']]) {
        await page.waitForTimeout(wait);
        assert.equal(await loudness() > 0.005, sounding, `${tone}: after ${at} s`);
      }
      if (tone === 'always') { // someone turns the volume up, then down
        for (const volume of [0.7, 1, 0.6, 0.3]) {
          await page.evaluate((v) => { window.__speaker.gain.value = v; }, volume);
          await page.waitForTimeout(700);
        }
      } else await page.waitForTimeout(2800);
      assert.match(await score(), /^0\//, `${tone}: the gate opened by itself`);
      // The mute button cuts the note at once, in the middle of the round.
      await page.click('#muteBtn');
      await page.waitForTimeout(500);
      assert.ok(await loudness() < 0.001, `${tone}: muted`);
      assert.equal(await page.textContent('#muteBtn'), '🔇');
      await page.click('#listenBtn'); // still heard when asked for
      await page.waitForTimeout(500);
      assert.ok(await loudness() > 0.005, `${tone}: asked for`);
      await page.click('#muteBtn');
      await page.waitForTimeout(500);
      assert.ok(await loudness() > 0.005, `${tone}: on again`);
      if (tone === 'always') await shot(page, 'practice-mute');
      await page.evaluate(() => { window.__volume = 0.05; window.__mode = 'follow'; }); // playing softly
      await page.waitForFunction(() => /^[2-9]\//.test(document.getElementById('score').textContent), null, { timeout: 40000 });
      if (tone === 'always') {
        await page.click('#pauseBtn');
        await page.waitForTimeout(600);
        assert.ok(await loudness() < 0.001, 'silent while paused');
        await primary(page);
        await page.waitForTimeout(600);
        assert.ok(await loudness() > 0.005, 'sounds again');
        await page.click('#pauseBtn');
        await button(page, 'Menyu');
        await page.waitForTimeout(600);
        assert.ok(await loudness() < 0.001, 'silent in the menu');
      }
      await context.close();
    }));
  },

  async 'microphone refused'() {
    const refuse = () => { MediaDevices.prototype.getUserMedia = async () => { throw new DOMException('no', 'NotAllowedError'); }; };
    const { context, page } = await app.open(PHONE, { mic: refuse });
    assert.equal(await page.locator('.world[open]').count(), 1); // the rest is folded until it opens
    await page.click('.world:nth-of-type(5) summary');
    await page.locator('[data-id="canon"]').dispatchEvent('click');
    assert.match(await page.textContent('.toast'), /Aura Li/); // tells what to play first
    await page.click('[data-id="open"]');
    await primary(page);
    await page.waitForFunction(() => /icazə verilmədi/.test(document.getElementById('sheet').textContent));
    await page.goBack();
    assert.equal(await page.locator('#modal').isVisible(), false);
    await context.close();
  },
};

try {
  // Playing needs steady frames: on the slower WebKit only a few scenarios run at the same time.
  const queue = Object.entries(scenarios).filter(([name]) => name.includes(process.argv[2] || '')); // npm run e2e -- tuner
  let failed = false;
  const worker = async () => {
    for (let next = queue.shift(); next; next = queue.shift()) {
      const [name, run] = next;
      try { await run(); console.log('ok  ', name); } catch (e) { failed = true; console.log('FAIL', name, '\n', e.stack, '\nscreens:', await app.state()); }
    }
  };
  await Promise.all(Array.from({ length: engine === 'webkit' ? 4 : queue.length }, worker));
  assert.deepEqual(app.errors, []);
  if (failed) process.exitCode = 1;
  else console.log('E2E OK');
} finally {
  await app.close();
}
