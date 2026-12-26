// The screens around play: the title, the pause card and the ending's four parts. All sit over the live world.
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
const KEYS = [['WASD', 'Walk and sail'], ['Mouse', 'Look around'], ['E', 'Talk or use'], ['M', 'Map'], ['Click', 'Swing sword'], ['Right-click', 'Parry the glint'], ['Space', 'Dodge roll'], ['R', 'Flare lantern'], ['Q', 'Eat bread'], ['N / B', 'Sound / music']];

/** The title's two buttons once there is a voyage to go on with. */
const titleButtons = () => [{ name: 'continue', x: 46, y: 594, w: 262, h: 54 }, { name: 'new', x: 320, y: 594, w: 156, h: 54 }];

/** `saved` says in a few words what the saved voyage is, or is null when there is none. */
function drawTitle(ctx, view, time, best, saved = null, hero = Isles.DEFAULT_HERO) {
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
  KEYS.forEach(([key, usual], i) => {
    const what = key === 'Click' && Isles.ROLES[hero.role].bow ? 'Shoot, or aim' : key === 'Click' && hero.role === 'assassin' ? 'Strike' : usual;
    const [x, y] = [46 + (i % 2) * 222, 454 + Math.floor(i / 2) * 27];
    keyCap(ctx, x, y, key, 22, 86, true);
    write(ctx, what, x + 96, y + 16.5, 14.5, { color: '#f1ecff' });
  });
  if (saved) {
    const [on, fresh] = titleButtons();
    button(ctx, on.x, on.y, on.w, 'Continue: Enter', time);
    panel(ctx, fresh.x, fresh.y, fresh.w, fresh.h, { fill: 'rgba(255, 255, 255, 0.1)', edge: GOLD, radius: 27 });
    write(ctx, 'New voyage: 2', fresh.x + fresh.w / 2, fresh.y + 34, 17, { align: 'center', color: '#ffe9a8', weight: 800 });
    write(ctx, `Saved: ${saved}`, 46, 672, 14.5, { color: '#ffe9a8' });
  } else button(ctx, 46, 594, 430, 'Begin: press Enter or click', time);
  if (best > 0) write(ctx, `Fastest voyage: all lit in ${clock(best)}`, 46, saved ? 694 : 684, saved ? 13.5 : 15, { color: '#cfc8e6' });
}

/** The title's cards to choose a hero by, down the right side: a box for each calling and for man or woman, `pick` being what it chooses. */
const HERO_W = 256;
function heroBoxes(view) {
  const x = view.w - HERO_W - 22;
  const roles = Object.keys(Isles.ROLES).map((role, i) => ({ pick: { role }, x: x + 10, y: 62 + i * 126, w: HERO_W - 20, h: 118 }));
  const wide = (HERO_W - 26) / 2;
  const sexes = Object.keys(Isles.SEXES).map((sex, i) => ({ pick: { sex }, x: x + 10 + i * (wide + 6), y: 442, w: wide, h: 32 }));
  return [...roles, ...sexes];
}

function drawHeroes(ctx, view, chosen, saved) {
  const boxes = heroBoxes(view);
  const x = view.w - HERO_W - 22;
  panel(ctx, x, 22, HERO_W, 484);
  write(ctx, 'Choose your hero', x + 14, 48, 18, { color: GOLD, weight: 800 });
  for (const { pick, x: bx, y, w, h } of boxes) {
    const on = pick.role ? pick.role === chosen.role : pick.sex === chosen.sex;
    ctx.beginPath();
    ctx.roundRect(bx, y, w, h, 11);
    ctx.fillStyle = on ? (pick.role ? 'rgba(255, 207, 74, 0.2)' : GOLD) : 'rgba(255, 255, 255, 0.07)';
    ctx.fill();
    ctx.strokeStyle = on ? GOLD : 'rgba(255, 220, 140, 0.25)';
    ctx.lineWidth = on ? 3 : 1.5;
    ctx.stroke();
    if (!pick.role) {
      write(ctx, Isles.SEXES[pick.sex], bx + w / 2, y + 21.5, 15, { align: 'center', color: on ? INK : '#f1ecff', weight: 800 });
      continue;
    }
    const role = Isles.ROLES[pick.role];
    crest(ctx, pick.role, bx + 27, y + 30, on);
    write(ctx, role.name, bx + 54, y + 27, 18, { color: on ? '#ffe9a8' : '#ffffff', weight: 800 });
    write(ctx, role.line, bx + 54, y + 45, 11.5, { color: '#d9d0f0' });
    role.traits.forEach((trait, i) => write(ctx, `•  ${trait}`, bx + 14, y + 72 + i * 20, 12.5, { color: '#f1ecff' }));
  }
  write(ctx, saved ? 'For a new voyage  ·  Arrow keys' : 'Click, or use the arrow keys', x + HERO_W / 2, 494, 12.5, { align: 'center', color: '#cfc8e6' });
}

/** A calling's sign: a sword, two daggers or a bow. */
function crest(ctx, role, x, y, on) {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.arc(0, 0, 18, 0, Math.PI * 2);
  ctx.fillStyle = on ? GOLD : '#4a4168';
  ctx.fill();
  ctx.strokeStyle = ctx.fillStyle = on ? INK : '#e6dff7';
  ctx.lineCap = 'round';
  ctx.lineWidth = 2.6;
  const line = (...points) => {
    ctx.beginPath();
    for (const p of points) ctx.lineTo(...p);
    ctx.stroke();
  };
  const blade = (long) => {
    line([0, 9], [0, 9 - long]);
    line([-4, 4], [4, 4]);
  };
  if (role === 'voyager') {
    ctx.rotate(Math.PI / 4);
    blade(20);
  } else if (role === 'assassin') {
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.rotate(side * 0.72);
      blade(17);
      ctx.restore();
    }
  } else {
    ctx.beginPath();
    ctx.arc(-5, 0, 12, -1.1, 1.1);
    ctx.stroke();
    ctx.lineWidth = 1.4;
    line([0.4, -10.7], [-6, 0], [0.4, 10.7]);
    ctx.lineWidth = 2.2;
    line([-6, 0], [12, 0]);
    line([8, -3.5], [12, 0], [8, 3.5]);
  }
  ctx.restore();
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
  const { y, mid } = card(ctx, view, 440, 196);
  title(ctx, 'Paused', mid, y + 78, 46, 'center');
  write(ctx, 'Click or Enter to go on   ·   N sound   ·   B music', mid, y + 126, 17, { align: 'center' });
  write(ctx, 'Your voyage is saved as you play', mid, y + 162, 14.5, { align: 'center', color: '#cfc8e6' });
}

/** The ending (ending.js): the film with its words, the naming, the voyage in numbers and the credits. */
function drawEnding(ctx, view, game, ending, record) {
  ({ film: drawFilm, ceremony: drawCeremony, stats: drawStats, credits: drawCredits })[ending.stage](ctx, view, game, ending, record);
}

/** Dark bands above and below, as in a cinema; `k` runs from 0 (none) to 1. */
function bands(ctx, view, k) {
  ctx.fillStyle = '#0c0916';
  ctx.fillRect(0, 0, view.w, 74 * k);
  ctx.fillRect(0, view.h - 74 * k, view.w, 74 * k);
}
const fadeOf = (k) => Math.max(0, Math.min(1, k));
const hint = (ctx, view, text) => write(ctx, text, view.w - 28, view.h - 28, 14, { align: 'right', color: '#a59dc0' });

function drawFilm(ctx, view, game, ending) {
  const { pass, k, text } = Isles.passAt(ending.at);
  const at = k * pass.lasts;
  bands(ctx, view, fadeOf(ending.at * 1.2));
  ctx.globalAlpha = Math.min(fadeOf((at - 0.4) * 1.6), fadeOf((pass.lasts - at) * 2));
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(20, 14, 34, 0.85)';
  ctx.lineWidth = 6;
  ctx.font = `700 25px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.strokeText(text, view.w / 2, view.h - 104);
  write(ctx, text, view.w / 2, view.h - 104, 25, { align: 'center', color: '#fff3d0' });
  ctx.globalAlpha = 1;
  // One pass gives way to the next through the dark.
  const dark = Math.max(ending.at < 0.5 ? 1 - ending.at * 2 : 0, 1 - at * 2.5, 1 - (pass.lasts - at) * 2.5);
  if (dark > 0) {
    ctx.fillStyle = `rgba(12, 9, 22, ${fadeOf(dark)})`;
    ctx.fillRect(0, 0, view.w, view.h);
  }
  hint(ctx, view, 'Enter: skip');
}

/** The Dawnkeeper's badge: a rising sun over the sea, seven flames round it, in a ring of laurel. */
function badge(ctx, x, y, r, turn) {
  ctx.save();
  ctx.translate(x, y);
  const glow = ctx.createRadialGradient(0, 0, r * 0.4, 0, 0, r * 2.1);
  glow.addColorStop(0, 'rgba(255, 214, 110, 0.75)');
  glow.addColorStop(1, 'rgba(255, 190, 80, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(-r * 2.1, -r * 2.1, r * 4.2, r * 4.2);
  for (const side of [-1, 1]) for (let i = 0; i < 9; i++) {
    const a = Math.PI / 2 + side * (0.25 + i * 0.29);
    ctx.save();
    ctx.translate(Math.cos(a) * r * 1.16, Math.sin(a) * r * 1.16);
    ctx.rotate(a + side * 0.5);
    ctx.fillStyle = i % 2 ? '#8fc46a' : '#6fa851';
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.085, r * 0.21, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = '#2b2145';
  ctx.fill();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = r * 0.09;
  ctx.stroke();
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.94, 0, Math.PI * 2);
  ctx.clip();
  const sky = ctx.createLinearGradient(0, -r, 0, r * 0.3);
  sky.addColorStop(0, '#39417f');
  sky.addColorStop(1, '#ff9d6b');
  ctx.fillStyle = sky;
  ctx.fillRect(-r, -r, r * 2, r * 1.32);
  ctx.fillStyle = '#ffe08a';
  for (let i = 0; i < 9; i++) {
    const a = Math.PI + (i * Math.PI) / 8 + Math.sin(turn * 0.8) * 0.05;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a - 0.07) * r * 0.44, r * 0.3 + Math.sin(a - 0.07) * r * 0.44);
    ctx.lineTo(Math.cos(a) * r * 0.74, r * 0.3 + Math.sin(a) * r * 0.74);
    ctx.lineTo(Math.cos(a + 0.07) * r * 0.44, r * 0.3 + Math.sin(a + 0.07) * r * 0.44);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(0, r * 0.3, r * 0.38, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#2f7fa8';
  ctx.fillRect(-r, r * 0.3, r * 2, r);
  ctx.fillStyle = 'rgba(255, 224, 138, 0.7)';
  for (let i = 0; i < 3; i++) ctx.fillRect(-r * (0.34 - i * 0.09), r * (0.38 + i * 0.13), r * (0.68 - i * 0.18), r * 0.045);
  ctx.restore();
  ctx.restore();
}

function drawCeremony(ctx, view, game, ending) {
  const { beacons, firstNight } = game.quests;
  const t = ending.at;
  bands(ctx, view, 1);
  if (t < 0.7) {
    ctx.fillStyle = `rgba(12, 9, 22, ${1 - t / 0.7})`;
    ctx.fillRect(0, 0, view.w, view.h);
  }
  // At the left, so that the hero and the villagers stay in view.
  const [mid, top] = [Math.max(262, view.w * 0.225), 96];
  const tall = firstNight ? 520 : 470;
  ctx.globalAlpha = fadeOf((t - 0.8) * 1.4);
  panel(ctx, mid - 238, top, 476, tall, { fill: 'rgba(28, 22, 46, 0.86)', edge: GOLD, radius: 22 });
  badge(ctx, mid, top + 118, 68, t);
  write(ctx, 'The villagers of the Lantern Isles name you', mid, top + 236, 17, { align: 'center', color: '#e6dff7' });
  title(ctx, 'Dawnkeeper', mid, top + 298, 62, 'center');
  beacons.forEach((b, i) => {
    const on = t > 1.4 + i * 0.28;
    lantern(ctx, mid - 159 + i * 53, top + 346, 40, on);
  });
  write(ctx, `All 7 beacons lit on Day ${timeOfDay(game.quests.wonAt).day}, in ${clock(game.quests.wonAt)}`, mid, top + 398, 17, { align: 'center' });
  write(ctx, 'The Storm Herald is beaten, and the dawn is kept', mid, top + 426, 15.5, { align: 'center', color: '#ffe9a8' });
  if (firstNight) {
    panel(ctx, mid - 186, top + 450, 372, 48, { fill: 'rgba(255, 207, 74, 0.16)', edge: GOLD });
    write(ctx, `First Night bonus: +${FIRST_NIGHT_COINS} coins`, mid, top + 470, 16, { align: 'center', color: GOLD, weight: 800 });
    write(ctx, 'all lit before the first night fell', mid, top + 489, 13.5, { align: 'center', color: '#ffe9a8' });
  }
  ctx.globalAlpha = 1;
  hint(ctx, view, 'Enter: go on');
}

function drawStats(ctx, view, game, ending, { best = 0, newBest = false } = {}) {
  const { x, y, mid } = card(ctx, view, 660, 500);
  badge(ctx, x + 84, y + 76, 34, ending.at);
  title(ctx, 'Your Voyage', mid + 20, y + 92, 48, 'center');
  Isles.tallyOf(game).forEach(([label, value], i) => {
    const [bx, by] = [x + 36 + (i % 2) * 300, y + 136 + Math.floor(i / 2) * 66];
    ctx.globalAlpha = fadeOf((ending.at - 0.15 * i) * 4);
    panel(ctx, bx, by, 288, 56, { fill: 'rgba(255, 255, 255, 0.07)', edge: 'rgba(255, 220, 140, 0.3)', radius: 12 });
    write(ctx, label, bx + 18, by + 35, 17, { color: '#d9d0f0' });
    write(ctx, value, bx + 270, by + 37, 24, { align: 'right', color: GOLD, weight: 900 });
  });
  ctx.globalAlpha = 1;
  if (newBest) write(ctx, 'Your fastest voyage yet!', mid, y + 420, 16, { align: 'center', color: '#b6f59a', weight: 800 });
  else if (best > 0) write(ctx, `Fastest voyage: ${clock(best)}`, mid, y + 420, 15, { align: 'center', color: '#cfc8e6' });
  button(ctx, x + 60, y + 430, 250, 'Enter: credits', game.time);
  write(ctx, 'Esc: keep exploring', x + 480, y + 465, 17, { align: 'center', color: '#ffe9a8' });
}

const CREDITS = [
  ['Lantern Isles', ''], ['', ''],
  ['The hero', 'You'], ['Wren the Fisher', 'who strings lanterns'], ['Tilda the Grower', 'who feeds the isles'], ['Bram the Lamplighter', 'who never let a lamp go out'],
  ['Old Fen', 'who remembers'], ['Marlow, Suli and Ondra', 'hull, glass and iron'], ['Keeper, Merchant, Pilgrim', 'who believed'], ['The Storm Herald', 'as itself'], ['', ''],
  ['World, music and sound', 'all made in code'], ['3D drawing', 'three.js'], ['Built by', 'Claude Code, for make.fun'], ['', ''],
  ['Thank you for playing', ''],
];
function drawCredits(ctx, view, game, ending) {
  const { x, y, mid } = card(ctx, view, 660, 560);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y + 20, 660, 430);
  ctx.clip();
  // They roll up, and stop with the thanks in the middle.
  const stop = CREDITS.length * 40 - 210;
  const rise = Math.min(stop, ending.at * 42);
  CREDITS.forEach(([what, who], i) => {
    const at = y + 130 + i * 40 - rise;
    if (at < y || at > y + 480) return;
    ctx.globalAlpha = Math.min(fadeOf((at - y - 20) / 50), fadeOf((y + 450 - at) / 50));
    if (!who) title(ctx, what, mid, at, i === 0 ? 50 : 34, 'center');
    else {
      write(ctx, what, mid - 12, at, 17, { align: 'right', color: '#ffe9a8', weight: 800 });
      write(ctx, who, mid + 12, at, 17, { color: '#f1ecff' });
    }
  });
  ctx.restore();
  button(ctx, x + 60, y + 480, 250, 'Enter: new voyage', game.time);
  write(ctx, 'Esc: keep exploring', x + 480, y + 515, 17, { align: 'center', color: '#ffe9a8' });
}

/** What the ending says, for those who hear it. */
function endingWords(game, ending) {
  if (ending.stage === 'film') return Isles.passAt(ending.at).text;
  if (ending.stage === 'ceremony') return 'The villagers of the Lantern Isles name you Dawnkeeper. Press Enter to go on';
  if (ending.stage === 'stats') return `Your voyage. ${Isles.tallyOf(game).map((pair) => pair.join(': ')).join('. ')}. Enter: credits. Escape: keep exploring`;
  return 'Thank you for playing Lantern Isles. Enter: new voyage. Escape: keep exploring';
}

Object.assign(Isles, { drawTitle, titleButtons, heroBoxes, drawHeroes, drawQuality, qualityBoxes, drawPaused, drawEnding, endingWords });
})();
