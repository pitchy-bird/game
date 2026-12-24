// Draws the bird with its colour and outfit. Used in the game, on the home screen and in the wardrobe.
import { BIRD_COLORS } from './rewards.js';

const INK = '#14224d';

const OUTFIT = {
  none() {},
  party(c) {
    shape(c, '#3f7cff', [[-10, -17], [2, -46], [14, -20]]);
    c.fillStyle = '#ffc933';
    dot(c, 1, -25, 2.6); dot(c, 5, -33, 2.2); dot(c, -3, -21, 2);
    c.fillStyle = '#ff5d8f';
    dot(c, 2, -47, 4.5);
  },
  glasses(c) {
    c.strokeStyle = '#e03e6f';
    c.lineWidth = 2.6;
    c.beginPath();
    c.arc(10, -6, 10.5, 0, 7);
    c.moveTo(-0.5, -7);
    c.lineTo(-17, -9);
    c.moveTo(20, -8);
    c.lineTo(23, -8);
    c.stroke();
  },
  bow(c) {
    shape(c, '#e03e6f', [[9, 17], [-4, 10], [-4, 24]]);
    shape(c, '#e03e6f', [[9, 17], [22, 10], [22, 24]]);
    c.fillStyle = '#a81f4c';
    dot(c, 9, 17, 4);
  },
  headphones(c) {
    c.strokeStyle = INK;
    c.lineWidth = 4;
    c.beginPath();
    c.arc(-1, -4, 21, Math.PI * 1.02, Math.PI * 1.78);
    c.stroke();
    c.fillStyle = '#ff7a1a';
    c.beginPath();
    c.ellipse(-11, -4, 6.5, 9.5, 0, 0, 7);
    c.fill();
    c.fillStyle = '#ffb27a';
    c.beginPath();
    c.ellipse(-11, -4, 3, 5.5, 0, 0, 7);
    c.fill();
  },
  tophat(c) {
    c.fillStyle = INK;
    c.beginPath();
    c.ellipse(2, -19, 18, 4, -0.05, 0, 7);
    c.roundRect(-9, -43, 22, 24, 3);
    c.fill();
    c.fillStyle = '#ff7a1a';
    c.fillRect(-9, -27, 22, 5);
  },
  crown(c) {
    shape(c, '#ffb300', [[-12, -17], [-15, -36], [-5, -27], [1, -41], [8, -27], [18, -36], [15, -17]]);
    c.fillStyle = '#e03e6f';
    dot(c, 1, -23, 3);
    c.fillStyle = '#3f7cff';
    dot(c, -8, -22, 2.2); dot(c, 10, -22, 2.2);
  },
  scarf(c) {
    shape(c, '#b3203f', [[-9, 15], [-19, 30], [-9, 32], [-1, 17]]);
    c.strokeStyle = '#e03e6f';
    c.lineWidth = 7;
    c.beginPath();
    c.arc(0, -3, 21, 0.45, Math.PI * 0.72);
    c.stroke();
    c.strokeStyle = '#fff';
    c.lineWidth = 2;
    for (const a of [0.7, 1.2, 1.7]) {
      c.beginPath();
      c.moveTo(18 * Math.cos(a), 18 * Math.sin(a) - 3);
      c.lineTo(24 * Math.cos(a), 24 * Math.sin(a) - 3);
      c.stroke();
    }
  },
  flowers(c) {
    [['#ff5d8f', -14, -15], ['#fff', -7, -19.5], ['#a98bff', 1, -21], ['#ff9f43', 9, -19.5], ['#5bb8ff', 16, -15]].forEach(([color, x, y]) => {
      c.fillStyle = color;
      for (let i = 0; i < 5; i++) dot(c, x + 3.4 * Math.cos(i * 1.257), y + 3.4 * Math.sin(i * 1.257), 2.6);
      c.fillStyle = '#ffc933';
      dot(c, x, y, 2);
    });
  },
  shades(c) {
    c.strokeStyle = INK;
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(2, -8);
    c.lineTo(-18, -10);
    c.stroke();
    c.fillStyle = INK;
    c.beginPath();
    c.roundRect(0, -14, 23, 15, 6);
    c.fill();
    c.strokeStyle = 'rgba(255,255,255,.7)';
    c.lineWidth = 2.5;
    c.beginPath();
    c.moveTo(5, -4);
    c.lineTo(11, -10);
    c.stroke();
  },
  violin(c) {
    c.save();
    c.translate(18, 13);
    c.rotate(-0.35);
    c.strokeStyle = '#3a2a20';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(6, 0);
    c.lineTo(24, 0);
    c.stroke();
    c.fillStyle = '#b5541c';
    for (const [x, r] of [[-7, 7], [4, 5.6]]) dot(c, x, 0, r);
    c.fillRect(-6, -4, 10, 8);
    c.fillStyle = '#3a2a20';
    c.fillRect(-2, -1.4, 10, 2.8);
    c.strokeStyle = '#fff3c4';
    c.lineWidth = 1.6;
    c.beginPath();
    c.moveTo(-4, 13);
    c.lineTo(4, -14);
    c.stroke();
    c.restore();
  },
};

function shape(c, fill, points) {
  c.fillStyle = fill;
  c.beginPath();
  points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.closePath();
  c.fill();
}
function dot(c, x, y, r) {
  c.beginPath();
  c.arc(x, y, r, 0, 7);
  c.fill();
}

/** Draws around (0, 0); the body is about 46 × 40 units. */
export function drawBird(c, { color = 'yellow', outfit = 'none', time = 0, singing = false, sad = false } = {}) {
  const palette = BIRD_COLORS.find((b) => b.id === color) || BIRD_COLORS[0];
  const ellipse = (x, y, rx, ry, fill, rot = 0) => {
    c.fillStyle = fill;
    c.beginPath();
    c.ellipse(x, y, rx, ry, rot, 0, 7);
    c.fill();
  };
  c.lineJoin = c.lineCap = 'round';
  ellipse(-22, 3, 12, 6, palette.wing, -0.4);
  ellipse(-21, -3, 10, 5, palette.wing, 0.3);
  ellipse(0, 0, 23, 20, palette.body);
  ellipse(5, 8, 14, 10, palette.light);
  ellipse(-7, 5 + Math.sin(time * (singing ? 22 : 7)) * 3, 12, 8, palette.wing, -0.3);
  const blink = !singing && time % 3.7 > 3.55;
  if (blink) {
    c.strokeStyle = INK;
    c.lineWidth = 2.5;
    c.beginPath();
    c.arc(10, -6, 6, 0.2, Math.PI - 0.2);
    c.stroke();
  } else {
    ellipse(9, -6, 8.5, 9.5, '#fff');
    ellipse(11, sad ? -3 : -6, 4.4, 5.4, INK);
    ellipse(12.6, sad ? -5 : -8.4, 1.6, 1.8, '#fff');
  }
  ellipse(2, 5, 4, 2.6, 'rgba(255,93,143,.45)');
  if (singing) {
    shape(c, '#e85d00', [[18, -2], [35, -4], [19, 4]]);
    shape(c, '#c24800', [[19, 3], [32, 10], [17, 10]]);
  } else shape(c, '#e85d00', [[19, -2], [35, 3], [19, 7]]);
  (OUTFIT[outfit] || OUTFIT.none)(c);
}
