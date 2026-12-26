// The Storm Herald, the voyage's last fight. When six beacons burn it comes down on the seventh with its own storm. It throws
// lightning that marks the ground before it falls, and sweeps with its staff, which can be parried. At two thirds and at one third of
// its strength it wraps itself in the dark, and only a flare of the lantern (R) tears that away.
(() => {
const Isles = (globalThis.Isles ??= {});
const { litCount, guardsOf } = Isles;

const HERALD = { name: 'Storm Herald', health: 48, speed: 96, radius: 24, wakes: 520, leash: 230, coins: 40, glimmer: 3 };
const SWEEP = { from: 104, windup: 0.9, dash: 0.16, rush: 260, reach: 92, damage: 16, rest: 1.1, daze: 3 };
const BOLT = { fuse: 1.05, r: 60, damage: 14 };
const BLINK_AFTER = 5; // sword strokes it stands before it is gone in a flash
const VOLLEY = [0, 1, 3, 5]; // bolts at once, by phase
/** Where it waits when the last beacon is lit from somewhere else than its door, or has no room before it. */
const ARENAS = { shell: { x: 3700, y: 1375 }, fern: { x: 4270, y: 1235 }, ember: { x: 4180, y: 3195 } };

const phaseOf = (health) => (health > HERALD.health * (2 / 3) ? 1 : health > HERALD.health / 3 ? 2 : 3);
/** Whether the Herald stands between the player and this beacon: from when it is the last one, until it is beaten. */
const heraldBars = (game, id) => game.finale && !game.heraldBeaten && litCount(game.quests) === 6 && !game.quests.beacons.find((b) => b.id === id).lit;

function arenaOf(beacon) {
  return ARENAS[beacon.id] ?? { x: beacon.x, y: beacon.y + 125 };
}

function descend(game, beacon) {
  const { x, y } = arenaOf(beacon);
  game.herald = { beacon: beacon.id, x, y, homeX: x, homeY: y, health: HERALD.health, phase: 1, state: 'arrive', clock: 2.2, facing: Math.PI / 2, turn: 0, shroud: false, open: false, hurtFor: 0, age: 0, bolts: [], pushX: 0, pushY: 0, taken: 0 };
  game.weather.held = 'storm';
  game.shake = 1;
  game.weather.flash = 1;
  game.sounds.push('thunder', 'herald');
  Isles.announce(game, `The Storm Herald descends on ${beacon.name}! Stand and fight`);
}

function stepHerald(game, dt) {
  const { player, world, quests, random } = game;
  if (!game.finale || game.heraldBeaten) return;
  if (!game.herald) {
    if (litCount(quests) !== 6) return;
    const last = quests.beacons.find((b) => !b.lit);
    // The King Crab has its own fight first.
    if (guardsOf(game, last.id).length > 0) return;
    game.weather.held = 'storm'; // the sky says what is coming
    const { x, y } = arenaOf(last);
    if (!player.aboard && Math.hypot(player.x - x, player.y - y) < HERALD.wakes) descend(game, last);
    return;
  }
  const h = game.herald;
  h.age += dt;
  h.hurtFor = Math.max(0, h.hurtFor - dt);
  const gap = Math.hypot(player.x - h.x, player.y - h.y);
  const toPlayer = Math.atan2(player.y - h.y, player.x - h.x);
  // Whoever leaves the fight finds it rested, but no further back than the phase it was in.
  if (gap > 760 || player.aboard) {
    Object.assign(h, { x: h.homeX, y: h.homeY, state: 'drift', clock: 1.5, health: Math.round((HERALD.health * (4 - h.phase)) / 3), bolts: [], open: false });
    return;
  }
  for (const b of h.bolts) {
    b.age += dt;
    if (b.age < BOLT.fuse || b.fallen) continue;
    b.fallen = true;
    game.sounds.push('bolt');
    game.shake = Math.max(game.shake, 0.4);
    Isles.burst(game.effects, 'spark', b.x, b.y, 12, 12, 190, random, { life: 0.6 });
    if (Math.hypot(player.x - b.x, player.y - b.y) >= BOLT.r) continue;
    if (Isles.slipping(player)) Isles.say(game.effects, 'Dodged!', player.x, player.y, 66, '#9fe8ff', 24);
    else Isles.wound(game, BOLT.damage);
  }
  h.bolts = h.bolts.filter((b) => b.age < BOLT.fuse + 0.4);
  if (game.herald !== h) return;
  h.pushX *= 1 - Math.min(1, dt * 8);
  h.pushY *= 1 - Math.min(1, dt * 8);
  let speed = 0;
  h.clock -= dt;
  if (h.state === 'arrive') {
    h.facing = toPlayer;
    if (h.clock <= 0) enter(h, 'drift', 0.8);
  } else if (h.state === 'drift') {
    h.facing = toPlayer;
    speed = gap > 88 ? HERALD.speed * (h.phase === 3 ? 1.3 : 1) : 0;
    if (h.clock <= 0) {
      // Lightning and the staff in turn; from afar always lightning.
      if (h.turn % 2 === 1 && gap < SWEEP.from) enter(h, 'windup', SWEEP.windup);
      else if (h.turn % 2 === 0 || h.clock < -2.5) {
        enter(h, 'cast', h.phase === 3 ? 0.55 : 0.8);
        volley(game, h);
      }
    }
  } else if (h.state === 'cast') {
    if (h.clock <= 0) {
      h.turn = 1;
      enter(h, 'drift', h.phase === 3 ? 0.5 : 0.9);
    }
  } else if (h.state === 'windup') {
    const shown = h.clock <= 0.36;
    if (!shown) h.facing = toPlayer;
    if (h.clock + dt > 0.36 && shown) game.sounds.push('glint');
    if (h.clock <= 0) enter(h, 'strike', SWEEP.dash);
  } else if (h.state === 'strike') {
    speed = gap > 40 ? SWEEP.rush : 0;
    if (h.clock <= 0) sweep(game, h, gap, toPlayer);
  } else if (h.clock <= 0) { // rested, or over a daze
    h.open = false;
    enter(h, 'drift', h.phase === 3 ? 0.4 : 0.8);
  }
  const x = h.x + (Math.cos(h.facing) * speed + h.pushX) * dt;
  const y = h.y + (Math.sin(h.facing) * speed + h.pushY) * dt;
  // It floats over stones and stumps, but keeps to the land round its beacon.
  if (world.isWalkable(x, y) && (Math.hypot(x - h.homeX, y - h.homeY) < HERALD.leash || Math.hypot(x - h.homeX, y - h.homeY) < Math.hypot(h.x - h.homeX, h.y - h.homeY))) Object.assign(h, { x, y });
}

function enter(h, state, clock) {
  h.state = state;
  h.clock = clock;
}

/** Marks where lightning will fall: at the player's feet, then round about. */
function volley(game, h) {
  const { player, random } = game;
  game.sounds.push('charge');
  for (let i = 0; i < VOLLEY[h.phase]; i++) {
    const a = (i / Math.max(1, VOLLEY[h.phase] - 1)) * Math.PI * 2 + random();
    const out = i === 0 ? 0 : 118 + random() * 40;
    h.bolts.push({ x: player.x + Math.cos(a) * out, y: player.y + Math.sin(a) * out, age: i === 0 ? 0 : -0.12 * i, fallen: false });
  }
}

function sweep(game, h, gap, toPlayer) {
  const { player, effects } = game;
  h.turn = 0;
  enter(h, 'rest', SWEEP.rest);
  if (gap > SWEEP.reach || (Math.cos(toPlayer - h.facing) < 0.1 && gap > 44)) return;
  if (Isles.slipping(player)) Isles.say(effects, 'Dodged!', player.x, player.y, 66, '#9fe8ff', 24);
  else if (player.guard > 0) {
    Isles.parryFlash(game, h);
    enter(h, 'dazed', SWEEP.daze);
    h.open = !h.shroud;
  } else Isles.wound(game, SWEEP.damage);
}

/** A flare of the lantern tears the shroud off and leaves the Herald reeling. */
function flareAtHerald(game, reach) {
  const h = game.herald;
  if (!h || !h.shroud || Math.hypot(h.x - game.player.x, h.y - game.player.y) > reach + 40) return;
  h.shroud = false;
  h.open = true;
  enter(h, 'dazed', 3);
  Isles.say(game.effects, 'SHROUD TORN!', h.x, h.y, 110, '#ffe04a', 40);
  Isles.burst(game.effects, 'spark', h.x, h.y, 50, 34, 230, game.random);
  Isles.announce(game, 'The light tears its shroud away. Strike now!');
  game.sounds.push('critical');
}

/** The sword meets the Herald. */
function strikeHerald(game, power) {
  const h = game.herald;
  const { effects } = game;
  if (h.state === 'arrive') return;
  if (h.shroud) {
    Isles.say(effects, 'Shrouded! Flare: R', h.x, h.y, 100, '#c9b2ff', 24);
    game.sounds.push('guard');
    return;
  }
  const dealt = power + (h.open ? 2 : 0);
  Isles.say(effects, h.open ? `${dealt} CRITICAL!` : String(dealt), h.x, h.y, 100, h.open ? '#ffb02e' : '#ffffff', h.open ? 34 : 28);
  Isles.burst(effects, 'spark', h.x, h.y, 44, 12, 150, game.random);
  game.sounds.push(h.open ? 'critical' : 'hit');
  if (h.open) game.player.keen = true;
  h.open = false;
  h.hurtFor = 0.3;
  const away = Math.atan2(h.y - game.player.y, h.x - game.player.x);
  h.pushX = Math.cos(away) * 90;
  h.pushY = Math.sin(away) * 90;
  // No blow carries it past the end of a phase.
  const floor = [0, (HERALD.health * 2) / 3, HERALD.health / 3, 0][h.phase];
  h.health = Math.max(floor, h.health - dealt);
  if (h.health > floor) {
    if (h.state !== 'dazed' && ++h.taken >= BLINK_AFTER) blink(game, h);
    return;
  }
  if (h.phase < 3) return shroud(game, h);
  return fall(game, h);
}

/** It is gone in a flash, stands again some way off, and answers with lightning. */
function blink(game, h) {
  const { player, world, random } = game;
  h.taken = 0;
  Isles.flare(game.effects, h.x, h.y, 50, 240, 0.4, '#bcd4ff');
  const from = random() * Math.PI * 2;
  for (let i = 0; i < 12; i++) {
    const [x, y] = [player.x + Math.cos(from + i * 0.52) * 185, player.y + Math.sin(from + i * 0.52) * 185];
    if (!world.isWalkable(x, y) || Math.hypot(x - h.homeX, y - h.homeY) > HERALD.leash) continue;
    Object.assign(h, { x, y, pushX: 0, pushY: 0 });
    break;
  }
  Isles.flare(game.effects, h.x, h.y, 50, 240, 0.4, '#bcd4ff');
  game.sounds.push('dodge');
  h.turn = 0;
  enter(h, 'cast', h.phase === 3 ? 0.7 : 1);
  volley(game, h);
}

/** The last blow: the storm goes with it. */
function fall(game, h) {
  const { effects } = game;
  game.herald = null;
  game.heraldBeaten = true;
  game.stats.foes += 1;
  game.weather.held = null;
  Isles.setWeather(game, 'clear', false);
  game.light.hunters.forEach((o) => (o.state = 'fade'));
  game.player.bag.coins += HERALD.coins;
  game.player.bag.glimmer += HERALD.glimmer;
  game.shake = 1;
  Isles.flare(effects, h.x, h.y, 60, 560, 1.4, '#cfe4ff');
  Isles.emit(effects, 'ring', h.x, h.y, 30, { size: 460, life: 1.2 });
  Isles.burst(effects, 'spark', h.x, h.y, 60, 46, 260, game.random, { life: 1.4, size: 7 });
  game.sounds.push('beacon', 'thunder');
  Isles.announce(game, `The Storm Herald is beaten!  +${HERALD.coins} coins. Now light the last beacon`);
}

function shroud(game, h) {
  h.phase += 1;
  h.shroud = true;
  h.open = false;
  h.turn = h.taken = 0;
  enter(h, 'cast', 1);
  game.weather.flash = 1;
  game.sounds.push('thunder', 'herald');
  Isles.announce(game, 'It wraps itself in the dark! Flare your lantern close by: R');
  for (let i = 0; i < 8 && game.light.hunters.length < 2; i++) Isles.raise(game, game.light.radius + 90, i * 0.8 + game.random());
}

Object.assign(Isles, { HERALD, SWEEP, BOLT, phaseOf, heraldBars, arenaOf, stepHerald, strikeHerald, flareAtHerald });
})();
