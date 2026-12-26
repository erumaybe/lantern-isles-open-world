// Fishing: cast at a ring of ripples, wait for the bite, then stop the marker inside the green to reel. Three clean pulls land
// a big fish, two a small one. Fish sell at the market; a moonfish also carries a glimmer.
(() => {
const Isles = (globalThis.Isles ??= {});

/** Where one stands, and where the float lies. */
const FISHING_SPOTS = [
  { id: 'harbour', name: 'Harbour shallows', x: 2520, y: 1681, fx: 2592, fy: 1716 },
  { id: 'falls', name: 'Fernveil pond', x: 1446, y: 1368, fx: 1368, fy: 1348 },
  { id: 'sand', name: 'Sunspit surf', x: 3585, y: 1044, fx: 3512, fy: 1022 },
  { id: 'cinder', name: 'Cinderpeak cove', x: 2299, y: 3246, fx: 2222, fy: 3256 },
];
const FISH = {
  minnow: { name: 'Silver minnow', worth: 4, pulls: 2, zone: 0.3, pace: 0.75, color: '#cfe3ee', fin: '#8fb2c6' },
  sunfish: { name: 'Sunfish', worth: 8, pulls: 2, zone: 0.24, pace: 0.95, color: '#ffc04a', fin: '#ff8a3a' },
  moonfish: { name: 'Moonfish', worth: 12, pulls: 3, zone: 0.22, pace: 1.05, glimmer: 1, color: '#b9a6ff', fin: '#7f6be0' },
  eel: { name: 'Storm eel', worth: 16, pulls: 3, zone: 0.2, pace: 1.2, color: '#6fe0d8', fin: '#2f8f9f' },
};
const BITE = 1.3; // seconds to answer a bite
const MISSES = 2; // the third missed pull snaps the line

const spotNear = ({ player }) => (player.aboard ? null : FISHING_SPOTS.find((s) => Math.hypot(s.x - player.x, s.y - player.y) < 62) ?? null);

function cast(game, spot) {
  game.fishing = { spot, state: 'wait', clock: 1.6 + game.random() * 2.6, age: 0, fish: null, pulls: 0, misses: 0, mark: 0, way: 1, zone: 0.4 };
  game.player.facing = Math.atan2(spot.fy - game.player.y, spot.fx - game.player.x);
  game.sounds.push('splash');
  return 'The line is out. Press E when the float dips!';
}

function pickFish(game) {
  const roll = game.random();
  if (game.weather.storm > 0.5 && roll < 0.55) return 'eel';
  if (Isles.nightfall(game.quests.clock) > 0.5 && roll < 0.6) return 'moonfish';
  return roll < 0.5 ? 'minnow' : roll < 0.88 ? 'sunfish' : 'moonfish';
}

/** Puts the green somewhere new. */
const moveZone = (game, f) => (f.zone = 0.08 + game.random() * (0.84 - FISH[f.fish].zone));

/** One step of fishing; `pull` is a press of E or a click. Walking off or being hurt reels the line in. */
function stepFishing(game, controls, dt) {
  const f = game.fishing;
  if (!f) return;
  const { player } = game;
  const stop = (text, sound) => {
    game.fishing = null;
    if (text) Isles.announce(game, text);
    if (sound) game.sounds.push(sound);
  };
  if (player.aboard || player.hurtFor > 0.8 || controls.dodge || Math.hypot(controls.moveX, controls.moveY) > 0.05) return stop('You reel the line in');
  const pull = controls.interact || controls.attack;
  f.age += dt;
  f.clock -= dt;
  if (f.state === 'wait') {
    if (pull) return stop('Too soon! Wait until the float dips', 'wrong');
    if (f.clock > 0) return;
    Object.assign(f, { state: 'bite', clock: BITE, fish: pickFish(game) });
    game.sounds.push('bite');
    Isles.burst(game.effects, 'foam', f.spot.fx, f.spot.fy, 3, 8, 60, game.random);
  } else if (f.state === 'bite') {
    if (f.clock <= 0) return stop('It got away', 'wrong');
    if (!pull) return;
    Object.assign(f, { state: 'reel', clock: 14, mark: 0 });
    moveZone(game, f);
  } else {
    const fish = FISH[f.fish];
    if (f.clock <= 0) return stop('It got away', 'wrong');
    f.mark += f.way * fish.pace * dt;
    if (f.mark > 1 || f.mark < 0) {
      f.way = -f.way;
      f.mark = Math.max(0, Math.min(1, f.mark));
    }
    if (!pull) return;
    if (f.mark >= f.zone && f.mark <= f.zone + fish.zone) {
      f.pulls += 1;
      game.sounds.push('pickup');
      if (f.pulls < fish.pulls) return moveZone(game, f);
      return land(game, f, fish, stop);
    }
    f.misses += 1;
    game.sounds.push('wrong');
    if (f.misses > MISSES) stop('The line snaps!');
  }
}

function land(game, f, fish, stop) {
  const { bag } = game.player;
  bag.fish += 1;
  game.stats.fish += 1;
  game.catchWorth += fish.worth;
  bag.glimmer += fish.glimmer ?? 0;
  game.lastCatch = { fish: f.fish, at: game.time };
  Isles.burst(game.effects, 'foam', f.spot.fx, f.spot.fy, 6, 16, 120, game.random);
  stop(`Caught: ${fish.name}!  Worth ${fish.worth} coins at the market${fish.glimmer ? '  +1 glimmer' : ''}`, 'quest');
}

/** Sells every fish in the bag. */
function sellFish(game) {
  const { bag } = game.player;
  const [count, coins] = [bag.fish, game.catchWorth];
  bag.fish = game.catchWorth = 0;
  bag.coins += coins;
  game.sounds.push('quest');
  return `Sold ${count} fish  +${coins} coins`;
}

Object.assign(Isles, { FISHING_SPOTS, FISH, BITE, spotNear, cast, stepFishing, sellFish });
})();
