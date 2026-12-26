// The villagers' quest chains: Wren, Tilda, Bram and Old Fen each ask for one thing after another. None is needed to win. Most count
// what a voyage does anyway: beacons lit, slimes beaten, fish caught. (Wren's shell hunt, the first of the four, is in villagers.js.)
// game.tasks.chain[who] is {step, active, from}: which step they are at, whether it was taken on, and the count when it was.
(() => {
const Isles = (globalThis.Isles ??= {});
const { goodbye, TOWNSFOLK } = Isles;

const lit = (game) => game.quests.beacons.filter((b) => b.lit).length;
const placeOf = (id) => TOWNSFOLK.find((f) => f.id === id);
/** What each upgrade can be raised to; past that, it is paid in coins. */
const MOST = { lamp: 3, hull: 2, lens: 1, chart: 1 };
const INSTEAD = 30;
const REWARD_NAMES = { coins: 'coins', wood: 'driftwood', glimmer: 'glimmer', oil: 'oil', bread: 'bread', shards: 'star shard' };
const UPGRADES = { lamp: 'brighter lantern', hull: 'swifter hull', lens: 'Storm Lens', chart: 'old chart' };

/**
 * Each step: what is asked, `take` (the button), `line` (the tracker), how many are `need`ed, `count` of them so far, and what it
 * pays. `fresh` counts only from when it was taken on; `after` says when it is offered; `at` is where the map points.
 */
const CHAINS = {
  wren: [
    { id: 'fish', after: (g) => lit(g) >= 1, ask: 'A lit beacon brings the fish in! Cast a line where the water rings, and land two for the harbour table.', take: 'Catch 2 fish', line: 'fish caught', need: 2, fresh: true, count: (g) => g.stats.fish, at: () => Isles.FISHING_SPOTS[0], wait: 'Press E by the rings on the water, wait for the dip, then reel in the green.', thanks: 'Two beauties! Supper is saved. Take this for your boat.', pays: { coins: 20, wood: 1 } },
    { id: 'crate', ask: 'One of my crates went over the side in the last storm. Pull any floating crate from the sea and we are even.', take: 'Salvage a crate', line: 'crate salvaged', need: 1, count: (g) => g.stats.crates, at: (g) => g.loot.pickups.find((p) => p.kind === 'crate') ?? null, wait: 'Sail right over a floating crate to haul it in.', thanks: 'You found it! There was a star shard in it all along. Have it, and let me see to your hull.', pays: { shards: 1, hull: 1 } },
  ],
  tilda: [
    { id: 'water', ask: 'Fresh pears and sweet corn! But my can is dry. Would you fill it at Fernveil Falls? Take the north-west road to the pond.', take: 'Fetch falls water', line: 'fill the can at the falls', need: 1, count: (g) => g.stats.water, at: (g) => g.world.sights[0], wait: 'The falls are up the north-west road. Just step up to the pond.', thanks: 'Cold and clear! The corn is dancing already. Here, something for the road.', pays: { coins: 15, bread: 2 } },
    { id: 'slimes', ask: 'Now slimes are at my beans! Every slime you ever beat counts. Make it five and my garden is safe.', take: 'Protect the garden', line: 'slimes beaten', need: 5, count: (g) => g.tasks.slimesBeaten, at: () => null, wait: 'They lurk along the forest roads, and by the chests in the woods.', thanks: 'Not a slime in sight. My beans thank you, and so do I.', pays: { coins: 20, oil: 1 } },
    { id: 'pears', ask: 'One last thing. Suli on Sunspit has not tasted a pear all year. Would you carry her this basket?', take: 'Carry the pears', line: 'pears for Suli', need: 1, count: (g) => g.stats.pears, at: () => placeOf('suli'), wait: 'Suli blows glass by the dock of Sunspit, across the water.', thanks: 'She liked them? Oh, I am glad! I dug this up among the carrots. I think it fell from the sky.', pays: { shards: 1 } },
  ],
  bram: [
    { id: 'two', ask: 'I light the lamps here, but the seven beacons need braver hands. Start with Harbor Light, east along the golden trail. Light two, and I will better your lantern.', take: 'Light 2 beacons', line: 'beacons lit', need: 2, count: lit, at: () => null, wait: 'Follow the golden trail. Each beacon asks something else of you.', thanks: 'Two lights on the water! Hold out your lantern. A new wick, and it will reach further.', pays: { lamp: 1 } },
    { id: 'flares', ask: 'A lantern can shout as well as shine. Press R to flare it. Do it three times, so your hands know it when the dark comes.', take: 'Practise the flare', line: 'lantern flares', need: 3, fresh: true, count: (g) => g.stats.flares, at: () => null, wait: 'R flares the lantern. By day it fills again quickly.', thanks: 'That is the way! This is my old Storm Lens. With it a flare costs less and burns twice as hard.', pays: { lens: 1 } },
    { id: 'five', ask: 'Five beacons burning, and even the old tales would run out of words. Will you try?', take: 'Light 5 beacons', line: 'beacons lit', need: 5, count: lit, at: () => null, wait: 'Keep to the golden trail, or pick a beacon on the map (M).', thanks: 'Five! I kept this shard for whoever could do it. Mind the last beacon: a storm guards it.', pays: { shards: 1, coins: 25 } },
  ],
  fen: [
    { id: 'tower', ask: 'See the broken tower across the water? We kept watch there before the beacons. Go and stand at its foot for me.', take: 'Visit the Old Watchtower', line: 'visit the Old Watchtower', need: 1, count: (g) => (g.found.has('tower') ? 1 : 0), at: (g) => g.world.sights[1], wait: 'It stands on Sunspit, south of the dock.', thanks: 'So it still stands! We drew a chart up there, of what the smugglers hid. Here is my copy.', pays: { coins: 15, chart: 1 } },
    { id: 'cave', ask: 'The smugglers had a cave, too, on the north shore of this very isle. I never dared go in. Would you?', take: "Find the Smugglers' Cave", line: "find the Smugglers' Cave", need: 1, count: (g) => (g.found.has('cave') ? 1 : 0), at: (g) => g.world.cave, wait: 'North of the village, off the road, where the rocks glow blue.', thanks: 'Blue crystals, you say? Then the stories were true.', pays: { coins: 25, glimmer: 2 } },
    { id: 'shards', ask: 'Those glowing stones are star shards. Eight fell on these isles. Show me four, and I will show you what light can do.', take: 'Gather 4 star shards', line: 'star shards', need: 4, count: (g) => g.player.bag.shards, at: () => null, wait: 'Look off the roads for a pale blue glow. Friends may have one, too.', thanks: 'Four stars in one hand! Let me set their light in your lantern.', pays: { lamp: 1, coins: 40 } },
  ],
};
const createChains = () => Object.fromEntries(Object.keys(CHAINS).map((who) => [who, { step: 0, active: false, from: 0 }]));

/** The step someone is at and how it stands: {step, chain, have, ready, open}, or null when they have none, or none yet. */
function stepOf(game, who) {
  const chain = game.tasks.chain[who];
  const step = CHAINS[who]?.[chain.step];
  if (!step || (who === 'wren' && game.tasks.shells !== 'done')) return null;
  const have = Math.min(step.need, chain.active ? step.count(game) - chain.from : 0);
  return { step, chain, have, ready: chain.active && have >= step.need, open: chain.active || !step.after || step.after(game) };
}

/** What a step really pays now: upgrades that cannot go further turn into coins. */
function paymentOf(game, pays) {
  const out = {};
  for (const [item, n] of Object.entries(pays)) {
    const full = item in MOST && game.player.bag[item] >= MOST[item];
    if (full) out.coins = (out.coins ?? 0) + INSTEAD;
    else out[item] = (out[item] ?? 0) + n;
  }
  return out;
}
const payText = (pay) => Object.entries(pay).map(([item, n]) => UPGRADES[item] ?? `${n} ${REWARD_NAMES[item]}`).join(', ');

/** The talk about someone's present step, or null when they have nothing to ask. */
function chainTalk(game, who) {
  const at = stepOf(game, who);
  if (!at || !at.open) return null;
  const { step, chain, have, ready } = at;
  const pay = paymentOf(game, step.pays);
  if (ready) {
    return {
      text: step.thanks,
      options: [{
        label: `Thank you!  (${payText(pay)})`,
        act() {
          for (const [item, n] of Object.entries(pay)) game.player.bag[item] += n;
          Object.assign(chain, { step: chain.step + 1, active: false, from: 0 });
          game.sounds.push('quest');
          return `Quest done!  ${payText(pay)}`;
        },
      }],
    };
  }
  if (chain.active) return { text: `${step.need > 1 ? `${have} of ${step.need} so far. ` : ''}${step.wait}`, options: [goodbye('I am on it')] };
  return {
    text: step.ask,
    options: [
      {
        label: `${step.take}  (${payText(pay)})`,
        act() {
          Object.assign(chain, { active: true, from: step.fresh ? step.count(game) : 0 });
          game.sounds.push('quest');
          return `New quest from ${placeOf(who).who.split(' the ')[0]}: ${step.take}`;
        },
        leaves: true,
      },
      goodbye('Not now'),
    ],
  };
}

/** Whether someone has a new step to give or a reward waiting. */
function chainNews(game, who) {
  const at = who in CHAINS && stepOf(game, who);
  return Boolean(at) && (at.ready || (at.open && !at.chain.active));
}

/** The tracker's lines for the steps under way. */
function chainLines(game) {
  return Object.keys(CHAINS).flatMap((who) => {
    const at = stepOf(game, who);
    if (!at?.chain.active) return [];
    const { step, have, ready } = at;
    const name = who === 'fen' ? 'Old Fen' : placeOf(who).who.split(' ')[0];
    return [{ text: `${name}: ${step.line} ${have}/${step.need}`, done: ready, at: ready ? placeOf(who) : step.at(game) }];
  });
}

const FALLS_REACH = 230;
/** Notices what no other rule counts: water fetched from the falls. */
function stepChains(game) {
  const at = stepOf(game, 'tilda');
  if (at?.step.id !== 'water' || !at.chain.active || game.stats.water > 0) return;
  const [falls] = game.world.sights;
  if (Math.hypot(game.player.x - falls.x, game.player.y - falls.y) > FALLS_REACH) return;
  game.stats.water = 1;
  game.sounds.push('splash');
  Isles.announce(game, 'The can is full. Tilda will be pleased');
}

/** The option Suli has while Tilda's pears are on their way to her. */
function pearsOption(game) {
  const at = stepOf(game, 'tilda');
  if (at?.step.id !== 'pears' || !at.chain.active || game.stats.pears > 0) return [];
  return [{
    label: "Give Tilda's pears  (20 coins)",
    act() {
      game.stats.pears = 1;
      game.player.bag.coins += 20;
      game.sounds.push('quest');
      return 'Suli loves them!  +20 coins  Tell Tilda';
    },
  }];
}

const ERRANDS = ['key', 'slimes', 'parcel', 'shells', 'frames', 'glass', 'iron'];
/** How many quests are done, of how many there are. */
function questTally({ tasks }) {
  const steps = Object.entries(CHAINS);
  return {
    done: ERRANDS.filter((id) => tasks[id] === 'done').length + steps.reduce((n, [who]) => n + tasks.chain[who].step, 0),
    all: ERRANDS.length + steps.reduce((n, [, list]) => n + list.length, 0),
  };
}

Object.assign(Isles, { CHAINS, ERRANDS, createChains, chainTalk, chainNews, chainLines, stepChains, pearsOption, questTally });
})();
