// Plays the whole game in Node without a browser: a bot follows the golden trail with the same controls
// a player has: it turns the camera by moving the mouse (look.js) and walks and steers with WASD as the camera looks. It must light all seven beacons, by day or by night. Its time is measured, never judged. It reads the temple's signs as a player would.
// Run: node tools/play-check.mjs [--as assassin | archer] [--quests] [--skill] [--night] [--storm] [seed ...]   (--quests: also do every side quest on the way;
// --skill: parry blows and roll through charges instead of only swinging; --night: set out as the first night falls; --storm: under a storm that never ends)
import { loadGame } from './load-game.mjs';

const { createGame, NO_CONTROLS, step, STEP, FIRST_NIGHT, FIRST_NIGHT_COINS, timeOfDay, KINDS, MOVES, HERALD, FLARE, blowIn, litCount, groupOf, litIn, FOLK, questLines, LOOK, createLook, turnLook, easeLook, headingOf, ROLES } = await loadGame();

/** Where the bot wants to go beyond what the trail says, or null. */
function errand(game, quests) {
  const { player, trials, tasks, target } = game;
  if (target?.id === 'fern' && Math.hypot(player.x - 4270, player.y - 1110) < 260) {
    const sign = trials.order[litIn(trials, 'temple')];
    const b = groupOf(trials, 'temple').find((q) => q.sign === sign);
    return { x: b.x, y: b.y, kind: 'brazier' };
  }
  if (!quests || player.aboard) return null;
  const home = game.world.nearestIsland(player.x, player.y).id;
  const person = (id) => ({ ...FOLK.find((f) => f.id === id), kind: 'talk', id });
  if (home === 'green') {
    if (tasks.parcel === 'new') return { ...person('merchant'), pick: () => game.dialog.options.findIndex((o) => o.label.includes('parcel')) };
    if (tasks.key === 'done' && tasks.slimes !== 'done') {
      if (tasks.slimes === 'new' || tasks.slimesBeaten >= 3) return person('keeper');
      const slime = game.creatures.filter((c) => c.kind === 'slime').sort((a, b) => Math.hypot(a.x - player.x, a.y - player.y) - Math.hypot(b.x - player.x, b.y - player.y))[0];
      if (slime) return { x: slime.x, y: slime.y, kind: 'hunt' };
    }
  }
  if (home === 'sand' && player.bag.parcel > 0) return person('pilgrim');
  return null;
}

const MOUSE = 30; // the most the bot's hand moves the mouse in one step, in pixels
/** Turns the wish to go some way into what a hand does: the mouse swings the camera towards it, and the nearest of the eight WASD directions is held. */
function steer(look, controls) {
  if (Math.hypot(controls.moveX, controls.moveY) > 0.05) {
    const wanted = Math.atan2(controls.moveY, controls.moveX);
    const off = (from) => Math.atan2(Math.sin(wanted - from), Math.cos(wanted - from));
    turnLook(look, Math.max(-MOUSE, Math.min(MOUSE, off(look.yaw + look.owedYaw) / LOOK.yaw)), 0);
    easeLook(look, STEP);
    const keys = Math.round(off(look.yaw) / (Math.PI / 4)) * (Math.PI / 4);
    const { x, y } = headingOf({ right: Math.sin(keys), ahead: Math.cos(keys) }, look.yaw);
    Object.assign(controls, { moveX: x, moveY: y });
  } else easeLook(look, STEP);
}

/** The Storm Herald as a player fights it: out of the lightning's rings, a flare at the shroud, and the sword in between. */
function fightHerald(game, h, controls, skill, reach) {
  const { player } = game;
  const aim = Math.atan2(h.y - player.y, h.x - player.x);
  const gap = Math.hypot(h.x - player.x, h.y - player.y);
  Object.assign(controls, { interact: false, aim, attack: gap < reach + HERALD.radius && !h.shroud, moveX: gap > 60 ? Math.cos(aim) : 0, moveY: gap > 60 ? Math.sin(aim) : 0 });
  if (h.shroud && gap < 230) controls.flare = game.light.charge >= FLARE.cost;
  const bolt = h.bolts.find((b) => !b.fallen && b.age > 0.25 && Math.hypot(b.x - player.x, b.y - player.y) < 76);
  if (bolt) {
    const away = Math.hypot(player.x - bolt.x, player.y - bolt.y) < 6 ? aim : Math.atan2(player.y - bolt.y, player.x - bolt.x);
    Object.assign(controls, { moveX: Math.cos(away), moveY: Math.sin(away), dodge: bolt.age > 0.8 });
  }
  if (skill && h.state === 'strike' && gap < 120) Object.assign(controls, { parry: true, attack: false });
}

const STUCK = 2 * 60 * 60; // game seconds after which a bot that never wins is given up: a stop for this program, not a rule of the game

function play(seed, quests, skill, night, storm, role) {
  const game = createGame(seed, { finale: true, hero: { role, sex: 'm' } });
  const look = createLook(game.player.facing);
  const reach = ROLES[role].reach || 260; // an archer shoots from here

  if (storm) game.weather.held = 'storm';
  if (night) game.quests.clock = FIRST_NIGHT;
  const from = game.quests.clock;
  let lit = 0;
  let faints = 0;
  let lowest = 100;
  const moves = { parries: 0, dodges: 0, flares: 0 };
  let fight = null; // when the Storm Herald came, and how long it lasted
  for (let i = 0; i < 60 * STUCK && !game.over; i++) {
    const { player, boat, interaction } = game;
    const goal = errand(game, quests);
    const route = goal ? (i % 24 === 0 || game.goalRoute?.kind !== goal.kind ? (game.goalRoute = { ...game.routes.find(player, boat, goal), kind: goal.kind }) : game.goalRoute) : game.route;
    const leg = route?.legs[0];
    const controls = { ...NO_CONTROLS };
    // The merchant's talk has no goodbye: walk off when there is nothing left to do there.
    const talking = game.dialog && (game.dialog.id !== 'merchant' || goal?.id === 'merchant' || (game.target?.hint.startsWith('Buy') && player.bag.oil < 1));
    if (talking) {
      if (i % 12 === 0) controls.pick = Math.max(0, goal?.pick?.() ?? 0);
    } else if (leg) {
      const at = player.aboard ? boat : player;
      const end = leg.points[leg.points.length - 1];
      const near = Math.hypot(end[0] - at.x, end[1] - at.y);
      // The trail is up to 0.4 s old, so look on from its point nearest the walker, never back.
      const gap = (p) => Math.hypot(p[0] - at.x, p[1] - at.y);
      const nearest = leg.points.reduce((best, p, k) => (gap(p) < gap(leg.points[best]) ? k : best), 0);
      const ahead = leg.points.slice(nearest).find((p) => gap(p) > (player.aboard ? 60 : 26)) ?? end;
      const a = Math.atan2(ahead[1] - at.y, ahead[0] - at.x);
      controls.moveX = Math.cos(a);
      controls.moveY = Math.sin(a);
      let wanted;
      if (player.aboard) wanted = near < 90 && interaction?.kind === 'land';
      else if (route.legs.length > 1) wanted = interaction?.kind === 'board';
      else if (goal) wanted = interaction?.kind === goal.kind && Math.hypot(interaction.x - goal.x, interaction.y - goal.y) < 20;
      else wanted = !interaction?.blocked && (['beacon', 'chest', 'brazier'].includes(interaction?.kind) || (interaction?.kind === 'talk' && ['moss', 'shell'].includes(game.target.id) && near < 90));
      controls.interact = wanted && i % 6 === 0;
      const foe = game.creatures.find((c) => Math.hypot(c.x - player.x, c.y - player.y) < reach - 4 + (KINDS[c.kind].radius ?? 0));
      if (foe) Object.assign(controls, { attack: true, aim: Math.atan2(foe.y - player.y, foe.x - player.x) });
      const threat = skill && game.creatures.find((c) => blowIn(c) !== null && Math.hypot(c.x - player.x, c.y - player.y) < 260);
      if (threat) {
        const aim = Math.atan2(threat.y - player.y, threat.x - player.x);
        const { through } = MOVES[threat.kind][threat.move];
        Object.assign(controls, { attack: false, aim });
        if (through) Object.assign(controls, { moveX: Math.cos(aim), moveY: Math.sin(aim), dodge: Math.hypot(threat.x - player.x, threat.y - player.y) < 130 && threat.state === 'strike' && !threat.landed });
        else if (blowIn(threat) < 0.12) controls.parry = true;
        else controls.attack = Boolean(foe) && blowIn(threat) > 0.4;
      }
    }
    const herald = game.herald;
    if (herald && fight === null) fight = { from: game.quests.clock, took: null };
    if (!herald && fight && fight.took === null) fight.took = game.quests.clock - fight.from;
    if (herald && !player.aboard) fightHerald(game, herald, controls, skill, reach);
    // The lantern is flared at whatever comes in out of the dark, as long as there is light to spare.
    const hunter = game.light.hunters.find((h) => Math.hypot(h.x - player.x, h.y - player.y) < 95);
    if (hunter && !herald && game.light.charge > FLARE.cost + 10) controls.flare = true;
    if (controls.flare && game.light.rest === 0) moves.flares += 1;
    controls.eat = player.health < 50;
    steer(look, controls);
    const [parried, rolled] = [player.parried, player.roll];
    step(game, controls, STEP);
    if (player.parried > parried) moves.parries += 1;
    if (player.roll > rolled) moves.dodges += 1;
    if (game.toast.age === 0 && game.toast.text.startsWith('You fainted')) faints += 1;
    lowest = Math.min(lowest, player.health);
    if (litCount(game.quests) > lit) {
      lit = litCount(game.quests);
      console.log(`seed ${seed}  ${game.quests.clock.toFixed(0).padStart(4)} s  ${game.toast.text}  health ${player.health}  ${JSON.stringify(player.bag)}`);
    }
  }
  const { tasks } = game;
  const undone = quests ? ['key', 'slimes', 'parcel'].filter((t) => tasks[t] !== 'done') : [];
  const ok = game.over === 'won' && undone.length === 0 && game.quests.firstNight === !night && game.heraldBeaten;
  console.log(`seed ${seed}${role === 'voyager' ? '' : ` as ${role}`}${quests ? ' with side quests' : ''}: ${ok ? 'WON' : 'FAIL'} in ${(game.quests.clock - from).toFixed(0)} s, by ${timeOfDay(game.quests.clock).phase.toLowerCase()}${game.quests.firstNight ? ` with the First Night bonus (+${FIRST_NIGHT_COINS})` : ''}, faints ${faints}, lowest health ${lowest}${skill ? `, parries ${moves.parries}, rolls ${moves.dodges}` : ''}, Herald beaten in ${fight?.took?.toFixed(0)} s, flares ${moves.flares}`);
  if (!ok) {
    console.log(game.over ?? 'ran out', undone, Math.round(game.player.x), Math.round(game.player.y), game.player.aboard, game.target, questLines(game), game.route?.legs.map((l) => [l.mode, l.points.length]));
    process.exitCode = 1;
  }
}
const args = process.argv.slice(2);
const role = args.includes('--as') ? args.splice(args.indexOf('--as'), 2)[1] : 'voyager';
const quests = args.includes('--quests');
const seeds = args.filter((a) => !a.startsWith('--')).map(Number);
for (const seed of seeds.length > 0 ? seeds : [1, 2, 3]) play(seed, quests, args.includes('--skill'), args.includes('--night'), args.includes('--storm'), role);
