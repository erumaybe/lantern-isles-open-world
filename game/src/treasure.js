// Things worth leaving the road for: eight star shards, three buried treasures and the Smugglers' Cave. The chart from the
// Old Watchtower (or from Old Fen) marks the treasures on the map. Every shard makes the hero hardier and the lantern last longer.
(() => {
const Isles = (globalThis.Isles ??= {});

/** Shards that lie about the isles; one more is in the cave, and three are gifts from friends (chains.js). */
const SHARD_SPOTS = [[920, 1320], [4350, 750], [2420, 3410], [3400, 3160]];
const SHARDS = 8;
const SHARD_HEALTH = 5; // health each adds
const SHARD_SAVING = 0.05; // how much slower each makes the lantern burn down
const ALL_COINS = 60; // for the whole set

/** Chests nobody's map shows until the chart is found. */
const TREASURES = [
  { x: 820, y: 620, gives: { coins: 30, glimmer: 1 }, hidden: true },
  { x: 5150, y: 950, gives: { coins: 30, wood: 2 }, hidden: true },
  { x: 2720, y: 2710, gives: { coins: 40, glimmer: 2 }, hidden: true },
];
const CHART = 'An old chart! Red crosses mark hidden treasure on your map (M)';

/** What the hero can bear: the Ember and the star shards both add to it. */
const vigour = (bag, base = 100) => base + (bag.heart > 0 ? 40 : 0) + SHARD_HEALTH * bag.shards;

/** Gives each new shard its bonus once, wherever it came from. */
function stepShards(game) {
  const { player, effects } = game;
  while (game.stars < player.bag.shards) {
    game.stars += 1;
    player.maxHealth += SHARD_HEALTH;
    player.health = Math.min(player.maxHealth, player.health + SHARD_HEALTH);
    game.sounds.push('shard');
    Isles.say(effects, `+${SHARD_HEALTH} max health`, player.x, player.y, 86, '#bfe6ff', 24);
    Isles.burst(effects, 'spark', player.x, player.y, 30, 22, 150, game.random, { life: 0.9 });
    if (game.stars !== SHARDS) continue;
    player.bag.coins += ALL_COINS;
    Isles.announce(game, `All ${SHARDS} star shards! The sky itself lights your way  +${ALL_COINS} coins`);
  }
}

/** Whether the map may show a chest. */
const charted = (game, chest) => !chest.hidden || game.player.bag.chart > 0;
const treasuresLeft = (game) => game.loot.chests.filter((c) => c.hidden && !c.open);

/** The chart's line for the tracker, while there is still treasure to find. */
function chartLine(game) {
  if (game.player.bag.chart < 1) return null;
  const all = game.loot.chests.filter((c) => c.hidden).length;
  const left = treasuresLeft(game).length;
  return left === 0 ? null : { text: `Old chart: treasure ${all - left}/${all}`, done: false, at: null };
}

Object.assign(Isles, { SHARD_SPOTS, SHARDS, SHARD_HEALTH, SHARD_SAVING, TREASURES, CHART, vigour, stepShards, charted, treasuresLeft, chartLine });
})();
