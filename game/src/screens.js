// The screens around play: the title, the pause card and the ending. All sit over the live world.
(() => {
const Isles = (globalThis.Isles ??= {});
const { FIRST_NIGHT_COINS, QUALITIES, timeOfDay } = Isles;
const { FONT, GOLD, INK, keyCap, lantern, panel, write } = Isles;

function title(ctx, text, x, y, size, align = 'left') {
  ctx.font = `900 ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = INK;
  ctx.lineWidth = size * 0.2;
  ctx.strokeText(text, x, y + 4);
  const g = ctx.createLinearGradient(0, y - size * 0.8, 0, y);
  g.addColorStop(0, '#fff6cf');
  g.addColorStop(1, '#ffb52e');
  ctx.fillStyle = g;
  ctx.fillText(text, x, y);
}

function button(ctx, x, y, w, text, time) {
  const swell = Math.sin(time * 3) * 2;
  ctx.beginPath();
  ctx.roundRect(x - swell, y - swell / 2, w + swell * 2, 54 + swell, 27);
  ctx.fillStyle = GOLD;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.stroke();
  write(ctx, text, x + w / 2, y + 35, 21, { align: 'center', color: INK, weight: 800 });
}

/** What a voyage is, in three steps, and the keys it takes. */
const VOYAGE = [
  ['Follow the golden trail', 'It leads to the next lighthouse, over land and sea'],
  ['Win each lighthouse its light', 'A fight, a puzzle, a lost key: no two ask the same'],
  ['Mind your lantern', 'The dark hunts, but never where light falls'],
];
const KEYS = [['WASD', 'Walk and sail'], ['Drag', 'Look around'], ['E', 'Talk or use'], ['M', 'Map'], ['Click', 'Swing sword'], ['Right-click', 'Parry the glint'], ['Space', 'Dodge roll'], ['R', 'Flare lantern'], ['Q', 'Eat bread'], ['N / B', 'Sound / music']];

function drawTitle(ctx, view, time, best) {
  const g = ctx.createLinearGradient(0, 0, 640, 0);
  g.addColorStop(0, 'rgba(24, 18, 48, 0.95)');
  g.addColorStop(0.68, 'rgba(24, 18, 48, 0.84)');
  g.addColorStop(1, 'rgba(24, 18, 48, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 640, view.h);
  title(ctx, 'LANTERN', 44, 104, 74);
  title(ctx, 'ISLES', 44, 176, 74);
  lantern(ctx, 316, 149, 64, true);
  write(ctx, 'Carry the light. Wake the beacons. Face the storm.', 46, 214, 17, { color: '#ffe9a8' });
  VOYAGE.forEach(([head, more], i) => {
    const y = 236 + i * 54;
    panel(ctx, 46, y, 430, 47, { fill: 'rgba(255, 255, 255, 0.07)', edge: 'rgba(255, 220, 140, 0.28)', radius: 11 });
    ctx.beginPath();
    ctx.arc(71, y + 23.5, 14, 0, Math.PI * 2);
    ctx.fillStyle = GOLD;
    ctx.fill();
    write(ctx, String(i + 1), 71, y + 29.5, 17, { align: 'center', color: INK, weight: 900 });
    write(ctx, head, 96, y + 20, 16.5, { weight: 800 });
    write(ctx, more, 96, y + 38, 13.5, { color: '#d9d0f0' });
  });
  for (let i = 0; i < 7; i++) lantern(ctx, 60 + i * 33, 424, 26, i < 1 + (Math.floor(time * 1.5) % 7));
  write(ctx, 'No time limit', 476, 421, 14.5, { align: 'right', color: GOLD, weight: 800 });
  write(ctx, 'day and night come and go', 476, 438, 12.5, { align: 'right', color: '#d9d0f0' });
  KEYS.forEach(([key, what], i) => {
    const [x, y] = [46 + (i % 2) * 222, 454 + Math.floor(i / 2) * 27];
    keyCap(ctx, x, y, key, 22, 86, true);
    write(ctx, what, x + 96, y + 16.5, 14.5, { color: '#f1ecff' });
  });
  button(ctx, 46, 594, 430, 'Begin: press Enter or click', time);
  if (best > 0) write(ctx, `Fastest voyage: all lit in ${clock(best)}`, 46, 684, 15, { color: '#cfc8e6' });
}

/** The title's graphics buttons, in the corner across from its words: a box for each setting. */
function qualityBoxes(view) {
  const [w, h, gap] = [74, 30, 6];
  const x = view.w - 22 - QUALITIES.length * (w + gap) + gap;
  return QUALITIES.map((name, i) => ({ name, x: x + i * (w + gap), y: view.h - 52, w, h }));
}

function drawQuality(ctx, view, chosen) {
  const boxes = qualityBoxes(view);
  const [first, last] = [boxes[0], boxes[boxes.length - 1]];
  panel(ctx, first.x - 12, first.y - 32, last.x + last.w - first.x + 24, 74);
  write(ctx, 'Graphics', first.x, first.y - 11, 15, { color: GOLD, weight: 800 });
  const note = { auto: 'Fits itself to this computer', ultra: 'For strong graphics cards' }[chosen];
  if (note) write(ctx, note, last.x + last.w, first.y - 11, 13, { align: 'right', color: '#ffe9a8' });
  for (const { name, x, y, w, h } of boxes) {
    const on = name === chosen;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 9);
    ctx.fillStyle = on ? GOLD : 'rgba(255, 255, 255, 0.12)';
    ctx.fill();
    write(ctx, name[0].toUpperCase() + name.slice(1), x + w / 2, y + 20, 14, { align: 'center', color: on ? INK : '#f1ecff', weight: 800 });
  }
}

const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

function card(ctx, view, w, h) {
  ctx.fillStyle = 'rgba(14, 12, 30, 0.5)';
  ctx.fillRect(0, 0, view.w, view.h);
  const x = (view.w - w) / 2;
  const y = (view.h - h) / 2;
  panel(ctx, x, y, w, h, { fill: 'rgba(28, 22, 46, 0.94)', radius: 22 });
  return { x, y, mid: view.w / 2 };
}

function drawPaused(ctx, view) {
  const { y, mid } = card(ctx, view, 420, 170);
  title(ctx, 'Paused', mid, y + 78, 46, 'center');
  write(ctx, 'Enter or Esc to go on   ·   N sound   ·   B music', mid, y + 128, 17, { align: 'center' });
}

function drawEnding(ctx, view, game) {
  const { beacons, wonAt, firstNight } = game.quests;
  const more = firstNight ? 58 : 0;
  const { x, y, mid } = card(ctx, view, 600, 330 + more);
  title(ctx, 'The Isles Are Lit!', mid, y + 82, 48, 'center');
  beacons.forEach((b, i) => lantern(ctx, mid - 180 + i * 60, y + 130, 46, b.lit));
  write(ctx, `All 7 beacons lit on Day ${timeOfDay(wonAt).day}, in ${clock(wonAt)}`, mid, y + 190, 20, { align: 'center' });
  if (firstNight) {
    panel(ctx, mid - 210, y + 206, 420, 48, { fill: 'rgba(255, 207, 74, 0.16)', edge: GOLD });
    write(ctx, `First Night bonus: +${FIRST_NIGHT_COINS} coins`, mid, y + 226, 16, { align: 'center', color: GOLD, weight: 800 });
    write(ctx, 'Dawnkeeper: all lit before the first night', mid, y + 245, 14, { align: 'center', color: '#ffe9a8' });
  }
  write(ctx, `${game.player.bag.coins} coins in the bag`, mid, y + 218 + more, 17, { align: 'center', color: '#ffe9a8' });
  button(ctx, x + 150, y + 244 + more, 300, 'Enter: new voyage', game.time);
  write(ctx, 'Esc: keep exploring', mid, y + 319 + more, 14, { align: 'center', color: '#cfc8e6' });
}

Object.assign(Isles, { drawTitle, drawQuality, qualityBoxes, drawPaused, drawEnding });
})();
