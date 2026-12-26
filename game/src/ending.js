// The end of a voyage, once the last beacon burns: the camera sweeps over the lit isles as the dawn breaks, the villagers gather to name the
// hero Dawnkeeper, the voyage is counted up, and the credits roll. It comes once in a voyage and never moves the game itself:
// it only says where to look. Afterwards one may go on exploring, in the morning.
(() => {
const Isles = (globalThis.Isles ??= {});
const { CYCLE } = Isles;

const STAGES = ['film', 'ceremony', 'stats', 'credits'];
/** The film's passes, `lasts` seconds each: [east, height, south] of the camera and of what it looks at, from and to. */
const FILM = [
  { lasts: 5.5, text: 'The storm is gone, and seven lights burn over the Lantern Sea.', eye: [[5050, 560, 3900], [4500, 430, 3580]], at: [[3500, 230, 2950], [3000, 260, 2960]] },
  { lasts: 5.5, text: 'On Sunspit the lamps are lit, and ships will find their way again.', eye: [[5650, 400, 1900], [4950, 330, 1760]], at: [[4400, 150, 1050], [3700, 130, 1250]] },
  { lasts: 6.5, text: 'And over Fernhollow, the dawn comes up.', eye: [[3260, 330, 1700], [2560, 170, 1640]], at: [[2300, 130, 1440], [1800, 110, 1440]] },
];
const FILM_LASTS = FILM.reduce((sum, pass) => sum + pass.lasts, 0);
const CEREMONY_LASTS = 13; // it goes on by itself after this
const [DAWN_FROM, DAWN_TO] = [905, 1006]; // the seconds of the cycle the film runs through
const MORNING = 1024; // when one goes on exploring: the first of the day
const PLACE = { x: 1868, y: 1580, facing: 1.75 }; // where the hero stands to be named, in the village

/** Begins the ending of a won voyage, or null when there is none to have, or it was had already. */
function startEnding(game) {
  if (game.over !== 'won' || game.crowned) return null;
  game.crowned = true;
  return { stage: 'film', at: 0, total: 0 };
}

/** Moves the ending on. `next` skips to the following stage; the last two wait to be left. */
function stepEnding(game, ending, dt, next = false) {
  const { effects, weather } = game;
  ending.at += dt;
  ending.total += dt;
  game.time += dt;
  game.shake = 0;
  for (const part of ['rain', 'storm', 'fog', 'flash']) weather[part] *= Math.max(0, 1 - dt * 1.5); // the sky clears
  Isles.stepEffects(effects, dt);
  const over = (ending.stage === 'film' && ending.at >= FILM_LASTS) || (ending.stage === 'ceremony' && ending.at >= CEREMONY_LASTS);
  if ((over || next) && ending.stage !== 'credits') {
    ending.stage = STAGES[STAGES.indexOf(ending.stage) + 1];
    ending.at = 0;
    if (ending.stage === 'ceremony') {
      game.sounds.push('fanfare');
      effects.particles = [];
    }
  }
  if (ending.stage === 'ceremony' && Math.floor(ending.at * 2.5) !== Math.floor((ending.at - dt) * 2.5)) {
    const side = Math.floor(ending.at * 2.5) % 2 ? 1 : -1;
    Isles.burst(effects, 'spark', PLACE.x + side * 70, PLACE.y - 30, 60, 9, 120, Math.random, { life: 1.5, fall: 60, size: 6 });
  }
}

const ease = (k) => k * k * (3 - 2 * k);
const between = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);

/** What the film's pass shows now: {pass, k (0..1 through it), text}. */
function passAt(at) {
  let from = 0;
  for (const pass of FILM) {
    if (at < from + pass.lasts || pass === FILM[FILM.length - 1]) return { pass, k: Math.min(1, (at - from) / pass.lasts), text: pass.text };
    from += pass.lasts;
  }
  return null;
}

/** Where the camera is and what it sees: {eye, at, clock, focus, hero, gather}. The game itself stays as it was. */
function filmOf(game, ending) {
  const morning = Math.floor(game.quests.clock / CYCLE) * CYCLE;
  if (ending.stage === 'film') {
    const { pass, k } = passAt(ending.at);
    const at = between(...pass.at, ease(k));
    return { eye: between(...pass.eye, ease(k)), at, focus: { x: at[0], y: at[2] }, hero: false, gather: null, clock: morning + DAWN_FROM + (DAWN_TO - DAWN_FROM) * Math.min(1, ending.at / FILM_LASTS) };
  }
  const ground = game.world.heightAt(PLACE.x, PLACE.y);
  const near = ending.stage === 'ceremony' ? ease(Math.min(1, ending.at / 6)) : 1;
  const a = PLACE.facing + 0.1 - 0.16 * near + Math.sin(ending.total * 0.12) * 0.04;
  const out = 330 - 120 * near;
  return {
    eye: [PLACE.x + Math.cos(a) * out, ground + 100 - 34 * near, PLACE.y + Math.sin(a) * out], at: [PLACE.x, ground + 58, PLACE.y],
    focus: PLACE, hero: true, gather: PLACE, shift: ending.stage === 'ceremony' ? 0.17 : 0, clock: morning + DAWN_TO,
  };
}

/** Where the n-th of the villagers stands at the ceremony: a half ring behind the hero. */
function gatherAt(n, all) {
  const row = n % 2;
  const a = PLACE.facing + Math.PI + ((n + 0.5) / all - 0.5) * 2.7;
  const out = 74 + row * 34;
  const [x, y] = [PLACE.x + Math.cos(a) * out, PLACE.y + Math.sin(a) * out];
  return { x, y, facing: Math.atan2(PLACE.y + Math.sin(PLACE.facing) * 130 - y, PLACE.x + Math.cos(PLACE.facing) * 130 - x) };
}

/** Closes the ending for someone who goes on exploring: it is the morning after. */
function leaveEnding(game) {
  const { quests } = game;
  const second = quests.clock % CYCLE;
  quests.clock += (MORNING - second + CYCLE) % CYCLE;
  game.effects.particles = [];
  game.light.hunters = [];
  Isles.announce(game, 'A new morning, Dawnkeeper. The isles are yours to explore');
}

/** The voyage in numbers: [label, value] pairs. */
function tallyOf(game) {
  const { quests, stats, found, player: { bag }, world } = game;
  const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  const { done, all } = Isles.questTally(game);
  return [
    ['Time played', clock(quests.wonAt)], ['Coins earned', String(stats.earned)],
    ['Fish caught', String(stats.fish)], ['Moon shells found', `${stats.shells}/${Isles.SHELL_SPOTS.length}`],
    ['Quests done', `${done}/${all}`], ['Star shards', `${bag.shards}/${Isles.SHARDS}`],
    ['Places discovered', `${found.size}/${world.sights.length}`], ['Foes beaten', String(stats.foes)],
  ];
}

Object.assign(Isles, { STAGES, FILM, FILM_LASTS, CEREMONY_LASTS, startEnding, stepEnding, passAt, filmOf, gatherAt, leaveEnding, tallyOf });
})();
