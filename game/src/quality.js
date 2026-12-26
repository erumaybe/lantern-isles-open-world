// The graphics setting: its five names, where each one starts, and the choice kept for this session.
// Auto, Low, Medium and High are one ladder of levels (scene.js), climbed down while frames come slowly.
// Ultra is off that ladder: nothing reaches it but the player's own choice, and it stays until they choose again.
(() => {
const Isles = (globalThis.Isles ??= {});
const QUALITIES = ['auto', 'low', 'medium', 'high', 'ultra'];
const KEY = 'lantern-isles-quality';
/** The rung of the ladder each setting starts on; 0 draws the most. */
const STARTS = { auto: 0, high: 0, medium: 2, low: 4 };
const LAST_LEVEL = 4;

/** What to draw at when `name` is chosen. */
const tierOf = (name) => (name === 'ultra' ? { ultra: true, level: 0 } : { ultra: false, level: STARTS[name] ?? 0 });

/** One rung down for a computer that cannot keep up; the same tier when there is none, or when the player asked for Ultra. */
const lower = (tier) => (tier.ultra || tier.level >= LAST_LEVEL ? tier : { ultra: false, level: tier.level + 1 });

const known = (name) => (QUALITIES.includes(name) ? name : 'auto');

function readQuality() {
  try {
    return known(window.sessionStorage.getItem(KEY));
  } catch {
    return 'auto'; // storage can be off; the choice then lasts until the page is left
  }
}
function saveQuality(name) {
  try {
    window.sessionStorage.setItem(KEY, name);
  } catch {
    // see readQuality
  }
}

Object.assign(Isles, { QUALITIES, tierOf, lower, known, readQuality, saveQuality });
})();
