// Shared by the browser tests: a static server, Chromium and a synthetic "violin" microphone.
import { createRequire } from 'node:module';
import { serve } from '../scripts/serve.mjs';

const playwright = createRequire(import.meta.url)('playwright');
export const engine = process.env.BROWSER || 'chromium'; // or webkit (Safari), firefox

// window.__mode: 'follow' plays the target note, 'silent' plays nothing, a number plays that MIDI note.
export const fakeMic = () => {
  window.__mode = 'follow';
  MediaDevices.prototype.getUserMedia = async () => { // WebKit forgets a method set on navigator.mediaDevices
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
      const mode = window.__mode;
      const note = typeof mode === 'number' ? mode : mode === 'follow' ? Number(document.body.dataset.target) : 0;
      amp.gain.value = note ? 0.3 : 0;
      if (note) osc.frequency.value = 440 * 2 ** ((note - 69) / 12);
    }, 30);
    window.__stream = out.stream;
    return out.stream;
  };
};

/** A phone without headphones: the microphone hears the child (window.__mode) and, 0.2 s late, the app itself. */
export const loopMic = () => {
  window.__mode = 'silent';
  let ac = null;
  let room = null;
  const connect = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function (to, ...rest) {
    if (to instanceof AudioDestinationNode && to.context === ac) connect.call(this, room);
    return connect.call(this, to, ...rest);
  };
  const Context = window.AudioContext;
  window.AudioContext = class extends Context {
    constructor(...args) {
      super(...args);
      if (ac) return;
      ac = this;
      room = ac.createDelay(1);
      room.delayTime.value = 0.2;
    }
  };
  MediaDevices.prototype.getUserMedia = async () => {
    const out = ac.createMediaStreamDestination();
    const speaker = window.__speaker = ac.createGain();
    speaker.gain.value = 0.5;
    connect.call(connect.call(room, speaker), out);
    window.__app = ac.createAnalyser(); // what the app plays
    connect.call(room, window.__app);
    const osc = ac.createOscillator();
    osc.type = 'sawtooth';
    const sway = ac.createOscillator(); // no bow is as steady as a machine
    sway.frequency.value = 5;
    const depth = ac.createGain();
    depth.gain.value = 6; // cents
    connect.call(connect.call(sway, depth), osc.detune);
    sway.start();
    const amp = ac.createGain();
    amp.gain.value = 0;
    connect.call(connect.call(osc, amp), out);
    osc.start();
    setInterval(() => {
      const mode = window.__mode;
      const note = typeof mode === 'number' ? mode : mode === 'follow' ? Number(document.body.dataset.target) : 0;
      amp.gain.value = note ? window.__volume || 0.3 : 0;
      if (note) osc.frequency.value = 440 * 2 ** ((note - 69) / 12);
    }, 30);
    window.__loudness = () => { const b = new Float32Array(2048); window.__app.getFloatTimeDomainData(b); return Math.sqrt(b.reduce((sum, v) => sum + v * v, 0) / b.length); };
    return out.stream;
  };
};

export async function launch(port) {
  const server = await serve(port);
  const browser = await playwright[engine].launch(engine === 'chromium' ? { args: ['--autoplay-policy=no-user-gesture-required'] } : {});
  const errors = [];
  const pages = [];
  return {
    /** What every open page shows, for failure reports. */
    async state() {
      const open = pages.filter((p) => !p.isClosed());
      return Promise.all(open.map((p) => p.evaluate(() => [...document.querySelectorAll('main:not([hidden]) h1, #sheet, #hint, #score, #dialHint, #holdTime')].filter((e) => e.offsetParent).map((e) => e.textContent.trim().replace(/\s+/g, ' ').slice(0, 160)).join(' | ')).catch(String)));
    },
    errors,
    /** saved: progress to start with (the tutorial counts as seen unless told otherwise). */
    async open(viewport, { saved = {}, mic = fakeMic, ...options } = {}) {
      const context = await browser.newContext({ viewport, locale: 'az-AZ', ...options });
      const page = await context.newPage();
      pages.push(page);
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
      await page.addInitScript(mic);
      await page.addInitScript((s) => { if (!localStorage.getItem('pitchybird.v1')) localStorage.setItem('pitchybird.v1', s); }, JSON.stringify({ tutorial: true, ...saved }));
      await page.goto(`http://127.0.0.1:${port}/`);
      await page.evaluate(() => document.fonts.ready);
      return { context, page };
    },
    async close() {
      await browser.close();
      server.close();
    },
  };
}
