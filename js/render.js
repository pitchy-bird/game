// Canvas drawing: sky, note lines, gates, the bird and sparkles.
import { TOP, BOTTOM, WORLD_H, BIRD_X, GATE_W } from './game.js';

const MIN_W = 520;
const COLORS = ['#ff5d8f', '#6c4cf1', '#2fcf7f', '#ff9f43', '#35b8ff'];
const NATURAL = new Set([0, 2, 4, 5, 7, 9, 11]);

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.sparks = [];
    this.resize();
  }

  resize() {
    const { clientWidth: cw, clientHeight: ch } = this.canvas;
    if (!cw || !ch) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = cw * dpr;
    this.canvas.height = ch * dpr;
    const scale = Math.min(cw / MIN_W, ch / WORLD_H);
    this.scale = scale * dpr;
    this.width = cw / scale;
    this.height = ch / scale;
    this.offsetY = (this.height - WORLD_H) / 2;
  }

  burst(x, y) {
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      this.sparks.push({ x, y, vx: Math.cos(a) * 160, vy: Math.sin(a) * 160, life: 0.7, color: COLORS[i % COLORS.length] });
    }
  }

  draw(game, { time, dt, label, singing }) {
    const c = this.ctx;
    const W = this.width;
    c.setTransform(this.scale, 0, 0, this.scale, 0, 0);
    const sky = c.createLinearGradient(0, 0, 0, this.height);
    sky.addColorStop(0, '#7fd8ff');
    sky.addColorStop(1, '#e4d7ff');
    c.fillStyle = sky;
    c.fillRect(0, 0, W, this.height);

    // clouds and hills
    c.fillStyle = 'rgba(255,255,255,.75)';
    for (let i = 0; i < 4; i++) {
      const x = W + 80 - ((time * (12 + i * 4) + i * 310) % (W + 160));
      const y = 60 + i * 120;
      c.beginPath();
      c.arc(x, y, 26, 0, 7);
      c.arc(x + 30, y - 12, 32, 0, 7);
      c.arc(x + 62, y, 24, 0, 7);
      c.fill();
    }
    c.fillStyle = '#8ee6a8';
    for (let x = -((time * 30) % 200); x < W + 200; x += 200) {
      c.beginPath();
      c.arc(x, this.height + 70, 140, 0, 7);
      c.fill();
    }

    c.translate(0, this.offsetY);

    // one faint line per natural note, stronger for notes in this lesson
    const used = new Set(game.lesson.notes || game.lesson.pool);
    c.textBaseline = 'middle';
    c.textAlign = 'left';
    for (let m = Math.ceil(game.range.lo); m <= game.range.hi; m++) {
      if (!used.has(m) && !NATURAL.has(m % 12)) continue;
      const y = game.yFor(m);
      c.strokeStyle = used.has(m) ? 'rgba(74,47,192,.35)' : 'rgba(74,47,192,.12)';
      c.lineWidth = used.has(m) ? 2 : 1;
      c.beginPath();
      c.moveTo(52, y);
      c.lineTo(W, y);
      c.stroke();
      if (used.has(m)) {
        c.fillStyle = '#4a2fc0';
        c.font = '900 16px Nunito, sans-serif';
        c.fillText(label(m), 8, y);
      }
    }

    const target = game.target;
    for (const g of game.gates) this.gate(g, game, g === target, label, time);
    this.bird(game, time, singing);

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
  }

  gate(g, game, isTarget, label, time) {
    const c = this.ctx;
    const top = g.y - game.gapPx / 2;
    const bottom = g.y + game.gapPx / 2;
    const color = g.hit ? '#b9b3d6' : COLORS[g.note % COLORS.length];
    const pillar = (y, h) => {
      if (h <= 0) return;
      c.fillStyle = color;
      c.beginPath();
      c.roundRect(g.x, y, GATE_W, h, 20);
      c.fill();
      c.fillStyle = 'rgba(255,255,255,.3)';
      c.fillRect(g.x + 12, y + 8, 10, Math.max(0, h - 16));
    };
    pillar(TOP - 30 - this.offsetY, top - (TOP - 30 - this.offsetY));
    pillar(bottom, BOTTOM + 30 + this.offsetY - bottom);

    const r = 27 + (isTarget ? Math.sin(time * 6) * 3 : 0);
    c.fillStyle = isTarget ? '#ffc933' : 'rgba(255,255,255,.85)';
    c.beginPath();
    c.arc(g.x + GATE_W / 2, g.y, Math.min(r, game.gapPx / 2 - 2), 0, 7);
    c.fill();
    c.fillStyle = '#2b2150';
    c.textAlign = 'center';
    c.font = '900 20px Nunito, sans-serif';
    c.fillText(label(g.note), g.x + GATE_W / 2, g.y + 1);
  }

  bird(game, time, singing) {
    const c = this.ctx;
    c.save();
    c.translate(BIRD_X, game.y);
    c.rotate(Math.max(-0.35, Math.min(0.35, (game.targetY - game.y) / 120)));
    const ellipse = (x, y, rx, ry, fill, rot = 0) => {
      c.fillStyle = fill;
      c.beginPath();
      c.ellipse(x, y, rx, ry, rot, 0, 7);
      c.fill();
    };
    ellipse(-22, 2, 12, 6, '#ff9f43', -0.4); // tail
    ellipse(0, 0, 23, 20, singing ? '#ffc933' : '#ffdd85');
    ellipse(-6, 5 + Math.sin(time * (singing ? 22 : 8)) * 3, 12, 8, '#ff9f43', -0.3); // wing
    ellipse(9, -6, 8, 9, '#fff');
    ellipse(11, -6, 4, 5, '#2b2150');
    c.fillStyle = '#ff5d8f';
    c.beginPath();
    c.moveTo(19, -1);
    c.lineTo(34, singing ? -2 : 3);
    c.lineTo(20, 4);
    if (singing) {
      c.lineTo(32, 10);
      c.lineTo(18, 10);
    }
    c.fill();
    c.restore();
  }
}
