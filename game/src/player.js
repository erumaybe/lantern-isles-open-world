// The player: walking, the sword swing, the dodge roll, the parry, health and what is in the bag.
(() => {
const Isles = (globalThis.Isles ??= {});
const WALK_SPEED = 185;
const RADIUS = 13;
const SWING_TIME = 0.26;
const SWING_REACH = 78;
const BREAD_HEAL = 35;
const BOOTS_SPEED = 1.15; // what the Swift Boots add

const MAX_STAMINA = 100;
const ROLL = { cost: 30, time: 0.44, safe: 0.34, speed: 430 }; // `safe`: how long from its start nothing can hit
const STAMINA_BACK = 26; // a second
const STAMINA_WAIT = 0.55; // before it starts to come back
const GUARD = { time: 0.28, rest: 0.42 }; // a parry holds this long, and cannot be tried again until rested

function createPlayer(x, y) {
  return {
    x, y, facing: 0, moving: false, stride: 0, aboard: false,
    health: 100, maxHealth: 100, hurtFor: 0, swing: 0, swingAngle: 0,
    stamina: MAX_STAMINA, winded: 0, spent: 0, roll: 0, rollAngle: 0, guard: 0, guardRest: 0, parried: 0, keen: false,
    bag: { oil: 0, bread: 1, coins: 0, wind: 0, heart: 0, key: 0, flint: 0, parcel: 0, boots: 0, blade: 0, shells: 0,
      fish: 0, wood: 0, glimmer: 0, cargo: 0, hull: 0, lamp: 0, lens: 0, shards: 0, chart: 0 },
  };
}

/** Moves a body over land by (dx, dy): slides along the shore, and is pushed out of solid things. */
function moveOnLand(world, body, dx, dy, radius) {
  const from = { x: body.x, y: body.y };
  if (world.isWalkable(body.x + dx, body.y)) body.x += dx;
  if (world.isWalkable(body.x, body.y + dy)) body.y += dy;
  world.pushOut(body, radius);
  if (!world.isWalkable(body.x, body.y)) Object.assign(body, from);
}

function stepPlayer(player, world, controls, dt) {
  player.hurtFor = Math.max(0, player.hurtFor - dt);
  player.swing = Math.max(0, player.swing - dt);
  player.guard = Math.max(0, player.guard - dt);
  player.guardRest = Math.max(0, player.guardRest - dt);
  player.parried = Math.max(0, player.parried - dt);
  player.spent = Math.max(0, player.spent - dt);
  player.winded = Math.max(0, player.winded - dt);
  if (player.winded === 0) player.stamina = Math.min(MAX_STAMINA, player.stamina + STAMINA_BACK * dt);
  if (player.aboard) {
    player.roll = 0;
    return;
  }
  if (player.roll > 0) {
    // Fast off the mark, slowing into the landing.
    const v = ROLL.speed * (0.45 + 0.75 * (player.roll / ROLL.time)) * Math.min(dt, player.roll);
    player.roll = Math.max(0, player.roll - dt);
    player.moving = false;
    moveOnLand(world, player, Math.cos(player.rollAngle) * v, Math.sin(player.rollAngle) * v, RADIUS);
    return;
  }
  const push = Math.hypot(controls.moveX, controls.moveY);
  player.moving = push > 0.05;
  if (!player.moving) return;
  player.facing = Math.atan2(controls.moveY, controls.moveX);
  player.stride += dt * 10;
  const speed = (WALK_SPEED * (player.guard > 0 ? 0.35 : 1) * (player.bag.boots > 0 ? BOOTS_SPEED : 1) * dt) / Math.max(1, push);
  moveOnLand(world, player, controls.moveX * speed, controls.moveY * speed, RADIUS);
}

/** Starts a swing towards `angle`; false while the last one is still going. */
function startSwing(player, angle) {
  if (player.swing > 0 || player.roll > 0 || player.guard > 0 || player.aboard) return false;
  player.swing = SWING_TIME;
  player.swingAngle = angle;
  player.facing = angle;
  return true;
}

/** Rolls towards `angle`; false when there is no breath for it. */
function startRoll(player, angle) {
  if (player.roll > 0 || player.aboard) return false;
  if (player.stamina < ROLL.cost) {
    player.spent = 0.5; // the bar flashes
    return false;
  }
  player.stamina -= ROLL.cost;
  player.winded = STAMINA_WAIT;
  player.roll = ROLL.time;
  player.rollAngle = player.facing = angle;
  player.swing = player.guard = 0;
  return true;
}
/** Whether the roll still carries the player past every blow. */
const slipping = (player) => player.roll > ROLL.time - ROLL.safe;

/** Raises the sword against a blow, turned to `angle`; false while the last try is not over. */
function startGuard(player, angle) {
  if (player.guard > 0 || player.guardRest > 0 || player.roll > 0 || player.aboard) return false;
  player.guard = GUARD.time;
  player.guardRest = GUARD.time + GUARD.rest;
  player.facing = angle;
  player.swing = 0;
  return true;
}

/** Whether something `radius` wide at (x, y) is inside the swing's arc. */
function swingHits(player, x, y, radius = 0) {
  const dx = x - player.x;
  const dy = y - player.y;
  if (Math.hypot(dx, dy) > SWING_REACH + radius) return false;
  const turn = Math.atan2(dy, dx) - player.swingAngle;
  return Math.cos(turn) > 0.2 || Math.hypot(dx, dy) < 26 + radius;
}

/** Hurts the player unless the last hurt is too fresh; true when it landed. */
function hurtPlayer(player, amount) {
  if (player.hurtFor > 0) return false;
  player.health = Math.max(0, player.health - amount);
  player.hurtFor = 0.9;
  return true;
}

function eatBread(player) {
  if (player.bag.bread < 1 || player.health >= player.maxHealth) return false;
  player.bag.bread -= 1;
  player.health = Math.min(player.maxHealth, player.health + BREAD_HEAL);
  return true;
}

Object.assign(Isles, { createPlayer, moveOnLand, stepPlayer, startSwing, startRoll, slipping, startGuard, ROLL, GUARD, MAX_STAMINA, swingHits, hurtPlayer, eatBread });
})();
