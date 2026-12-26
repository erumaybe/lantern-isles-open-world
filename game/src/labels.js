// Words that float in the world: names over landmarks and lighthouses, what E would do, and rising numbers.
// They are written on the HUD's canvas at the place the 3D camera sees them.
(() => {
const Isles = (globalThis.Isles ??= {});
const { dialogBox, FOLK, FONT, glinting, GOLD, hasNews, KINDS, litIn, pill, SIGN_NAMES, taskHeight } = Isles;

const DARK = 'rgba(33, 26, 52, 0.86)';

/** `project(x, y, height)` gives a place in HUD units, as {x, y, far, behind}. */
function drawLabels(ctx, game, view, project, quiet) {
  const { world, quests, player, boat, interaction } = game;
  const taken = [];
  /** Whether the screen's own panels, or a nearer plate, would cover a plate here. */
  const talk = quiet ? null : dialogBox(game, view);
  const free = (x, y, w, h) => {
    if (talk && x - w / 2 < talk.x + talk.w && y + h / 2 > talk.y) return false;
    if (x - w / 2 < 8 || x + w / 2 > view.w - 8 || y < 132 || y > view.h - 118) return false;
    if (x - w / 2 < (quiet ? 600 : Isles.TASK_W + 28) && y < (quiet ? view.h : taskHeight(game) + 34)) return false;
    if (quiet ? x + w / 2 > view.w - 268 : x + w / 2 > view.w - Isles.MINI.w - 28 && y < Isles.MINI.h + 32) return false;
    if (x + w / 2 > view.w - 250 && y + h / 2 > view.h - 200) return false;
    if (!quiet && game.herald && y < 224 && Math.abs(x - view.w / 2) < 330) return false;
    if (game.fishing && !quiet && x + w / 2 > view.w - 452 && y - h / 2 < Isles.MINI.h + 170) return false;
    return taken.every((t) => Math.abs(t.x - x) > (t.w + w) / 2 + 4 || Math.abs(t.y - y) > (t.h + h) / 2 + 3);
  };
  const plate = (x, y, height, text, options, reach = 3200, lower = height) => {
    let p = project(x, y, height);
    if (p.y < 118 && lower < height) p = project(x, y, lower);
    if (p.behind || p.far > reach) return;
    const size = Math.round(Math.max(13, (options.size ?? 17) * Math.min(1, 900 / Math.max(700, p.far))));
    ctx.font = `700 ${size}px ${FONT}`;
    const w = ctx.measureText(text).width + 24 + (options.key ? size + 16 : 0);
    // A plate whose tower top is just off the picture slides back in.
    const py = p.y > -160 && p.y < 138 ? 138 : p.y;
    if (!free(p.x, py, w, size + 14)) return;
    taken.push({ x: p.x, y: py, w, h: size + 14 });
    ctx.globalAlpha = Math.min(1, (reach - p.far) / 300);
    pill(ctx, p.x, py, text, { ...options, size });
    ctx.globalAlpha = 1;
  };
  const ground = world.footingAt;

  if (interaction && !quiet) plate(interaction.x, interaction.y, ground(interaction.x, interaction.y) + interaction.z, interaction.label, { size: 19, key: 'E', fill: '#fff8e4', color: '#2a2136' });
  if (!quiet) {
    for (const b of game.trials.braziers) {
      if (b.group === 'temple' && litIn(game.trials, 'temple') < 3) plate(b.x, b.y, ground(b.x, b.y) + 98, SIGN_NAMES[b.sign], { size: 15, fill: b.lit ? GOLD : DARK, color: b.lit ? '#3a2408' : '#ffe9a8' }, 900);
      if (b.group === 'pair' && b.lit && game.trials.pairLeft > 0) plate(b.x, b.y, ground(b.x, b.y) + 98, `${game.trials.pairLeft.toFixed(1)} s`, { size: 18, fill: '#d8402f' }, 1500);
    }
    if (game.found.has('cave')) plate(world.cave.x, world.cave.y, ground(world.cave.x, world.cave.y) + world.cave.lift, world.cave.name, { fill: DARK }, 1600);
    for (const f of FOLK) {
      if (interaction?.person === f.id) continue;
      const news = hasNews(game, f.id);
      plate(f.x, f.y, ground(f.x, f.y) + f.z + 8, news ? `! ${f.who}` : f.who, { size: 15, fill: news ? GOLD : DARK, color: news ? '#3a2408' : '#ffffff' }, news ? 1300 : 600);
    }
  }
  const beacons = quests.beacons.map((b) => ({ ...b, far: Math.hypot(b.x - player.x, b.y - player.y) })).sort((a, b) => a.far - b.far);
  if (!player.aboard && interaction?.kind !== 'board') plate(boat.x, boat.y, 165, 'Your boat', { size: 16, fill: DARK }, 1500);
  for (const b of beacons) plate(b.x, b.y - 20, ground(b.x, b.y) + 318, b.lit ? `${b.name} · LIT` : b.name, { fill: b.lit ? GOLD : DARK, color: b.lit ? '#3a2408' : '#ffe9a8' }, 2600, ground(b.x, b.y) + 178); // up close, on the tower and not over its lamp
  for (const l of world.landmarks) plate(l.x, l.y, ground(l.x, l.y) + l.lift, l.name, { fill: DARK });

  if (!quiet) for (const c of game.creatures) drawFoeBar(ctx, c, KINDS[c.kind], player, project, ground);
  ctx.textAlign = 'center';
  ctx.lineJoin = 'round';
  for (const w of game.effects.words) {
    const p = project(w.x, w.y, ground(w.x, w.y) + w.z + w.age * 34);
    if (p.behind) continue;
    // It springs up a little too big, then settles.
    const big = w.size * (1 + 0.6 * Math.max(0, 1 - w.age / 0.16));
    ctx.font = `900 ${big.toFixed(1)}px ${FONT}`;
    ctx.globalAlpha = Math.min(1, (1.4 - w.age) * 2);
    ctx.strokeStyle = '#2a2136';
    ctx.lineWidth = Math.max(5, big * 0.2);
    ctx.strokeText(w.text, p.x, p.y);
    ctx.fillStyle = w.color;
    ctx.fillText(w.text, p.x, p.y);
  }
  ctx.globalAlpha = 1;
}

/** What the King Crab is up to, and what answers it: [text, plate, ink]. */
function foeMood(c, name) {
  const coming = c.state === 'windup' || c.state === 'strike';
  if (coming && c.move === 'charge') return ['Charge! Roll aside (Space)', '#d8402f', '#ffffff'];
  if (coming) return [glinting(c) ? 'Claw slam: PARRY NOW!' : 'Claw slam: parry on the glint', GOLD, '#3a2408'];
  if (c.state === 'dazed') return ['Dazed: strike now!', '#5fce6b', '#17301b'];
  if (c.state === 'rest') return ['Off balance', DARK, '#b6f59a'];
  return [name, DARK, '#ffffff'];
}

/** Health over the King Crab, and over anything else that has been struck. */
function drawFoeBar(ctx, c, kind, player, project, ground) {
  const far = Math.hypot(c.x - player.x, c.y - player.y);
  if (far > (kind.boss ? 700 : 420) || (!kind.boss && c.health === kind.health)) return;
  const p = project(c.x, c.y, ground(c.x, c.y) + (kind.boss ? 104 : 56));
  if (p.behind) return;
  const w = kind.boss ? 150 : 54;
  const h = kind.boss ? 12 : 7;
  ctx.beginPath();
  ctx.roundRect(p.x - w / 2 - 3, p.y - 3, w + 6, h + 6, h / 2 + 3);
  ctx.fillStyle = '#2a2136';
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(p.x - w / 2, p.y, Math.max(h, (w * c.health) / kind.health), h, h / 2);
  ctx.fillStyle = '#ff5563';
  ctx.fill();
  if (!kind.boss) return;
  const [text, fill, color] = foeMood(c, kind.name);
  pill(ctx, p.x, p.y - 20, text, { size: 15, fill, color });
}

Object.assign(Isles, { drawLabels });
})();
