// Scenes for screenshots (?shot=aiming, dodge, parry, king, beacon, walk, sail, ember, temple, guard, keeper, night, dawn, lantern, shades, herald, storm, fishing, won or wonlate): each sets a moment of a voyage, then plays it on
// with the game's own step and controls, so what is photographed is the running game. Each returns where the
// camera looks: yaw along the map (0 is east, a quarter turn is south), pitch down, zoom out.
(() => {
const Isles = (globalThis.Isles ??= {});
const { announce, blowIn, createCreature, NO_CONTROLS, step, updateRoute } = Isles;
const { FIRST_NIGHT } = Isles;

function light(game, ids) {
  for (const b of game.quests.beacons) b.lit = ids.includes(b.id);
}
function play(game, seconds, controls) {
  for (let i = 0; i < seconds * 60; i++) step(game, { ...NO_CONTROLS, ...controls });
}

/** Plays on, `controls(game)` deciding each step, until `done(game)`; at most 12 seconds. */
function playUntil(game, done, controls = () => ({})) {
  for (let i = 0; i < 720 && !done(game); i++) step(game, { ...NO_CONTROLS, ...controls(game) });
}
const towards = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);

/** The marks of a long voyage, for the ending's numbers. */
function voyaged(game) {
  Object.assign(game.stats, { earned: 486, fish: 7, shells: 6, crates: 3, flares: 14, foes: 27, water: 1, pears: 1 });
  Object.assign(game.tasks, { key: 'done', slimes: 'done', parcel: 'done', shells: 'done', frames: 'done', glass: 'done' });
  for (const [who, step] of Object.entries({ wren: 2, tilda: 3, bram: 3, fen: 2 })) game.tasks.chain[who].step = step;
  game.player.bag.shards = game.stars = 6;
  for (const id of ['falls', 'tower', 'cave']) game.found.add(id);
  game.quests.wonAt = 1493;
  game.quests.firstNight = false;
}

const only = (game, keep) => (game.creatures = game.creatures.filter(keep));

const SCENES = {
  /** The Archer at dusk, bow fully drawn on the King Crab, which an arrow has already stung. */
  aiming(game) {
    Isles.takeUp(game, { role: 'archer', sex: 'f' });
    light(game, ['harbor', 'moss', 'shell']);
    Object.assign(game.player.bag, { oil: 1, bread: 3, coins: 52, lamp: 1, shards: 1 });
    game.stars = 1;
    game.tasks.key = 'done';
    game.quests.clock = 506;
    game.quests.chosen = 'dune';
    game.taught = game.light.warned = true;
    only(game, (c) => c.guards === 'dune');
    const [king] = game.creatures;
    const { player } = game;
    Object.assign(player, { x: king.x - 215, y: king.y + 150, health: 82 });
    king.health = 13;
    const aim = towards(player, king);
    play(game, 1.05, { aiming: true, aim });
    announce(game, '');
    return { yaw: aim - 0.03, pitch: 0.2, zoom: 1, sight: { angle: aim, foe: king } };
  },
  /** On the harbour road: a slime leaps, and the hero rolls through it. */
  dodge(game) {
    light(game, []);
    Object.assign(game.player.bag, { oil: 1, bread: 2, coins: 14 });
    Object.assign(game.tasks, { key: 'active', shells: 'active' });
    game.player.bag.shells = 2;
    game.quests.clock = 144;
    game.quests.chosen = 'harbor';
    game.taught = true;
    const { player } = game;
    Object.assign(player, { x: 2330, y: 1412, facing: 0 });
    const slime = createCreature('slime', 2388, 1410, game.random);
    slime.facing = Math.PI;
    game.creatures = [slime];
    playUntil(game, () => blowIn(slime) !== null && blowIn(slime) < 0.055);
    step(game, { ...NO_CONTROLS, dodge: true, moveX: -0.1, moveY: 0.99 });
    play(game, 0.34, {});
    return { yaw: 0.19, pitch: 0.23, zoom: 1.22, shift: 0.06 };
  },
  /** A crab's claw meets the sword at the right moment. */
  parry(game) {
    light(game, ['harbor', 'moss']);
    Object.assign(game.player.bag, { oil: 1, bread: 2, coins: 38 });
    game.quests.clock = 302;
    game.quests.chosen = 'shell';
    game.taught = true;
    const { player } = game;
    const dock = game.world.dockById['sand-dock'];
    Object.assign(game.boat, { x: dock.mooring.x - 10, y: dock.shore.y - 66, heading: 0.3 });
    Object.assign(player, { x: dock.shore.x + 8, y: dock.shore.y + 14, health: 82 });
    const crab = createCreature('crab', player.x - 26, player.y - 52, game.random);
    game.creatures = [crab];
    playUntil(game, () => player.parried > 0, () => ({ parry: blowIn(crab) !== null && blowIn(crab) < 0.1, aim: towards(player, crab) }));
    play(game, 0.1, {});
    return { yaw: 3.5, pitch: 0.24, zoom: 1.1, shift: 0 };
  },
  /** Dune Light: the King Crab's slam is parried, and the sword answers. */
  king(game) {
    light(game, ['harbor', 'moss', 'shell']);
    Object.assign(game.player.bag, { oil: 1, bread: 2, coins: 46 });
    Object.assign(game.boat, { x: 5590, y: 1330, heading: 2.6 });
    game.quests.clock = 360;
    game.quests.chosen = 'dune';
    game.taught = true;
    only(game, (c) => c.guards === 'dune');
    const [king] = game.creatures;
    const { player } = game;
    Object.assign(player, { x: king.x + 66, y: king.y + 64, health: 68, stamina: 55 });
    king.health = 13;
    playUntil(game, () => player.parried > 0, () => ({ parry: blowIn(king) !== null && blowIn(king) < 0.1, aim: towards(player, king) }));
    play(game, 1.15, {});
    const aim = towards(player, king);
    playUntil(game, () => !king.open, () => ({ attack: true, aim, moveX: Math.cos(aim), moveY: Math.sin(aim) }));
    play(game, 0.32, { moveX: Math.cos(aim), moveY: Math.sin(aim) });
    step(game, { ...NO_CONTROLS, attack: true, aim });
    play(game, 0.15, {});
    return { yaw: 3.5, pitch: 0.28, zoom: 1.35, shift: 0 };
  },
  /** Ash Light catches at night: its beams sweep under a dark sky, over the lava's glow. */
  beacon(game) {
    SCENES.ember(game, 1.7, FIRST_NIGHT + 90);
    return { yaw: -1.12, pitch: -0.03, zoom: 1.72 };
  },
  /** On foot through Lantern Village in the morning, on the way to Harbor Light. */
  walk(game) {
    light(game, []);
    Object.assign(game.player.bag, { oil: 1, bread: 2, coins: 12 });
    Object.assign(game.tasks, { key: 'active', parcel: 'active' });
    game.player.bag.parcel = 1;
    game.quests.clock = 144;
    game.quests.chosen = 'harbor';
    Object.assign(game.player, { x: 1700, y: 1484 });
    play(game, 0.68, { moveX: 1, moveY: 0.13 });
    return { yaw: -0.07, pitch: 0.21, zoom: 1.0, shift: 0.02 };
  },
  /** Under sail from Fernhollow to Sunspit, with the sun low over the sea. */
  sail(game) {
    light(game, ['harbor', 'fern', 'moss']);
    Object.assign(game.player.bag, { oil: 1, bread: 2, coins: 38, boots: 1 });
    Object.assign(game.tasks, { key: 'done', slimes: 'done', parcel: 'active', slimesBeaten: 3 });
    game.player.bag.parcel = 1;
    game.quests.clock = 540;
    game.quests.chosen = 'shell';
    Object.assign(game.boat, { x: 2700, y: 1560, heading: -0.05 });
    Object.assign(game.player, { x: 2700, y: 1560, aboard: true });
    play(game, 1.6, { moveX: 1, moveY: -0.05 });
    return { yaw: 0.36, pitch: 0.17, zoom: 0.95, shift: 0.02 };
  },
  /** The Sun Temple, one brazier right and the hero on the way to the second. */
  temple(game) {
    light(game, ['harbor', 'moss', 'shell']);
    Object.assign(game.player.bag, { oil: 1, bread: 3, coins: 34, parcel: 1 });
    Object.assign(game.boat, { x: 3395, y: 1290, heading: 0.4 });
    Object.assign(game.tasks, { key: 'done', slimes: 'active', slimesBeaten: 2, parcel: 'active' });
    game.quests.clock = 288;
    game.quests.chosen = 'fern';
    const [first, second] = game.trials.order.map((sign) => game.trials.braziers.find((b) => b.sign === sign));
    Object.assign(game.player, { x: first.x, y: first.y + 34 });
    play(game, 0.01, { interact: true });
    Object.assign(game.player, { x: second.x + 24, y: second.y + 84 });
    play(game, 0.2, { moveX: -0.2, moveY: -1 });
    return { yaw: -1.62, pitch: 0.13, zoom: 1.6, shift: 0.09 };
  },
  /** Dune Light: the King Crab, half beaten, and a swing on its way. */
  guard(game) {
    light(game, ['harbor', 'moss', 'shell']);
    Object.assign(game.player.bag, { oil: 1, bread: 2, coins: 46 });
    Object.assign(game.boat, { x: 3395, y: 1290, heading: 0.4 });
    game.quests.clock = 360;
    game.quests.chosen = 'dune';
    only(game, (c) => c.guards === 'dune');
    const [king] = game.creatures;
    Object.assign(game.player, { x: king.x - 124, y: king.y + 24, health: 68 });
    king.health = 6;
    play(game, 0.3, {});
    const aim = Math.atan2(king.y - game.player.y, king.x - game.player.x);
    play(game, 0.02, { attack: true, aim });
    play(game, 0.05, {});
    return { yaw: -0.85, pitch: 0.17, zoom: 1.2, shift: -0.04 };
  },
  /** Lantern Village: the Keeper asks for the lost key. */
  keeper(game) {
    light(game, ['harbor']);
    Object.assign(game.player.bag, { oil: 0, bread: 1, coins: 16, parcel: 1 });
    game.tasks.parcel = 'active';
    game.quests.clock = 86;
    game.quests.chosen = 'moss';
    Object.assign(game.player, { x: 1800, y: 1500 });
    play(game, 0.1, { moveX: 0.8, moveY: 0.7 });
    play(game, 0.01, { interact: true });
    play(game, 0.5, {});
    return { yaw: 0.12, pitch: 0.2, zoom: 1.05, shift: 0.08 };
  },
  /** Ash Light flares up with the Ember, at dusk. */
  ember(game, seen = 0.75, clock = 598) {
    light(game, ['harbor', 'fern', 'moss', 'shell', 'dune']);
    Object.assign(game.player.bag, { oil: 1, bread: 2, coins: 88, wind: 1, heart: 1, boots: 1 });
    Object.assign(game.tasks, { key: 'done', slimes: 'done', parcel: 'done', slimesBeaten: 4 });
    Object.assign(game.boat, { x: 2480, y: 2530, heading: -0.4 });
    Object.assign(game.player, { x: 2728, y: 3132, maxHealth: 140, health: 126 });
    game.quests.clock = clock;
    game.quests.chosen = 'ash';
    game.taught = true;
    only(game, (c) => Math.hypot(c.x - 2728, c.y - 3132) > 700); // a quiet moment
    game.loot.chests.find((c) => c.gives.heart).open = true;
    play(game, 6.4, {});
    play(game, 0.01, { interact: true });
    play(game, seen, {});
    if (seen !== 0.75) return {};
    play(game, 0.38, { moveX: 0.1, moveY: 1 });
    play(game, 0.05, { moveX: 0.4, moveY: -0.9 });
    return { yaw: -1.12, pitch: 0.05, zoom: 1.5 };
  },
  won(game, clock = 576) {
    game.finale = false; // the ending is what is wanted, not the fight before it
    light(game, ['harbor', 'fern', 'moss', 'shell', 'dune', 'ash']);
    game.trials.braziers.find((b) => b.id === 'ember-west').lit = true;
    game.trials.pairLeft = 3;
    Object.assign(game.player, { x: 4360, y: 3124 });
    game.quests.clock = clock;
    play(game, 0.01, { interact: true });
    play(game, 1, {});
    return { ending: { ...Isles.startEnding(game), stage: 'ceremony', at: 7, total: 24 } };
  },
  /** The ending's film: the dawn over Fernhollow. */
  finale(game) {
    const { ending } = SCENES.won(game);
    game.effects.particles = [];
    return { ending: { ...ending, stage: 'film', at: 14.6, total: 14.6 } };
  },
  /** The villagers name the hero Dawnkeeper, at the end of a full voyage. */
  ceremony(game) {
    const { ending } = SCENES.won(game);
    voyaged(game);
    ending.at = 5.6;
    for (let i = 0; i < 40; i++) Isles.stepEnding(game, ending, 1 / 30);
    return { ending };
  },
  stats(game) {
    const { ending } = SCENES.won(game);
    voyaged(game);
    return { ending: { ...ending, stage: 'stats', at: 3 } };
  },
  credits(game) {
    const { ending } = SCENES.won(game);
    return { ending: { ...ending, stage: 'credits', at: 5.4 } };
  },
  /** The Smugglers' Cave at dusk: blue crystals, and the chest at the back. */
  cave(game) {
    light(game, ['harbor', 'shell']);
    Object.assign(game.player.bag, { oil: 1, bread: 2, coins: 74, glimmer: 2, chart: 1, shards: 2, lamp: 1 });
    game.stars = 2;
    game.player.maxHealth = game.player.health = 110;
    Object.assign(game.tasks, { key: 'active' });
    Object.assign(game.tasks.chain.fen, { step: 1, active: true });
    game.quests.clock = 565;
    game.quests.chosen = 'moss';
    game.creatures = [];
    game.light.warned = true;
    const { cave } = game.world;
    const at = (out, side = 0) => ({ x: cave.x + Math.cos(cave.turn) * out - Math.sin(cave.turn) * side, y: cave.y + Math.sin(cave.turn) * out + Math.cos(cave.turn) * side });
    Object.assign(game.player, at(112, -6));
    play(game, 0.12, { moveX: -Math.cos(cave.turn), moveY: -Math.sin(cave.turn) });
    game.toast.age = 0.4;
    return { yaw: cave.turn + Math.PI + 0.2, pitch: 0.12, zoom: 0.92, shift: 0.04 };
  },
  /** A star shard in the grass by day. */
  shard(game) {
    light(game, ['harbor']);
    Object.assign(game.player.bag, { oil: 1, bread: 2, coins: 44, shards: 1 });
    game.stars = 1;
    game.quests.clock = 130;
    game.quests.chosen = 'moss';
    game.creatures = [];
    const [x, y] = Isles.SHARD_SPOTS[0];
    Object.assign(game.player, { x: x + 88, y: y + 40 });
    play(game, 0.2, { moveX: -0.9, moveY: -0.4 });
    return { yaw: 3.5, pitch: 0.2, zoom: 1 };
  },
  /** Old Fen gives the second step of a quest, with others under way. */
  chain(game) {
    light(game, ['harbor', 'moss']);
    Object.assign(game.player.bag, { oil: 1, bread: 3, coins: 62, chart: 1, shards: 1, lamp: 1, fish: 1 });
    game.stars = 1;
    Object.assign(game.tasks, { key: 'done', slimes: 'done', shells: 'done' });
    Object.assign(game.tasks.chain.fen, { step: 1 });
    Object.assign(game.tasks.chain.wren, { step: 0, active: true });
    Object.assign(game.tasks.chain.bram, { step: 1, active: true });
    Object.assign(game.tasks.chain.tilda, { step: 2, active: true });
    Object.assign(game.stats, { fish: 1, flares: 2, water: 1 });
    game.quests.clock = 372;
    game.quests.chosen = 'fern';
    game.creatures = [];
    const { x, y } = Isles.TOWNSFOLK.find((f) => f.id === 'fen');
    Object.assign(game.player, { x: x + 48, y: y + 8 });
    play(game, 0.06, { moveX: -1, moveY: -0.1 });
    play(game, 0.01, { interact: true });
    play(game, 0.6, {});
    announce(game, '');
    return { yaw: -1.9, pitch: 0.14, zoom: 0.85, shift: 0.16 };
  },
  /** The last beacon on the second night: a win all the same, without the First Night bonus. */
  wonlate(game) {
    return SCENES.won(game, FIRST_NIGHT + Isles.CYCLE + 100);
  },
  /** Under sail by night between two burning beacons: the Great Lantern's light, and what circles outside it. */
  lantern(game) {
    light(game, ['harbor', 'moss', 'shell']);
    Object.assign(game.player.bag, { oil: 2, bread: 2, coins: 64, glimmer: 2, lamp: 1, hull: 1, wood: 1, cargo: 1 });
    Object.assign(game.tasks, { key: 'done', frames: 'active', shells: 'done' });
    game.quests.clock = FIRST_NIGHT + 95;
    game.quests.chosen = 'ash';
    game.taught = game.light.warned = true;
    Object.assign(game.boat, { x: 3040, y: 2270, heading: -1.0 });
    Object.assign(game.player, { x: 3040, y: 2270, aboard: true });
    game.light.charge = 82;
    game.creatures = [];
    play(game, 0.7, { moveX: 0.4, moveY: -0.9 });
    for (const [a, out] of [[0.1, 1], [0.8, 1], [-2.8, 1], [-2.3, 1]]) Isles.raise(game, game.light.radius * out + 44, a);
    game.light.lunge = 0.9;
    play(game, 1.3, {});
    announce(game, 'Gloomfins circle the light: press R to flare the lantern');
    return { yaw: -1.0, pitch: 0.3, zoom: 1.5, shift: 0 };
  },
  /** On foot in the woods by night: shades at the edge of the lantern's light. */
  shades(game) {
    light(game, ['harbor']);
    Object.assign(game.player.bag, { oil: 1, bread: 2, coins: 30, glimmer: 1 });
    game.quests.clock = FIRST_NIGHT + 95;
    game.quests.chosen = 'moss';
    game.light.warned = true;
    Object.assign(game.player, { x: 1420, y: 1795 });
    game.creatures = [];
    game.light.charge = 70;
    play(game, 0.6, { moveX: -1, moveY: 0.1 });
    for (const a of [2.5, -2.6, 3.4, -1.7]) Isles.raise(game, game.light.radius + 34, a);
    game.light.lunge = 0.7;
    play(game, 1.1, {});
    return { yaw: 3.05, pitch: 0.3, zoom: 1.35 };
  },
  /** The last fight: the Storm Herald in the Sun Temple's court, calling lightning down. */
  herald(game) {
    light(game, ['harbor', 'ash', 'moss', 'shell', 'dune', 'ember']);
    Object.assign(game.player.bag, { oil: 2, bread: 3, coins: 96, heart: 1, wind: 1, boots: 1, glimmer: 4, lamp: 2 });
    Object.assign(game.tasks, { key: 'done', slimes: 'done', parcel: 'done', shells: 'done' });
    game.quests.clock = FIRST_NIGHT - 12;
    game.quests.chosen = 'fern';
    game.taught = game.light.warned = true;
    game.creatures = [];
    const { player } = game;
    Object.assign(player, { x: 4270, y: 1330, maxHealth: 140, health: 104, stamina: 100 });
    Object.assign(game.weather, { kind: 'storm', storm: 1, rain: 1 });
    play(game, 2.6, {});
    const h = game.herald;
    Object.assign(h, { x: 4335, y: 1195, phase: 3, health: 14, state: 'drift', clock: 0, turn: 0, bolts: [] });
    Object.assign(player, { x: 4330, y: 1300 });
    play(game, 0.5, {});
    play(game, 0.42, { moveX: -1, moveY: 0.1 });
    playUntil(game, () => h.bolts.some((b) => b.fallen), () => ({ moveX: -0.9, moveY: -0.3 }));
    step(game, { ...NO_CONTROLS, attack: true, aim: towards(player, h) });
    play(game, 0.09, {});
    Object.assign(h, { x: 4320, y: 1185 });
    game.weather.flash = 0.3;
    announce(game, '');
    return { yaw: -1.3, pitch: 0.22, zoom: 1.2, shift: -0.12 };
  },
  /** Sailing into a storm at dusk, with Shell Light burning through the rain. */
  storm(game) {
    light(game, ['harbor', 'shell']);
    Object.assign(game.player.bag, { oil: 1, bread: 2, coins: 41, wood: 1, hull: 1, cargo: 1 });
    Object.assign(game.tasks, { frames: 'active' });
    game.quests.clock = 560;
    game.quests.chosen = 'ash';
    game.creatures = [];
    game.light.warned = true;
    Object.assign(game.weather, { kind: 'storm', left: 60, storm: 1, rain: 1, windAngle: 0.9, nextFlash: 99 });
    Object.assign(game.boat, { x: 2560, y: 2010, heading: -0.45 });
    Object.assign(game.player, { x: 2560, y: 2010, aboard: true });
    play(game, 1.6, { moveX: 0.9, moveY: -0.42 });
    Object.assign(game.weather, { flash: 0.72, strike: { x: game.player.x + 1500, y: game.player.y + 260, at: game.time } });
    announce(game, 'Wind and waves push your boat. Lit beacons reach further in a storm');
    return { yaw: -0.5, pitch: 0.16, zoom: 1.1, shift: 0.03 };
  },
  /** A fish on the line in the harbour shallows, and friends asking for deliveries. */
  fishing(game) {
    light(game, ['harbor']);
    Object.assign(game.player.bag, { oil: 1, bread: 2, coins: 34, fish: 2, wood: 1, glimmer: 1, cargo: 1 });
    Object.assign(game.tasks, { frames: 'active', shells: 'active' });
    game.catchWorth = 12;
    game.quests.clock = 415;
    game.quests.chosen = 'shell';
    game.creatures = [];
    Object.assign(game.player, { x: 2520, y: 1678 });
    play(game, 0.01, { interact: true });
    playUntil(game, (g) => g.fishing?.state === 'bite');
    if (game.fishing) game.fishing.fish = 'sunfish';
    play(game, 0.01, { interact: true });
    if (game.fishing) Object.assign(game.fishing, { pulls: 1, zone: 0.42, mark: 0.3, way: 1 });
    play(game, 0.26, {});
    announce(game, '');
    return { yaw: 0.02, pitch: 0.24, zoom: 1.0, shift: -0.08 };
  },
  /** Lantern Village by night: lamps, windows and fireflies. */
  night(game) {
    const angle = SCENES.walk(game);
    game.quests.clock = FIRST_NIGHT + 120;
    return angle;
  },
  /** The same road as the sun comes back. */
  dawn(game) {
    const angle = SCENES.walk(game);
    game.quests.clock = FIRST_NIGHT + 252 + 60;
    return angle;
  },
};

/** Stages the named scene on a fresh game and returns its camera; null when there is none by that name. */
function stageShot(name, game) {
  if (!(name in SCENES)) return null;
  announce(game, '');
  const angle = SCENES[name](game);
  updateRoute(game);
  return angle;
}

Object.assign(Isles, { stageShot });
})();
