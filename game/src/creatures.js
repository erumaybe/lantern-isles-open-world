// The islands' wildlife: slimes in the green woods, crabs on the sand, embers by the volcano. They
// wander near home, chase a walker who comes close, and drop coins and bread when beaten. Every attack is shown first:
// a wind-up, a glint, then the blow, which can be rolled through or parried. Some guard a chest,
// and the King Crab guards Dune Light.
(() => {
const Isles = (globalThis.Isles ??= {});
const { moveOnLand } = Isles;

const KINDS = {
  slime: { island: 'green', count: 8, health: 2, speed: 78, damage: 8, sight: 190, coins: 3 },
  crab: { island: 'sand', count: 8, health: 2, speed: 104, damage: 10, sight: 190, coins: 4 },
  ember: { island: 'volcano', count: 8, health: 3, speed: 112, damage: 14, sight: 210, coins: 6 },
  king: { name: 'King Crab', health: 20, speed: 88, damage: 16, sight: 270, coins: 12, radius: 26, boss: true },
};

/** By night they see further, run faster and hit harder; their wind-ups stay as long, so a parry is timed the same. */
const NIGHT = { sight: 1.25, speed: 1.12, damage: 1.25 };
const LEASH = 300; // how far from what it guards a guard will chase
const ROUSED = { lasts: 6, sight: 560, leash: 580, stray: 560 }; // struck from afar, it comes for whoever did it
const GLINT = 0.36; // seconds before a blow lands that it flashes: the cue to parry or roll
/**
 * How each attack goes: it starts within `from` of the player, winds up for `windup` seconds, rushes for `dash` seconds at
 * `rush`, and hits within `reach`; then the creature is open for `rest`. A blow lands at the end of its rush, a charge
 * hits all along it. `daze` is how long a parry leaves the creature reeling; what has none cannot be parried.
 */
const MOVES = {
  slime: { hop: { from: 66, windup: 0.72, dash: 0.16, rush: 240, reach: 50, rest: 0.75, daze: 2.4 } },
  crab: { snap: { from: 66, windup: 0.66, dash: 0.16, rush: 240, reach: 50, rest: 0.7, daze: 2.4 } },
  ember: { flare: { from: 70, windup: 0.62, dash: 0.16, rush: 260, reach: 52, rest: 0.7, daze: 2.2 } },
  king: {
    slam: { from: 104, windup: 0.95, dash: 0.14, rush: 110, reach: 112, rest: 0.9, daze: 3.2, damage: 22 },
    charge: { from: 250, windup: 0.85, dash: 0.6, rush: 430, reach: 60, rest: 1.5, daze: 0, damage: 20, through: true },
  },
};

function createCreatures(world, player, random, chests) {
  const creatures = [];
  const guard = (kind, x, y, what) => {
    const spot = { x, y };
    world.pushOut(spot, 16);
    creatures.push({ ...createCreature(kind, spot.x, spot.y, random), guards: what });
  };
  for (const c of chests) c.guards.forEach((kind, i) => guard(kind, c.x + (i % 2 ? -62 : 62), c.y + 34, c.id));
  const dune = world.beacons.find((b) => b.id === 'dune');
  guard('king', dune.x - 20, dune.y + 74, dune.id);
  for (const [kind, k] of Object.entries(KINDS)) {
    if (!k.island) continue;
    const island = world.islandById[k.island];
    let left = k.count;
    for (let i = 0; i < 4000 && left > 0; i++) {
      const a = random() * Math.PI * 2;
      const r = Math.sqrt(random()) * island.radiusAt(a);
      const x = island.x + Math.cos(a) * r;
      const y = island.y + Math.sin(a) * r;
      const safe = [player, ...world.docks.map((d) => d.shore), ...world.beacons, ...world.landmarks];
      if (island.inland(x, y) < 60 || world.isBlocked(x, y, 30) || world.inLava(x, y)) continue;
      // Half of each kind live beside a road, where a walker will meet them.
      if (left > k.count / 2 && !world.nearRoad(x, y, 130)) continue;
      if (safe.some((s) => Math.hypot(s.x - x, s.y - y) < 330)) continue;
      if (creatures.some((c) => Math.hypot(c.x - x, c.y - y) < 230)) continue;
      creatures.push(createCreature(kind, x, y, random));
      left -= 1;
    }
  }
  return creatures;
}

function createCreature(kind, x, y, random) {
  return { kind, x, y, homeX: x, homeY: y, health: KINDS[kind].health, facing: 0, age: random() * 9, wanderFor: 0, hurtFor: 0, pushX: 0, pushY: 0, guards: null,
    state: 'roam', clock: 0, move: null, landed: false, turn: 0, rested: 0, open: false, roused: 0 };
}

/** Whether a blow is about to land: the glint shows. */
const glinting = (c) => c.state === 'windup' && blowIn(c) <= GLINT;
/** Seconds until its blow lands (a charge: until it sets off), or null when none is on its way. */
function blowIn(c) {
  if (!c.move) return null;
  const { dash, through } = MOVES[c.kind][c.move];
  if (c.state === 'windup') return c.clock + (through ? 0 : dash);
  return c.state === 'strike' ? (through ? 0 : c.clock) : null;
}

function enter(c, state, clock) {
  c.state = state;
  c.clock = clock;
}

/** Leaves a creature reeling: it cannot act, and the next hit on it counts for more. */
function daze(c, x, y) {
  const away = Math.atan2(c.y - y, c.x - x);
  enter(c, 'dazed', MOVES[c.kind][c.move].daze);
  c.open = true;
  c.pushX = Math.cos(away) * 230;
  c.pushY = Math.sin(away) * 230;
}

/** Leaves a creature blinking in a flare of light: it stops for a moment and is open to the sword. */
function dazzle(c, x, y) {
  const away = Math.atan2(c.y - y, c.x - x);
  enter(c, 'dazed', 1.5);
  c.open = true;
  c.pushX = Math.cos(away) * 300;
  c.pushY = Math.sin(away) * 300;
}

/** The attack a creature would start now, or null. The King Crab takes its slam and its charge in turn. */
function nextMove(c, gap, creatures) {
  if (c.rested > 0) return null;
  const moves = MOVES[c.kind];
  let name = Object.keys(moves)[0];
  if (c.kind === 'king') name = c.turn % 2 === 1 || gap > 150 ? 'charge' : 'slam';
  if (gap > moves[name].from) return null;
  // One at a time, so that every blow can be read.
  if (creatures.some((o) => o !== c && (o.state === 'windup' || o.state === 'strike') && Math.hypot(o.x - c.x, o.y - c.y) < 320)) return null;
  return name;
}

/**
 * Moves every creature. `on.cue(creature)` is called as a blow glints, and `on.blow(creature, move, near)` as it lands;
 * a charge that touches the player also calls it, once. `night` makes them bolder, except that nothing which roams hunts by night where
 * `on.lit(x, y)` says a beacon shines.
 */
function stepCreatures(creatures, world, player, dt, random, night, on) {
  for (const c of creatures) {
    if (Math.abs(c.x - player.x) > 1100 || Math.abs(c.y - player.y) > 800) continue;
    const kind = KINDS[c.kind];
    const pace = kind.speed * (night ? NIGHT.speed : 1);
    const wide = kind.radius ?? 0;
    c.age += dt;
    c.hurtFor = Math.max(0, c.hurtFor - dt);
    c.rested = Math.max(0, c.rested - dt);
    c.roused = Math.max(0, c.roused - dt);
    const angry = c.roused > 0;
    const dx = player.x - c.x;
    const dy = player.y - c.y;
    const gap = Math.hypot(dx, dy);
    const strayed = Math.hypot(c.x - c.homeX, c.y - c.homeY);
    const homeward = Math.hypot(player.x - c.homeX, player.y - c.homeY);
    const chasing = !player.aboard && gap < (angry ? ROUSED.sight : kind.sight * (night ? NIGHT.sight : 1)) && strayed < (angry ? ROUSED.stray : 380) && (!c.guards || homeward < (angry ? ROUSED.leash : LEASH)) && !(night && !c.guards && on.lit?.(player.x, player.y));
    let speed = 0;
    if (c.state === 'roam') {
      if (chasing) {
        c.facing = Math.atan2(dy, dx);
        speed = gap > 34 + wide && c.hurtFor === 0 ? pace : 0;
        const name = nextMove(c, gap, creatures);
        if (name) {
          c.move = name;
          c.landed = false;
          enter(c, 'windup', MOVES[c.kind][name].windup);
          speed = 0;
        }
      } else {
        speed = pace * 0.35;
        c.wanderFor -= dt;
        if (c.wanderFor <= 0) {
          c.wanderFor = 1 + random() * 2;
          c.facing = strayed > (c.guards ? 45 : 120) ? Math.atan2(c.homeY - c.y, c.homeX - c.x) : random() * Math.PI * 2;
        }
      }
    } else speed = act(c, gap, Math.atan2(dy, dx), player, dt, on);
    c.pushX *= 1 - Math.min(1, dt * 8);
    c.pushY *= 1 - Math.min(1, dt * 8);
    moveOnLand(world, c, (Math.cos(c.facing) * speed + c.pushX) * dt, (Math.sin(c.facing) * speed + c.pushY) * dt, 14 + wide * 0.4);
  }
}

/** One step of an attack, or of getting over one. Returns how fast the creature goes. */
function act(c, gap, toPlayer, player, dt, on) {
  const move = MOVES[c.kind][c.move];
  const shown = glinting(c);
  c.clock -= dt;
  if (c.state === 'windup') {
    if (!shown) c.facing = toPlayer; // from the glint on, its aim is fixed
    if (!shown && glinting(c)) on.cue(c);
    if (c.clock <= 0) enter(c, 'strike', move.dash);
    return 0;
  }
  if (c.state === 'strike') {
    const near = !player.aboard && gap < move.reach;
    if (move.through && near && !c.landed) {
      c.landed = true;
      on.blow(c, move, true);
    }
    if (c.clock > 0) return move.through || gap > 30 + (KINDS[c.kind].radius ?? 0) ? move.rush : 0;
    enter(c, 'rest', move.rest);
    c.turn += 1;
    if (!move.through) on.blow(c, move, near && (Math.cos(toPlayer - c.facing) > 0.1 || gap < 40));
    return 0;
  }
  if (c.clock <= 0) { // rested, or over a daze
    c.open = false;
    c.rested = 0.35;
    enter(c, 'roam', 0);
  }
  return 0;
}

/** Strikes a creature from (x, y); true when that beat it. */
function strikeCreature(creature, x, y, power = 1) {
  const away = Math.atan2(creature.y - y, creature.x - x);
  const push = KINDS[creature.kind].boss ? 130 : 420;
  creature.health = Math.max(0, creature.health - power);
  creature.hurtFor = 0.3;
  creature.roused = ROUSED.lasts;
  creature.pushX = Math.cos(away) * push;
  creature.pushY = Math.sin(away) * push;
  return creature.health <= 0;
}

/** The creatures still guarding a chest or beacon, by its id. */
const guardsOf = (game, id) => game.creatures.filter((c) => c.guards === id);

Object.assign(Isles, { KINDS, NIGHT, MOVES, GLINT, glinting, blowIn, daze, dazzle, guardsOf, createCreatures, createCreature, stepCreatures, strikeCreature });
})();
