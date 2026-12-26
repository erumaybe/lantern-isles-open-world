// Checks the lantern and the dark, the weather, the Storm Herald, fishing, crafting and deliveries one by one, in Node, with
// the game's own step. (rules-check.mjs has the beacons' trials, the fights and the clock.)
// Run: node tools/features-check.mjs
import { loadGame } from './load-game.mjs';

const I = await loadGame();
const { createGame, NO_CONTROLS, step, FIRST_NIGHT, FLARE, HERALD, FISH, FISHING_SPOTS, CRAFTS, CARGO, TRADERS, WEATHERS, LOW, VILLAGE } = I;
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
/** A game with nothing alive in it, clear skies, at `clock`. */
const quiet = (clock = 0, options = {}) => {
  const game = createGame(5, options);
  game.creatures = [];
  game.quests.clock = clock;
  game.weather.left = 1e9;
  return game;
};
const NIGHT = FIRST_NIGHT + 40;
const WILDS = { x: 4950, y: 1330 }; // open land far from every lit beacon
const SEA = { x: 3010, y: 2250 };
const gapOf = (g, h) => Math.hypot(h.x - g.player.x, h.y - g.player.y);
const light = (g, ...ids) => g.quests.beacons.forEach((b) => (b.lit = ids.includes(b.id)));
const ALL = ['harbor', 'fern', 'moss', 'shell', 'dune', 'ash', 'ember'];

// ---- the lantern and the dark
{
  let g = quiet(60);
  at(g, WILDS.x, WILDS.y);
  g.light.charge = 40;
  run(g, 3);
  check('by day the lantern fills and nothing hunts', g.light.charge > 70 && g.light.hunters.length === 0 && g.light.state === 'day', Math.round(g.light.charge));

  g = quiet(NIGHT);
  at(g, WILDS.x, WILDS.y);
  run(g, 5);
  const wide = g.light.radius;
  check('in the dark it burns down, and its light shrinks', g.light.charge < 98 && g.light.state === 'lantern', { charge: Math.round(g.light.charge), radius: Math.round(wide) });
  let nearest = Infinity;
  let most = 0;
  run(g, 25, {}, () => {
    most = Math.max(most, g.light.hunters.length);
    for (const h of g.light.hunters) if (h.seen >= 1) nearest = Math.min(nearest, gapOf(g, h) / g.light.radius);
  });
  check('shades come out of the dark, and a strong lantern keeps every one of them off', most >= 2 && most <= 5 && nearest > 0.4 && g.player.health === 100, { most, nearest: +nearest.toFixed(2), health: g.player.health });
  check('the light is smaller than it was', g.light.radius < wide, Math.round(g.light.radius));

  g = quiet(NIGHT);
  at(g, WILDS.x, WILDS.y);
  let said = false;
  run(g, 40, () => ({}), () => {
    g.light.charge = Math.min(g.light.charge, 5);
    said ||= g.toast.text.startsWith('Your lantern gutters');
  });
  check('a guttering lantern lets them in', g.player.health < 100 || g.toast.text.startsWith('You fainted'), g.player.health);
  check('and that is said', said && g.light.state === 'low' && LOW === 25);

  g = quiet(NIGHT);
  at(g, WILDS.x, WILDS.y);
  run(g, 1);
  for (const a of [0, 1.5, 3]) I.raise(g, 190, a);
  const pack = [...g.light.hunters];
  run(g, 1);
  const before = pack.map((h) => gapOf(g, h));
  const had = g.light.charge;
  press(g, { flare: true });
  check('R flares: it costs light and throws the pack back', had - g.light.charge > FLARE.cost - 1 && pack.every((h) => h.state === 'reel' && h.health === 1) && g.sounds.includes('flare'), Math.round(g.light.charge));
  run(g, 1);
  check('they are driven away', pack.every((h, i) => gapOf(g, h) > before[i] + 30), pack.map((h, i) => Math.round(gapOf(g, h) - before[i])));
  g.light.charge = 100;
  run(g, 0.4);
  pack.forEach((h) => Object.assign(h, { x: g.player.x + 120, y: g.player.y, state: 'prowl' }));
  press(g, { flare: true });
  check('a second flare beats them, and each leaves a glimmer', g.player.bag.glimmer === 3 && pack.every((h) => !g.light.hunters.includes(h)), g.player.bag.glimmer);

  g = quiet(NIGHT);
  at(g, WILDS.x, WILDS.y);
  g.light.charge = 10;
  g.player.bag.oil = 1;
  press(g, { flare: true });
  check('with little light left, R burns oil instead', g.player.bag.oil === 0 && g.light.charge > 60 && g.light.flare === 0, Math.round(g.light.charge));
  g.light.charge = 10;
  run(g, 1);
  press(g, { flare: true });
  check('and without oil it says so', g.light.flare === 0 && g.toast.text.includes('too low'), g.toast.text);

  g = quiet(NIGHT);
  at(g, WILDS.x, WILDS.y);
  run(g, 1);
  I.raise(g, 170, 0);
  const [h] = g.light.hunters;
  Object.assign(h, { seen: 1, x: g.player.x + 50, y: g.player.y });
  for (let i = 0; i < 80 && g.light.hunters.includes(h); i++) {
    Object.assign(h, { x: g.player.x + 50, y: g.player.y });
    press(g, { attack: true, aim: 0 });
  }
  check('the sword beats a shade too', !g.light.hunters.includes(h) && g.player.bag.glimmer === 1);

  // Beacons
  g = quiet(NIGHT);
  light(g, 'dune');
  at(g, WILDS.x, WILDS.y);
  g.light.charge = 30;
  run(g, 20);
  check('a burning beacon is safe light: nothing hunts there and the lantern fills', g.light.state === 'safe' && g.light.hunters.length === 0 && g.light.charge > 95, Math.round(g.light.charge));
  check('it reaches far beyond the lantern', I.inSafeLight(g, 5180 - 600, 1250) && !I.inSafeLight(g, 5180 - 660, 1250));
  g.weather.storm = 1;
  check('and further still in a storm', I.inSafeLight(g, 5180 - 780, 1250));
  g = quiet(NIGHT);
  at(g, WILDS.x, WILDS.y);
  run(g, 14);
  const hunted = g.light.hunters.length;
  light(g, 'dune');
  run(g, 2);
  check('lighting a beacon scatters the hunters', hunted > 0 && g.light.hunters.length === 0, hunted);
  g = quiet(NIGHT);
  at(g, VILLAGE.x, VILLAGE.y + 60);
  run(g, 20);
  check('the village lamps are safe light as well', g.light.state === 'safe' && g.light.hunters.length === 0);

  // Wild creatures and beacon light, by night
  const bold = (beacon) => {
    const s = quiet(NIGHT);
    if (beacon) light(s, 'dune');
    at(s, WILDS.x, WILDS.y);
    const c = I.createCreature('crab', s.player.x + 60, s.player.y, s.random);
    s.creatures = [c];
    run(s, 4);
    return s.player.health;
  };
  check('wild creatures hunt nobody in beacon light at night', bold(true) === 100 && bold(false) < 100, [bold(true), bold(false)]);

  // At sea
  g = quiet(NIGHT);
  Object.assign(g.boat, SEA);
  Object.assign(g.player, { ...SEA, aboard: true });
  let fins = 0;
  let close = Infinity;
  run(g, 22, {}, () => {
    fins = Math.max(fins, g.light.hunters.filter((q) => q.place === 'sea').length);
    for (const q of g.light.hunters) if (q.seen >= 1) close = Math.min(close, gapOf(g, q) / g.light.radius);
  });
  check('at sea it is gloomfins, held off by the boat\'s Great Lantern', fins >= 2 && g.light.full === I.REACH.boat && close > 0.4 && g.player.health === 100, { fins, close: +close.toFixed(2) });
  run(g, 30, {}, () => (g.light.charge = Math.min(g.light.charge, 3)));
  check('which bite when it burns down', g.player.health < 100, g.player.health);

  // One whole night on foot without a flare costs health, never the voyage.
  g = quiet(FIRST_NIGHT);
  at(g, WILDS.x, WILDS.y);
  run(g, 260);
  check('a whole night in the dark is dangerous and still no defeat', g.over === null && g.quests.clock > FIRST_NIGHT + 255, { health: g.player.health, coins: g.player.bag.coins });
  run(g, 130);
  check('dawn sends every hunter away', g.light.hunters.length === 0 && g.light.state === 'day');
}

// ---- the weather
{
  const g = createGame(5);
  g.creatures = [];
  const seen = new Set();
  let first = null;
  let steady = true;
  run(g, 1500, {}, () => {
    if (g.weather.kind !== 'clear') first ??= g.quests.clock;
    seen.add(g.weather.kind);
    steady &&= ['rain', 'storm', 'fog'].every((k) => g.weather[k] >= 0 && g.weather[k] <= 1);
  });
  check('rain, fog and storms all come and go', Object.keys(WEATHERS).every((k) => seen.has(k)) && steady, [...seen]);
  check('a voyage begins under a clear sky', first > 100, Math.round(first));
  const sailed = (storm) => {
    const s = quiet(60);
    s.weather.windAngle = Math.PI / 2; // blowing south
    if (storm) Object.assign(s.weather, { held: 'storm', storm: 1 });
    Object.assign(s.boat, { x: 2900, y: 2200, heading: 0 });
    Object.assign(s.player, { x: 2900, y: 2200, aboard: true });
    run(s, 2.5, { moveX: 1 });
    return { x: s.boat.x, y: s.boat.y };
  };
  const [calm, rough] = [sailed(false), sailed(true)];
  check('a storm pushes the boat off its line and slows it', Math.abs(calm.y - 2200) < 1 && rough.y > 2230 && rough.x < calm.x - 20, { calm, rough });
  const s = quiet(60);
  s.weather.held = 'storm';
  at(s, WILDS.x, WILDS.y);
  run(s, 30);
  check('a storm by day is dark enough for shades', s.light.dark > 0.75 && s.light.state !== 'day' && s.light.hunters.length > 0, s.light.hunters.length);
  const same = (seed) => {
    const [a, b] = [createGame(seed), createGame(seed)];
    b.weather.held = 'fog';
    run(a, 20);
    run(b, 20);
    return JSON.stringify(a.creatures) === JSON.stringify(b.creatures);
  };
  check('the weather has its own dice', same(3));
}

// ---- the Storm Herald
const last = (id) => {
  const g = quiet(60, { finale: true });
  light(g, ...ALL.filter((b) => b !== id));
  g.player.bag.oil = g.player.bag.flint = g.player.bag.heart = 1;
  const a = I.arenaOf(g.quests.beacons.find((b) => b.id === id));
  at(g, a.x, a.y);
  return { g, a };
};
/** Fights as a careful player: out of the rings, a flare at the shroud, the sword in between. */
const fight = (g, seconds = 90, each = () => {}) => run(g, seconds, () => {
  const h = g.herald;
  if (!h) return {};
  const { player } = g;
  const aim = Math.atan2(h.y - player.y, h.x - player.x);
  const gap = gapOf(g, h);
  const b = h.bolts.find((q) => !q.fallen && q.age > 0.25 && Math.hypot(q.x - player.x, q.y - player.y) < 76);
  if (b) {
    const away = Math.hypot(player.x - b.x, player.y - b.y) < 6 ? aim : Math.atan2(player.y - b.y, player.x - b.x);
    return { moveX: Math.cos(away), moveY: Math.sin(away), dodge: b.age > 0.8 };
  }
  return { aim, attack: gap < 95 && !h.shroud, flare: h.shroud && gap < 230 && g.light.charge >= FLARE.cost, moveX: gap > 60 ? Math.cos(aim) : 0, moveY: gap > 60 ? Math.sin(aim) : 0, eat: player.health < 60 };
}, each);
{
  for (const id of ALL) {
    const { g, a } = last(id);
    check(`${id}: the Herald comes down on it as the last beacon, on open ground`, g.herald?.beacon === id && g.world.isWalkable(a.x, a.y) && !g.world.isBlocked(a.x, a.y, 20), g.toast.text);
    const phases = new Set();
    g.player.bag.bread = 9;
    fight(g, 90, () => g.herald && phases.add(g.herald.phase));
    check(`${id}: it can be beaten, through three phases`, g.heraldBeaten && !g.herald && phases.size === 3 && g.player.bag.coins >= HERALD.coins, { coins: g.player.bag.coins, health: g.player.health });
  }
  let { g } = last('harbor');
  const door = () => at(g, 2530, 1434);
  door();
  press(g, { interact: true });
  check('the last beacon stays dark while it lives', g.over === null && g.interaction?.blocked && g.target.need.startsWith('Storm Herald'), g.target.need);
  check('its storm holds, and no beacon light gets through', g.weather.kind === 'storm' && !I.inSafeLight(g, 2530, 1434) && g.light.dark === 1);
  fight(g);
  door();
  press(g, { interact: true });
  check('beaten, the beacon burns and the voyage is won', g.over === 'won' && g.weather.held === null && g.weather.kind === 'clear', g.over);

  ({ g } = last('harbor'));
  run(g, 3);
  Object.assign(g.herald, { state: 'cast', clock: 9, bolts: [], phase: 2, shroud: true, health: 32 });
  const hits = () => {
    Object.assign(g.player, { x: g.herald.x + 60, y: g.herald.y, health: 100 });
    run(g, 0.4, { attack: true, aim: Math.PI });
    return g.herald.health;
  };
  check('the shroud turns the sword', hits() === 32);
  g.light.charge = 100;
  press(g, { flare: true });
  check('a flare tears it away and leaves it reeling', !g.herald.shroud && g.herald.open && g.herald.state === 'dazed', g.toast.text);
  run(g, 0.3);
  check('and the next blow is critical', hits() <= 29, g.herald.health);

  ({ g } = last('harbor'));
  run(g, 3);
  Object.assign(g.herald, { state: 'cast', clock: 9, bolts: [{ x: g.player.x, y: g.player.y, age: 0, fallen: false }] });
  run(g, 0.9);
  const unhurt = g.player.health;
  run(g, 0.3);
  check('lightning is shown a second ahead, then hurts who stays', unhurt === 100 && g.player.health < 100, g.player.health);
  Object.assign(g.player, { health: 100, hurtFor: 0 });
  Object.assign(g.herald, { state: 'cast', clock: 9, bolts: [{ x: g.player.x, y: g.player.y, age: 0, fallen: false }] });
  run(g, 0.7, { moveX: 1 });
  run(g, 0.5);
  check('and misses who leaves the ring', g.player.health === 100, g.player.health);

  const swept = (controls) => {
    const { g: s } = last('harbor');
    run(s, 3);
    const h = s.herald;
    Object.assign(h, { state: 'windup', clock: 0.5, turn: 1, bolts: [], x: s.player.x + 60, y: s.player.y });
    Object.assign(s.player, { health: 100, hurtFor: 0 });
    for (let i = 0; i < 60 && ['windup', 'strike'].includes(h.state); i++) press(s, h.state === 'strike' ? controls : {});
    return [s.player.health, h.state];
  };
  check('its sweep hurts, can be parried, and can be rolled through', swept({})[0] < 100 && String(swept({ parry: true, aim: 0 })) === '100,dazed' && swept({ dodge: true, moveX: 1 })[0] === 100, [swept({}), swept({ parry: true, aim: 0 }), swept({ dodge: true, moveX: 1 })]);

  ({ g } = last('harbor'));
  run(g, 3);
  Object.assign(g.herald, { phase: 2, health: 20 });
  Object.assign(g.player, { health: 1, hurtFor: 0 });
  I.wound(g, 5);
  Object.assign(g.player, { x: 1000, y: 1000 });
  run(g, 1);
  check('a faint in the fight sends it back to the start of its phase, no further', g.over === null && g.herald.health === 32 && g.herald.phase === 2, g.herald.health);

  for (const [id, group] of [['fern', 'temple'], ['ember', 'pair']]) {
    ({ g } = last(id));
    const bowls = group === 'temple' ? g.trials.order.map((s) => g.trials.braziers.find((b) => b.sign === s)) : I.groupOf(g.trials, group);
    const burn = () => bowls.forEach((b) => I.lightBrazier(g, b));
    burn();
    const held = bowls.every((b) => !b.lit);
    fight(g);
    burn();
    check(`${id}: its fire bowls stay out until the Herald is gone`, held && g.quests.beacons.find((b) => b.id === id).lit);
  }
  const five = quiet(60, { finale: true });
  light(five, 'harbor', 'fern', 'moss', 'shell', 'ash');
  at(five, 4180, 3195);
  run(five, 2);
  check('it does not come before six beacons burn', !five.herald && !five.weather.held);
}

// ---- fishing
{
  const g = quiet(60);
  const spots = FISHING_SPOTS.every((s) => g.world.isWalkable(s.x, s.y) && !g.world.isBlocked(s.x, s.y, 13));
  check('every fishing spot has room to stand', spots && FISHING_SPOTS.length === 4);
  /** Fishes at a spot, pulling only inside the green when `skill`; returns the game. */
  const angle = (skill, spot = FISHING_SPOTS[0], clock = 60) => {
    const f = quiet(clock);
    at(f, spot.x, spot.y);
    press(f, { interact: true });
    for (let i = 0; i < 60 * 40 && f.fishing; i++) {
      const l = f.fishing;
      const good = l.fish && l.mark >= l.zone && l.mark <= l.zone + FISH[l.fish].zone;
      press(f, { interact: l.state === 'bite' || (l.state === 'reel' && (skill ? good : !good) && i % 20 === 0) });
    }
    return f;
  };
  for (const s of FISHING_SPOTS) check(`${s.name}: E casts a line`, (() => {
    const f = quiet(60);
    at(f, s.x, s.y);
    const label = f.interaction?.label;
    press(f, { interact: true });
    press(f);
    return label === 'Cast a line' && f.fishing?.spot === s && f.interaction === null;
  })());
  const good = angle(true);
  check('pulling in the green lands a fish', good.player.bag.fish === 1 && good.catchWorth > 0 && good.toast.text.startsWith('Caught'), good.toast.text);
  const bad = angle(false);
  check('pulling outside it snaps the line', bad.player.bag.fish === 0 && bad.toast.text === 'The line snaps!', bad.toast.text);
  const walk = quiet(60);
  at(walk, FISHING_SPOTS[0].x, FISHING_SPOTS[0].y);
  press(walk, { interact: true });
  run(walk, 0.3);
  press(walk, { moveX: -1 });
  check('walking off reels the line in', walk.fishing === null);
  at(walk, FISHING_SPOTS[0].x, FISHING_SPOTS[0].y);
  press(walk, { interact: true });
  run(walk, 0.5);
  press(walk, { interact: true });
  check('pulling before the bite loses it', walk.fishing === null && walk.toast.text.startsWith('Too soon'), walk.toast.text);
  const worth = good.catchWorth;
  const coins = good.player.bag.coins;
  at(good, 2010, 1545);
  press(good, { interact: true });
  press(good, { pick: good.dialog.options.findIndex((o) => o.label.startsWith('Sell')) });
  check('the market buys the catch', good.player.bag.fish === 0 && good.player.bag.coins === coins + worth && good.catchWorth === 0, good.toast.text);
}

// ---- Marlow's workshop and the deliveries
{
  const g = quiet(60);
  const [marlow, suli, ondra] = TRADERS;
  const meet = (t) => {
    at(g, t.x, t.y + 24);
    if (g.dialog) at(g, 1200, 1000);
    at(g, t.x, t.y + 24);
    press(g, { interact: true });
  };
  const choose = (word) => press(g, { pick: g.dialog.options.findIndex((o) => o.label.includes(word)) });
  meet(marlow);
  check('Marlow lists hull, lantern and lens', g.dialog?.id === 'marlow' && ['Swift Hull', 'Great Lantern', 'Storm Lens'].every((n) => g.dialog.options.some((o) => o.label.includes(n))) && g.dialog.options.length <= 5, g.dialog?.options.map((o) => o.label));
  choose('Swift Hull');
  check('nothing is built without the parts', g.player.bag.hull === 0 && g.toast.text.startsWith('Not enough'), g.toast.text);
  Object.assign(g.player.bag, { coins: 500, wood: 9, glimmer: 20 });
  for (const [id, c] of Object.entries(CRAFTS)) for (let i = 0; i < c.steps.length; i++) choose(c.name);
  const spent = Object.values(CRAFTS).flatMap((c) => c.steps).reduce((n, s) => n + s.coins, 0);
  check('every step can be built, and is paid for', g.player.bag.hull === 2 && g.player.bag.lamp === 3 && g.player.bag.lens === 1 && g.player.bag.coins === 500 - spent && g.player.bag.wood === 6 && g.player.bag.glimmer === 11, g.player.bag);
  check('what is finished is no longer offered', g.dialog.options.every((o) => !Object.values(CRAFTS).some((c) => o.label.startsWith(c.name))), g.dialog.options.map((o) => o.label));

  const reach = (lamp) => {
    const s = quiet(NIGHT);
    s.player.bag.lamp = lamp;
    at(s, WILDS.x, WILDS.y);
    return s.light.full;
  };
  check('a greater lantern reaches further', reach(3) > reach(0) * 1.6 && reach(1) > reach(0), [reach(0), reach(1), reach(3)].map(Math.round));
  const speed = (hull) => {
    const s = quiet(60);
    s.player.bag.hull = hull;
    Object.assign(s.boat, { x: 2900, y: 2200 });
    Object.assign(s.player, { x: 2900, y: 2200, aboard: true });
    run(s, 3, { moveX: 1 });
    return s.boat.speed;
  };
  check('a swifter hull sails faster', speed(2) > speed(0) * 1.25, [speed(0), speed(1), speed(2)].map(Math.round));
  const flareCost = (lens) => {
    const s = quiet(NIGHT);
    s.player.bag.lens = lens;
    at(s, WILDS.x, WILDS.y);
    press(s, { flare: true });
    return Math.round(100 - s.light.charge);
  };
  check('the Storm Lens makes flares cheaper', flareCost(1) < flareCost(0), [flareCost(0), flareCost(1)]);

  // The round trip
  const purse = g.player.bag.coins;
  choose('Carry lens frames');
  check('Marlow sends lens frames to Suli', g.tasks.frames === 'active' && g.player.bag.cargo === 1 && I.questLines(g).some((l) => l.text === 'Deliver lens frames to Suli' && l.at === suli), g.toast.text);
  meet(suli);
  choose('Hand over');
  choose('Carry beacon glass');
  meet(ondra);
  choose('Hand over');
  choose('Carry iron fittings');
  check('one cargo leads to the next', g.tasks.frames === 'done' && g.tasks.glass === 'done' && g.tasks.iron === 'active' && g.player.bag.cargo === 1 && I.hasNews(g, 'marlow'));
  meet(marlow);
  choose('Hand over');
  check('the round of deliveries is paid in full', g.tasks.iron === 'done' && g.player.bag.cargo === 0 && g.player.bag.coins === purse + CARGO.reduce((n, c) => n + c.coins, 0) && !I.cargoNews(g, 'marlow'), g.toast.text);
  const crate = quiet(60);
  const p = crate.loot.pickups.find((q) => q.kind === 'crate');
  Object.assign(crate.boat, { x: p.x, y: p.y });
  Object.assign(crate.player, { x: p.x, y: p.y, aboard: true });
  press(crate);
  check('floating crates hold driftwood', crate.player.bag.wood === 1, crate.toast.text);
}

// ---- the music's moods, and that nothing in the game reaches for the network
{
  globalThis.window ??= {};
  await import('../game/src/music.js');
  const { moodOf } = globalThis.Isles;
  const g = quiet(60);
  press(g);
  const day = moodOf(g);
  g.quests.clock = NIGHT;
  at(g, VILLAGE.x, VILLAGE.y + 60);
  const night = moodOf(g);
  at(g, WILDS.x, WILDS.y);
  g.light.charge = 5;
  press(g);
  const dark = moodOf(g);
  g.herald = {};
  check('the music follows the light', [day, night, dark, moodOf(g)].join() === 'day,night,dark,herald', [day, night, dark, moodOf(g)]);
  const { readdirSync, readFileSync } = await import('node:fs');
  const src = new URL('../game/src/', import.meta.url);
  const reaching = readdirSync(src).filter((f) => /https?:\/\/|fetch\(|XMLHttpRequest|WebSocket|sendBeacon|\bimport\(|new Audio\(/.test(readFileSync(new URL(f, src), 'utf8')));
  check('no script of the game asks the network for anything', reaching.length === 0, reaching);
}
process.exitCode = failed > 0 ? 1 : 0;
