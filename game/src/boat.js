// The sailing boat: it turns towards where you steer, carries its speed, and stops at shores and reefs.
(() => {
const Isles = (globalThis.Isles ??= {});
const TOP_SPEED = 330;
const WIND_CHARM_SPEED = 430;
const TURN_RATE = 2.9;
const HULL = 30;
const HULL_SPEED = 0.16; // what each step of the Swift Hull adds

function createBoat(x, y, heading) {
  return { x, y, heading, speed: 0, spin: 0, sail: 0, wake: 0 }; // spin: how fast it is turning
}

const angleBetween = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

function hullFits(world, x, y) {
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    if (!world.isSea(x + Math.cos(a) * HULL, y + Math.sin(a) * HULL * 0.7)) return false;
  }
  return !world.docks.some((d) => world.dockAt(x, y) === d);
}

/**
 * Sails for one step: `hull` is how many steps of the Swift Hull it has, `wind` a storm's push (weather.js). Returns how hard
 * the boat struck something (0 when it did not).
 */
function stepBoat(boat, world, controls, dt, hasWindCharm, hull = 0, wind = { x: 0, y: 0, pace: 1 }) {
  const push = Math.hypot(controls.moveX, controls.moveY);
  const top = (hasWindCharm ? WIND_CHARM_SPEED : TOP_SPEED) * (1 + HULL_SPEED * hull) * wind.pace;
  if (push > 0.05) {
    const turn = angleBetween(boat.heading, Math.atan2(controls.moveY, controls.moveX));
    // The tiller takes a moment to bite and eases off as the bow comes round, so that it never jerks.
    const wish = Math.max(-TURN_RATE, Math.min(TURN_RATE, turn * 6));
    boat.spin += (wish - boat.spin) * Math.min(1, dt * 9);
    boat.heading += boat.spin * dt;
    const wanted = top * Math.max(0.15, Math.cos(turn));
    boat.speed += (wanted - boat.speed) * Math.min(1, dt * 1.8);
  } else {
    boat.speed *= Math.max(0, 1 - dt * 1.3);
    boat.spin *= Math.max(0, 1 - dt * 5);
    boat.heading += boat.spin * dt;
  }
  boat.sail += ((push > 0.05 ? 1 : 0.35) - boat.sail) * Math.min(1, dt * 4);

  // The wind only pushes a boat out at sea: never ashore, and not while it lies still.
  const drift = Math.min(1, boat.speed / 120) * dt;
  if (drift > 0 && (wind.x || wind.y) && hullFits(world, boat.x + wind.x * 0.6, boat.y + wind.y * 0.6) && !world.reefs.some((r) => Math.hypot(r.x - boat.x, r.y - boat.y) < r.r + HULL + 40)) {
    boat.x += wind.x * drift;
    boat.y += wind.y * drift;
  }
  const dx = Math.cos(boat.heading) * boat.speed * dt;
  const dy = Math.sin(boat.heading) * boat.speed * dt;
  const fits = hullFits(world, boat.x + dx, boat.y + dy);
  const reef = world.reefs.find((r) => Math.hypot(r.x - boat.x - dx, r.y - boat.y - dy) < r.r + HULL);
  if (fits && !reef) {
    boat.x += dx;
    boat.y += dy;
    return 0;
  }
  const impact = boat.speed;
  if (reef) {
    const away = Math.atan2(boat.y - reef.y, boat.x - reef.x);
    const x = boat.x + Math.cos(away) * 6;
    const y = boat.y + Math.sin(away) * 6;
    if (hullFits(world, x, y)) Object.assign(boat, { x, y });
  } else if (hullFits(world, boat.x + dx, boat.y)) boat.x += dx * 0.6;
  else if (hullFits(world, boat.x, boat.y + dy)) boat.y += dy * 0.6;
  else if (!hullFits(world, boat.x, boat.y)) {
    // Never wedged: drift off the shore it is touching.
    const island = world.nearestIsland(boat.x, boat.y);
    const out = Math.atan2(boat.y - island.y, boat.x - island.x);
    boat.x += Math.cos(out) * 2;
    boat.y += Math.sin(out) * 2;
  }
  boat.speed *= 0.55;
  return reef ? impact : 0;
}

/** The nearest dry spot a sailor could step onto, or null out at sea. */
function landingSpot(world, boat) {
  for (let r = 36; r <= 130; r += 12) {
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const x = boat.x + Math.cos(a) * r;
      const y = boat.y + Math.sin(a) * r;
      if (world.isWalkable(x, y) && !world.isBlocked(x, y, 15) && !world.inLava(x, y)) return { x, y };
    }
  }
  return null;
}

Object.assign(Isles, { createBoat, stepBoat, landingSpot });
})();
