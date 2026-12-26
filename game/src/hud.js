// The screen's fixed furniture during play: the task, the clock, health, the bag, key hints, the
// latest message, and an arrow to a target that is out of view.
(() => {
const Isles = (globalThis.Isles ??= {});
const { comingUp, CYCLE, hourOfDay, litCount, MAX_STAMINA, PHASES, questLines, roleOf, timeOfDay } = Isles;
const { FONT, GOLD, heart, INK, keyCap, lantern, panel, pill, write } = Isles;

const TAU = Math.PI * 2;

function drawHud(ctx, game, view, project, yaw) {
  drawDark(ctx, game, view);
  if (view.sight) drawSight(ctx, game, view);
  drawTask(ctx, game);
  drawTimeOfDay(ctx, game, view);
  drawLantern(ctx, game, view);
  if (game.herald) drawHerald(ctx, game, view);
  if (game.fishing) drawFishing(ctx, game, view);
  drawHealth(ctx, game, view);
  drawBag(ctx, game, view);
  drawKeys(ctx, game, view);
  drawToast(ctx, game, view);
  drawDialog(ctx, game, view);
  if (game.route && !game.player.aiming) drawPointer(ctx, game, view, project, yaw);
}

/** How tall the task panel is: it grows by a line for each side quest under way. */
const TASK_W = 270;
const MOST_LINES = 5; // more would run into the talk box; the map marks them all
/** The side quests the panel has room for, those with a reward waiting first, and a word on the rest. */
function shownQuests(game) {
  const all = questLines(game);
  if (all.length <= MOST_LINES) return all;
  const first = [...all.filter((l) => l.done), ...all.filter((l) => !l.done)];
  return [...first.slice(0, MOST_LINES - 1), { text: `and ${all.length - MOST_LINES + 1} more: see the map (M)`, done: false }];
}
function taskHeight(game) {
  const quests = shownQuests(game).length;
  return 140 + (quests > 0 ? 12 + quests * 20 : 0);
}

function drawTask(ctx, game) {
  const { quests, target, route, player } = game;
  const lit = litCount(quests);
  const right = 16 + TASK_W - 14;
  panel(ctx, 16, 14, TASK_W, taskHeight(game));
  write(ctx, 'LIGHT THE 7 BEACONS', 30, 37, 15.5, { color: GOLD, weight: 800 });
  write(ctx, `${lit}/7`, right, 37, 15.5, { align: 'right', weight: 800 });
  quests.beacons.forEach((b, i) => lantern(ctx, 41 + i * 36.5, 60, 23, b.lit));
  const wide = TASK_W - 28;
  if (target) {
    writeIn(ctx, `Next: ${target.name}`, 30, 95, 15, wide - 62);
    if (route) write(ctx, `${Math.max(10, Math.round(route.length / 100) * 10)} m`, right, 95, 14.5, { align: 'right', color: GOLD });
    // What the beacon still wants, and how to go about it.
    tick(ctx, 37, 112, target.ready);
    writeIn(ctx, target.need, 51, 117, 14, wide - 21, { color: target.ready ? '#b6f59a' : '#ffb98a', weight: 800 });
    const way = player.aboard ? 'Sail the golden trail' : route?.legs.length > 1 ? 'Walk to your boat' : target.hint;
    writeIn(ctx, way, 30, 139, 13.5, wide, { color: '#cfc8e6' });
  } else write(ctx, 'All lit! Explore as you like.', 30, 97, 14);
  const lines = shownQuests(game);
  if (lines.length === 0) return;
  ctx.fillStyle = 'rgba(255, 220, 140, 0.3)';
  ctx.fillRect(30, 149, wide, 1.5);
  lines.forEach(({ text, done }, i) => {
    tick(ctx, 37, 164 + i * 20, done);
    writeIn(ctx, text, 51, 169 + i * 20, 13.5, wide - 21, { color: done ? '#b6f59a' : '#f1ecff' });
  });
}

/** Writes a line no wider than `most`, in smaller letters when it must. */
function writeIn(ctx, text, x, y, size, most, options = {}) {
  ctx.font = `${options.weight ?? 700} ${size}px ${FONT}`;
  write(ctx, text, x, y, Math.min(size, (size * most) / ctx.measureText(text).width), options);
}

/** A small box, ticked when the thing is had. */
function tick(ctx, x, y, done) {
  ctx.beginPath();
  ctx.roundRect(x - 6.5, y - 6.5, 13, 13, 4);
  ctx.fillStyle = done ? '#5fce6b' : 'rgba(255, 255, 255, 0.08)';
  ctx.fill();
  ctx.strokeStyle = done ? '#d8ffd0' : '#ffb98a';
  ctx.lineWidth = 2;
  ctx.stroke();
  if (!done) return;
  ctx.beginPath();
  ctx.moveTo(x - 3.5, y);
  ctx.lineTo(x - 1, y + 3);
  ctx.lineTo(x + 4, y - 3);
  ctx.stroke();
}

// ---- the talk box, at the left so that both speakers stay in view
const TALK_W = 380;
const TALK_FONT = 15.5;

/** Breaks a text into lines `most` characters long. */
function wrap(text, most) {
  const lines = [''];
  for (const word of text.split(' ')) {
    if (`${lines[lines.length - 1]} ${word}`.length > most) lines.push(word);
    else lines[lines.length - 1] = `${lines[lines.length - 1]} ${word}`.trim();
  }
  return lines;
}

/** Where the talk box lies, with a box for each option, or null when nobody talks. */
function dialogBox(game, view) {
  const { dialog } = game;
  if (!dialog) return null;
  const lines = wrap(dialog.text, 40);
  const h = 46 + lines.length * 20 + dialog.options.length * 32 + 30;
  const [x, y] = [16, view.h - 84 - h];
  const from = y + 46 + lines.length * 20;
  return { x, y, w: TALK_W, h, lines, options: dialog.options.map((o, i) => ({ x: x + 12, y: from + i * 32, w: TALK_W - 24, h: 28 })) };
}

function drawDialog(ctx, game, view) {
  const box = dialogBox(game, view);
  if (!box) return;
  const { x, y, w, h, lines, options } = box;
  panel(ctx, x, y, w, h, { fill: 'rgba(28, 22, 46, 0.94)', edge: GOLD });
  write(ctx, game.dialog.who, x + 18, y + 27, 17.5, { color: GOLD, weight: 800 });
  lines.forEach((line, i) => writeIn(ctx, line, x + 18, y + 51 + i * 20, TALK_FONT, w - 34, { color: '#ffffff' }));
  options.forEach((o, i) => {
    ctx.beginPath();
    ctx.roundRect(o.x, o.y, o.w, o.h, 9);
    ctx.fillStyle = i === 0 ? 'rgba(255, 207, 74, 0.28)' : 'rgba(255, 255, 255, 0.08)';
    ctx.fill();
    keyCap(ctx, o.x + 5, o.y + 3, i === 0 ? 'E' : String(i + 1), 22, 28, true);
    writeIn(ctx, game.dialog.options[i].label, o.x + 42, o.y + 19.5, 14.5, o.w - 52, { color: i === 0 ? '#ffe9a8' : '#f1ecff' });
  });
  write(ctx, 'Press the key or click · walk away to leave', x + 18, y + h - 11, 12.5, { color: '#cfc8e6' });
}

/** Where the middle column of panels lies. */
const middleOf = (view, w) => (view.w - w) / 2;
const CLOCK = { w: 278, h: 62 };

const LIGHT_STATES = {
  day: ['Daylight', '#ffe9a8', '#ffd75e'], safe: ['Safe in the beacon light', '#b6f59a', '#8fe07a'],
  lantern: ['Your lantern holds the dark', '#ffd98a', '#ffb52e'], low: ['Guttering! Find light', '#ff9a8a', '#ff5563'],
};
/** The Great Lantern: how full it is, how far it reaches, and whether the dark is near. */
function drawLantern(ctx, game, view) {
  const { light, player, time } = game;
  const { w } = CLOCK;
  const [x, y] = [middleOf(view, w), 14 + CLOCK.h + 5];
  const [text, ink, fill] = light.state === 'safe' && Math.hypot(player.x - Isles.VILLAGE.x, player.y - Isles.VILLAGE.y) < Isles.VILLAGE.r ? ['Safe in the lamplight', '#b6f59a', '#8fe07a'] : LIGHT_STATES[light.state];
  const alarm = light.state === 'low' && Math.sin(time * 9) > 0;
  panel(ctx, x, y, w, 44, { edge: alarm ? '#ff6a5a' : light.state === 'lantern' ? '#ffb52e' : undefined });
  lantern(ctx, x + 23, y + 24, 25 * (0.8 + 0.2 * (light.charge / 100)), light.charge > 4);
  writeIn(ctx, text, x + 44, y + 18, 13.5, w - 56, { color: ink, weight: 800 });
  const bar = w - 104;
  ctx.beginPath();
  ctx.roundRect(x + 44, y + 25, bar, 11, 5.5);
  ctx.fillStyle = '#3b3558';
  ctx.fill();
  if (light.charge > 3) {
    ctx.beginPath();
    ctx.roundRect(x + 44, y + 25, Math.max(11, (bar * light.charge) / 100), 11, 5.5);
    ctx.fillStyle = fill;
    ctx.fill();
  }
  const cost = player.bag.lens > 0 ? Isles.FLARE.lensCost : Isles.FLARE.cost;
  ctx.fillStyle = 'rgba(28, 22, 46, 0.75)';
  for (let at = cost; at < 100; at += cost) ctx.fillRect(x + 44 + (bar * at) / 100 - 1, y + 25, 2, 11);
  write(ctx, `${Math.round(light.radius / 10)} m`, x + w - 12, y + 35, 13.5, { align: 'right', weight: 800, color: '#ffe9a8' });
  if (light.dark > 0.5 && !game.fishing) {
    keyCap(ctx, x + w + 8, y + 10, 'R', 24, 28, light.charge >= cost || player.bag.oil > 0);
    write(ctx, light.charge >= cost ? 'Flare' : player.bag.oil > 0 ? 'Burn oil' : 'Too low', x + w + 42, y + 28, 14.5, { color: light.charge >= cost ? '#ffe9a8' : '#ff9a8a', weight: 800 });
  }
}

let shadow = null;
/** The dark closes in from the edges of the picture as the lantern burns down. */
function drawDark(ctx, game, view) {
  const { light } = game;
  if (light.dark < 0.5 || light.state === 'safe') return;
  const much = 0.25 + 0.6 * (1 - light.charge / 100);
  if (!shadow || shadow.w !== view.w || shadow.h !== view.h) {
    const g = ctx.createRadialGradient(view.w / 2, view.h * 0.56, view.h * 0.42, view.w / 2, view.h * 0.56, view.w * 0.62);
    g.addColorStop(0, 'rgba(14, 6, 34, 0)');
    g.addColorStop(1, 'rgba(14, 6, 34, 0.92)');
    shadow = { g, w: view.w, h: view.h };
  }
  ctx.globalAlpha = much;
  ctx.fillStyle = shadow.g;
  ctx.fillRect(0, 0, view.w, view.h);
  ctx.globalAlpha = 1;
}

/** The Storm Herald's strength in three parts, and what to do about it now. */
function drawHerald(ctx, game, view) {
  const h = game.herald;
  const { HERALD } = Isles;
  const w = Math.min(460, view.w - 700);
  const [x, y] = [middleOf(view, w), 136];
  panel(ctx, x - 12, y, w + 24, 70, { fill: 'rgba(16, 20, 42, 0.92)', edge: h.shroud ? '#a98cff' : '#8fd0ff' });
  write(ctx, 'THE STORM HERALD', x, y + 22, 17, { color: '#cfe6ff', weight: 900 });
  write(ctx, `Phase ${h.phase} of 3`, x + w, y + 22, 14, { align: 'right', color: '#9fb6da', weight: 800 });
  ctx.beginPath();
  ctx.roundRect(x, y + 30, w, 14, 7);
  ctx.fillStyle = '#26304e';
  ctx.fill();
  if (h.health > 0) {
    ctx.beginPath();
    ctx.roundRect(x, y + 30, Math.max(14, (w * h.health) / HERALD.health), 14, 7);
    ctx.fillStyle = h.shroud ? '#7f62d8' : h.hurtFor > 0.15 ? '#ffffff' : '#6fc2ff';
    ctx.fill();
  }
  ctx.fillStyle = '#10142a';
  for (const k of [1 / 3, 2 / 3]) ctx.fillRect(x + w * k - 1.5, y + 30, 3, 14);
  const bolts = h.bolts.some((b) => !b.fallen);
  const [text, color] = h.shroud ? ['Shrouded in the dark: flare your lantern close by (R)', '#d3bfff'] : h.state === 'dazed' ? ['Reeling: strike now!', '#9ff08a'] : h.state === 'windup' ? ['Staff sweep: parry on the glint, or roll', '#ffd98a'] : bolts ? ['Lightning! Get out of the rings', '#ffb98a'] : ['Close in and strike', '#cfe6ff'];
  writeIn(ctx, text, x, y + 62, 14.5, w, { color, weight: 800 });
}

/** Fishing: what the line is doing, and the marker to stop inside the green. */
function drawFishing(ctx, game, view) {
  const f = game.fishing;
  const w = 430;
  const [x, y] = [view.w - w - 16, 14 + Isles.MINI.h + 12]; // under the map, clear of the hero and the float
  const fish = Isles.FISH[f.fish];
  panel(ctx, x, y, w, 138, { fill: 'rgba(20, 38, 62, 0.94)', edge: f.state === 'bite' ? GOLD : '#8fd6e6' });
  write(ctx, f.spot.name, x + 18, y + 27, 17, { color: '#bfeef6', weight: 800 });
  if (f.state !== 'reel') {
    const bite = f.state === 'bite';
    write(ctx, bite ? 'A BITE!' : 'Waiting for a bite...', x + w / 2, y + 74, bite ? 34 : 21, { align: 'center', color: bite ? GOLD : '#ffffff', weight: 900 });
    keyCap(ctx, x + w / 2 - 78, y + 96, 'E', 24, 28, bite);
    write(ctx, bite ? 'Hook it now!' : 'when the float dips', x + w / 2 - 42, y + 113, 15.5, { color: '#e6f6fa' });
    return;
  }
  write(ctx, fish.name, x + w - 18, y + 27, 17, { align: 'right', color: fish.color, weight: 800 });
  const [bx, by, bw] = [x + 70, y + 46, w - 88];
  drawFish(ctx, x + 38, y + 62, 1.25, fish);
  ctx.beginPath();
  ctx.roundRect(bx, by, bw, 30, 10);
  ctx.fillStyle = '#12243c';
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(bx + bw * f.zone, by + 3, bw * fish.zone, 24, 8);
  ctx.fillStyle = '#5fce6b';
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.roundRect(bx + bw * f.mark - 3.5, by - 5, 7, 40, 3.5);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.stroke();
  keyCap(ctx, x + 18, y + 98, 'E', 24, 28, true);
  write(ctx, 'Reel in the green!', x + 54, y + 115, 15.5, { color: '#e6f6fa' });
  for (let i = 0; i < fish.pulls; i++) {
    ctx.beginPath();
    ctx.arc(x + w - 112 + i * 20, y + 110, 7, 0, TAU);
    ctx.fillStyle = i < f.pulls ? '#5fce6b' : 'rgba(255, 255, 255, 0.16)';
    ctx.fill();
  }
  write(ctx, '✕'.repeat(f.misses), x + w - 16, y + 116, 17, { align: 'right', color: '#ff7a6a', weight: 900 });
}

function drawFish(ctx, x, y, s, { color, fin }) {
  ctx.fillStyle = fin;
  ctx.beginPath();
  ctx.moveTo(x - 9 * s, y);
  ctx.lineTo(x - 18 * s, y - 8 * s);
  ctx.lineTo(x - 18 * s, y + 8 * s);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(x, y - 6 * s, 6 * s, 5 * s, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, 13 * s, 7.5 * s, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(x + 7 * s, y - 1.5 * s, 1.7 * s, 0, TAU);
  ctx.fill();
}

const STRIP = { Day: '#ffd75e', Dusk: '#ff9b57', Night: '#6f7fd6', Dawn: '#ffb9a0' };
/** The clock: the hour, what it is called, the day, how long until night or dawn, and where in the whole round of the day one stands. */
function drawTimeOfDay(ctx, game, view) {
  const { clock } = game.quests;
  const { phase, day, second } = timeOfDay(clock);
  const sky = { clear: '', rain: 'Rain', fog: 'Fog', storm: 'Storm' }[game.weather.kind];
  const { w, h } = CLOCK;
  const [x, y] = [middleOf(view, w), 14];
  panel(ctx, x, y, w, h);
  skyIcon(ctx, x + 23, y + 27, phase);
  write(ctx, hourOfDay(clock).text, x + 44, y + 27, 21, { weight: 900 });
  write(ctx, `Day ${day}`, x + w - 14, y + 25, 14, { align: 'right', color: '#cfc8e6' });
  const next = comingUp(clock);
  const soon = next.name === 'Night' && next.left < 60;
  write(ctx, next.text, x + 44, y + 45, 13.5, { color: soon ? '#ffb98a' : '#ffe9a8', weight: 800 });
  write(ctx, sky ? `${phase} · ${sky}` : phase, x + w - 14, y + 45, 13.5, { align: 'right', color: sky === 'Storm' ? '#a9d4ff' : '#ffffff', weight: 800 });
  // The round of the day, from morning to morning, each part in its own colour.
  const [from, wide] = [x + 14, w - 28];
  for (const { name, from: at, lasts } of PHASES) {
    ctx.globalAlpha = name === phase ? 1 : 0.45;
    ctx.fillStyle = STRIP[name];
    ctx.fillRect(from + (wide * at) / CYCLE, y + 52, (wide * lasts) / CYCLE - 1.5, 4);
  }
  ctx.globalAlpha = 1;
  ctx.beginPath();
  ctx.roundRect(from + (wide * second) / CYCLE - 2.5, y + 49, 5, 10, 2.5);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

/** A whole sun by day, half a sun on the sea at dusk and dawn, and a crescent moon by night. */
function skyIcon(ctx, x, y, phase) {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  if (phase === 'Night') {
    ctx.fillStyle = '#cfdcff';
    ctx.arc(0, 0, 10, 0.35, 4.36);
    ctx.arc(4.6, -3.4, 8, 3.6, 1.15, true);
    ctx.fill();
  } else {
    const low = phase !== 'Day';
    const color = { Day: '#ffd75e', Dusk: '#ff9b57', Dawn: '#ffb9a0' }[phase];
    const foot = low ? 5 : 0;
    ctx.fillStyle = ctx.strokeStyle = color;
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.arc(0, foot, 6.2, low ? Math.PI : 0, TAU);
    ctx.fill();
    ctx.beginPath();
    for (let i = 0; i < (low ? 5 : 8); i++) {
      const a = Math.PI + (i * Math.PI) / 4;
      ctx.moveTo(Math.cos(a) * 9, foot + Math.sin(a) * 9);
      ctx.lineTo(Math.cos(a) * 12, foot + Math.sin(a) * 12);
    }
    if (low) {
      ctx.moveTo(-12, foot + 4);
      ctx.lineTo(12, foot + 4);
    }
    ctx.stroke();
  }
  ctx.restore();
}

function drawHealth(ctx, game, view) {
  const { health, maxHealth, hurtFor } = game.player;
  const y = view.h - 55;
  panel(ctx, 16, y - 17, 214, 58, { edge: hurtFor > 0.5 ? '#ff6a5a' : undefined });
  heart(ctx, 37, y + 24, 14, '#ff5563');
  ctx.beginPath();
  ctx.roundRect(56, y + 13, 162, 18, 9);
  ctx.fillStyle = '#4a2438';
  ctx.fill();
  if (health > 0) {
    ctx.beginPath();
    ctx.roundRect(56, y + 13, Math.max(18, (162 * health) / maxHealth), 18, 9);
    ctx.fillStyle = health < 35 ? '#ff5563' : '#5fce6b';
    ctx.fill();
  }
  drawStamina(ctx, game.player, y - 9);
  write(ctx, `${Math.ceil(health)} / ${maxHealth}`, 137, y + 26.5, 13.5, { align: 'center', weight: 800 });
}

/** Breath for the dodge roll: a bolt and a bar, with a mark at what each roll takes. */
function drawStamina(ctx, player, y) {
  const { stamina, spent } = player;
  const { roll: ROLL } = roleOf(player);
  const share = stamina / MAX_STAMINA;
  const short = stamina < ROLL.cost;
  ctx.fillStyle = short ? '#ff8d5a' : '#ffd84f';
  ctx.beginPath();
  for (const [dx, dy] of [[2.6, -1], [-5, 8], [-1, 8], [-3.4, 15], [5, 5.4], [1, 5.4]]) ctx.lineTo(37 + dx, y + dy);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(56, y + 1, 162, 13, 6.5);
  ctx.fillStyle = spent > 0 && Math.sin(spent * 40) > 0 ? '#c23a34' : '#3b3558';
  ctx.fill();
  if (share > 0.02) {
    ctx.beginPath();
    ctx.roundRect(56, y + 1, Math.max(13, 162 * share), 13, 6.5);
    ctx.fillStyle = short ? '#ff8d5a' : '#ffc93c';
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(28, 22, 46, 0.75)';
  for (let at = ROLL.cost; at < MAX_STAMINA; at += ROLL.cost) ctx.fillRect(56 + (162 * at) / MAX_STAMINA - 1, y + 1, 2, 13);
  ctx.font = `800 11px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.strokeText('Stamina', 137, y + 11.5);
  write(ctx, 'Stamina', 137, y + 11.5, 11, { align: 'center', weight: 800, color: '#ffffff' });
}

const SLOTS = [['oil', 'Oil'], ['bread', 'Bread'], ['coins', 'Coins'], ['wind', 'Wind'], ['heart', 'Ember']];
/** Shown in the bag only while they are there. */
const EXTRAS = [['key', 'Key'], ['flint', 'Flint'], ['parcel', 'Parcel'], ['boots', 'Boots'], ['blade', 'Blade'], ['shells', 'Shells'], ['fish', 'Fish'], ['wood', 'Wood'], ['glimmer', 'Glimmer'], ['cargo', 'Cargo'], ['hull', 'Hull'], ['lamp', 'Lantern'], ['lens', 'Lens'], ['shards', 'Stars'], ['chart', 'Chart']];

function drawBag(ctx, game, view) {
  const { bag } = game.player;
  const slots = [...SLOTS, ...EXTRAS.filter(([item]) => bag[item] > 0)];
  const size = Math.min(52, (view.w - 490) / slots.length - 5); // between the health and the keys
  const w = slots.length * (size + 5) + 11;
  const x = 240 + (view.w - 240 - 240 - w) / 2;
  const y = view.h - 72;
  panel(ctx, x, y, w, 58);
  slots.forEach(([item, name], i) => {
    const sx = x + 8 + i * (size + 5);
    const has = bag[item] > 0;
    ctx.beginPath();
    ctx.roundRect(sx, y + 5, size, 48, 8);
    ctx.fillStyle = has ? 'rgba(255, 233, 168, 0.17)' : 'rgba(255, 255, 255, 0.05)';
    ctx.fill();
    ctx.globalAlpha = has ? 1 : 0.35;
    ctx.save();
    ctx.translate(sx + size / 2, y + 23);
    ctx.scale(0.82, 0.82);
    drawItem(ctx, item, 0, 0);
    ctx.restore();
    write(ctx, name, sx + size / 2, y + 49, Math.min(11.5, size * 0.235), { align: 'center', color: '#e6dff7' });
    ctx.globalAlpha = 1;
    if (['oil', 'bread', 'coins', 'shells', 'fish', 'wood', 'glimmer', 'hull', 'lamp', 'shards'].includes(item)) write(ctx, String(bag[item]), sx + size - 4, y + 19, 14.5, { align: 'right', weight: 800 });
    if (item === 'bread') keyCap(ctx, sx + 2, y + 7, 'Q', 15, 15, true);
  });
}

function drawItem(ctx, item, x, y) {
  const fill = (color, draw) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    draw();
    ctx.fill();
  };
  if (item === 'oil') {
    fill('#ffb52e', () => ctx.roundRect(x - 9, y - 7, 18, 21, 4));
    fill('#ffe28d', () => ctx.roundRect(x - 6, y - 4, 4, 15, 2));
    fill('#8a5a34', () => ctx.rect(x - 5, y - 14, 10, 7));
  } else if (item === 'bread') {
    fill('#b9712f', () => ctx.ellipse(x, y + 3, 17, 11, 0, 0, TAU));
    fill('#e6a552', () => ctx.ellipse(x, y + 1, 15, 8.5, 0, 0, TAU));
    for (const dx of [-7, 0, 7]) fill('#fff0c0', () => ctx.ellipse(x + dx, y, 1.6, 5, 0.5, 0, TAU));
  } else if (item === 'coins') {
    for (const [dx, dy] of [[-5, 7], [5, 5], [0, -3]]) {
      fill('#b9781a', () => ctx.arc(x + dx, y + dy + 1, 9, 0, TAU));
      fill('#ffd84f', () => ctx.arc(x + dx, y + dy, 7.4, 0, TAU));
    }
  } else if (item === 'wind') {
    ctx.strokeStyle = '#8fe6ff';
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    for (const [dy, l] of [[-7, 9], [1, 14], [9, 7]]) {
      ctx.beginPath();
      ctx.moveTo(x - 14, y + dy);
      ctx.lineTo(x + l - 5, y + dy);
      ctx.arc(x + l - 5, y + dy - 4, 4, Math.PI / 2, -Math.PI / 2, true);
      ctx.stroke();
    }
  } else if (item === 'key') {
    ctx.strokeStyle = '#ffd75e';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(x - 8, y, 6, 0, TAU);
    ctx.moveTo(x - 2, y);
    ctx.lineTo(x + 15, y);
    ctx.moveTo(x + 13, y);
    ctx.lineTo(x + 13, y + 7);
    ctx.moveTo(x + 6, y);
    ctx.lineTo(x + 6, y + 6);
    ctx.stroke();
  } else if (item === 'flint') {
    fill('#8b93a5', () => ctx.moveTo(x - 14, y + 9) ?? ctx.lineTo(x - 7, y - 9) ?? ctx.lineTo(x + 6, y - 6) ?? ctx.lineTo(x + 11, y + 9));
    fill('#ffd84f', () => ctx.moveTo(x + 10, y - 14) ?? ctx.lineTo(x + 13, y - 7) ?? ctx.lineTo(x + 19, y - 5) ?? ctx.lineTo(x + 13, y - 3) ?? ctx.lineTo(x + 10, y + 4) ?? ctx.lineTo(x + 7, y - 3) ?? ctx.lineTo(x + 1, y - 5) ?? ctx.lineTo(x + 7, y - 7));
  } else if (item === 'parcel') {
    fill('#c48b50', () => ctx.roundRect(x - 13, y - 10, 26, 22, 3));
    fill('#e2483d', () => ctx.rect(x - 2, y - 10, 4, 22));
    fill('#e2483d', () => ctx.rect(x - 13, y - 1, 26, 4));
  } else if (item === 'boots') {
    for (const dx of [-13, 2]) {
      fill('#a5642f', () => ctx.roundRect(x + dx, y - 10, 8, 19, 2));
      fill('#a5642f', () => ctx.roundRect(x + dx, y + 3, 13, 8, 3));
      fill('#8fe6ff', () => ctx.rect(x + dx, y - 10, 8, 4));
    }
  } else if (item === 'blade') {
    fill('#dff3ff', () => ctx.moveTo(x + 14, y - 14) ?? ctx.lineTo(x + 12, y - 6) ?? ctx.lineTo(x - 3, y + 8) ?? ctx.lineTo(x - 8, y + 3) ?? ctx.lineTo(x + 6, y - 12));
    ctx.strokeStyle = '#ffcf4a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x - 11, y);
    ctx.lineTo(x, y + 11);
    ctx.moveTo(x - 6, y + 6);
    ctx.lineTo(x - 12, y + 12);
    ctx.stroke();
  } else if (item === 'shells') {
    for (let i = -2; i <= 2; i++) fill(i % 2 ? '#fff3ff' : '#bfe6ff', () => ctx.ellipse(x + Math.sin(i * 0.42) * 9, y + 8 - Math.cos(i * 0.42) * 10, 3.6, 10, i * 0.42, 0, TAU));
    fill('#e9b8e8', () => ctx.roundRect(x - 6, y + 7, 12, 6, 3));
  } else if (item === 'fish') drawFish(ctx, x + 2, y + 1, 1.05, { color: '#cfe3ee', fin: '#8fb2c6' });
  else if (item === 'wood') {
    for (const [dy, tint] of [[-6, '#a87448'], [2, '#c08a58'], [10, '#96653c']]) fill(tint, () => ctx.roundRect(x - 15, y + dy - 3, 30, 6.4, 3));
  } else if (item === 'glimmer') {
    fill('rgba(169, 140, 255, 0.35)', () => ctx.arc(x, y + 1, 14, 0, TAU));
    fill('#d9c8ff', () => ctx.moveTo(x, y - 14) ?? ctx.lineTo(x + 5, y - 3) ?? ctx.lineTo(x + 13, y + 1) ?? ctx.lineTo(x + 5, y + 5) ?? ctx.lineTo(x, y + 16) ?? ctx.lineTo(x - 5, y + 5) ?? ctx.lineTo(x - 13, y + 1) ?? ctx.lineTo(x - 5, y - 3));
  } else if (item === 'cargo') {
    fill('#c08a50', () => ctx.roundRect(x - 13, y - 9, 26, 22, 3));
    fill('#8a5a34', () => ctx.rect(x - 13, y - 1, 26, 5));
  } else if (item === 'hull') {
    fill('#cf5546', () => ctx.moveTo(x - 15, y + 3) ?? ctx.lineTo(x + 15, y + 3) ?? ctx.lineTo(x + 9, y + 12) ?? ctx.lineTo(x - 9, y + 12));
    fill('#fff3d6', () => ctx.moveTo(x, y - 14) ?? ctx.lineTo(x + 11, y) ?? ctx.lineTo(x, y));
  } else if (item === 'lamp') lantern(ctx, x, y + 1, 26, true);
  else if (item === 'lens') {
    fill('#d9a441', () => ctx.arc(x, y, 13, 0, TAU));
    fill('#aee6ff', () => ctx.arc(x, y, 10, 0, TAU));
    fill('#ffffff', () => ctx.ellipse(x - 3, y - 4, 4, 2.4, -0.6, 0, TAU));
  } else if (item === 'shards') {
    fill('rgba(127, 216, 255, 0.35)', () => ctx.arc(x, y, 15, 0, TAU));
    fill('#d8f1ff', () => {
      for (let i = 0; i < 10; i++) ctx.lineTo(x + Math.sin((i * Math.PI) / 5) * (i % 2 ? 6 : 14), y - Math.cos((i * Math.PI) / 5) * (i % 2 ? 6 : 14));
    });
  } else if (item === 'chart') {
    fill('#e9d5a4', () => ctx.roundRect(x - 14, y - 11, 28, 23, 3));
    ctx.strokeStyle = '#d8402f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x + 1, y - 4);
    ctx.lineTo(x + 9, y + 5);
    ctx.moveTo(x + 9, y - 4);
    ctx.lineTo(x + 1, y + 5);
    ctx.stroke();
    ctx.strokeStyle = '#8a6a3a';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(x - 10, y + 7);
    ctx.lineTo(x - 5, y - 3);
    ctx.lineTo(x, y);
    ctx.stroke();
    ctx.setLineDash([]);
  } else heart(ctx, x, y + 2, 19, '#ff7a2c');
}

const HINTS_FOR = 120; // seconds the key list stays up by itself: by then the hands know it, and the view is worth more
/** The key list, or once it is no longer needed a small reminder of how to bring it back. */
function drawKeys(ctx, game, view) {
  if (!(view.help ?? game.time < HINTS_FOR)) {
    panel(ctx, view.w - 126, view.h - 46, 110, 32);
    keyCap(ctx, view.w - 119, view.h - 40, 'H', 20, 24, true);
    write(ctx, 'Controls', view.w - 88, view.h - 25, 14);
    return;
  }
  const fight = roleOf(game.player).bow ? [['Click', 'Shoot'], ['Hold click', 'Aim, then let go']] : [['Click', 'Attack']];
  const keys = game.player.aboard ? [['WASD', 'Steer'], ['Mouse', 'Look'], ['R', 'Flare'], ['E', 'Go ashore'], ['H', 'Hide this']] : [['WASD', 'Walk'], ['Mouse', 'Look'], ...fight, ['Space', 'Dodge (i-frames)'], ['Right-click', 'Parry (time it!)'], ['R', 'Flare lantern'], ['E', 'Interact'], ['N / B', 'Sound / music'], ['Esc', 'Pause, free mouse'], ['H', 'Hide this list']];
  const h = keys.length * 24 + 12;
  const [cap, w] = game.player.aboard ? [54, 168] : [80, 240];
  const x = view.w - w - 16;
  const y = view.h - h - 14;
  panel(ctx, x, y, w, h);
  keys.forEach(([key, what], i) => {
    keyCap(ctx, x + 8, y + 8 + i * 24, key, 20, cap, true);
    write(ctx, what, x + cap + 16, y + 22.5 + i * 24, 13.5);
  });
}

function drawToast(ctx, game, view) {
  const { text, age } = game.toast;
  if (age > 4 || !text) return;
  ctx.globalAlpha = Math.min(1, (4 - age) * 2);
  pill(ctx, view.w / 2, view.h - 94, text, { size: 17.5, fill: 'rgba(28, 22, 46, 0.92)', color: '#ffe9a8' });
  ctx.globalAlpha = 1;
}

/** An arrow towards a target the camera does not see: ahead is up, behind is down. */
function drawPointer(ctx, game, view, project, yaw) {
  const { target, player } = game;
  if (game.dialog) return; // it would lie over the words
  const p = project(target.x, target.y, game.world.footingAt(target.x, target.y) + 60);
  if (!p.behind && p.x > 40 && p.x < view.w - 40) return;
  const a = Math.atan2(target.y - player.y, target.x - player.x) - yaw - Math.PI / 2;
  const px = view.w / 2;
  const py = view.h / 2 + 30;
  ctx.save();
  ctx.translate(px + Math.cos(a) * (view.w / 2 - 60), py + Math.sin(a) * (view.h / 2 - 170));
  ctx.beginPath();
  ctx.arc(0, 0, 21, 0, TAU);
  ctx.fillStyle = INK;
  ctx.fill();
  ctx.rotate(a);
  ctx.beginPath();
  ctx.moveTo(29, 0);
  ctx.lineTo(16, -13);
  ctx.lineTo(16, 13);
  ctx.fillStyle = GOLD;
  ctx.fill();
  ctx.rotate(-a);
  lantern(ctx, 0, 1, 23, true);
  ctx.restore();
}

/** The archer's mark in the middle of the picture: a dot at rest; while aiming a ring that closes as the bow is drawn, red over a foe, gold at full draw. */
function drawSight(ctx, game, view) {
  const { player, dialog, fishing } = game;
  if (player.aboard || dialog || fishing) return;
  const [x, y] = [view.w / 2, view.h / 2];
  const { foe } = view.sight;
  const color = foe ? '#ff5a4a' : '#ffffff';
  const ringed = (r, width, tint, from = 0, to = TAU) => {
    for (const [wide, c] of [[width + 3, 'rgba(28, 22, 46, 0.7)'], [width, tint]]) {
      ctx.beginPath();
      ctx.arc(x, y, r, from, to);
      ctx.lineWidth = wide;
      ctx.strokeStyle = c;
      ctx.stroke();
    }
  };
  ctx.beginPath();
  ctx.arc(x, y, player.aiming ? 2.6 : 3, 0, TAU);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.strokeStyle = 'rgba(28, 22, 46, 0.7)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  if (!player.aiming) return;
  const { draw } = player;
  const full = draw >= 1;
  // The edges darken, as when one narrows one's eyes.
  const g = ctx.createRadialGradient(x, y, view.h * 0.34, x, y, view.w * 0.6);
  g.addColorStop(0, 'rgba(18, 12, 34, 0)');
  g.addColorStop(1, 'rgba(18, 12, 34, 0.62)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, view.w, view.h);
  const r = 40 - 18 * draw;
  ctx.lineCap = 'butt';
  ringed(r, 2.4, color);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    for (const [wide, c] of [[5.4, 'rgba(28, 22, 46, 0.7)'], [2.4, color]]) {
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * (r + 3), y + Math.sin(a) * (r + 3));
      ctx.lineTo(x + Math.cos(a) * (r + 13), y + Math.sin(a) * (r + 13));
      ctx.lineWidth = wide;
      ctx.strokeStyle = c;
      ctx.stroke();
    }
  }
  ringed(r - 6, 3.6, full ? GOLD : '#ffe9a8', -Math.PI / 2, -Math.PI / 2 + TAU * Math.max(0.01, draw));
  pill(ctx, x, y + 74, full ? 'FULL DRAW: let go!' : 'AIMING', { size: 14, fill: full ? GOLD : 'rgba(28, 22, 46, 0.86)', color: full ? INK : '#ffe9a8' });
}

Object.assign(Isles, { HINTS_FOR, TASK_W, CLOCK, drawHud, taskHeight, dialogBox });
})();
