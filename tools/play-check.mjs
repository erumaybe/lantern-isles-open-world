// Plays the whole game in Node without a browser: a bot follows the golden trail with the same controls
// a player has, and must light all seven beacons, by day or by night. Its time is measured, never judged. It reads the temple's signs as a player would.
// Run: node tools/play-check.mjs [--quests] [--skill] [--night] [seed ...]   (--quests: also do every side quest on the way;
// --skill: parry blows and roll through charges instead of only swinging; --night: set out as the first night falls)
import { loadGame } from './load-game.mjs';

const { createGame, NO_CONTROLS, step, STEP, FIRST_NIGHT, FIRST_NIGHT_COINS, timeOfDay, KINDS, MOVES, blowIn, litCount, groupOf, litIn, FOLK, questLines } = await loadGame();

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

const STUCK = 2 * 60 * 60; // game seconds after which a bot that never wins is given up: a stop for this program, not a rule of the game

function play(seed, quests, skill, night) {
  const game = createGame(seed);
  if (night) game.quests.clock = FIRST_NIGHT;
  const from = game.quests.clock;
  let lit = 0;
  let faints = 0;
  let lowest = 100;
  const moves = { parries: 0, dodges: 0 };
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
      const foe = game.creatures.find((c) => Math.hypot(c.x - player.x, c.y - player.y) < 74 + (KINDS[c.kind].radius ?? 0));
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
    controls.eat = player.health < 50;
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
  const ok = game.over === 'won' && undone.length === 0 && game.quests.firstNight === !night;
  console.log(`seed ${seed}${quests ? ' with side quests' : ''}: ${ok ? 'WON' : 'FAIL'} in ${(game.quests.clock - from).toFixed(0)} s, by ${timeOfDay(game.quests.clock).phase.toLowerCase()}${game.quests.firstNight ? ` with the First Night bonus (+${FIRST_NIGHT_COINS})` : ''}, faints ${faints}, lowest health ${lowest}${skill ? `, parries ${moves.parries}, rolls ${moves.dodges}` : ''}`);
  if (!ok) {
    console.log(game.over ?? 'ran out', undone, Math.round(game.player.x), Math.round(game.player.y), game.player.aboard, game.target, questLines(game), game.route?.legs.map((l) => [l.mode, l.points.length]));
    process.exitCode = 1;
  }
}
const args = process.argv.slice(2);
const quests = args.includes('--quests');
const seeds = args.filter((a) => !a.startsWith('--')).map(Number);
for (const seed of seeds.length > 0 ? seeds : [1, 2, 3]) play(seed, quests, args.includes('--skill'), args.includes('--night'));
