// The Archer's arrows: loosed by a tap or after an aim, they fly straight over the land until they meet a foe, a wall or the end of their range.
(() => {
const Isles = (globalThis.Isles ??= {});
const LEAST_DRAW = 0.2; // let go sooner and an aimed shot is no better than a quick one
const STUCK = 1.6; // seconds a spent arrow stays to be seen
const GIRTH = 13; // how near an arrow must pass to a foe's side

/** Looses an arrow towards `angle`. `draw` runs from 0 (a tap) to 1 (the bow fully drawn). False while the last shot is still going. */
function shoot(game, angle, draw = 0) {
  const { player, effects } = game;
  const { bow, swing } = Isles.roleOf(player);
  if (!bow || player.swing > 0 || player.roll > 0 || player.guard > 0 || player.aboard) return false;
  player.swing = swing;
  player.swingAngle = player.facing = angle;
  player.draw = 0;
  player.keen = false;
  const { quick, aimed } = bow;
  const k = draw < LEAST_DRAW ? 0 : draw;
  const mix = (a, b) => a + (b - a) * k;
  const power = k >= 1 ? aimed.power : k > 0 ? 2 : quick.power;
  game.arrows.push({ x: player.x + Math.cos(angle) * 16, y: player.y + Math.sin(angle) * 16, angle, speed: mix(quick.speed, aimed.speed), left: mix(quick.range, aimed.range), power, full: k >= 1, stuck: 0 });
  game.sounds.push(k >= 1 ? 'loose' : 'arrow');
  if (k >= 1) Isles.flare(effects, player.x + Math.cos(angle) * 26, player.y + Math.sin(angle) * 26, 36, 60, 0.18, '#ffe9a8');
  return true;
}

function stepArrows(game, dt) {
  const { world } = game;
  for (const a of game.arrows) {
    if (a.stuck > 0) {
      a.stuck -= dt;
      a.done = a.stuck <= 0;
      continue;
    }
    // In short steps, so that a fast arrow passes through nothing.
    let way = Math.min(a.left, a.speed * dt);
    a.left -= way;
    while (way > 0 && a.stuck === 0) {
      const go = Math.min(8, way);
      way -= go;
      a.x += Math.cos(a.angle) * go;
      a.y += Math.sin(a.angle) * go;
      const foe = Isles.foesOf(game).find((f) => Math.hypot(f.x - a.x, f.y - a.y) < GIRTH + Isles.girthOf(f));
      if (foe) {
        Isles.hitFoe(game, foe, a.power + (game.player.bag.blade > 0 ? 1 : 0));
        a.done = true;
        break;
      }
      if (world.isBlocked(a.x, a.y, 0)) a.stuck = STUCK;
    }
    if (!a.done && a.stuck === 0 && a.left <= 0) a.stuck = world.isWalkable(a.x, a.y) ? STUCK : 0.01;
  }
  game.arrows = game.arrows.filter((a) => !a.done);
}

Object.assign(Isles, { shoot, stepArrows });
})();
