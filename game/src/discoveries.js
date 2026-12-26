// Finding the isles' old places for oneself: the first visit to each is noticed, named and paid for.
(() => {
const Isles = (globalThis.Isles ??= {});
const DISCOVERY_COINS = 10;
const NOTICED_FROM = 210; // how near a place one must come

/** Notices a sight the player has just reached; game.found keeps those already seen. */
function stepDiscoveries(game) {
  const { player, world, found } = game;
  if (player.aboard) return;
  for (const s of world.sights) {
    if (found.has(s.id) || Math.hypot(player.x - s.x, player.y - s.y) > NOTICED_FROM) continue;
    found.add(s.id);
    player.bag.coins += DISCOVERY_COINS;
    game.sounds.push('quest');
    Isles.announce(game, `Discovered: ${s.name}!  +${DISCOVERY_COINS} coins`);
  }
}

Object.assign(Isles, { DISCOVERY_COINS, stepDiscoveries });
})();
