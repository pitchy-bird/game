// Small gaps in browsers from 2020 on (Chrome 80, Safari 14): old Android phones keep an old WebView for years.
if (!Element.prototype.replaceChildren) {
  Element.prototype.replaceChildren = function (...nodes) {
    this.textContent = '';
    this.append(...nodes);
  };
}

const canvas = window.CanvasRenderingContext2D;
if (canvas && !canvas.prototype.roundRect) {
  canvas.prototype.roundRect = function (x, y, w, h, radius = 0) {
    const all = [].concat(radius);
    const [a, b = a, c = a, d = b] = all;
    const most = Math.min(w, h) / 2;
    const [tl, tr, br, bl] = [a, b, c, d].map((r) => Math.min(r, most));
    this.moveTo(x + tl, y);
    this.arcTo(x + w, y, x + w, y + h, tr);
    this.arcTo(x + w, y + h, x, y + h, br);
    this.arcTo(x, y + h, x, y, bl);
    this.arcTo(x, y, x + w, y, tl);
    this.closePath();
  };
}

// Chrome 80–83 and Safari 14.0 ignore "gap" in flex rows; the stylesheet then uses margins.
const probe = document.createElement('div');
probe.style.cssText = 'display:flex;flex-direction:column;row-gap:1px;position:absolute;visibility:hidden';
probe.append(document.createElement('i'), document.createElement('i'));
document.body.append(probe);
if (probe.scrollHeight !== 1) document.documentElement.classList.add('no-gap');
probe.remove();
