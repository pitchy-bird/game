// Canvas drawing: sky, note lines, gates, the bird and sparkles.
import { TOP, BOTTOM, WORLD_H, BIRD_X, GATE_W } from './game.js';
import { drawBird } from './bird.js';

const MIN_W = 520;
const COLORS = ['#ff7a1a', '#3f7cff', '#22b56b', '#ff5d8f', '#ffc933'];
// One mood per world: sky top/bottom, far hill, near hill, cloud, note lines and labels.
const THEMES = {
  steps: { sky: ['#7fd0ff', '#e6f6ff'], far: '#b7e6b4', near: '#7fd08a', cloud: 'rgba(255,255,255,.85)', line: '29,85,201', text: '#143a8c' },
  scales: { sky: ['#ffb36b', '#ffe9cf'], far: '#f7a98a', near: '#d9775f', cloud: 'rgba(255,255,255,.7)', line: '122,52,20', text: '#6b2a0c' },
  songs: { sky: ['#a99bff', '#ffdff0'], far: '#b9a2f2', near: '#8d74dd', cloud: 'rgba(255,255,255,.75)', line: '60,36,140', text: '#38208a' },
  sky: { sky: ['#101b4d', '#4a3f9f'], far: '#2a2f78', near: '#1c2160', cloud: 'rgba(255,255,255,.16)', line: '200,215,255', text: '#e4ecff', stars: true },
};
const PILLARS = [['#ff8f3f', '#e06200'], ['#5b8dff', '#2f5fd0'], ['#3cc883', '#1b9457'], ['#ff7fa6', '#d94a78'], ['#ffd04f', '#dba000']];
const NATURAL = new Set([0, 2, 4, 5, 7, 9, 11]);

export class Renderer {
  /** reserved: CSS pixels covered by the panel at the bottom. */
  constructor(canvas) {
    this.canvas = canvas;
    this.reserved = 0;
    this.ctx = canvas.getContext('2d');
    this.reset();
    this.quality = 1; // lowered on slow phones
    this.slow = 0;
    this.resize();
  }

  reset() {
    this.sparks = [];
    this.texts = [];
    this.hurt = 0;
    this.travel = 0;
  }

  /** Draws fewer pixels when most frames of the last seconds came late (under about 40 a second). */
  adapt(ms) {
    this.slow = Math.max(0, this.slow + (ms > 25 ? 1 : -1));
    if (this.slow < 60 || this.quality <= 0.5) return;
    this.quality = Math.max(0.5, this.quality * 0.75);
    this.slow = 0;
    this.resize();
  }

  resize() {
    const { clientWidth: cw, clientHeight: ch } = this.canvas;
    if (!cw || !ch) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2) * this.quality;
    this.canvas.width = Math.round(cw * dpr);
    this.canvas.height = Math.round(ch * dpr);
    // Keep the note area clear of the panel at the bottom.
    const usable = ch - this.reserved;
    const scale = Math.min(cw / MIN_W, usable / WORLD_H);
    this.scale = scale * dpr;
    this.width = cw / scale;
    this.height = ch / scale;
    this.offsetY = (usable / scale - WORLD_H) / 2;
    this.font = Math.max(20, 14 / scale); // never below 14 CSS pixels
  }

  burst(x, y) {
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      this.sparks.push({ x, y, vx: Math.cos(a) * 160, vy: Math.sin(a) * 160, life: 0.7, color: COLORS[i % COLORS.length] });
    }
  }

  /** Short message that floats up from a point. */
  say(text, x, y, color = '#fff') {
    this.texts.push({ text, x, y, life: 1.1, color });
  }

  draw(game, { time, dt, label, singing, look, countdown = 0 }) {
    const c = this.ctx;
    const W = this.width;
    c.setTransform(this.scale, 0, 0, this.scale, 0, 0);
    const theme = THEMES[game.lesson.world] || THEMES.steps;
    if (!game.waiting) this.travel += dt * game.speed;
    this.hurt = Math.max(0, this.hurt - dt);
    const sky = c.createLinearGradient(0, 0, 0, this.height);
    sky.addColorStop(0, theme.sky[0]);
    sky.addColorStop(1, theme.sky[1]);
    c.fillStyle = sky;
    c.fillRect(0, 0, W, this.height);

    if (theme.stars) {
      c.fillStyle = '#fff';
      for (let i = 0; i < 40; i++) {
        c.globalAlpha = 0.4 + 0.4 * Math.sin(time * 1.5 + i * 2);
        c.beginPath();
        c.arc((i * 137.5 + 20) % W, (i * 91.7) % (this.height * 0.75), 1.5 + (i % 3) * 0.6, 0, 7);
        c.fill();
      }
      c.globalAlpha = 1;
      c.fillStyle = '#fff3c4';
      c.beginPath();
      c.arc(W - 90, 130, 34, 0, 7);
      c.fill();
    }
    c.fillStyle = theme.cloud;
    for (let i = 0; i < 5; i++) {
      const x = W + 90 - ((this.travel * (0.12 + i * 0.03) + i * 290) % (W + 190));
      const y = 70 + ((i * 173) % (this.height * 0.6));
      c.beginPath();
      c.arc(x, y, 24, 0, 7);
      c.arc(x + 30, y - 13, 32, 0, 7);
      c.arc(x + 64, y, 22, 0, 7);
      c.rect(x, y, 64, 23);
      c.fill();
    }
    this.hills(theme.far, 0.15, 260, 190, 96);
    this.hills(theme.near, 0.32, 200, 150, 60);

    if (this.hurt > 0.25) c.translate(Math.sin(time * 90) * 6, 0);
    c.translate(0, this.offsetY);

    // one faint line per natural note, stronger for notes in this lesson
    const used = new Set(game.lesson.notes || game.lesson.pool);
    c.textBaseline = 'middle';
    c.textAlign = 'left';
    let labelled = Infinity; // y of the last label, so crowded names never overlap
    for (let m = Math.ceil(game.range.lo); m <= game.range.hi; m++) {
      if (!used.has(m) && !NATURAL.has(m % 12)) continue;
      const y = game.yFor(m);
      c.strokeStyle = used.has(m) ? `rgba(${theme.line},.38)` : `rgba(${theme.line},.12)`;
      c.lineWidth = used.has(m) ? 2 : 1;
      c.beginPath();
      c.moveTo(this.font * 2.6, y);
      c.lineTo(W, y);
      c.stroke();
      if (used.has(m) && labelled - y >= this.font * 0.8) {
        labelled = y;
        c.fillStyle = theme.text;
        c.font = `900 ${this.font * 0.85}px Nunito, sans-serif`;
        c.fillText(label(m), 8, y);
      }
    }

    const target = game.target;
    for (const g of game.gates) this.gate(g, game, g === target, label, time);
    this.bird(game, time, singing, look);

    this.sparks = this.sparks.filter((s) => (s.life -= dt) > 0);
    for (const s of this.sparks) {
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      c.fillStyle = s.color;
      c.globalAlpha = Math.min(1, s.life * 2);
      c.beginPath();
      c.arc(s.x, s.y, 6, 0, 7);
      c.fill();
    }
    c.globalAlpha = 1;

    c.textAlign = 'center';
    c.lineJoin = 'round';
    this.texts = this.texts.filter((s) => (s.life -= dt) > 0);
    for (const s of this.texts) {
      s.y -= 55 * dt;
      c.globalAlpha = Math.min(1, s.life * 2);
      this.outlined(s.text, s.x, s.y, this.font * 1.25, s.color);
    }
    c.globalAlpha = 1;
    if (countdown > 0) {
      const part = countdown % 1 || 1;
      this.outlined(String(Math.ceil(countdown)), W / 2, WORLD_H / 2, 120 + part * 50, '#ffc933');
    }
  }

  outlined(text, x, y, size, color) {
    const c = this.ctx;
    c.font = `900 ${size}px Nunito, sans-serif`;
    c.lineWidth = size / 5;
    c.strokeStyle = '#14224d';
    c.strokeText(text, x, y);
    c.fillStyle = color;
    c.fillText(text, x, y);
  }

  hills(color, speed, step, radius, sink) {
    const c = this.ctx;
    c.fillStyle = color;
    c.beginPath();
    for (let x = -((this.travel * speed) % step) - step; x < this.width + step; x += step) {
      c.moveTo(x + radius, this.height + sink);
      c.arc(x, this.height + sink, radius, 0, 7);
    }
    c.fill();
  }

  gate(g, game, isTarget, label, time) {
    const c = this.ctx;
    const top = g.y - game.gapPx / 2;
    const bottom = g.y + game.gapPx / 2;
    const [light, dark] = g.hit ? ['#b9c0d4', '#949cb5'] : PILLARS[g.note % PILLARS.length];
    const pillar = (y, h, capY) => {
      if (h <= 0) return;
      const body = c.createLinearGradient(g.x, 0, g.x + GATE_W, 0);
      body.addColorStop(0, light);
      body.addColorStop(0.35, light);
      body.addColorStop(1, dark);
      c.fillStyle = body;
      c.fillRect(g.x + 6, y, GATE_W - 12, h);
      c.fillStyle = 'rgba(255,255,255,.35)';
      c.fillRect(g.x + 14, y, 7, h);
      c.fillStyle = body;
      c.beginPath();
      c.roundRect(g.x - 2, capY, GATE_W + 4, 26, 10);
      c.fill();
      c.fillStyle = 'rgba(255,255,255,.35)';
      c.fillRect(g.x + 8, capY + 5, GATE_W - 16, 5);
    };
    const sky = -this.offsetY;
    pillar(sky, top - sky, top - 26);
    pillar(bottom, this.height - this.offsetY - bottom, bottom);

    // Fills up while the note is held in tune.
    const r = Math.min(Math.max(27, this.font * 1.35) + (isTarget ? Math.sin(time * 6) * 2 : 0), game.gapPx / 2 - 2);
    const x = g.x + GATE_W / 2;
    c.fillStyle = isTarget ? '#ffc933' : 'rgba(255,255,255,.9)';
    c.beginPath();
    c.arc(x, g.y, r, 0, 7);
    c.fill();
    if (g.inTune > 0) {
      c.strokeStyle = '#22b56b';
      c.lineWidth = 5;
      c.beginPath();
      c.arc(x, g.y, r, -Math.PI / 2, -Math.PI / 2 + Math.min(1, g.inTune / 0.35) * Math.PI * 2);
      c.stroke();
    }
    c.fillStyle = '#14224d';
    c.textAlign = 'center';
    c.font = `900 ${this.font}px Nunito, sans-serif`;
    c.fillText(label(g.note), x, g.y + 1);
  }

  bird(game, time, singing, look) {
    const c = this.ctx;
    c.save();
    c.translate(BIRD_X, game.y);
    c.rotate(Math.max(-0.35, Math.min(0.35, (game.targetY - game.y) / 120)));
    if (this.hurt > 0) c.globalAlpha = 0.5 + 0.5 * Math.sin(time * 40);
    drawBird(c, { ...look, time, singing, sad: this.hurt > 0 });
    c.restore();
  }
}
