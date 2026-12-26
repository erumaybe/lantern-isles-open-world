// The quest: light all seven beacons, however long it takes. Keeps the clock, which beacons burn, what the
// player should head for next, and what pressing E would do where they stand. What each beacon asks is trials.js.
(() => {
const Isles = (globalThis.Isles ??= {});
const { cast, landingSpot, spotNear } = Isles;
const { openChest } = Isles;
const { FOLK, guardsOf, lightBeacon, lightBrazier, SIGN_NAMES, talkTo, trialOf } = Isles;

function createQuests(world) {
  return {
    beacons: world.beacons.map((b) => ({ ...b, lit: false, litAt: 0 })),
    clock: 0, // seconds since the voyage began: cycle.js tells the time of day from it
    wonAt: null, // the clock when the last beacon lit
    firstNight: false, // whether that was before the first night fell
    chosen: null, // a beacon id picked on the map; otherwise the one whose next step is nearest
  };
}

const litCount = (quests) => quests.beacons.filter((b) => b.lit).length;

/** Where to go next: {x, y, id, name, need, ready, hint, foe}, or null when every beacon burns. */
function nextTarget(game) {
  const { quests, player, world } = game;
  const unlit = quests.beacons.filter((b) => !b.lit);
  if (unlit.length === 0) return null;
  const here = world.nearestIsland(player.x, player.y).id;
  const aims = unlit.map((beacon) => ({ beacon, trial: trialOf(game, beacon) }));
  const cost = ({ trial: { step } }) => Math.hypot(step.x - player.x, step.y - player.y) + (world.nearestIsland(step.x, step.y).id === here ? 0 : 1600);
  // Two fires that must burn together are not left half done.
  const urgent = game.trials.pairLeft > 0 && aims.find((a) => a.beacon.id === 'ember');
  const { beacon, trial } = urgent || (aims.find((a) => a.beacon.id === quests.chosen) ?? aims.reduce((a, b) => (cost(b) < cost(a) ? b : a)));
  return { ...trial.step, id: beacon.id, name: beacon.name, need: trial.need, ready: trial.ready };
}

/** What E does right now: {label, x, y, z, act()}, or null; z is how high its sign floats. `act` returns what to say about it. */
function interactionFor(game) {
  const { player, boat, world, quests, loot, trials } = game;
  if (player.aboard) {
    const spot = landingSpot(world, boat);
    if (!spot || boat.speed > 260) return null;
    return {
      label: 'Go ashore', x: boat.x, y: boat.y, z: 92, kind: 'land',
      act() {
        player.aboard = false;
        player.x = spot.x;
        player.y = spot.y;
        boat.speed = 0;
        return `Ashore on ${world.nearestIsland(spot.x, spot.y).name}`;
      },
    };
  }
  const near = [];
  const offer = (x, y, reach, option) => {
    const d = Math.hypot(player.x - x, player.y - y);
    if (d < reach) near.push({ d, x, y, ...option });
  };
  for (const b of quests.beacons) {
    if (b.lit || Math.hypot(player.x - b.x, player.y - b.y) > 92) continue;
    const trial = trialOf(game, b);
    offer(b.x, b.y, 92, {
      label: trial.ready ? `Light ${b.name}` : trial.need, y: b.y - 20, z: 96, kind: 'beacon', blocked: !trial.ready,
      act() {
        if (!trial.ready) return trial.help;
        if (b.id === 'shell') player.bag.oil -= 1;
        if (b.id === 'moss') player.bag.flint = 0;
        return lightBeacon(game, b.id, b.id === 'ash' ? 'The Ember flares: Ash Light burns!' : undefined);
      },
    });
  }
  for (const b of trials.braziers) {
    if (!b.lit) offer(b.x, b.y, 66, { label: b.group === 'temple' ? `Light the ${SIGN_NAMES[b.sign]} brazier` : 'Light the brazier', z: 84, kind: 'brazier', act: () => lightBrazier(game, b) });
  }
  for (const c of loot.chests) {
    if (c.open) continue;
    const guards = guardsOf(game, c.id).length;
    offer(c.x, c.y, 62, {
      label: guards > 0 ? `Guarded: ${guards} left` : c.relic ? 'Take the relic' : 'Open chest', z: 52, kind: 'chest', blocked: guards > 0,
      act: () => (guards > 0 ? 'Beat the guards first, then the chest opens' : openChest(c, player.bag)),
    });
  }
  offer(boat.x, boat.y, 135, {
    label: 'Board the boat', z: 70, kind: 'board',
    act() {
      player.aboard = true;
      return 'Set sail! Steer with WASD';
    },
  });
  const spot = spotNear(game);
  if (spot) offer(spot.x, spot.y, 62, { label: 'Cast a line', z: 70, kind: 'fish', act: () => cast(game, spot) });
  for (const f of FOLK) {
    offer(f.x, f.y, f.reach, {
      label: f.id === 'merchant' ? 'Trade' : `Talk to ${f.who.replace('The ', 'the ')}`, z: f.z, kind: 'talk', person: f.id,
      act() {
        talkTo(game, f.id);
        return '';
      },
    });
  }
  return near.sort((a, b) => a.d - b.d)[0] ?? null;
}

Object.assign(Isles, { createQuests, litCount, nextTarget, interactionFor });
})();
