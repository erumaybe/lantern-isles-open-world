// The look of everything written on the screen: the typeface, panels, name plates and small icons.
(() => {
const Isles = (globalThis.Isles ??= {});
const FONT = '"Trebuchet MS", "Avenir Next", "Segoe UI", "DejaVu Sans", sans-serif';
const INK = '#2a2136';
const PANEL = 'rgba(28, 22, 46, 0.86)';
const GOLD = '#ffcf4a';
const TAU = Math.PI * 2;

function panel(ctx, x, y, w, h, { fill = PANEL, edge = 'rgba(255, 220, 140, 0.55)', radius = 14 } = {}) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = edge;
  ctx.lineWidth = 2;
  ctx.stroke();
}

function write(ctx, text, x, y, size, { color = '#ffffff', align = 'left', weight = 700 } = {}) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

/** A rounded name plate centred on (x, y), with a key cap in front when `key` is given. */
function pill(ctx, x, y, text, { size = 16, fill = PANEL, color = '#ffffff', key = '' } = {}) {
  ctx.font = `700 ${size}px ${FONT}`;
  const cap = key ? size + 16 : 0;
  const w = ctx.measureText(text).width + 24 + cap;
  const h = size + 14;
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y - h / 2, w, h, h / 2);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = 'rgba(42, 33, 54, 0.8)';
  ctx.lineWidth = 2;
  ctx.stroke();
  if (key) keyCap(ctx, x - w / 2 + 6, y - (size + 6) / 2, key, size + 6);
  write(ctx, text, x + cap / 2, y + size * 0.36, size, { color, align: 'center' });
}

function keyCap(ctx, x, y, key, size = 22, width = size, light = false) {
  ctx.beginPath();
  ctx.roundRect(x, y, width, size, 6);
  ctx.fillStyle = light ? '#f4ecd8' : INK;
  ctx.fill();
  write(ctx, key, x + width / 2, y + size * 0.72, size * 0.62, { color: light ? INK : '#ffffff', align: 'center', weight: 800 });
}

function lantern(ctx, x, y, size, lit) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 24, size / 24);
  if (lit) {
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 19);
    g.addColorStop(0, 'rgba(255, 207, 74, 0.8)');
    g.addColorStop(1, 'rgba(255, 207, 74, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(-19, -19, 38, 38);
  }
  ctx.strokeStyle = lit ? '#fff1bd' : '#8d86a3';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, -8, 4, Math.PI, 0);
  ctx.stroke();
  ctx.fillStyle = lit ? '#ffcf4a' : '#4a4462';
  ctx.beginPath();
  ctx.roundRect(-7, -7, 14, 16, 3);
  ctx.fill();
  ctx.stroke();
  if (lit) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(0, 1, 2.6, 4.6, 0, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

function heart(ctx, x, y, size, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y + size * 0.45);
  ctx.bezierCurveTo(x - size, y - size * 0.2, x - size * 0.45, y - size * 0.75, x, y - size * 0.25);
  ctx.bezierCurveTo(x + size * 0.45, y - size * 0.75, x + size, y - size * 0.2, x, y + size * 0.45);
  ctx.fill();
}

Object.assign(Isles, { FONT, INK, PANEL, GOLD, panel, write, pill, keyCap, lantern, heart });
})();
