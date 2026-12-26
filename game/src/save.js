// Keeping a voyage: packs a game into plain data, and builds the game again from it. What comes back is checked piece by piece, so
// that a damaged or foreign save is refused whole and never spoils a voyage. The page keeps the save (main.js); this knows no storage.
(() => {
const Isles = (globalThis.Isles ??= {});
const VERSION = 1;
const STATES = ['new', 'active', 'done'];

/** The voyage as plain data. A fight with the Storm Herald is not kept: it waits by its beacon and begins anew. */
function packGame(game) {
  const { player, boat, quests, tasks, trials, loot } = game;
  const round = (v) => Math.round(v * 10) / 10;
  return {
    v: VERSION, seed: game.seed, time: round(game.time),
    clock: round(quests.clock), chosen: quests.chosen, lit: Object.fromEntries(quests.beacons.filter((b) => b.lit).map((b) => [b.id, round(b.litAt)])),
    wonAt: quests.wonAt === null ? null : round(quests.wonAt), firstNight: quests.firstNight, crowned: game.crowned, heraldBeaten: game.heraldBeaten,
    hero: { role: player.role, sex: player.sex },
    player: { x: round(player.x), y: round(player.y), facing: round(player.facing), health: round(player.health), aboard: player.aboard },
    bag: { ...player.bag }, catchWorth: game.catchWorth, charge: round(game.light.charge),
    boat: { x: round(boat.x), y: round(boat.y), heading: round(boat.heading) },
    tasks: { ...tasks, chain: Object.fromEntries(Object.entries(tasks.chain).map(([who, c]) => [who, { ...c }])) },
    stats: { ...game.stats }, found: [...game.found], taught: game.taught, warned: game.light.warned,
    fires: trials.braziers.filter((b) => b.lit && b.group === 'temple').map((b) => b.id),
    open: loot.chests.filter((c) => c.open).map((c) => c.id),
    left: loot.pickups.map((p) => [p.kind, round(p.x), round(p.y), p.amount]),
    alive: game.creatures.map((c) => c.id).filter((id) => id !== undefined),
  };
}

const number = (v, least = -1e9, most = 1e9) => {
  if (typeof v !== 'number' || !Number.isFinite(v) || v < least || v > most) throw new Error('not a number a voyage can have');
  return v;
};
const count = (v) => Math.floor(number(v, 0, 1e6));
const list = (v) => {
  if (!Array.isArray(v)) throw new Error('not a list');
  return v;
};

/** Who the voyage is sailed by. Saves from before there was a choice hold no hero: theirs was the Voyager. */
function heroOf(data) {
  if (data.hero === undefined) return Isles.DEFAULT_HERO;
  if (!Isles.isHero(data.hero)) throw new Error('not a hero of the isles');
  return { role: data.hero.role, sex: data.hero.sex };
}

/** The game a save holds, or null when it is not one. */
function unpackGame(data) {
  try {
    if (data?.v !== VERSION) return null;
    const game = Isles.createGame(count(data.seed), { finale: true, hero: heroOf(data) });
    const { player, boat, quests, tasks, trials, loot, world } = game;
    game.time = number(data.time, 0);
    quests.clock = number(data.clock, 0);
    for (const b of quests.beacons) {
      if (!Object.hasOwn(data.lit, b.id)) continue;
      b.lit = true;
      b.litAt = number(data.lit[b.id], 0);
    }
    const all = quests.beacons.every((b) => b.lit);
    quests.chosen = quests.beacons.some((b) => b.id === data.chosen && !b.lit) ? data.chosen : null;
    game.heraldBeaten = data.heraldBeaten === true || all;
    if (all) {
      game.over = 'won';
      quests.wonAt = number(data.wonAt ?? data.clock, 0);
      quests.firstNight = data.firstNight === true;
      game.crowned = data.crowned === true;
    }
    for (const item of Object.keys(player.bag)) player.bag[item] = count(data.bag[item] ?? 0);
    game.catchWorth = count(data.catchWorth);
    game.light.charge = number(data.charge, 0, 100);
    game.stars = player.bag.shards;
    player.maxHealth = Isles.vigour(player.bag, Isles.roleOf(player).health);
    player.health = Math.max(1, Math.min(player.maxHealth, number(data.player.health)));
    player.facing = number(data.player.facing);

    // Where one stands must be somewhere one can stand; failing that, the nearest dock will do.
    const [x, y] = [number(data.player.x), number(data.player.y)];
    const [bx, by] = [number(data.boat.x), number(data.boat.y)];
    const far = (d) => Math.hypot(d.shore.x - x, d.shore.y - y);
    const dock = world.docks.reduce((a, b) => (far(b) < far(a) ? b : a));
    if (world.isSea(bx, by)) Object.assign(boat, { x: bx, y: by, heading: number(data.boat.heading) });
    else Object.assign(boat, dock.mooring);
    if (data.player.aboard === true) Object.assign(player, { aboard: true, x: boat.x, y: boat.y });
    else if (world.isWalkable(x, y) && !world.inLava(x, y)) Object.assign(player, { x, y });
    else Object.assign(player, dock.shore);

    for (const id of Isles.ERRANDS) if (STATES.includes(data.tasks[id])) tasks[id] = data.tasks[id];
    tasks.slimesBeaten = count(data.tasks.slimesBeaten);
    for (const [who, chain] of Object.entries(tasks.chain)) {
      const kept = data.tasks.chain[who];
      Object.assign(chain, { step: Math.min(count(kept.step), Isles.CHAINS[who].length), active: kept.active === true, from: count(kept.from) });
    }
    for (const what of Object.keys(game.stats)) game.stats[what] = count(data.stats[what] ?? 0);
    const names = world.sights.map((s) => s.id);
    game.found = new Set(list(data.found).filter((id) => names.includes(id)));
    game.taught = data.taught === true;
    game.light.warned = data.warned === true;

    const fires = list(data.fires);
    for (const b of trials.braziers) b.lit = b.group === 'temple' ? fires.includes(b.id) : quests.beacons.find((q) => q.id === 'ember').lit;
    const open = list(data.open);
    for (const c of loot.chests) c.open = open.includes(c.id);
    const kinds = ['coins', ...Object.keys(Isles.LOOT_NAMES), 'crate'];
    loot.pickups = list(data.left).map(([kind, px, py, amount]) => {
      if (!kinds.includes(kind)) throw new Error('not a thing of the isles');
      return { kind, x: number(px), y: number(py), amount: count(amount) };
    });
    const alive = new Set(list(data.alive));
    game.creatures = game.creatures.filter((c) => alive.has(c.id));
    Isles.updateRoute(game);
    return game;
  } catch {
    return null;
  }
}

/** A save in a few words, for the title. */
function describeSave(data) {
  const lit = Object.keys(data.lit).length;
  return `${Isles.ROLES[heroOf(data).role].name}  ·  Day ${Isles.timeOfDay(data.clock).day}  ·  ${lit}/7 beacons  ·  ${data.bag.coins} coins${lit === 7 ? '  ·  Dawnkeeper' : ''}`;
}

Object.assign(Isles, { SAVE_VERSION: VERSION, heroOf, packGame, unpackGame, describeSave });
})();
