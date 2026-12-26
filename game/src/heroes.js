// Who sails out: three callings, each as a man or a woman. The Voyager is the hero the isles were made for, and what everything else is
// measured by; the Assassin is quick and frail, the Archer fights from afar. How they look is in hero-models.js.
(() => {
const Isles = (globalThis.Isles ??= {});

/**
 * `health` to begin with, `speed` as a part of the usual walk, the `roll`, and the weapon: how long a stroke takes and how far it reaches.
 * A `bow` shoots instead: `quick` arrows on a tap, and aimed ones that grow with the draw.
 */
const ROLES = {
  voyager: {
    name: 'Voyager', line: 'Sword and steady nerve', traits: ['Balanced in all things', 'Wide sword strokes'],
    health: 100, speed: 1, roll: { cost: 30, time: 0.44, safe: 0.34, speed: 430 }, swing: 0.26, reach: 78,
  },
  assassin: {
    name: 'Assassin', line: 'Twin daggers, light feet', traits: ['12% faster, longer dodge', 'Short reach, 85 health'],
    health: 85, speed: 1.12, roll: { cost: 24, time: 0.46, safe: 0.42, speed: 490 }, swing: 0.2, reach: 64,
  },
  archer: {
    name: 'Archer', line: 'A bow for far-off foes', traits: ['Tap to shoot, hold to aim', 'No blade, 90 health'],
    health: 90, speed: 1, roll: { cost: 30, time: 0.44, safe: 0.34, speed: 430 }, swing: 0.44, reach: 0,
    bow: { draw: 0.75, quick: { range: 340, speed: 780, power: 1 }, aimed: { range: 540, speed: 1250, power: 3 } },
  },
};
const SEXES = { m: 'Man', f: 'Woman' };
const DEFAULT_HERO = { role: 'voyager', sex: 'm' };

const isHero = (hero) => typeof hero === 'object' && hero !== null && Object.hasOwn(ROLES, hero.role) && Object.hasOwn(SEXES, hero.sex);
/** What a player's calling lets them do. */
const roleOf = (player) => ROLES[player.role];
/** The hero `turn` places on in the list of callings. */
const nextRole = (role, turn) => {
  const names = Object.keys(ROLES);
  return names[(names.indexOf(role) + turn + names.length) % names.length];
};

Object.assign(Isles, { ROLES, SEXES, DEFAULT_HERO, isHero, roleOf, nextRole });
})();
