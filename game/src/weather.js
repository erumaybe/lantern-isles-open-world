// The weather over the isles: clear spells, rain, fog and storms, one after the other for ever. It has its own dice, so
// that it changes nothing else about a voyage. A storm darkens the day, pushes the boat and makes the beacons reach further.
(() => {
const Isles = (globalThis.Isles ??= {});
const { createRandom, timeOfDay } = Isles;

const WEATHERS = {
  clear: { rain: 0, storm: 0, fog: 0, lasts: [80, 130] },
  rain: { rain: 0.6, storm: 0, fog: 0.15, lasts: [40, 65], says: 'Rain sweeps in over the isles' },
  fog: { rain: 0, storm: 0, fog: 1, lasts: [40, 60], says: 'Fog rolls in. Steer by the beacons' },
  storm: { rain: 1, storm: 1, fog: 0.1, lasts: [45, 70], says: 'A storm breaks! Wind and waves will push your boat. Lit beacons reach further' },
};
const FIRST_CHANGE = 110; // seconds of clear sky every voyage begins with
const GALE = 38; // how fast a storm pushes a boat along

function createWeather(seed) {
  return { random: createRandom(seed ^ 0x5bd1e995), kind: 'clear', left: FIRST_CHANGE, held: null, rain: 0, storm: 0, fog: 0, windAngle: 0.6, flash: 0, strike: null, nextFlash: 3 };
}

/** Changes the weather to `kind`. */
function setWeather(game, kind, tell = true) {
  const { weather } = game;
  const [least, most] = WEATHERS[kind].lasts;
  weather.kind = kind;
  weather.left = least + weather.random() * (most - least);
  if (tell && WEATHERS[kind].says && !nearTurn(game.quests.clock)) Isles.announce(game, WEATHERS[kind].says);
}

/** Whether nightfall or dawn is about to be announced, or just was: the weather then keeps quiet. */
const nearTurn = (clock) => timeOfDay(clock).phase !== timeOfDay(clock + 4).phase || timeOfDay(clock).phase !== timeOfDay(Math.max(0, clock - 4)).phase;

function stepWeather(game, dt) {
  const { weather } = game;
  weather.left -= dt;
  // While the Storm Herald lives there is one weather only.
  if (weather.held) {
    if (weather.kind !== weather.held) setWeather(game, weather.held, false);
  } else if (weather.left <= 0) {
    const roll = weather.random();
    setWeather(game, weather.kind !== 'clear' ? 'clear' : roll < 0.36 ? 'rain' : roll < 0.64 ? 'fog' : 'storm');
    weather.windAngle = weather.random() * Math.PI * 2;
  }
  const wanted = WEATHERS[weather.kind];
  for (const part of ['rain', 'storm', 'fog']) weather[part] += (wanted[part] - weather[part]) * Math.min(1, dt * 0.45);
  weather.flash = Math.max(0, weather.flash - dt * 2.6);
  if (weather.storm < 0.5) return;
  weather.nextFlash -= dt;
  if (weather.nextFlash > 0) return;
  weather.nextFlash = 3.5 + weather.random() * 6;
  weather.flash = 1;
  const a = weather.random() * Math.PI * 2;
  weather.strike = { x: game.player.x + Math.cos(a) * 1500, y: game.player.y + Math.sin(a) * 1500, at: game.time };
  game.sounds.push('thunder');
}

/** What the weather does to a boat: how fast it drifts, and how much of its speed is left on this heading. */
function windOn(weather, heading) {
  if (weather.storm < 0.02) return { x: 0, y: 0, pace: 1 };
  const push = GALE * weather.storm;
  return { x: Math.cos(weather.windAngle) * push, y: Math.sin(weather.windAngle) * push, pace: 1 - weather.storm * (0.12 - 0.12 * Math.cos(heading - weather.windAngle)) };
}

Object.assign(Isles, { WEATHERS, createWeather, setWeather, stepWeather, windOn });
})();
