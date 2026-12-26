// The minimap in the corner, close in on the player, and the full map of the whole world on M or a click. Both start from the ground painter's own picture of
// the world and mark the same live positions, so what they show is what is there.
(() => {
const Isles = (globalThis.Isles ??= {});
const { WORLD_H, WORLD_W } = Isles;
const { FOLK, GOLD, hasNews, INK, lantern, panel, pill, questLines, write } = Isles;

const TAU = Math.PI * 2;
const MINI_SPAN = 1150; // how much of the world the corner map is wide
const MINI_W = 176;
const MINI_H = (MINI_W * WORLD_H) / WORLD_W;
const MINI = { w: MINI_W + 12, h: MINI_H + 32 }; // the corner map's panel

function createMaps(ground, world) {
  const picture = ground.picture(1500);
  const SEA = `rgb(${picture.getContext('2d').getImageData(3, 3, 1, 1).data.slice(0, 3).join(',')})`;

  /**
   * The part of the world from (left, top) on, `span` wide, inside the box (x, y, w, h); `big` adds names and larger
   * marks. Returns the scale used.
   */
  function drawWorld(ctx, game, { x, y, w, h, left = 0, top = 0, span = WORLD_W }, big) {
    const { player, boat, quests, route, time } = game;
    const k = w / span;
    const px = (wx) => x + (wx - left) * k;
    const py = (wy) => y + (wy - top) * k;
    const unit = big ? 1.7 : 1.05;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 8);
    ctx.clip();
    ctx.imageSmoothingQuality = 'high';
    ctx.fillStyle = SEA; // beyond the world's edge
    ctx.fillRect(x, y, w, h);
    // Only the part in view is copied.
    const [x0, y0] = [Math.max(0, left), Math.max(0, top)];
    const [x1, y1] = [Math.min(WORLD_W, left + span), Math.min(WORLD_H, top + h / k)];
    const dot = picture.width / WORLD_W;
    ctx.drawImage(picture, x0 * dot, y0 * dot, (x1 - x0) * dot, (y1 - y0) * dot, px(x0), py(y0), (x1 - x0) * k, (y1 - y0) * k);
    if (route) {
      for (const [width, color] of [[4.6, INK], [2.6, '#ffe04a']]) {
        ctx.strokeStyle = color;
        ctx.lineWidth = width * 1.4;
        ctx.lineJoin = 'round';
        ctx.beginPath();
        for (const { points } of route.legs) points.forEach(([rx, ry], i) => (i ? ctx.lineTo(px(rx), py(ry)) : ctx.moveTo(px(rx), py(ry))));
        ctx.stroke();
      }
    }
    drawLight(ctx, game, px, py, k);
    drawVillage(ctx, px(1900), py(1430), unit);
    drawTemple(ctx, px(4270), py(960), unit);
    drawVolcano(ctx, px(3050), py(3040), unit);
    const [falls, tower] = world.sights;
    drawStall(ctx, px(2010), py(1500) + 9 * unit, unit * 0.8);
    drawAnvil(ctx, px(2596), py(1562), unit * 0.8);
    if (game.found.has('cave')) drawCave(ctx, px(world.cave.x), py(world.cave.y), unit * 0.85);
    drawFalls(ctx, px(falls.x - 95), py(falls.y - 80), unit * 0.85);
    drawTower(ctx, px(tower.x), py(tower.y), unit * 0.85);
    for (const b of quests.beacons) {
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(px(b.x), py(b.y), 7.6 * unit, 0, TAU);
      ctx.fill();
      lantern(ctx, px(b.x), py(b.y), 11.5 * unit, b.lit);
      if (route?.target.id === b.id) {
        ctx.strokeStyle = GOLD;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(px(b.x), py(b.y), (9 + Math.sin(time * 4) * 1.4) * unit, 0, TAU);
        ctx.stroke();
      }
    }
    // Where side quests lead, and who has something new to say.
    const news = [...FOLK.filter((f) => hasNews(game, f.id)), ...questLines(game).map((l) => l.at).filter(Boolean)];
    for (const at of news) {
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(px(at.x), py(at.y) + 7 * unit, 5.4 * unit, 0, TAU);
      ctx.fill();
      write(ctx, '!', px(at.x), py(at.y) + 10.4 * unit, 10 * unit, { align: 'center', color: '#ffe04a', weight: 900 });
    }
    for (const s of Isles.FISHING_SPOTS) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.8;
      for (const r of [3, 6.5]) {
        ctx.beginPath();
        ctx.arc(px(s.fx), py(s.fy), r * unit * 0.7, 0, TAU);
        ctx.stroke();
      }
    }
    if (game.herald) {
      ctx.fillStyle = '#8fd0ff';
      ctx.beginPath();
      ctx.arc(px(game.herald.x), py(game.herald.y), 6 * unit, 0, TAU);
      ctx.fill();
    }
    if (big) for (const c of game.loot.chests) {
      if (c.open || c.hidden) continue;
      ctx.fillStyle = INK;
      ctx.fillRect(px(c.x) - 6, py(c.y) - 5, 12, 10);
      ctx.fillStyle = c.relic ? '#c08bf5' : '#e0a04a';
      ctx.fillRect(px(c.x) - 4, py(c.y) - 3, 8, 6);
    }
    if (!player.aboard) drawBoatMark(ctx, px(boat.x), py(boat.y), unit);
    drawPlayerMark(ctx, px(player.x), py(player.y), player.facing, unit, player.aboard);
    if (big) {
      for (const i of world.islands) write(ctx, i.name.toUpperCase(), px(i.x), py(i.y + i.radiusAt(Math.PI / 2)) + 27, 17, { align: 'center', weight: 800 });
      for (const l of world.landmarks) pill(ctx, px(l.x), py(l.y) + (l.id === 'volcano' ? 26 : l.id === 'falls' ? 20 : 30), l.name, { size: 12 });
      if (game.found.has('cave')) pill(ctx, px(world.cave.x), py(world.cave.y) - 22, world.cave.name, { size: 12 });
      for (const b of quests.beacons) pill(ctx, px(b.x), py(b.y) - 28, b.name, { size: 12, fill: b.lit ? GOLD : undefined, color: b.lit ? INK : '#ffe9a8' });
    }
    // The old chart's red crosses, over everything.
    if (player.bag.chart > 0) for (const c of Isles.treasuresLeft(game)) drawCross(ctx, px(c.x), py(c.y), unit);
    ctx.restore();
    return k;
  }

  /** Once it darkens the map shows what the light holds: round every beacon that burns, the village, and the lantern. */
  function drawLight(ctx, game, px, py, k) {
    const dark = Math.max(0, Math.min(1, (game.light.dark - 0.3) / 0.45));
    if (dark === 0) return;
    ctx.fillStyle = `rgba(16, 10, 44, ${0.5 * dark})`;
    ctx.fillRect(px(-WORLD_W), py(-WORLD_H), WORLD_W * 3 * k, WORLD_H * 3 * k);
    const { player, light } = game;
    for (const l of [...Isles.safeLights(game), { x: player.x, y: player.y, r: light.radius }]) {
      ctx.beginPath();
      ctx.arc(px(l.x), py(l.y), l.r * k, 0, TAU);
      ctx.fillStyle = `rgba(255, 205, 96, ${0.24 * dark})`;
      ctx.fill();
      ctx.strokeStyle = `rgba(255, 224, 140, ${0.85 * dark})`;
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
  }

  function drawVillage(ctx, x, y, s) {
    for (const [dx, dy, c] of [[-8, 1, '#d6533f'], [7, 1, '#3f7fc4'], [0, -5, '#e09a35']]) {
      ctx.fillStyle = INK;
      ctx.fillRect(x + (dx - 4.5) * s, y + (dy - 1) * s, 9 * s, 7 * s);
      ctx.fillStyle = '#f6e6c4';
      ctx.fillRect(x + (dx - 3) * s, y + dy * s, 6 * s, 5 * s);
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.moveTo(x + (dx - 6) * s, y + dy * s);
      ctx.lineTo(x + dx * s, y + (dy - 6) * s);
      ctx.lineTo(x + (dx + 6) * s, y + dy * s);
      ctx.fill();
    }
  }
  function drawTemple(ctx, x, y, s) {
    ctx.fillStyle = INK;
    ctx.fillRect(x - 11 * s, y - 2 * s, 22 * s, 10 * s);
    ctx.fillStyle = '#fff0c9';
    for (const dx of [-8, -2, 4]) ctx.fillRect(x + dx * s, y - 1 * s, 4 * s, 8 * s);
    ctx.fillStyle = '#ffb52e';
    ctx.beginPath();
    ctx.moveTo(x - 12 * s, y - 1 * s);
    ctx.lineTo(x, y - 10 * s);
    ctx.lineTo(x + 12 * s, y - 1 * s);
    ctx.fill();
  }
  function drawVolcano(ctx, x, y, s) {
    const cone = (k, color, top) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(x - 17 * k * s, y + 9 * s);
      ctx.lineTo(x - 5 * k * s, y - top * s);
      ctx.lineTo(x + 5 * k * s, y - top * s);
      ctx.lineTo(x + 17 * k * s, y + 9 * s);
      ctx.fill();
    };
    cone(1.12, INK, 13);
    cone(0.95, '#94655c', 11);
    ctx.fillStyle = '#ff6a24';
    ctx.beginPath();
    ctx.moveTo(x - 5 * s, y - 11 * s);
    ctx.lineTo(x + 5 * s, y - 11 * s);
    ctx.lineTo(x + 3 * s, y - 1 * s);
    ctx.lineTo(x, y - 5 * s);
    ctx.lineTo(x - 3 * s, y + 2 * s);
    ctx.fill();
  }
  function drawFalls(ctx, x, y, s) {
    for (const [grow, rock, water] of [[1.6, INK, INK], [0, '#9a958d', '#e4fbff']]) {
      ctx.fillStyle = rock;
      ctx.beginPath();
      for (const [dx, dy] of [[-12, 7], [-9, -5], [-3, -9], [5, -8], [10, -3], [12, 7]]) ctx.lineTo(x + (dx + Math.sign(dx) * grow) * s, y + (dy + Math.sign(dy) * grow) * s);
      ctx.fill();
      ctx.fillStyle = water;
      ctx.fillRect(x - 3 * s, y - 7 * s, 6 * s, 15 * s);
    }
  }
  function drawTower(ctx, x, y, s) {
    for (const [grow, color] of [[1.6, INK], [0, '#dcc79c']]) {
      ctx.fillStyle = color;
      ctx.beginPath();
      for (const [dx, dy] of [[-7, 9], [-6, -10], [-2, -10], [-1, -6], [2, -7], [3, -3], [6, -2], [7, 9]]) ctx.lineTo(x + (dx + Math.sign(dx) * grow) * s, y + (dy + Math.sign(dy) * grow) * s);
      ctx.fill();
    }
    ctx.fillStyle = '#d2574a';
    ctx.fillRect(x - 5 * s, y - 17 * s, 8 * s, 5 * s);
    ctx.fillStyle = INK;
    ctx.fillRect(x - 6 * s, y - 17 * s, 1.4 * s, 9 * s);
    ctx.fillRect(x - 2 * s, y + 3 * s, 4 * s, 6 * s);
  }
  function drawCross(ctx, x, y, s) {
    ctx.lineCap = 'round';
    for (const [wide, color] of [[5.4, INK], [3, '#ff4a3c']]) {
      ctx.strokeStyle = color;
      ctx.lineWidth = wide * s * 0.8;
      ctx.beginPath();
      for (const side of [-1, 1]) {
        ctx.moveTo(x - 5 * s, y - 5 * s * side);
        ctx.lineTo(x + 5 * s, y + 5 * s * side);
      }
      ctx.stroke();
    }
    ctx.lineCap = 'butt';
  }
  /** The market: a striped awning. */
  function drawStall(ctx, x, y, s) {
    ctx.fillStyle = INK;
    ctx.fillRect(x - 9 * s, y - 8 * s, 18 * s, 15 * s);
    ctx.fillStyle = '#c98f52';
    ctx.fillRect(x - 7 * s, y + 1 * s, 14 * s, 4 * s);
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = i % 2 ? '#fff3d6' : '#e2483d';
      ctx.fillRect(x + (i * 3.75 - 7.5) * s, y - 6.5 * s, 3.8 * s, 5.5 * s);
    }
  }
  /** Marlow's workshop: an anvil. */
  function drawAnvil(ctx, x, y, s) {
    for (const [grow, color] of [[1.7, INK], [0, '#cfdbe8']]) {
      ctx.fillStyle = color;
      ctx.beginPath();
      for (const [dx, dy] of [[-10, -5], [8, -5], [8, -1], [3, 1], [3, 4], [6, 7], [-6, 7], [-3, 4], [-3, 1], [-6, -1]]) ctx.lineTo(x + (dx + Math.sign(dx) * grow) * s, y + (dy + Math.sign(dy) * grow) * s);
      ctx.fill();
    }
  }
  function drawCave(ctx, x, y, s) {
    for (const [grow, color] of [[1.6, INK], [0, '#a09a92']]) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y + 5 * s, (10 + grow) * s, Math.PI, 0);
      ctx.fill();
    }
    ctx.fillStyle = '#1c2440';
    ctx.beginPath();
    ctx.arc(x, y + 5 * s, 5.4 * s, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#7fd8ff';
    ctx.fillRect(x - 1.4 * s, y + 0.5 * s, 2.8 * s, 4.5 * s);
  }
  function drawBoatMark(ctx, x, y, s) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.lineJoin = 'round';
    for (const paint of ['stroke', 'fill']) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(x, y - 8 * s);
      ctx.lineTo(x + 6 * s, y);
      ctx.lineTo(x, y);
      ctx.closePath();
      ctx[paint]();
      ctx.fillStyle = '#e2483d';
      ctx.beginPath();
      ctx.moveTo(x - 7 * s, y + 1 * s);
      ctx.lineTo(x + 7 * s, y + 1 * s);
      ctx.lineTo(x + 4 * s, y + 5 * s);
      ctx.lineTo(x - 4 * s, y + 5 * s);
      ctx.closePath();
      ctx[paint]();
    }
  }
  function drawPlayerMark(ctx, x, y, facing, s, aboard) {
    if (aboard) drawBoatMark(ctx, x, y - 13 * s, s);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(facing);
    ctx.beginPath();
    ctx.moveTo(9 * s, 0);
    ctx.lineTo(-6 * s, -6 * s);
    ctx.lineTo(-3 * s, 0);
    ctx.lineTo(-6 * s, 6 * s);
    ctx.closePath();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fillStyle = '#4cc3ff';
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }

  const small = document.createElement('canvas'); // the corner map as last drawn
  let drawnAt = -1;
  let drawnOf = null;
  /** The corner map, drawn anew ten times a second: it is much to draw and changes little. */
  function drawMini(ctx, game, view, yaw) {
    const now = performance.now();
    const [w, h] = [Math.ceil(210 * view.scale), Math.ceil(180 * view.scale)];
    if (now - drawnAt > 100 || small.width !== w || drawnOf !== game) {
      if (small.width !== w || small.height !== h) Object.assign(small, { width: w, height: h });
      const own = small.getContext('2d');
      own.setTransform(1, 0, 0, 1, 0, 0);
      own.clearRect(0, 0, w, h);
      own.setTransform(view.scale, 0, 0, view.scale, 0, 0);
      own.translate(210 - view.w, 0);
      paintMini(own, game, view, yaw);
      drawnAt = now;
      drawnOf = game;
    }
    ctx.drawImage(small, view.w - 210, 0, w / view.scale, h / view.scale);
    return { x: view.w - MINI.w - 16, y: 14, ...MINI };
  }

  /** What lies around the player, who stays in its middle, and which way the camera looks. */
  function paintMini(ctx, game, view, yaw) {
    const [w, h] = [MINI_W, MINI_H];
    const x = view.w - w - 22;
    const y = 20;
    panel(ctx, x - 6, y - 6, MINI.w, MINI.h);

    // The wedge of the world the camera looks into.
    const { player } = game;
    const [cx, cy] = [x + w / 2, y + h / 2];
    drawWorld(ctx, game, { x, y, w, h, left: player.x - MINI_SPAN / 2, top: player.y - (MINI_SPAN * h) / w / 2, span: MINI_SPAN }, false);
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 8);
    ctx.clip();
    const g = ctx.createRadialGradient(cx, cy, 6, cx, cy, 40);
    g.addColorStop(0, 'rgba(255, 255, 255, 0.6)');
    g.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, 40, yaw - 0.72, yaw + 0.72);
    ctx.fill();
    ctx.restore();
    const island = world.islandAt(player.x, player.y);
    write(ctx, player.aboard || !island ? 'Lantern Sea' : island.name, x + 3, y + h + 18, 13.5, { color: '#ffe9a8' });
    write(ctx, 'M: map', x + w - 3, y + h + 18, 13, { color: '#cfc8e6', align: 'right' });
  }

  /** The full map. Returns its box and scale, so a click can pick a beacon. */
  function drawFull(ctx, game, view) {
    ctx.fillStyle = 'rgba(14, 12, 30, 0.72)';
    ctx.fillRect(0, 0, view.w, view.h);
    const h = view.h - 130;
    const w = (h * WORLD_W) / WORLD_H;
    const x = (view.w - w) / 2;
    const y = 66;
    panel(ctx, x - 16, y - 54, w + 32, h + 108, { fill: '#2b2145' });
    write(ctx, 'The Lantern Isles', x, y - 18, 26, { color: GOLD, weight: 800 });
    write(ctx, 'M, Esc or click to close', x + w, y - 18, 16, { color: '#cfc8e6', align: 'right' });
    const scale = drawWorld(ctx, game, { x, y, w, h }, true);
    write(ctx, 'Click a dark beacon to send the golden trail there', x + w / 2, y + h + 32, 17, { align: 'center' });
    return { x, y, w, h, scale };
  }

  return { drawMini, drawFull };
}

Object.assign(Isles, { createMaps, MINI });
})();
