// Checks each beacon's trial, the quests, the shop and the guards one by one, in Node, with the game's own step.
// Run: node tools/rules-check.mjs
import { loadGame } from './load-game.mjs';

const { createGame, createCreature, guardsOf, groupOf, NO_CONTROLS, PAIR_WINDOW, step, nextTarget, MOVES, KINDS, GLINT, GUARD, ROLES, blowIn, glinting, tempo, CYCLE, FIRST_NIGHT, FIRST_NIGHT_COINS, NIGHT, timeOfDay } = await loadGame();
let failed = 0;
const check = (what, ok, got = '') => {
  if (!ok) failed += 1;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${got === '' ? '' : `: ${JSON.stringify(got)}`}`);
};
const at = (game, x, y) => {
  Object.assign(game.player, { x, y });
  step(game, NO_CONTROLS, 0);
};
const press = (game, extra = { interact: true }) => step(game, { ...NO_CONTROLS, ...extra });
const lit = (game, id) => game.quests.beacons.find((b) => b.id === id).lit;
const door = (game, id) => {
  const b = game.quests.beacons.find((q) => q.id === id);
  at(game, b.x, b.y + 34);
};
const need = (game, id) => {
  game.quests.chosen = id;
  return nextTarget(game).need;
};
/** A game with nothing alive but what `keep` picks, so that walks are quiet. */
const quiet = (keep = () => false) => {
  const game = createGame(5);
  game.creatures = game.creatures.filter(keep);
  return game;
};

let game = quiet();
door(game, 'harbor');
press(game);
check('Harbor Light burns at one press', lit(game, 'harbor'));

door(game, 'shell');
check('Shell Light says Needs Oil', game.interaction.label === 'Needs Oil 0/1' && need(game, 'shell') === 'Needs Oil 0/1', game.interaction.label);
press(game);
check('Shell Light stays dark without oil', !lit(game, 'shell'), game.toast.text);
game.player.bag.oil = 1;
press(game);
check('Shell Light burns with oil, and uses it', lit(game, 'shell') && game.player.bag.oil === 0);

const brazier = (group, i) => groupOf(game.trials, group)[i];
const light = (b) => {
  at(game, b.x, b.y + 32);
  press(game);
};
const inOrder = game.trials.order.map((sign) => groupOf(game.trials, 'temple').find((b) => b.sign === sign));
door(game, 'fern');
press(game);
check('Fern Light waits for the temple', !lit(game, 'fern'), game.toast.text);
light(inOrder[0]);
check('the first right brazier burns', inOrder[0].lit, need(game, 'fern'));
light(inOrder[2]);
check('a wrong one puts all out, with a hint', groupOf(game.trials, 'temple').every((b) => !b.lit) && game.toast.text.startsWith('Wrong order'), game.toast.text);
for (const b of inOrder) light(b);
check('the right order lights Fern Light', lit(game, 'fern'), game.toast.text);

light(brazier('pair', 0));
check('one brazier alone does not light Ember Light', brazier('pair', 0).lit && !lit(game, 'ember'), need(game, 'ember'));
at(game, 4180, 3200);
for (let i = 0; i < (PAIR_WINDOW + 0.2) * 60; i++) press(game, {});
check('it dies when the time is up', !brazier('pair', 0).lit, game.toast.text);
light(brazier('pair', 1));
light(brazier('pair', 0));
check('both together light Ember Light', lit(game, 'ember'), game.toast.text);

door(game, 'ash');
check('Ash Light says Needs Ember', game.interaction.label === 'Needs Ember 0/1', game.interaction.label);
press(game);
check('Ash Light stays dark without it', !lit(game, 'ash'));
const ember = game.loot.chests.find((c) => c.gives.heart);
at(game, ember.x, ember.y + 30);
press(game);
check('the Ember is in the volcano chest', game.player.bag.heart === 1 && game.player.maxHealth === 140, game.toast.text);
door(game, 'ash');
press(game);
check('Ash Light burns with the Ember', lit(game, 'ash'), game.toast.text);

door(game, 'moss');
press(game);
check('Moss Light needs Flint', !lit(game, 'moss'), game.toast.text);
at(game, 1845, 1575);
press(game);
check('the Keeper talks', game.dialog?.id === 'keeper', game.dialog?.text);
press(game);
check('and gives the key quest', game.tasks.key === 'active' && !game.dialog, need(game, 'moss'));
const key = game.loot.pickups.find((p) => p.kind === 'key');
at(game, key.x, key.y);
press(game, {});
check('the key is picked up', game.player.bag.key === 1, game.toast.text);
at(game, 1845, 1575);
press(game);
press(game);
check('the key brings Flint and bread', game.player.bag.flint === 1 && game.player.bag.key === 0 && game.player.bag.bread >= 2, game.toast.text);
check('the Keeper offers the next quest', game.dialog?.text.includes('Slimes'), game.dialog?.options.map((o) => o.label));
press(game);
door(game, 'moss');
press(game);
check('Moss Light burns with Flint', lit(game, 'moss'), game.toast.text);
for (let i = 0; i < 3; i++) {
  game.creatures.push(createCreature('slime', game.player.x + 40, game.player.y, game.random));
  for (let k = 0; k < 90; k++) press(game, { attack: true, aim: 0 });
}
check('slimes count for the Keeper', game.tasks.slimesBeaten === 3, game.tasks);
at(game, 1845, 1575);
press(game);
press(game);
check('three slimes earn the Swift Boots', game.player.bag.boots === 1, game.toast.text);

at(game, 2010, 1545);
press(game);
game.player.bag.coins = 7;
press(game, { pick: 0 });
check('oil is not sold for 7 coins', game.player.bag.oil === 0, game.toast.text);
game.player.bag.coins = 43;
const loaves = game.player.bag.bread;
for (const pick of [0, 1, 2]) press(game, { pick });
check('the merchant sells oil, bread and a blade', game.player.bag.oil === 1 && game.player.bag.bread === loaves + 1 && game.player.bag.blade === 1 && game.player.bag.coins === 0, game.player.bag);
press(game, { pick: 2 });
check('and gives a parcel', game.player.bag.parcel === 1, game.toast.text);
at(game, 4185, 1100);
check('walking away ends a talk', game.dialog === null);
press(game);
press(game);
check('the pilgrim pays for the parcel', game.tasks.parcel === 'done' && game.player.bag.coins === 15, game.toast.text);

check('six beacons burn and the voyage goes on', game.over === null);
const king = createGame(5).creatures.find((c) => c.kind === 'king');
game.creatures = [king];
door(game, 'dune');
check('the King Crab guards Dune Light', game.interaction?.blocked === true, game.interaction?.label);
press(game);
check('Dune Light stays dark while it lives', !lit(game, 'dune'), game.toast.text);
Object.assign(game.player, { health: 140 });
for (let i = 0; i < 60 * 20 && game.creatures.length > 0; i++) press(game, { attack: true, aim: Math.atan2(king.y - game.player.y, king.x - game.player.x) });
check('the sword beats it, and it drops bread and coins', game.creatures.length === 0 && game.loot.pickups.some((p) => p.kind === 'bread' && Math.hypot(p.x - king.x, p.y - king.y) < 60), `health left ${game.player.health}`);
door(game, 'dune');
press(game);
check('then Dune Light burns and the voyage is won', lit(game, 'dune') && game.over === 'won');

game = quiet((c) => c.guards);
const chest = game.loot.chests.find((c) => c.guards.length === 2 && c.gives.oil);
at(game, chest.x, chest.y + 24);
press(game);
check('a guarded chest stays shut', !chest.open && guardsOf(game, chest.id).length === 2, game.toast.text);
check('every guard stands on free ground', game.creatures.every((c) => game.world.isWalkable(c.homeX, c.homeY) && !game.world.isBlocked(c.homeX, c.homeY, 8) && !game.world.inLava(c.homeX, c.homeY)));

// ---- dodge and parry
/** A fight on open ground: one creature of a kind beside the player, about to use `move`. */
const duel = (kind, move) => {
  const g = quiet();
  Object.assign(g.player, { x: 4950, y: 1330, facing: 0 });
  const foe = createCreature(kind, g.player.x + (move === 'charge' ? 170 : 58), g.player.y, g.random);
  if (move === 'charge') foe.turn = 1;
  g.creatures = [foe];
  return { g, foe, p: g.player };
};
/** Plays until the blow is `left` seconds off, presses `controls` once, then plays until the attack is over. */
const answer = ({ g, foe }, left, controls) => {
  for (let i = 0; i < 300 && !(blowIn(foe) !== null && blowIn(foe) <= left + 0.001); i++) press(g, {});
  const showed = glinting(foe);
  press(g, controls);
  for (let i = 0; i < 90 && ['windup', 'strike'].includes(foe.state); i++) press(g, {});
  return showed;
};
for (const [kind, moves] of Object.entries(MOVES)) {
  for (const [move, m] of Object.entries(moves)) {
    const { damage = KINDS[kind].damage } = m;
    let d = duel(kind, move);
    let shown = 0;
    for (let i = 0; i < 400 && d.p.health === 100; i++) {
      press(d.g, {});
      if (d.foe.state === 'windup' && glinting(d.foe)) shown += 1 / 60;
    }
    check(`${kind} ${move}: glints before it lands, then hurts who stands still`, shown > 0.15 && m.windup + m.dash > GLINT + 0.2 && d.p.health === 100 - damage, { glint: +shown.toFixed(2), health: d.p.health });
    if (m.daze > 0) {
      d = duel(kind, move);
      const showed = answer(d, 0.2, { parry: true, aim: 0 });
      check(`${kind} ${move}: a parry on the glint takes no damage and dazes it`, showed && d.p.health === 100 && d.foe.state === 'dazed' && d.g.effects.words.some((w) => w.text === 'PARRIED!') && d.g.effects.slow > 0, d.foe.clock.toFixed(1));
      const had = d.foe.health;
      for (let i = 0; i < 6; i++) press(d.g, { moveX: 1 });
      press(d.g, { attack: true, aim: 0 });
      check(`${kind}: the next hit counts for 3, not 1`, had - d.foe.health === Math.min(3, had), had - d.foe.health);
      d = duel(kind, move);
      answer(d, GUARD.time + 0.1, { parry: true, aim: 0 });
      check(`${kind} ${move}: a parry too early still takes the hit`, d.p.health === 100 - damage && d.foe.state !== 'dazed', d.p.health);
    } else {
      d = duel(kind, move);
      answer(d, 0, { parry: true, aim: 0 });
      press(d.g, {});
      const caught = duel(kind, move);
      for (let i = 0; i < 300 && !caught.foe.landed; i++) press(caught.g, { parry: caught.foe.state === 'strike' });
      check(`${kind} ${move}: cannot be parried`, caught.p.health === 100 - damage && caught.foe.state !== 'dazed', caught.p.health);
    }
    d = duel(kind, move);
    if (m.through) for (let i = 0; i < 300 && !(d.foe.state === 'strike' && Math.hypot(d.foe.x - d.p.x, d.foe.y - d.p.y) < 110); i++) press(d.g, {});
    answer(d, 0.1, { dodge: true, moveX: 1 });
    for (let i = 0; i < 20; i++) press(d.g, {});
    check(`${kind} ${move}: a roll through it takes no damage`, d.p.health === 100 && d.p.stamina < 100, d.g.effects.words.map((w) => w.text));
  }
}
{
  const g = quiet();
  Object.assign(g.player, { x: 4950, y: 1330 });
  const from = g.player.x;
  press(g, { dodge: true, moveX: 1 });
  check('a roll costs stamina', g.player.stamina === 100 - ROLES.voyager.roll.cost, g.player.stamina);
  for (let i = 0; i < 30; i++) press(g, {});
  check('and carries the way one walks', g.player.x - from > 90, Math.round(g.player.x - from));
  let rolls = 1;
  for (let i = 0; i < 200 && g.player.spent === 0; i++) {
    const was = g.player.roll;
    press(g, { dodge: true, moveY: 1 });
    if (g.player.roll > was) rolls += 1;
  }
  check('three rolls, then out of breath', rolls === 3 && g.player.spent > 0, rolls);
  for (let i = 0; i < 60 * 5; i++) press(g, {});
  check('stamina comes back', g.player.stamina === 100);
  g.effects.freeze = 0.05;
  check('a hit-stop holds the game for its length only', tempo(g.effects, 0.03) === 0 && Math.abs(tempo(g.effects, 0.03) - 0.01) < 1e-9);
}

// ---- day and night
{
  const names = [];
  const days = [];
  for (let s = 0; s < CYCLE * 2; s++) {
    const { phase, day } = timeOfDay(s);
    if (phase !== names.at(-1)) names.push(phase);
    if (day !== days.at(-1)) days.push(day);
  }
  check('day, dusk, night and dawn follow each other again and again', names.join(' ') === 'Day Dusk Night Dawn Day Dusk Night Dawn', names);
  check('a new day is counted from its dawn', days.join() === '1,2,3' && timeOfDay(0).day === 1 && timeOfDay(FIRST_NIGHT).phase === 'Night' && timeOfDay(FIRST_NIGHT).day === 1, days);

  const g = quiet();
  const said = new Set();
  for (let i = 0; i < 60 * CYCLE * 3 && g.over === null; i++) {
    press(g, {});
    said.add(g.toast.text);
  }
  check('three whole days pass and the voyage goes on: no time limit', g.over === null && g.quests.clock > CYCLE * 2.99 && timeOfDay(g.quests.clock).day === 4, { over: g.over, clock: Math.round(g.quests.clock) });
  check('nightfall and dawn are announced', said.has('Night falls. The creatures grow bolder until dawn') && said.has('Dawn breaks: Day 2'), [...said]);

  /** Lights the last beacon at `clock`. */
  const finish = (clock) => {
    const last = quiet();
    for (const b of last.quests.beacons) b.lit = b.id !== 'harbor';
    last.quests.clock = clock;
    door(last, 'harbor');
    press(last);
    return last;
  };
  const early = finish(FIRST_NIGHT - 1);
  check('all seven before the first night win with the First Night bonus', early.over === 'won' && early.quests.firstNight && early.player.bag.coins === 10 + FIRST_NIGHT_COINS, early.player.bag.coins);
  for (const [when, clock] of [['at night', FIRST_NIGHT + 10], ['on Day 2', CYCLE + 60], ['on Day 9', CYCLE * 8 + 60]]) {
    const late = finish(clock);
    check(`all seven ${when} win too, without it`, late.over === 'won' && !late.quests.firstNight && late.player.bag.coins === 10, late.player.bag.coins);
  }

  for (const [kind, moves] of Object.entries(MOVES)) {
    const move = Object.keys(moves)[0];
    const d = duel(kind, move);
    d.g.quests.clock = FIRST_NIGHT + 10;
    for (let i = 0; i < 400 && d.p.health === 100; i++) press(d.g, {});
    const wanted = Math.round((moves[move].damage ?? KINDS[kind].damage) * NIGHT.damage);
    const guarded = duel(kind, move);
    guarded.g.quests.clock = FIRST_NIGHT + 10;
    answer(guarded, 0.2, { parry: true, aim: 0 });
    check(`${kind}: hits harder at night, and is parried just the same`, d.p.health === 100 - wanted && guarded.p.health === 100 && guarded.foe.state === 'dazed', d.p.health);
  }
  const sees = (clock) => {
    const d = duel('slime', 'hop');
    d.g.quests.clock = clock;
    d.foe.x = d.p.x + KINDS.slime.sight * 1.15;
    const from = d.foe.x;
    for (let i = 0; i < 30; i++) press(d.g, {});
    return from - d.foe.x > 20;
  };
  check('creatures see further at night', sees(FIRST_NIGHT + 10) && !sees(60));

  const f = quiet();
  Object.assign(f.player, { health: 1, hurtFor: 0 });
  Object.assign(f.player.bag, { coins: 9 });
  f.quests.clock = FIRST_NIGHT + 10;
  const foe = createCreature('slime', f.player.x + 50, f.player.y, f.random);
  f.creatures = [foe];
  for (let i = 0; i < 400 && f.player.health !== 60; i++) press(f, {});
  check('a faint at night costs coins, not the voyage', f.over === null && f.player.health === 60 && f.player.bag.coins === 6, f.toast.text);
}

// ---- the townsfolk, Wren's shells and the sights
{
  const { TOWNSFOLK, SHELLS_WANTED, DISCOVERY_COINS, questLines, hasNews } = globalThis.Isles;
  for (const f of TOWNSFOLK) {
    const g = quiet();
    at(g, f.x, f.y + 24);
    press(g);
    check(`${f.who} stands on free ground and has something to say`, g.dialog?.id === f.id && g.dialog.text.length > 20 && !g.world.isBlocked(f.x, f.y, 8), g.dialog?.text);
  }
  const g = quiet();
  const [wren] = TOWNSFOLK;
  at(g, wren.x, wren.y + 24);
  press(g);
  press(g);
  check('Wren gives the shell hunt', g.tasks.shells === 'active' && questLines(g).some((l) => l.text === `Wren: moon shells 0/${SHELLS_WANTED}`), questLines(g).map((l) => l.text));
  const shells = g.loot.pickups.filter((p) => p.kind === 'shells');
  check('every moon shell lies where one can walk', shells.length >= SHELLS_WANTED && shells.every((p) => g.world.isWalkable(p.x, p.y) && !g.world.isBlocked(p.x, p.y, 13) && !g.world.inLava(p.x, p.y)), shells.length);
  for (const p of shells.slice(0, SHELLS_WANTED)) {
    at(g, p.x, p.y);
    press(g, {});
  }
  check('five shells are a reward waiting', g.player.bag.shells === SHELLS_WANTED && hasNews(g, 'wren'), g.toast.text);
  const had = g.player.bag.coins;
  at(g, wren.x, wren.y + 24);
  press(g);
  press(g);
  check('Wren pays in coins and boat lanterns', g.tasks.shells === 'done' && g.player.bag.shells === 0 && g.player.bag.coins === had + 25 && !hasNews(g, 'wren'), g.toast.text);
  for (const [name, x, y] of [['Fernveil Falls', 1430, 1330], ['Old Watchtower', 3790, 1630]]) {
    const g = quiet();
    const before = g.player.bag.coins;
    at(g, x, y);
    press(g, {});
    check(`${name} is discovered`, g.toast.text.includes(name) && g.player.bag.coins === before + DISCOVERY_COINS, g.toast.text);
    press(g, {});
    check('and pays only once', g.player.bag.coins === before + DISCOVERY_COINS);
  }
}
{
  await import('../game/src/quality.js');
  const { QUALITIES, tierOf, lower, known } = globalThis.Isles;
  /** Every tier a setting passes through while frames keep coming too slowly. */
  const path = (name) => {
    const seen = [tierOf(name)];
    while (lower(seen.at(-1)) !== seen.at(-1)) seen.push(lower(seen.at(-1)));
    return seen;
  };
  check('Auto starts at High and climbs down five levels', JSON.stringify(path('auto').map((t) => t.level)) === '[0,1,2,3,4]');
  check('only Ultra ever draws Ultra', QUALITIES.every((name) => path(name).every((t) => t.ultra === (name === 'ultra'))));
  check('an unknown setting is Auto', known('best') === 'auto' && known(null) === 'auto' && known('ultra') === 'ultra');
}
process.exitCode = failed > 0 ? 1 : 0;
