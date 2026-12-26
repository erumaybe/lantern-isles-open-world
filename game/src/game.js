// One running game: the state, and the fixed step that moves it. Knows nothing about the screen, so it
// also runs in Node (tools/play-check.mjs plays it to the end).
(() => {
const Isles = (globalThis.Isles ??= {});
const { createRandom } = Isles;
const { createWorld } = Isles;
const { createPlayer, eatBread, hurtPlayer, slipping, startGuard, startRoll, startSwing, stepPlayer, swingHits } = Isles;
const { createBoat, stepBoat } = Isles;
const { createCreatures, daze, KINDS, stepCreatures, strikeCreature } = Isles;
const { NIGHT } = Isles;
const { collectLoot, createLoot, LOOT_NAMES } = Isles;
const { FIRST_NIGHT, isNight, timeOfDay } = Isles;
const { createQuests, interactionFor, litCount, nextTarget } = Isles;
const { createRouteFinder } = Isles;
const { createTasks, createTrials, pickOption, stepTalk, stepTrials } = Isles;
const { stepChains, stepDiscoveries, stepShards } = Isles;
const { createLight, createWeather, hurtHunter, inBeaconLight, stepFishing, stepHerald, stepLight, stepWeather, strikeHerald, HERALD, windOn } = Isles;
const { roleOf, shoot, stepArrows } = Isles;
const { burst, createEffects, emit, flare, say, stepEffects } = Isles;

const STEP = 1 / 60;
/** Where a voyage begins: on the road between the village and the harbour. */
const START = { x: 2225, y: 1476 };
/** How high a lighthouse's lamp burns over its foot. */
const LAMP_HEIGHT = 232;
const FIRST_NIGHT_COINS = 50; // the bonus for all seven beacons before the first night
const RIPOSTE = 2; // what the first hit after a parry adds

const NO_CONTROLS = { moveX: 0, moveY: 0, attack: false, aiming: false, loose: false, dodge: false, parry: false, flare: false, aim: null, interact: false, eat: false, pick: null };
// aim: the way a blow or shot goes; aiming: the bow is held drawn; loose: it is let go; pick: an option of the open talk, from 0

/** A new voyage. With `finale` (as the page plays it) the Storm Herald comes to guard the last beacon; without, each beacon's own trial is all there is. `hero` is who sails: {role, sex}, see heroes.js. */
function createGame(seed, { finale = false, hero } = {}) {
  const random = createRandom(seed);
  const world = createWorld();
  const dock = world.dockById['green-dock'];
  const player = createPlayer(START.x, START.y, hero);
  const loot = createLoot(world, random);
  const game = {
    seed, random, world, player,
    boat: createBoat(dock.mooring.x, dock.mooring.y, 0),
    creatures: createCreatures(world, player, random, loot.chests),
    loot,
    quests: createQuests(world),
    trials: createTrials(world, random),
    tasks: createTasks(),
    weather: createWeather(seed), light: createLight(),
    finale, herald: null, heraldBeaten: false, // the last fight, see herald.js
    crowned: false, // whether the ending has been shown, see ending.js
    stars: 0, // the star shards whose bonus has been given, see treasure.js
    stats: { earned: 0, fish: 0, shells: 0, crates: 0, flares: 0, foes: 0, water: 0, pears: 0 }, // what the voyage is counted up by
    fishing: null, catchWorth: 0, lastCatch: null, // see fishing.js
    found: new Set(), // the sights discovered so far
    arrows: [], // in flight or just landed, see arrows.js
    dialog: null, // the open talk, see folk.js
    effects: createEffects(),
    routes: createRouteFinder(world),
    route: null, target: null, interaction: null,
    toast: { text: '', age: 99 },
    taught: false, // whether the first wind-up has been explained
    time: 0, routeAge: 99, shake: 0, over: null, // over: 'won', once all seven burn
    sounds: [], // names of sounds to play, emptied by whoever plays them
  };
  game.creatures.forEach((c, i) => (c.id = i)); // so that a save can say which are left
  updateRoute(game);
  return game;
}

/** Makes the hero of a voyage not yet begun someone else. */
function takeUp(game, { role, sex }) {
  const { health } = Isles.ROLES[role];
  Object.assign(game.player, { role, sex, health, maxHealth: health });
}

function announce(game, text) {
  game.toast = { text, age: 0 };
}

function updateRoute(game) {
  game.target = nextTarget(game);
  game.route = game.target ? game.routes.find(game.player, game.boat, game.target) : null;
  game.routeAge = 0;
}

function step(game, controls, dt = STEP) {
  const { player, boat, world, quests, effects, random } = game;
  const purse = player.bag.coins;
  game.time += dt;
  game.toast.age += dt;
  game.shake = Math.max(0, game.shake - dt * 2);
  passTime(game, dt);
  stepWeather(game, dt);
  if (game.fishing) {
    stepFishing(game, controls, dt);
    controls = { ...controls, interact: false, attack: false, aiming: false, loose: false }; // both hands were on the rod
  }

  if (player.aboard) sail(game, controls, dt);
  else walk(game, controls, dt);

  if (controls.dodge) dodge(game, controls);
  else if (controls.parry && startGuard(player, controls.aim ?? player.facing)) game.sounds.push('guard');
  if (roleOf(player).bow) {
    if (controls.loose) shoot(game, controls.aim ?? player.facing, player.draw);
    else if (controls.attack) shoot(game, controls.aim ?? player.facing);
    if (controls.loose) player.draw = 0;
  } else if (controls.attack && startSwing(player, controls.aim ?? player.facing)) strike(game);
  stepArrows(game, dt);
  if (controls.eat && eatBread(player)) {
    say(effects, '+35 health', player.x, player.y, 66, '#b6f59a');
    game.sounds.push('pickup');
  }
  stepCreatures(game.creatures, world, player, dt, random, isNight(quests.clock), { cue: (c) => cue(game, c), blow: (c, move, near) => blow(game, c, move, near), lit: (x, y) => inBeaconLight(game, x, y) });
  stepLight(game, controls, dt);
  stepHerald(game, dt);
  collectLoot(game.loot, player.x, player.y, player.aboard, (p) => take(game, p));

  stepTrials(game, dt);
  stepTalk(game);
  stepDiscoveries(game);
  stepChains(game);

  game.interaction = game.dialog || game.fishing ? null : interactionFor(game);
  if (game.dialog && (controls.pick !== null || controls.interact)) act(game, () => pickOption(game, controls.pick ?? 0));
  else if (controls.interact && game.interaction) act(game, game.interaction.act, game.interaction);

  stepShards(game);
  game.stats.earned += Math.max(0, player.bag.coins - purse);
  ambience(game, dt);
  stepEffects(effects, dt);
  game.routeAge += dt;
  if (game.routeAge > 0.4) updateRoute(game);
}

/** Moves the clock on, and says so when night falls or a day dawns. */
function passTime(game, dt) {
  const { quests } = game;
  const before = timeOfDay(quests.clock).phase;
  quests.clock += dt;
  const { phase, day } = timeOfDay(quests.clock);
  if (phase === before || game.toast.age < 3) return;
  if (phase === 'Night') announce(game, 'Night falls. The creatures grow bolder until dawn');
  else if (phase === 'Dawn') announce(game, `Dawn breaks: Day ${day}`);
}

function walk(game, controls, dt) {
  const { player, world, effects, random } = game;
  const rolling = player.roll > 0;
  stepPlayer(player, world, controls, dt);
  if (rolling && player.roll === 0) burst(effects, 'dust', player.x, player.y, 5, 9, 62, random, { fall: 26, size: 9, life: 0.55 });
  if (world.inLava(player.x, player.y)) hurt(game, 18);
}

function sail(game, controls, dt) {
  const { player, boat, world, effects, random } = game;
  stepPlayer(player, world, controls, dt);
  const impact = stepBoat(boat, world, controls, dt, player.bag.wind > 0, player.bag.hull, windOn(game.weather, boat.heading));
  if (impact > 120) {
    hurt(game, 8);
    game.shake = 1;
    burst(effects, 'foam', boat.x, boat.y, 4, 14, 130, random);
  }
  player.x = boat.x;
  player.y = boat.y;
  player.facing = boat.heading;
  boat.wake += boat.speed * dt;
  if (boat.wake > 15) {
    boat.wake = 0;
    for (const side of [-1, 1]) {
      const a = boat.heading + side * 1.9;
      const x = boat.x - Math.cos(boat.heading) * 40 + Math.cos(a) * 14;
      const y = boat.y - Math.sin(boat.heading) * 40 + Math.sin(a) * 14;
      emit(effects, 'foam', x, y, 1, { vx: Math.cos(a) * 26, vy: Math.sin(a) * 26, size: 8 + random() * 6, life: 2.6 });
    }
  }
}

function dodge(game, controls) {
  const { player, effects, random } = game;
  const angle = Math.hypot(controls.moveX, controls.moveY) > 0.05 ? Math.atan2(controls.moveY, controls.moveX) : player.facing;
  if (startRoll(player, angle)) {
    burst(effects, 'dust', player.x, player.y, 4, 4, 40, random, { fall: 20, size: 7, life: 0.4 });
    game.sounds.push('dodge');
  } else if (player.spent > 0) game.sounds.push('tired');
}

/** A blow is about to land: it glints, and rings. */
function cue(game, creature) {
  if (Math.hypot(creature.x - game.player.x, creature.y - game.player.y) > 420) return;
  game.sounds.push('glint');
  if (game.taught) return;
  game.taught = true;
  announce(game, 'It glints before it strikes: right-click to parry, Space to roll');
}

/** An enemy's blow comes down: rolled through, parried or taken. */
function blow(game, c, move, near) {
  const { player, effects, random } = game;
  if (c.move === 'slam') {
    const parried = near && player.guard > 0 && !slipping(player);
    if (!parried && Math.hypot(c.x - player.x, c.y - player.y) < 500) game.shake = Math.max(game.shake, 0.55);
    burst(effects, 'dust', c.x + Math.cos(c.facing) * 62, c.y + Math.sin(c.facing) * 62, 5, 10, 90, random, { fall: 40, size: 12, life: 0.7 });
  }
  if (!near || game.over) return;
  if (slipping(player)) {
    say(effects, 'Dodged!', player.x, player.y, 66, '#9fe8ff', 24);
    return;
  }
  if (player.guard > 0 && move.daze > 0) {
    parry(game, c);
    return;
  }
  if (player.guard > 0) say(effects, "Can't parry a charge: roll!", player.x, player.y, 96, '#ffb98a');
  hurt(game, Math.round((move.damage ?? KINDS[c.kind].damage) * (isNight(game.quests.clock) ? NIGHT.damage : 1)));
}

function parry(game, c) {
  daze(c, game.player.x, game.player.y);
  parryFlash(game, c);
}

/** What a parry looks and feels like, whoever's blow it met. */
function parryFlash(game, c) {
  const { player, effects, random } = game;
  player.guard = player.guardRest = 0;
  player.parried = 0.5;
  player.facing = Math.atan2(c.y - player.y, c.x - player.x);
  const [x, y] = [player.x + Math.cos(player.facing) * 26, player.y + Math.sin(player.facing) * 26];
  burst(effects, 'spark', x, y, 36, 26, 210, random, { life: 0.55 });
  flare(effects, x, y, 38, 125, 0.4, '#ffe9a8');
  say(effects, 'PARRIED!', x, y, 74, '#ffe04a', 46);
  effects.slow = 0.42;
  game.sounds.push('parry');
}

/** A stroke of the blade meets every foe within its arc. */
function strike(game) {
  const { player } = game;
  game.sounds.push('swing');
  player.keen = false; // the arc burns gold when it meets a dazed foe
  const might = player.bag.blade > 0 ? 2 : 1;
  for (const foe of foesOf(game)) if (swingHits(player, foe.x, foe.y, girthOf(foe))) hitFoe(game, foe, might);
}

/** How wide a foe is to a blade or an arrow. */
const girthOf = (foe) => (foe === undefined ? 0 : foe.kind ? KINDS[foe.kind].radius ?? 0 : foe.place ? 12 : HERALD.radius);

/** One blow of a blade or an arrow lands on a foe: a beast, a hunter in the dark, or the Herald. */
function hitFoe(game, foe, might) {
  const { player, effects, random } = game;
  if (foe === game.herald) {
    effects.freeze = Math.max(effects.freeze, 0.055);
    strikeHerald(game, might);
    return;
  }
  if (foe.place) {
    say(effects, String(might), foe.x, foe.y, 40, '#ffffff', 28);
    game.sounds.push('hit');
    Object.assign(foe, { state: 'reel', clock: 0.6, away: Math.atan2(foe.y - player.y, foe.x - player.x) });
    hurtHunter(game, foe, might);
    return;
  }
  const c = foe;
  const power = might + (c.open ? RIPOSTE : 0);
  const high = KINDS[c.kind].boss ? 46 : 40;
  burst(effects, 'spark', c.x, c.y, 20, c.open ? 14 : 9, c.open ? 170 : 120, random);
  say(effects, c.open ? `${power} CRITICAL!` : String(power), c.x + (random() - 0.5) * 40, c.y, high + (c.open ? 22 : 0), c.open ? '#ffb02e' : '#ffffff', c.open ? 34 : 28);
  effects.freeze = Math.max(effects.freeze, c.open ? 0.1 : 0.055);
  game.sounds.push(c.open ? 'critical' : 'hit');
  if (c.open) player.keen = true;
  c.open = false;
  if (!strikeCreature(c, player.x, player.y, power)) return;
  game.creatures = game.creatures.filter((o) => o !== c);
  for (let i = 0; i < KINDS[c.kind].coins; i++) {
    game.loot.pickups.push({ kind: 'coins', x: c.x + (random() - 0.5) * 50, y: c.y + (random() - 0.5) * 36, amount: 1 });
  }
  // Guards always carry bread; the others now and then.
  if (c.guards || random() < 0.3) game.loot.pickups.push({ kind: 'bread', x: c.x + 24, y: c.y + 14, amount: 1 });
  if (c.kind === 'slime') game.tasks.slimesBeaten += 1;
  game.stats.foes += 1;
  if (KINDS[c.kind].boss) announce(game, `The ${KINDS[c.kind].name} is beaten! Dune Light is free`);
  else if (c.guards) announce(game, game.creatures.some((o) => o.guards === c.guards) ? 'One guard down' : 'The guards are beaten: open the chest');
  burst(effects, 'smoke', c.x, c.y, 16, 8, 50, random, { size: 12 });
}

function hurt(game, amount) {
  const { player, effects, world } = game;
  if (game.over || !hurtPlayer(player, amount)) return;
  say(effects, `-${amount}`, player.x, player.y, 66, '#ff6a5a', 28);
  game.shake = Math.max(game.shake, 0.5);
  game.sounds.push('hurt');
  if (player.health > 0) return;
  const distance = (d) => Math.hypot(d.shore.x - player.x, d.shore.y - player.y);
  const dock = world.docks.reduce((a, b) => (distance(b) < distance(a) ? b : a));
  player.aboard = false;
  player.x = dock.shore.x;
  player.y = dock.shore.y;
  player.health = 60;
  player.roll = player.guard = player.draw = 0;
  game.light.charge = Math.max(game.light.charge, 60);
  game.light.hunters = [];
  player.bag.coins -= Math.floor(player.bag.coins / 3);
  if (world.nearestIsland(game.boat.x, game.boat.y).id === dock.island) Object.assign(game.boat, { x: dock.mooring.x, y: dock.mooring.y, speed: 0 });
  announce(game, 'You fainted and woke by the dock. Some coins are gone.');
}

function take(game, pickup) {
  const { player, effects, random } = game;
  if (pickup.kind === 'crate') {
    player.bag.oil += 1;
    player.bag.coins += 6;
    player.bag.wood += 1;
    game.stats.crates += 1;
    announce(game, 'Floating crate:  +1 lamp oil  +6 coins  +1 driftwood');
    burst(effects, 'foam', pickup.x, pickup.y, 4, 10, 90, random);
  } else if (pickup.kind === 'key') {
    player.bag.key = 1;
    announce(game, 'The Lantern Key! The Keeper in the village will want it');
  } else if (pickup.kind === 'shells') {
    player.bag.shells += 1;
    game.stats.shells += 1;
    announce(game, `A moon shell! ${player.bag.shells} so far.${game.tasks.shells === 'new' ? ' Wren at the harbour collects them' : ''}`);
    burst(effects, 'spark', pickup.x, pickup.y, 14, 14, 90, random);
  } else if (pickup.kind === 'shards') {
    player.bag.shards += 1; // its bonus: treasure.js
    announce(game, `A star shard! ${player.bag.shards} of ${Isles.SHARDS}. You feel hardier, and your lantern lasts longer`);
  } else {
    player.bag[pickup.kind] += pickup.amount;
    say(effects, `+${pickup.amount} ${pickup.kind === 'coins' ? 'coin' : LOOT_NAMES[pickup.kind]}`, pickup.x, pickup.y, 40);
  }
  game.sounds.push('pickup');
}

/** Does what E or a talk's option does, says it, and celebrates any beacon that lit. */
function act(game, deed, interaction = null) {
  const { player, effects, quests, random } = game;
  const hadHeart = player.bag.heart;
  const dark = quests.beacons.filter((b) => !b.lit);
  const heard = game.sounds.length;
  const text = deed();
  if (text !== null) announce(game, text);
  if (player.bag.heart > hadHeart) {
    player.maxHealth += 40;
    player.health = player.maxHealth;
  }
  const fresh = dark.filter((b) => b.lit);
  for (const b of fresh) {
    game.sounds.push('beacon');
    burst(effects, 'spark', b.x, b.y - 20, LAMP_HEIGHT, 46, 190, random, { life: 1.6, size: 7 });
    emit(effects, 'ring', b.x, b.y - 20, LAMP_HEIGHT, { size: 420, life: 1.3 });
    flare(effects, b.x, b.y - 20, LAMP_HEIGHT + 4, 480, 1.5, '#ffdf94');
  }
  if (fresh.length > 0 && litCount(quests) === quests.beacons.length) {
    game.over = 'won';
    quests.wonAt = quests.clock;
    quests.firstNight = quests.clock < FIRST_NIGHT;
    if (quests.firstNight) player.bag.coins += FIRST_NIGHT_COINS;
  }
  if (game.sounds.length === heard) game.sounds.push(interaction?.blocked ? 'wrong' : ['board', 'land'].includes(interaction?.kind) ? 'splash' : 'pickup');
  updateRoute(game);
}

/** Smoke from the crater and sparks from burning beacons. */
function ambience(game, dt) {
  const { effects, random, player, quests } = game;
  const { volcano } = game.world;
  if (Math.hypot(player.x - volcano.x, player.y - volcano.y) < 2600 && random() < dt * 11) {
    const near = (spread) => [volcano.x + (random() - 0.5) * spread, volcano.y + (random() - 0.5) * spread, volcano.height - 40];
    emit(effects, 'smoke', ...near(70), { vx: 20 + random() * 18, vy: (random() - 0.5) * 14, vz: 62 + random() * 26, size: 52 + random() * 34, life: 6 });
    if (random() < 0.7) emit(effects, 'spark', ...near(50), { vx: (random() - 0.5) * 150, vy: (random() - 0.5) * 150, vz: 170 + random() * 130, fall: 190, size: 9, life: 2 });
  }
  for (const b of game.trials.braziers) {
    if (b.lit && Math.hypot(b.x - player.x, b.y - player.y) < 900 && random() < dt * 8) {
      emit(effects, 'spark', b.x + (random() - 0.5) * 12, b.y, 48, { vx: (random() - 0.5) * 24, vy: (random() - 0.5) * 24, vz: 34 + random() * 30, size: 4, life: 1 });
    }
  }
  for (const b of quests.beacons) {
    if (b.lit && Math.hypot(b.x - player.x, b.y - player.y) < 900 && random() < dt * 6) {
      emit(effects, 'spark', b.x + (random() - 0.5) * 16, b.y - 20, LAMP_HEIGHT + 20, { vx: (random() - 0.5) * 34, vy: (random() - 0.5) * 34, vz: 30 + random() * 34, size: 5, life: 1.5 });
    }
  }
}

/** Everything a blade or an arrow can reach for: beasts, the hunters in the dark, and the Herald. */
const foesOf = (game) => [...game.light.hunters.filter((h) => h.place === 'land' && h.seen >= 0.4), ...(game.herald ? [game.herald] : []), ...game.creatures];

Object.assign(Isles, { foesOf, girthOf, hitFoe, parryFlash, wound: hurt, STEP, NO_CONTROLS, LAMP_HEIGHT, FIRST_NIGHT_COINS, createGame, takeUp, announce, updateRoute, step });
})();
