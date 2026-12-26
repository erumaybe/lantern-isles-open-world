// What each lighthouse asks before it burns. Every beacon has its own trial: Harbor Light none, Shell Light a flask
// of oil, Dune Light a fight, Ash Light the Ember, Moss Light the Keeper's flint, Fern Light the Sun Temple's three
// braziers in the right order, and Ember Light two braziers burning at once.
(() => {
const Isles = (globalThis.Isles ??= {});
const { KINDS, guardsOf } = Isles;

const PAIR_WINDOW = 5; // seconds the first of Ember Light's braziers burns alone
const SIGN_NAMES = { sun: 'Sun', moon: 'Moon', star: 'Star', flame: 'Fire' };
const OIL_PRICE = 8;
const BREAD_PRICE = 5;
const BLADE_PRICE = 30;
const KEEPER = { x: 1845, y: 1545 };
const MARKET = { x: 2010, y: 1500 };
const PILGRIM = { x: 4185, y: 1072 };

function createTrials(world, random) {
  const order = ['sun', 'moon', 'star'];
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return {
    braziers: world.braziers.map((b) => ({ ...b, lit: false })),
    order, // the temple's signs, left to right
    pairLeft: 0, // seconds until a lone brazier at Ember Light dies
    beamAge: Infinity, // seconds since the temple sent its sunbeam to Fern Light
  };
}

const groupOf = (trials, group) => trials.braziers.filter((b) => b.group === group);
const litIn = (trials, group) => groupOf(trials, group).filter((b) => b.lit).length;
const orderText = (trials) => trials.order.map((s) => SIGN_NAMES[s]).join(', ');

/** Lights a brazier, and the beacon it belongs to when that completes the trial. Returns what to say. */
function lightBrazier(game, brazier) {
  const { trials } = game;
  const [id, name] = brazier.group === 'temple' ? ['fern', 'Fern Light'] : ['ember', 'Ember Light'];
  if (Isles.heraldBars(game, id)) {
    game.sounds.push('wrong');
    return `The Storm Herald's wind blows it out! Beat the Herald to win ${name}`;
  }
  if (brazier.group === 'temple') {
    if (trials.order[litIn(trials, 'temple')] !== brazier.sign) {
      for (const b of groupOf(trials, 'temple')) b.lit = false;
      game.sounds.push('wrong');
      return `Wrong order! The temple shows, left to right: ${orderText(trials)}`;
    }
    brazier.lit = true;
    game.sounds.push('brazier');
    const count = litIn(trials, 'temple');
    if (count < 3) return `${SIGN_NAMES[brazier.sign]} brazier burns: ${count} of 3`;
    trials.beamAge = 0;
    return lightBeacon(game, 'fern', 'The temple\'s sunbeam lights Fern Light!');
  }
  brazier.lit = true;
  game.sounds.push('brazier');
  if (litIn(trials, 'pair') < 2) {
    trials.pairLeft = PAIR_WINDOW;
    return `One burns! Light the other within ${PAIR_WINDOW} seconds`;
  }
  trials.pairLeft = 0;
  return lightBeacon(game, 'ember', 'Both fires leap up: Ember Light burns!');
}

/** Sets a beacon burning and gives its reward. game.js notices and celebrates. */
function lightBeacon(game, id, text) {
  const { quests, player } = game;
  const beacon = quests.beacons.find((b) => b.id === id);
  beacon.lit = true;
  beacon.litAt = quests.clock;
  if (quests.chosen === id) quests.chosen = null;
  player.bag.coins += 10;
  player.health = Math.min(player.maxHealth, player.health + 20);
  return `${text ?? `${beacon.name} is burning!`}  ${quests.beacons.filter((b) => b.lit).length} of 7`;
}

function stepTrials(game, dt) {
  const { trials } = game;
  trials.beamAge += dt;
  if (trials.pairLeft <= 0) return;
  trials.pairLeft = Math.max(0, trials.pairLeft - dt);
  if (trials.pairLeft > 0) return;
  for (const b of groupOf(trials, 'pair')) b.lit = false;
  game.sounds.push('wrong');
  Isles.announce(game, `The first fire died. Light both within ${PAIR_WINDOW} seconds`);
}

const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/** The way to a chest: its guards first, once they are near. */
function toChest(game, chest, name, hint) {
  const guards = guardsOf(game, chest.id);
  if (guards.length > 0 && far(game.player, chest) < 320) {
    const foe = guards.reduce((a, b) => (far(b, game.player) < far(a, game.player) ? b : a));
    return { x: foe.x, y: foe.y, name, hint: `Beat the guards: ${guards.length} left`, foe };
  }
  return { x: chest.x, y: chest.y + 24, name, hint };
}

/** The nearest oil on the way to the beacon. */
function toOil(game, beacon) {
  const { loot, player, world } = game;
  const home = (p) => world.nearestIsland(p.x, p.y).id;
  const leg = (a, b) => far(a, b) + (home(a) === home(b) ? 0 : 1600);
  const places = [
    ...loot.pickups.filter((p) => p.kind === 'oil').map((p) => ({ at: p, step: () => ({ x: p.x, y: p.y, name: 'Oil flask', hint: 'Pick up the oil flask' }) })),
    ...loot.chests.filter((c) => !c.open && c.gives.oil).map((c) => ({ at: c, step: () => toChest(game, c, 'Oil chest', 'Open the chest: it holds oil') })),
  ];
  if (player.bag.coins >= OIL_PRICE || places.length === 0) {
    places.push({ at: MARKET, step: () => ({ x: MARKET.x, y: MARKET.y + 40, name: 'Market', hint: `Buy it at the market (${OIL_PRICE} coins)` }) });
  }
  const cost = ({ at }) => leg(player, at) + leg(at, beacon);
  return places.reduce((a, b) => (cost(b) < cost(a) ? b : a)).step();
}

/**
 * How a beacon stands: `ready` when E at its door lights it; `need`, what is missing, in a few words with a count;
 * `help`, said when someone tries too soon; and `step`, the next place to go for it: {x, y, hint}.
 */
function trialOf(game, beacon) {
  const trial = ownTrial(game, beacon);
  // The last beacon's Herald comes after what the beacon itself asks, or before it where that is done by fire bowls.
  if (!Isles.heraldBars(game, beacon.id) || !(trial.ready || ['fern', 'ember'].includes(beacon.id))) return trial;
  const h = game.herald;
  const arena = h ?? Isles.arenaOf(beacon);
  return {
    ready: false,
    need: h ? `Storm Herald ${h.health}/${Isles.HERALD.health}` : 'The Storm Herald guards it',
    help: 'The Storm Herald guards the last beacon. Beat it first',
    step: { x: arena.x, y: arena.y, name: 'Storm Herald', hint: h?.shroud ? 'Flare your lantern close by: R' : 'Dodge the lightning, then strike', foe: h },
  };
}

function ownTrial(game, beacon) {
  const { player, trials, tasks, loot } = game;
  const { bag } = player;
  const door = (hint) => ({ x: beacon.x, y: beacon.y + 34, hint });
  const ready = (need) => ({ ready: true, need, step: door('Press E at the tower door') });
  switch (beacon.id) {
    case 'shell':
      if (bag.oil > 0) return ready('Oil 1/1: ready to light');
      return { ready: false, need: 'Needs Oil 0/1', help: 'Shell Light needs Oil: find a flask in a chest, or buy one from the merchant', step: toOil(game, beacon) };
    case 'dune': {
      const [king] = guardsOf(game, beacon.id);
      if (!king) return ready('Guard beaten 1/1: go light it');
      return { ready: false, need: `Guarded: King Crab ${king.health}/${KINDS.king.health}`, help: 'The King Crab guards Dune Light. Beat it with your sword', step: { x: king.x, y: king.y, hint: 'Beat the King Crab (click)', foe: king } };
    }
    case 'ash': {
      if (bag.heart > 0) return ready('Ember 1/1: ready to light');
      const chest = loot.chests.find((c) => c.gives.heart);
      return { ready: false, need: 'Needs Ember 0/1', help: 'Ash Light needs the Ember: it lies in a chest on the volcano path', step: toChest(game, chest, 'Ember chest', 'Find the chest by the volcano') };
    }
    case 'moss': {
      if (bag.flint > 0) return ready('Flint 1/1: ready to light');
      const lost = loot.pickups.find((p) => p.kind === 'key');
      const fetching = tasks.key === 'active' && lost;
      const step = fetching ? { x: lost.x, y: lost.y, hint: "Find the Keeper's lost key" } : { x: KEEPER.x, y: KEEPER.y + 34, hint: bag.key > 0 ? 'Bring the key to the Keeper' : 'Talk to the Keeper in the village' };
      return { ready: false, need: fetching ? 'Needs Flint 0/1 · Key 0/1' : 'Needs Flint 0/1', help: 'Moss Light needs Flint: ask the Keeper in Lantern Village', step };
    }
    case 'fern':
      return { ready: false, need: `Needs Temple Braziers ${litIn(trials, 'temple')}/3`, help: 'Fern Light waits for a sunbeam: solve the Sun Temple on Sunspit Isle', step: { x: 4270, y: 1112, name: 'Sun Temple', hint: "Copy the temple signs, in order" } };
    case 'ember': {
      const left = groupOf(trials, 'pair').filter((b) => !b.lit);
      const next = left.reduce((a, b) => (far(b, player) < far(a, player) ? b : a), left[0]);
      return {
        ready: false,
        need: trials.pairLeft > 0 ? `Braziers 1/2 · ${trials.pairLeft.toFixed(1)} s left!` : 'Needs both braziers 0/2',
        help: `Ember Light needs both its braziers lit within ${PAIR_WINDOW} seconds`,
        step: { x: next.x, y: next.y + 34, hint: trials.pairLeft > 0 ? 'Run to the other brazier!' : `Light both within ${PAIR_WINDOW} seconds` },
      };
    }
    default:
      return ready('Ready to light');
  }
}

Object.assign(Isles, { PAIR_WINDOW, SIGN_NAMES, OIL_PRICE, BREAD_PRICE, BLADE_PRICE, ELDER: KEEPER, MARKET, PILGRIM, createTrials, groupOf, litIn, lightBrazier, lightBeacon, stepTrials, trialOf });
})();
