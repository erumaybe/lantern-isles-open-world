// Loot: chests to open on land, and flasks, coins and floating crates picked up by touch.
(() => {
const Isles = (globalThis.Isles ??= {});
const { CHART, SHARD_SPOTS, SHELL_SPOTS, TREASURES } = Isles;
const LOOT_NAMES = { oil: 'lamp oil', bread: 'bread', coins: 'coins', wind: 'Wind Charm', heart: 'the Ember', key: 'Lantern Key', shells: 'moon shell', wood: 'driftwood', glimmer: 'glimmer', shards: 'star shard' };

const RELICS = { wind: 'Wind Charm: a faster boat!', heart: 'The Ember! It lights Ash Light, and warms your heart.', chart: CHART };

// A chest with `guards` stays shut until the creatures around it are beaten.
const CHESTS = [
  { x: 2310, y: 1600, gives: { bread: 1, coins: 5 } },
  { x: 1480, y: 1010, gives: { oil: 1, coins: 8 }, guards: ['slime', 'slime'] },
  { x: 640, y: 1420, gives: { bread: 1, coins: 12 }, guards: ['slime'] },
  { x: 1330, y: 1960, gives: { oil: 1, coins: 6 }, guards: ['slime'] },
  { x: 4270, y: 1052, gives: { wind: 1, coins: 15 }, relic: true },
  { x: 3850, y: 1180, gives: { oil: 1, coins: 6 }, guards: ['crab'] },
  { x: 4800, y: 900, gives: { oil: 1, coins: 10 }, guards: ['crab', 'crab'] },
  { x: 4420, y: 1500, gives: { oil: 1, bread: 1 }, guards: ['crab'] },
  { x: 3000, y: 3540, gives: { oil: 1, coins: 12 }, guards: ['ember'] },
  { x: 3050, y: 3245, gives: { heart: 1, coins: 15 }, relic: true, guards: ['ember', 'ember'] },
  { x: 3900, y: 3480, gives: { oil: 1, bread: 1 }, guards: ['ember'] },
  { x: 3722, y: 1590, gives: { chart: 1, bread: 1, coins: 15 } }, // at the foot of the watchtower
  { x: 1300, y: 1214, gives: { bread: 1, coins: 12 } }, // beside the falls
  ...TREASURES,
];
const PICKUPS = [
  { kind: 'oil', x: 960, y: 1000 }, { kind: 'key', x: 1430, y: 1090 },
  { kind: 'bread', x: 1240, y: 1010 }, { kind: 'bread', x: 5060, y: 1130 }, { kind: 'bread', x: 4060, y: 3000 },
];
const CRATES = [[3000, 1560], [2860, 850], [3300, 1980], [2250, 2560], [4700, 2150], [1500, 2560]];

function createLoot(world, random) {
  const chests = [...CHESTS, { ...world.cave.chest, gives: { shards: 1, coins: 25, glimmer: 1 }, hidden: true, relic: true }].map((c, i) => {
    const spot = { x: c.x, y: c.y };
    world.pushOut(spot, 22);
    return { guards: [], ...c, ...spot, id: `chest-${i}`, open: false };
  });
  const pickups = PICKUPS.map((p) => ({ ...p, amount: 1 }));
  // Coins along the roads reward staying on the route and exploring its branches.
  for (const road of world.roads) {
    for (let i = 14; i < road.length - 8; i += 13) {
      const [x, y] = road[i];
      const spot = { x: x + (random() - 0.5) * 30, y: y + (random() - 0.5) * 30 };
      if (!world.isBlocked(spot.x, spot.y, 14) && world.isWalkable(spot.x, spot.y)) pickups.push({ kind: 'coins', ...spot, amount: 1 });
    }
  }
  for (const [x, y] of SHELL_SPOTS) pickups.push({ kind: 'shells', x, y, amount: 1 });
  for (const [x, y] of SHARD_SPOTS) pickups.push({ kind: 'shards', x, y, amount: 1 });
  for (const [x, y] of CRATES) {
    if (world.isSea(x, y)) pickups.push({ kind: 'crate', x, y, amount: 1 });
  }
  return { chests, pickups };
}

/** Takes everything the player (or their boat) touches and hands each to `onTake(pickup)`. */
function collectLoot(loot, x, y, aboard, onTake) {
  loot.pickups = loot.pickups.filter((p) => {
    const afloat = p.kind === 'crate';
    if (afloat !== aboard || Math.hypot(p.x - x, p.y - y) > (afloat ? 62 : 32)) return true;
    onTake(p);
    return false;
  });
}

/** Puts a chest's contents in the bag and says what they were. */
function openChest(chest, bag) {
  chest.open = true;
  const said = [];
  for (const [item, count] of Object.entries(chest.gives)) {
    bag[item] += count;
    said.push(RELICS[item] ?? `+${count} ${LOOT_NAMES[item]}`);
  }
  return said.join('  ');
}

Object.assign(Isles, { LOOT_NAMES, createLoot, collectLoot, openChest });
})();
