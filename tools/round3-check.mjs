// Checks the ending, the saves, the villagers' quest chains, the star shards, the treasures and the cave, in Node, with the game's
// own step. (rules-check.mjs has the trials and fights, features-check.mjs the lantern, the weather and the Storm Herald.)
// Run: node tools/round3-check.mjs
import { loadGame } from './load-game.mjs';

const I = await loadGame();
const { createGame, NO_CONTROLS, step, STAGES, FILM, FILM_LASTS, CEREMONY_LASTS, CHAINS, SHARDS, SHARD_SPOTS, SHARD_HEALTH, TREASURES, TOWNSFOLK, SHELL_SPOTS, CYCLE } = I;
let failed = 0;
const check = (what, ok, got = '') => {
  if (!ok) failed += 1;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${got === '' ? '' : `: ${JSON.stringify(got)}`}`);
};
const press = (game, extra = {}) => step(game, { ...NO_CONTROLS, ...extra });
const run = (game, seconds, extra = {}, each = () => {}) => {
  for (let i = 0; i < seconds * 60; i++) {
    press(game, typeof extra === 'function' ? extra(game) : extra);
    each(game);
  }
};
const at = (game, x, y) => {
  Object.assign(game.player, { x, y });
  step(game, NO_CONTROLS, 0);
};
/** A game with nothing alive in it and clear skies. */
const quiet = (options = {}) => {
  const game = createGame(5, options);
  game.creatures = [];
  game.quests.clock = 60;
  game.weather.left = 1e9;
  return game;
};
const ALL = ['harbor', 'fern', 'moss', 'shell', 'dune', 'ash', 'ember'];
const light = (g, ids) => g.quests.beacons.forEach((b) => {
  b.lit = ids.includes(b.id);
  b.litAt = b.lit ? g.quests.clock : 0;
});
const copy = (v) => JSON.parse(JSON.stringify(v));
const FAR = { x: 1200, y: 1000 }; // out of everyone's hearing
const folkOf = (id) => TOWNSFOLK.find((f) => f.id === id);
/** Walks up to someone and talks to them. */
const meet = (g, id) => {
  if (g.dialog) at(g, FAR.x, FAR.y);
  const { x, y } = folkOf(id);
  for (const a of [0, 1.57, 3.14, 4.71, 0.78, 2.35, 3.93, 5.5]) {
    const spot = { x: x + Math.cos(a) * 46, y: y + Math.sin(a) * 46 };
    if (!g.world.isWalkable(spot.x, spot.y) || g.world.isBlocked(spot.x, spot.y, 14)) continue;
    at(g, spot.x, spot.y);
    if (g.interaction?.kind === 'talk' || g.interaction) press(g, { interact: true });
    if (g.dialog?.id === id) return g.dialog;
    at(g, FAR.x, FAR.y);
  }
  return null;
};
const labels = (g) => g.dialog?.options.map((o) => o.label) ?? [];
const choose = (g, word) => {
  const pick = g.dialog ? g.dialog.options.findIndex((o) => o.label.includes(word)) : -1;
  if (pick >= 0) press(g, { pick });
  return pick >= 0;
};

// ---- the ending
{
  const g = quiet({ finale: true });
  check('no ending before the voyage is won', I.startEnding(g) === null && !g.crowned);
  light(g, ALL.filter((id) => id !== 'harbor'));
  const last = g.quests.beacons.find((b) => b.id === 'harbor');
  g.player.bag.oil = 3;
  g.quests.chosen = 'harbor';
  at(g, last.x, last.y + 60);
  run(g, 3);
  check('with six lit and the Storm Herald about, there is no ending yet', Boolean(g.herald) && !g.over && I.startEnding(g) === null, g.herald?.state);
  let strikes = 0;
  for (let i = 0; i < 60 * 120 && !g.heraldBeaten; i++) {
    const h = g.herald;
    if (h) {
      h.shroud = false;
      Object.assign(g.player, { x: h.x + 50, y: h.y, health: 100 });
    }
    press(g, { attack: true, aim: Math.PI });
    strikes += 1;
  }
  check('the Storm Herald falls, and still the last beacon must be lit', g.heraldBeaten && !g.over && I.startEnding(g) === null, strikes);
  for (let i = 0; i < 40 && !g.over; i++) {
    const a = (i / 8) * Math.PI * 2;
    at(g, last.x + Math.cos(a) * 60, last.y + Math.sin(a) * 60);
    if (g.interaction) press(g, { interact: true });
    run(g, 0.2);
  }
  check('the seventh light wins the voyage', g.over === 'won' && last.lit, [g.over, last.lit]);
  const wonAt = g.quests.wonAt;
  const ending = I.startEnding(g);
  check('then the ending begins, with the film', ending?.stage === 'film' && g.crowned === true, ending);
  check('and it begins only once in a voyage', I.startEnding(g) === null);

  const seen = [];
  const clock = g.quests.clock;
  const where = [g.player.x, g.player.y];
  let sane = true;
  let low = Infinity;
  for (let i = 0; i < 60 * 60; i++) {
    I.stepEnding(g, ending, 1 / 60);
    if (seen.at(-1) !== ending.stage) seen.push(ending.stage);
    const film = I.filmOf(g, ending);
    if (![...film.eye, ...film.at, film.clock, film.focus.x, film.focus.y].every(Number.isFinite)) sane = false;
    if (ending.stage === 'film') low = Math.min(low, film.eye[1] - g.world.footingAt(film.eye[0], film.eye[2]));
  }
  check('left alone it goes film, ceremony, statistics, and waits there', seen.join() === 'film,ceremony,stats', seen);
  check('the camera always has somewhere to be, well above the ground', sane && low > 100, Math.round(low));
  check('the ending never moves the voyage itself', g.quests.clock === clock && g.quests.wonAt === wonAt && g.player.x === where[0] && g.player.y === where[1]);
  check('the ceremony is announced by a fanfare', g.sounds.includes('fanfare'));
  I.stepEnding(g, ending, 1 / 60, true);
  check('Enter leads on to the credits, and they stay', ending.stage === 'credits', ending.stage);
  I.stepEnding(g, ending, 1 / 60, true);
  check('nothing comes after the credits', ending.stage === 'credits' && STAGES.at(-1) === 'credits');

  const tally = Object.fromEntries(I.tallyOf(g));
  check('the statistics have time, coins, fish, shells and quests', ['Time played', 'Coins earned', 'Fish caught', 'Moon shells found', 'Quests done'].every((k) => k in tally) && /^\d+:\d\d$/.test(tally['Time played']), tally);
  I.leaveEnding(g);
  check('one may go on exploring, on the next morning', I.timeOfDay(g.quests.clock).phase === 'Day' && g.quests.clock >= clock && g.quests.clock - clock <= CYCLE, I.timeOfDay(g.quests.clock));
  run(g, 5, { moveX: 1 });
  check('and play goes on after it, without a second ending', g.over === 'won' && I.startEnding(g) === null && Number.isFinite(g.player.x));
}
{
  const g = quiet({ finale: true });
  g.over = 'won';
  g.quests.wonAt = 60;
  const e = I.startEnding(g);
  const seen = [e.stage];
  for (let i = 0; i < 3; i++) {
    I.stepEnding(g, e, 1 / 60, true);
    seen.push(e.stage);
  }
  check('each part can be skipped', seen.join() === STAGES.join(), seen);
  check('the film shows three passes, one after the other', FILM.length === 3 && new Set([0.1, 6, 12].map((t) => I.passAt(t).text)).size === 3 && I.passAt(FILM_LASTS + 5).k === 1 && CEREMONY_LASTS > 5);
  const spots = [...Array(9)].map((_, i) => I.gatherAt(i, 9));
  const close = Math.min(...spots.flatMap((a, i) => spots.slice(i + 1).map((b) => Math.hypot(a.x - b.x, a.y - b.y))));
  check('the villagers gather without standing in one another', close > 24, Math.round(close));
}

// ---- the statistics count what was done
{
  const g = quiet();
  const p = g.loot.pickups.find((q) => q.kind === 'coins');
  at(g, p.x, p.y);
  press(g);
  const got = g.stats.earned;
  g.player.bag.coins -= 1;
  run(g, 0.2);
  check('coins earned are counted, and spending does not take them back', got >= 1 && g.stats.earned >= got, [got, g.stats.earned]);
  const s = g.loot.pickups.find((q) => q.kind === 'shells');
  at(g, s.x, s.y);
  press(g);
  check('shells found are counted', g.stats.shells === 1, g.stats.shells);
  const { x, y } = g.player;
  const c = I.createCreature('slime', x + 45, y, Math.random);
  g.creatures.push(c);
  run(g, 6, () => ({ attack: true, aim: Math.atan2(c.y - g.player.y, c.x - g.player.x) }));
  check('foes beaten are counted', g.stats.foes === 1, g.stats.foes);
}

// ---- keeping a voyage
{
  const g = createGame(77, { finale: true });
  run(g, 4, { moveX: 1 });
  light(g, ['harbor', 'moss', 'ember']);
  g.quests.clock = 500;
  g.quests.chosen = 'dune';
  Object.assign(g.player.bag, { coins: 123, oil: 2, bread: 4, lamp: 2, hull: 1, lens: 1, wind: 1, heart: 1, shards: 3, chart: 1, shells: 4, glimmer: 5, wood: 1 });
  Object.assign(g.tasks, { key: 'done', slimes: 'active', shells: 'active', slimesBeaten: 2 });
  Object.assign(g.tasks.chain.bram, { step: 1, active: true, from: 2 });
  Object.assign(g.stats, { earned: 222, fish: 3, shells: 4, flares: 3 });
  g.found.add('tower');
  g.loot.chests[2].open = true;
  g.loot.pickups = g.loot.pickups.filter((p) => p.kind !== 'oil');
  g.creatures = g.creatures.filter((c) => c.id % 3 !== 0);
  Object.assign(g.player, { x: 2100, y: 1476 });
  run(g, 0.5);
  const data = copy(I.packGame(g));
  const b = I.unpackGame(data);
  const lit = (q) => q.quests.beacons.filter((v) => v.lit).map((v) => v.id).join();
  check('a save brings back the beacons', b && lit(b) === lit(g) && b.quests.chosen === 'dune', b && lit(b));
  check('the bag with coins, shells and upgrades', JSON.stringify(b.player.bag) === JSON.stringify(g.player.bag), b.player.bag);
  check('the quests, the chains among them', JSON.stringify(b.tasks) === JSON.stringify(g.tasks));
  check('the statistics and the places found', JSON.stringify(b.stats) === JSON.stringify(g.stats) && [...b.found].join() === [...g.found].join(), b.stats);
  check('the hour, the place and the health', Math.abs(b.quests.clock - g.quests.clock) < 0.11 && Math.hypot(b.player.x - g.player.x, b.player.y - g.player.y) < 1 && b.player.maxHealth === I.vigour(g.player.bag), [b.player.maxHealth, b.player.health]);
  check('opened chests stay open and taken things stay taken', b.loot.chests.filter((c) => c.open).length === 1 && b.loot.chests[2].open && b.loot.pickups.length === g.loot.pickups.length);
  check('beaten foes stay beaten', b.creatures.length === g.creatures.length, [b.creatures.length, g.creatures.length]);
  check('saving twice over changes nothing', JSON.stringify(I.packGame(b)) === JSON.stringify(data));
  const purse = b.player.bag.coins;
  const most = b.player.maxHealth;
  run(b, 1);
  check('no bonus is paid again after coming back', b.player.bag.coins === purse && b.player.maxHealth === most && b.stars === 3, [b.player.bag.coins, b.player.maxHealth]);
  check('packing does not disturb the voyage, nor is it tied to it', (() => {
    const before = JSON.stringify(I.packGame(g));
    const kept = I.packGame(g);
    g.player.bag.coins += 5;
    g.tasks.chain.bram.step = 2;
    const same = JSON.stringify(kept) === before;
    g.player.bag.coins -= 5;
    g.tasks.chain.bram.step = 1;
    return same;
  })());
  check('the title says what the save holds', /3\/7 beacons/.test(I.describeSave(data)) && /123 coins/.test(I.describeSave(data)), I.describeSave(data));

  // Whatever is wrong with a save, it is refused whole or put right, and never breaks the page.
  const bad = [null, undefined, 0, '', 'x', [], {}, { v: 1 }, { ...data, v: 99 }, { ...data, clock: 'noon' }, { ...data, clock: null }, { ...data, bag: null }, { ...data, bag: { ...data.bag, coins: -4 } }, { ...data, bag: { ...data.bag, coins: 'many' } },
    { ...data, player: { ...data.player, x: null } }, { ...data, boat: {} }, { ...data, tasks: {} }, { ...data, tasks: { ...data.tasks, chain: {} } }, { ...data, left: 'none' }, { ...data, left: [['dragon', 1, 1, 1]] }, { ...data, stats: null }, { ...data, open: null }, { ...data, alive: 5 }, { ...data, lit: null }];
  const taken = bad.map((d, i) => (I.unpackGame(d) === null ? null : i)).filter((i) => i !== null);
  check(`${bad.length} damaged or foreign saves are all refused`, taken.length === 0, taken);
  const dropped = Object.keys(data).filter((k) => {
    const d = copy(data);
    delete d[k];
    try {
      const q = I.unpackGame(d);
      if (q) run(q, 0.1);
      return false;
    } catch {
      return true;
    }
  });
  check('a save with any one part missing never throws', dropped.length === 0, dropped);
  const text = JSON.stringify(data);
  let threw = 0;
  for (let i = 0; i < 12; i++) try {
    I.unpackGame(JSON.parse(text.slice(0, Math.floor((text.length * i) / 12))));
  } catch (error) {
    if (!(error instanceof SyntaxError)) threw += 1;
  }
  check('a save cut short is no save', threw === 0);
  const lost = I.unpackGame({ ...data, player: { ...data.player, x: 10, y: 10 } });
  check('someone saved in an impossible place comes back ashore', lost.world.isWalkable(lost.player.x, lost.player.y), [Math.round(lost.player.x), Math.round(lost.player.y)]);
}
{
  const g = createGame(8, { finale: true });
  Object.assign(g.boat, { x: 3010, y: 2250, heading: 1 });
  Object.assign(g.player, { x: 3010, y: 2250, aboard: true });
  run(g, 1, { moveX: 1 });
  const b = I.unpackGame(copy(I.packGame(g)));
  check('a voyage saved at sea goes on at sea', b.player.aboard && b.world.isSea(b.boat.x, b.boat.y));
  run(b, 2, { moveX: 1 });
  check('and the boat still sails', b.boat.speed > 60, Math.round(b.boat.speed));

  const h = quiet({ finale: true });
  light(h, ALL.filter((id) => id !== 'harbor'));
  h.quests.chosen = 'harbor';
  const last = h.quests.beacons.find((q) => q.id === 'harbor');
  at(h, last.x, last.y + 60);
  run(h, 4);
  const again = I.unpackGame(copy(I.packGame(h)));
  check('saved in the midst of the last fight, the Storm Herald waits to be fought anew', Boolean(h.herald) && !again.heraldBeaten && !again.over && again.quests.beacons.filter((q) => q.lit).length === 6);
  run(again, 4);
  check('and it does come again', Boolean(again.herald));

  const w = quiet({ finale: true });
  light(w, ALL);
  Object.assign(w, { over: 'won', heraldBeaten: true });
  w.quests.wonAt = 58;
  const uncrowned = I.unpackGame(copy(I.packGame(w)));
  check('a win saved before its ending still has the ending to come, once', uncrowned.over === 'won' && I.startEnding(uncrowned)?.stage === 'film' && I.startEnding(uncrowned) === null);
  I.startEnding(w);
  const crowned = I.unpackGame(copy(I.packGame(w)));
  check('a win saved after its ending has it no more', crowned.over === 'won' && I.startEnding(crowned) === null && crowned.quests.wonAt === 58);
}

// ---- the quest chains
{
  check('four villagers have chains of two or three steps', Object.keys(CHAINS).sort().join() === 'bram,fen,tilda,wren' && Object.values(CHAINS).every((c) => c.length >= 2 && c.length <= 3), Object.values(CHAINS).map((c) => c.length));
  /** Takes a step on, does what `work` does, and is paid. Returns what came of it. */
  const errand = (g, who, work) => {
    const chain = g.tasks.chain[who];
    const { step: from } = chain;
    const { take, pays } = CHAINS[who][from];
    meet(g, who);
    const offered = choose(g, take);
    const lines = I.questLines(g).length;
    at(g, FAR.x, FAR.y);
    meet(g, who);
    const early = labels(g).some((l) => l.startsWith('Thank you'));
    if (g.dialog) at(g, FAR.x, FAR.y);
    work(g);
    const talked = meet(g, who);
    const bag = { ...g.player.bag };
    const paid = choose(g, 'Thank you');
    const got = Object.fromEntries(Object.keys(pays).map((k) => [k, g.player.bag[k] - bag[k]]));
    return { ok: offered && lines > 0 && !early && Boolean(talked) && paid && chain.step === from + 1 && Object.entries(pays).every(([k, n]) => got[k] >= n), offered, early, paid, got };
  };
  const visit = (g, s) => {
    at(g, s.x, s.y + (s.kind === 'cave' ? 60 : 110));
    run(g, 0.3);
  };

  let g = quiet();
  let r = errand(g, 'bram', () => light(g, ['harbor', 'moss']));
  check('Bram 1: two beacons better the lantern', r.ok, r);
  r = errand(g, 'bram', () => {
    for (let i = 0; i < 3; i++) {
      g.light.charge = 100;
      press(g, { flare: true });
      run(g, 4);
    }
  });
  check('Bram 2: three flares earn the Storm Lens', r.ok, r);
  r = errand(g, 'bram', () => light(g, ['harbor', 'moss', 'shell', 'ash', 'dune']));
  check('Bram 3: five beacons earn a star shard', r.ok, r);
  meet(g, 'bram');
  check('then Bram has nothing more to ask', !labels(g).some((l) => /\(.*(coins|shard)/.test(l)), labels(g));

  g = quiet();
  r = errand(g, 'tilda', () => visit(g, g.world.sights[0]));
  check('Tilda 1: water from the falls', r.ok && g.stats.water === 1, r);
  r = errand(g, 'tilda', () => (g.tasks.slimesBeaten = 5));
  check('Tilda 2: five slimes', r.ok, r);
  r = errand(g, 'tilda', () => {
    meet(g, 'suli');
    choose(g, 'pears');
    at(g, FAR.x, FAR.y);
  });
  check('Tilda 3: pears carried to Suli earn a star shard', r.ok && g.stats.pears === 1, r);
  meet(g, 'suli');
  check('Suli is given the pears only once', !labels(g).some((l) => l.includes('pears')), labels(g));

  g = quiet();
  r = errand(g, 'fen', () => visit(g, g.world.sights[1]));
  check('Old Fen 1: the watchtower earns the chart', r.ok, r);
  r = errand(g, 'fen', () => visit(g, g.world.cave));
  check("Old Fen 2: the Smugglers' Cave", r.ok && g.found.has('cave'), r);
  r = errand(g, 'fen', () => {
    for (const [x, y] of SHARD_SPOTS) {
      at(g, x, y);
      run(g, 0.1);
    }
  });
  check('Old Fen 3: four star shards better the lantern', r.ok, r);

  g = quiet();
  meet(g, 'wren');
  check('Wren begins with the shells, as before', !labels(g).some((l) => l.includes('Catch 2 fish')), labels(g));
  g.tasks.shells = 'done';
  light(g, ['harbor']);
  r = errand(g, 'wren', () => (g.stats.fish += 2));
  check('Wren 2: two fish', r.ok, r);
  r = errand(g, 'wren', () => {
    const p = g.loot.pickups.find((q) => q.kind === 'crate');
    Object.assign(g.boat, { x: p.x, y: p.y });
    Object.assign(g.player, { x: p.x, y: p.y, aboard: true });
    press(g);
    Object.assign(g.player, { ...FAR, aboard: false });
    press(g);
  });
  check('Wren 3: a crate from the sea earns a star shard and a swifter hull', r.ok, r);

  g = quiet();
  meet(g, 'bram');
  const said = g.toast.text;
  choose(g, 'Not now');
  check('a quest can be turned down, and nothing is held against one', !g.tasks.chain.bram.active && !g.over && I.chainLines(g).length === 0, said);
  g.player.bag.lamp = 3;
  light(g, ['harbor', 'moss']);
  Object.assign(g.tasks.chain.bram, { active: true });
  const coins = g.player.bag.coins;
  meet(g, 'bram');
  choose(g, 'Thank you');
  check('an upgrade one has in full is paid in coins', g.player.bag.lamp === 3 && g.player.bag.coins === coins + 30, [g.player.bag.lamp, g.player.bag.coins - coins]);

  const t = quiet();
  check('there are eighteen quests to count', I.questTally(t).all === 18 && I.questTally(t).done === 0, I.questTally(t));
  for (const id of I.ERRANDS) t.tasks[id] = 'done';
  for (const [who, c] of Object.entries(CHAINS)) t.tasks.chain[who].step = c.length;
  check('and all of them can be done', I.questTally(t).done === 18 && Object.keys(CHAINS).every((who) => !I.chainNews(t, who)));
}

// ---- star shards, the chart, the treasures and the cave
{
  const g = quiet();
  /** Everything one can walk to on an island from (x, y), on a grid of 14. */
  const reachOf = (x, y) => {
    const key = (a, b) => `${a},${b}`;
    const from = [Math.round(x / 14), Math.round(y / 14)];
    const seen = new Set([key(...from)]);
    const next = [from];
    while (next.length > 0) {
      const [a, b] = next.pop();
      for (const [c, d] of [[a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]]) {
        if (seen.has(key(c, d)) || !g.world.isWalkable(c * 14, d * 14) || g.world.isBlocked(c * 14, d * 14, 13) || g.world.inLava(c * 14, d * 14)) continue;
        seen.add(key(c, d));
        next.push([c, d]);
      }
    }
    return (px, py, near) => {
      for (let a = -4; a <= 4; a++) for (let b = -4; b <= 4; b++) {
        const [c, d] = [Math.round(px / 14) + a, Math.round(py / 14) + b];
        if (Math.hypot(c * 14 - px, d * 14 - py) < near && seen.has(key(c, d))) return true;
      }
      return false;
    };
  };
  const lands = g.world.docks.map((d) => reachOf(d.shore.x, d.shore.y));
  const can = (x, y, near) => lands.some((l) => l(x, y, near));
  const cut = SHARD_SPOTS.filter(([x, y]) => !can(x, y, 30));
  check('every star shard can be walked to from a dock', cut.length === 0, cut);
  const shut = g.loot.chests.filter((c) => c.hidden && !can(c.x, c.y, 44)).map((c) => c.id);
  check('every hidden chest can be walked to from a dock', shut.length === 0 && g.loot.chests.filter((c) => c.hidden).length === TREASURES.length + 1, shut);
  const beach = SHELL_SPOTS.filter(([x, y]) => !can(x, y, 32));
  check('and every moon shell', beach.length === 0, beach);
  check('there are eight star shards in all', SHARDS === SHARD_SPOTS.length + 1 + Object.values(CHAINS).flat().reduce((n, s) => n + (s.pays.shards ?? 0), 0), SHARDS);

  at(g, ...SHARD_SPOTS[0]);
  press(g);
  check('a star shard makes the hero hardier, once', g.player.bag.shards === 1 && g.player.maxHealth === 100 + SHARD_HEALTH && g.stars === 1, g.player.maxHealth);
  const purse = g.player.bag.coins;
  g.player.bag.shards = SHARDS;
  press(g);
  check('the whole set pays sixty coins', g.player.bag.coins === purse + 60 && g.player.maxHealth === 100 + SHARD_HEALTH * SHARDS, [g.player.bag.coins - purse, g.player.maxHealth]);
  run(g, 1);
  check('and never again', g.player.bag.coins === purse + 60);

  const burn = (shards) => {
    const q = quiet();
    q.player.bag.shards = shards;
    q.quests.clock = I.FIRST_NIGHT + 40;
    at(q, 4950, 1330);
    q.light.charge = 100;
    run(q, 8);
    return 100 - q.light.charge;
  };
  const [plain, starry] = [burn(0), burn(SHARDS)];
  check('star shards make the lantern last longer', starry < plain * 0.75 && starry > 0, [plain, starry].map((v) => +v.toFixed(1)));

  const c = quiet();
  const treasure = c.loot.chests.find((q) => q.hidden);
  check('the map hides the treasures until there is a chart', !I.charted(c, treasure) && I.chartLine(c) === null);
  const tower = c.loot.chests.find((q) => q.gives.chart);
  at(c, tower.x, tower.y + 40);
  press(c, { interact: true });
  check('the chart is in the chest by the watchtower', c.player.bag.chart === 1 && tower.open, c.toast.text);
  check('and marks the treasures', I.charted(c, treasure) && /0\/4/.test(I.chartLine(c).text), I.chartLine(c));
  for (const q of c.loot.chests.filter((v) => v.hidden)) q.open = true;
  check('until the last is found', I.chartLine(c) === null);

  // Into the cave on foot, as a player goes: from outside its mouth straight to the chest.
  const w = quiet();
  const { cave } = w.world;
  at(w, cave.x + Math.cos(cave.turn) * 190, cave.y + Math.sin(cave.turn) * 190);
  const chest = w.loot.chests.at(-1);
  run(w, 4, () => {
    const a = Math.atan2(chest.y - w.player.y, chest.x - w.player.x);
    const gap = Math.hypot(chest.x - w.player.x, chest.y - w.player.y);
    return gap > 46 ? { moveX: Math.cos(a), moveY: Math.sin(a) } : {};
  });
  check("one walks into the Smugglers' Cave, and has found it", w.found.has('cave') && Math.hypot(chest.x - w.player.x, chest.y - w.player.y) < 60, Math.round(Math.hypot(chest.x - w.player.x, chest.y - w.player.y)));
  press(w, { interact: true });
  check('its chest holds a star shard', chest.open && w.player.bag.shards === 1 && w.player.bag.coins >= 25, w.player.bag.shards);
  run(w, 2, { moveX: Math.cos(cave.turn), moveY: Math.sin(cave.turn) });
  check('and one walks out again', Math.hypot(w.player.x - cave.x, w.player.y - cave.y) > 120, Math.round(Math.hypot(w.player.x - cave.x, w.player.y - cave.y)));
}

// ---- the boat turns without a jerk
{
  const g = quiet();
  Object.assign(g.boat, { x: 3010, y: 2250, heading: 0 });
  Object.assign(g.player, { x: 3010, y: 2250, aboard: true });
  run(g, 1.5, { moveX: 1 });
  let [heading, rate, jerk] = [g.boat.heading, 0, 0];
  run(g, 3, { moveY: 1 }, () => {
    const now = (g.boat.heading - heading) * 60;
    jerk = Math.max(jerk, Math.abs(now - rate));
    [heading, rate] = [g.boat.heading, now];
  });
  check('the boat eases into a turn and out of it', jerk < 0.8, +jerk.toFixed(2));
  check('and ends up on the course asked for', Math.abs(g.boat.heading - Math.PI / 2) < 0.12, +g.boat.heading.toFixed(2));
}
process.exitCode = failed > 0 ? 1 : 0;
