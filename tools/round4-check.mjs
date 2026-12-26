// Checks the clock, the heroes one can choose, the Archer's bow and the mouse-look, in Node, with the game's own step and its own look.js.
// Run: node tools/round4-check.mjs
import { loadGame } from './load-game.mjs';

const I = await loadGame();
const { createGame, createCreature, NO_CONTROLS, step, STEP, PHASES, CYCLE, FIRST_NIGHT, timeOfDay, hourOfDay, comingUp, ROLES, SEXES, DEFAULT_HERO, LOOK, HOLD } = I;
let failed = 0;
const check = (what, ok, got = '') => {
  if (!ok) failed += 1;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${got === '' ? '' : `: ${JSON.stringify(got)}`}`);
};
const run = (game, seconds, extra = {}, each = () => {}) => {
  for (let i = 0; i < Math.round(seconds * 60); i++) {
    step(game, { ...NO_CONTROLS, ...(typeof extra === 'function' ? extra(game) : extra) });
    each(game);
  }
};
const FIELD = { x: 4950, y: 1330 }; // open sand
const as = (role, sex = 'm') => {
  const game = createGame(5, { hero: { role, sex } });
  game.creatures = [];
  game.weather.left = 1e9;
  Object.assign(game.player, FIELD);
  return game;
};
const foe = (game, kind, dx, dy = 0) => {
  const c = createCreature(kind, FIELD.x + dx, FIELD.y + dy, game.random);
  game.creatures.push(c);
  return c;
};
const copy = (v) => JSON.parse(JSON.stringify(v));

// ---- the clock
{
  const seconds = Object.fromEntries(PHASES.map((p) => [p.name, p.lasts]));
  check('the round of the day is still 7:12, 3:36, 4:12 and 2:00', seconds.Day === 432 && seconds.Dusk === 216 && seconds.Night === 252 && seconds.Dawn === 120 && CYCLE === 1020, seconds);
  const at = (s) => hourOfDay(s).text;
  check('each phase begins at its hour', at(0) === '06:00' && at(432) === '17:00' && at(648) === '20:00' && at(900) === '04:30' && at(1020) === '06:00', [0, 432, 648, 900, 1020].map(at));
  const minutes = (s) => hourOfDay(s).hour * 60 + hourOfDay(s).minute;
  let [back, leap, wraps] = [0, 0, 0];
  for (let s = 0.25; s <= CYCLE * 2; s += 0.25) {
    const went = minutes(s) - minutes(s - 0.25);
    if (went < -1000) wraps += 1;
    else if (went < 0) back += 1;
    else leap = Math.max(leap, went);
  }
  check('its hands never go back or leap, and pass midnight once a day', back === 0 && leap <= 1 && wraps === 2, { back, leap, wraps });
  const HOURS = { Day: [360, 1020], Dusk: [1020, 1200], Night: [1200, 270], Dawn: [270, 360] };
  let wrong = 0;
  for (let s = 0; s < CYCLE * 3; s += 0.5) {
    const [from, to] = HOURS[timeOfDay(s).phase];
    const m = minutes(s);
    if (!(from < to ? m >= from && m < to : m >= from || m < to)) wrong += 1;
  }
  check('the hour always agrees with the phase', wrong === 0, wrong);
  check('it counts down to the night by day and at dusk', comingUp(0).text === 'Night in 10:48' && comingUp(456).text === 'Night in 3:12' && comingUp(647.5).text === 'Night in 0:01', [0, 456, 647.5].map((s) => comingUp(s).text));
  check('to the dawn by night, and to the day at dawn', comingUp(648).text === 'Dawn in 4:12' && comingUp(900).text === 'Day in 2:00', [648, 900].map((s) => comingUp(s).text));
  let off = 0;
  for (let s = 0; s < CYCLE * 2; s += 3.7) {
    const { name, left } = comingUp(s);
    if (timeOfDay(s + left + 0.01).phase !== name || timeOfDay(s + left - 0.05).phase === name) off += 1;
  }
  check('what it counts down to comes when it says', off === 0, off);
  const g = as('voyager');
  g.quests.clock = FIRST_NIGHT - 2;
  const said = comingUp(g.quests.clock).left;
  let took = 0;
  while (timeOfDay(g.quests.clock).phase !== 'Night' && took < 10) {
    step(g, NO_CONTROLS);
    took += STEP;
  }
  check('and so in play, second for second', Math.abs(took - said) < 0.05, [said, +took.toFixed(2)]);
  g.quests.clock = CYCLE * 5 + 700;
  run(g, 1);
  check('nights come and go for ever: nothing ends', g.over === null && timeOfDay(g.quests.clock).phase === 'Night', timeOfDay(g.quests.clock).day);
}

// ---- the heroes
{
  check('three callings, each a man or a woman', Object.keys(ROLES).join() === 'voyager,assassin,archer' && Object.keys(SEXES).join() === 'm,f');
  const g = createGame(3);
  check('without a choice it is the Voyager, as ever', g.player.role === DEFAULT_HERO.role && g.player.health === 100 && ROLES.voyager.speed === 1 && ROLES.voyager.reach === 78 && ROLES.voyager.swing === 0.26, g.player.role);
  const walked = (role) => {
    const q = as(role);
    run(q, 1, { moveX: 1 });
    return q.player.x - FIELD.x;
  };
  const [v, a, r] = ['voyager', 'assassin', 'archer'].map(walked);
  check('the Assassin runs an eighth faster, the Archer as the Voyager', a / v > 1.1 && a / v < 1.14 && Math.abs(r - v) < 0.01, [v, a, r].map(Math.round));
  const rolled = (role) => {
    const q = as(role);
    let safe = 0;
    step(q, { ...NO_CONTROLS, dodge: true, moveX: 1 });
    run(q, 0.6, {}, () => (safe += I.slipping(q.player) ? STEP : 0));
    return { far: q.player.x - FIELD.x, safe, cost: 100 - Math.round(q.player.stamina) };
  };
  const [rv, ra] = [rolled('voyager'), rolled('assassin')];
  check('and rolls further, safer and cheaper', ra.far > rv.far + 10 && ra.safe > rv.safe + 0.05 && ROLES.assassin.roll.cost < ROLES.voyager.roll.cost, [rv, ra].map((q) => [Math.round(q.far), +q.safe.toFixed(2)]));
  const strikes = (role, gap) => {
    const q = as(role);
    const c = foe(q, 'crab', gap);
    step(q, { ...NO_CONTROLS, attack: true, aim: 0 });
    return c.health < 2;
  };
  check('but must come closer and stands less', strikes('voyager', 72) && !strikes('assassin', 72) && strikes('assassin', 58) && as('assassin').player.maxHealth === 85);
  I.takeUp(g, { role: 'archer', sex: 'f' });
  check('the title can change who sails', g.player.role === 'archer' && g.player.sex === 'f' && g.player.health === 90 && g.player.maxHealth === 90, [g.player.role, g.player.sex]);
  check('the cards go round', I.nextRole('archer', 1) === 'voyager' && I.nextRole('voyager', -1) === 'archer');
}

// ---- the choice is saved
{
  for (const role of Object.keys(ROLES)) for (const sex of Object.keys(SEXES)) {
    const g = createGame(7, { finale: true, hero: { role, sex } });
    Object.assign(g.player.bag, { heart: 1, shards: 2 });
    const back = I.unpackGame(copy(I.packGame(g)));
    check(`a ${sex === 'm' ? 'man' : 'woman'} ${role} comes back as such`, back?.player.role === role && back.player.sex === sex && back.player.maxHealth === ROLES[role].health + 40 + 2 * I.SHARD_HEALTH, back && [back.player.role, back.player.sex, back.player.maxHealth]);
  }
  const old = copy(I.packGame(createGame(7, { finale: true })));
  delete old.hero;
  check('a save from before there were heroes is the Voyager\'s', I.unpackGame(copy(old))?.player.role === 'voyager');
  const bad = [{ role: 'wizard', sex: 'm' }, { role: 'archer', sex: 'x' }, { role: 'toString', sex: 'm' }, null, 'archer', {}];
  check('a hero that does not exist spoils the save, and it is refused', bad.every((hero) => I.unpackGame({ ...copy(old), hero }) === null));
  check('the title says whose voyage it is', I.describeSave({ ...copy(old), hero: { role: 'archer', sex: 'f' } }).startsWith('Archer') && I.describeSave(old).startsWith('Voyager'), I.describeSave(old));
}

// ---- the bow
{
  check('a short press is a tap, a long one an aim', I.bowPress(0.05, true) === 'tap' && I.bowPress(0.05, false) === null && I.bowPress(HOLD + 0.01, false) === 'aim' && I.bowPress(HOLD + 0.5, true) === 'loose' && HOLD < 0.3, HOLD);
  /** Shoots at a crab `gap` away after drawing for `drawn` seconds; 0 is a tap. */
  const shot = (gap, drawn, side = 0, kind = 'ember') => {
    const g = as('archer');
    g.world.isBlocked = () => false; // nothing in the way
    const c = foe(g, kind, gap, side);
    const [had, aim] = [c.health, 0];
    g.creatures = [];
    if (drawn > 0) run(g, drawn, { aiming: true, aim });
    g.creatures = [c];
    step(g, { ...NO_CONTROLS, aim, ...(drawn > 0 ? { loose: true } : { attack: true }) });
    const arrows = g.arrows.length;
    for (let i = 0; i < 90 && g.arrows.some((a) => a.stuck === 0); i++) step(g, NO_CONTROLS);
    return { hurt: had - Math.max(0, c.health), arrows, g, c };
  };
  check('a tap looses one arrow, which strikes from afar', shot(250, 0).hurt === 1 && shot(250, 0).arrows === 1, shot(250, 0).hurt);
  check('a full draw strikes three times as hard', shot(250, 0.8).hurt === 3, shot(250, 0.8).hurt);
  check('half a draw lies between', shot(250, 0.4).hurt === 2, shot(250, 0.4).hurt);
  check('and an aimed arrow flies further than a tap', shot(480, 0).hurt === 0 && shot(480, 0.8).hurt === 3 && shot(620, 0.8).hurt === 0, [shot(480, 0).hurt, shot(480, 0.8).hurt]);
  check('one that is aimed past a foe misses it', shot(250, 0, 60).hurt === 0);
  const speed = (extra) => {
    const g = as('archer');
    run(g, 1, { moveX: 1, ...extra });
    return g.player.x - FIELD.x;
  };
  check('aiming slows the walk to under half', speed({ aiming: true, aim: 0 }) < speed({}) * 0.45 && speed({ aiming: true, aim: 0 }) > 40, [speed({}), speed({ aiming: true, aim: 0 })].map(Math.round));
  const g = as('archer');
  run(g, 0.3, { aiming: true, aim: 1, moveX: -1 });
  check('and the archer faces the mark, whichever way they step', Math.abs(g.player.facing - 1) < 1e-9 && g.player.aiming && g.player.draw > 0.3 && g.player.draw < 0.5, +g.player.draw.toFixed(2));
  run(g, 0.1);
  check('putting the bow down looses nothing', g.arrows.length === 0 && g.player.draw === 0 && !g.player.aiming);
  run(g, 0.5, { aiming: true, aim: 0 });
  step(g, { ...NO_CONTROLS, aiming: true, aim: 0, dodge: true });
  check('a roll breaks the aim', g.player.draw === 0 && !g.player.aiming && g.player.roll > 0);
  const s = as('voyager');
  run(s, 0.5, { aiming: true, aim: 0, moveX: 1 });
  check('a sword is never aimed', !s.player.aiming && s.player.draw === 0 && s.player.x - FIELD.x > 80);
  const w = as('archer');
  w.world.pushOut(w.player, 13);
  const tree = w.world.props.find((p) => p.kind === 'palm' && w.world.isBlocked(p.x, p.y, 0) && w.world.isWalkable(p.x - 70, p.y) && !w.world.isBlocked(p.x - 70, p.y, 14) && !w.world.isBlocked(p.x - 35, p.y, 14));
  Object.assign(w.player, { x: tree.x - 70, y: tree.y });
  const behind = createCreature('crab', tree.x + 40, tree.y, w.random);
  w.creatures = [behind];
  step(w, { ...NO_CONTROLS, attack: true, aim: 0 });
  run(w, 0.3);
  check('a trunk stops an arrow', behind.health === 2 && w.arrows[0]?.stuck > 0, w.arrows.map((a) => +a.stuck.toFixed(1)));
  run(w, 2);
  check('and spent arrows are cleared away', w.arrows.length === 0);
  const far = shot(330, 0, 0, 'crab');
  run(far.g, 2.5);
  check('a foe struck from afar comes for the archer', Math.hypot(far.c.x - far.g.player.x, far.c.y - far.g.player.y) < 260, Math.round(Math.hypot(far.c.x - far.g.player.x, far.c.y - far.g.player.y)));
  const b = as('archer');
  Object.assign(b.player, { aboard: true, x: b.boat.x, y: b.boat.y });
  run(b, 0.5, { aiming: true, aim: 0 });
  step(b, { ...NO_CONTROLS, attack: true, aim: 0 });
  check('at the helm the hands are full', b.arrows.length === 0 && !b.player.aiming);
  const h = createGame(5, { finale: true, hero: { role: 'archer', sex: 'm' } });
  h.creatures = [];
  h.quests.beacons.forEach((q) => (q.lit = q.id !== 'dune'));
  Object.assign(h.player, { x: 5180, y: 1500, health: 90 });
  run(h, 3);
  const before = h.herald?.health;
  step(h, { ...NO_CONTROLS, attack: true, aim: Math.atan2(h.herald.y - h.player.y, h.herald.x - h.player.x) });
  run(h, 0.4);
  check('arrows bite the Storm Herald too', h.herald.health < before, [before, h.herald.health]);
}

// ---- the mouse-look
{
  const settle = (look, seconds = 0.5, dt = STEP) => {
    for (let t = 0; t < seconds; t += dt) I.easeLook(look, dt);
    return look;
  };
  const right = I.createLook(0, 0.3);
  I.turnLook(right, 100, 0);
  check('the view does not leap', right.yaw === 0);
  settle(right);
  check('the mouse to the right turns it to the right, by no button', Math.abs(right.yaw - 100 * LOOK.yaw) < 1e-4 && right.pitch === 0.3, +right.yaw.toFixed(3));
  check('a full turn takes a sweep of the hand, not a twitch', (Math.PI * 2) / LOOK.yaw > 1800 && (Math.PI * 2) / LOOK.yaw < 4000, Math.round((Math.PI * 2) / LOOK.yaw));
  const quick = I.createLook();
  I.turnLook(quick, 100, 0);
  settle(quick, 0.099);
  check('and is nearly there within a tenth of a second', quick.yaw > 0.9 * 100 * LOOK.yaw, +(quick.yaw / (100 * LOOK.yaw)).toFixed(2));
  const [fast, slow] = [1 / 144, 1 / 28].map((dt) => {
    const look = I.createLook();
    I.turnLook(look, 200, 0);
    return settle(look, 0.6, dt).yaw;
  });
  check('it ends in the same place on a fast and a slow screen', Math.abs(fast - slow) < 1e-3, [fast, slow].map((v) => +v.toFixed(4)));
  // A steady hand gives a steady turn.
  const steady = I.createLook();
  const steps = [];
  for (let i = 0; i < 60; i++) {
    const was = steady.yaw;
    I.turnLook(steady, i % 2 ? 14 : 6, 0); // events come unevenly
    I.easeLook(steady, STEP);
    if (i > 20) steps.push(steady.yaw - was);
  }
  check('uneven events come out smooth', Math.max(...steps) / Math.min(...steps) < 1.4, +(Math.max(...steps) / Math.min(...steps)).toFixed(2));
  const up = I.createLook();
  for (let i = 0; i < 60; i++) I.turnLook(up, 0, 200);
  settle(up, 1);
  const low = I.createLook();
  for (let i = 0; i < 60; i++) I.turnLook(low, 0, -200);
  settle(low, 1);
  check('up and down it stops short of turning over', Math.abs(up.pitch - LOOK.most) < 1e-6 && Math.abs(low.pitch - LOOK.least) < 1e-6, [up.pitch, low.pitch]);
  const wild = I.createLook();
  I.turnLook(wild, 9000, 0);
  settle(wild);
  check('a wild leap of the mouse is cut short', wild.yaw < 0.6, +wild.yaw.toFixed(2));
  const fine = I.createLook();
  I.turnLook(fine, 100, 0, true);
  settle(fine);
  check('aiming makes it finer', Math.abs(fine.yaw - 50 * LOOK.yaw) < 1e-4);
  const g = as('voyager');
  const move = I.headingOf({ right: 0, ahead: 1 }, 0.7);
  run(g, 0.5, { moveX: move.x, moveY: move.y });
  check('W walks where the camera looks', Math.abs(Math.atan2(g.player.y - FIELD.y, g.player.x - FIELD.x) - 0.7) < 0.02);
  const side = I.headingOf({ right: 1, ahead: 0 }, 0);
  check('and D to its right', Math.abs(side.x) < 1e-9 && side.y === 1);
}
process.exitCode = failed > 0 ? 1 : 0;
