// Light, the rule the isles live by. By night and in storms the dark has teeth: shades on land and gloomfins at sea hunt
// whoever strays from the light. The hero's Great Lantern holds them off as far as it reaches; it burns down in the dark, and
// fills again by day and in the wide safe light round every beacon that burns. Pressing R flares it: a burst that throws
// them back. When it gutters, they come in.
(() => {
const Isles = (globalThis.Isles ??= {});
const { nightfall } = Isles;

const VILLAGE = { x: 1900, y: 1480, r: 370 }; // its lamps never go out
const BEACON_LIGHT = 620;
const STORM_BEACON = 180; // how much further beacons reach in a storm
const REACH = { foot: 165, boat: 235 }; // the full lantern's radius
const WIDER = 0.22; // what each lantern upgrade adds
const EMPTY = 0.28; // how much of its reach a lantern that has burnt down keeps
const FLARE = { cost: 35, lensCost: 24, lasts: 0.9, rest: 0.7, reach: 1.7, oil: 60 };
const LOW = 25; // below this the lantern gutters
const DARK_FROM = 0.75; // how dark it must be for the hunters to rise
const HUNTERS = {
  land: { name: 'shade', health: 2, speed: 135, lunge: 330, damage: 10, touch: 38 },
  sea: { name: 'gloomfin', health: 2, speed: 300, lunge: 430, damage: 12, touch: 54 },
};

const createLight = () => ({ charge: 100, radius: REACH.foot, full: REACH.foot, dark: 0, state: 'day', flare: 0, rest: 0, hunters: [], next: 5, warned: false, low: false, lunge: 3 });

/** How dark it is, 0 to 1: the night, a storm, or the Storm Herald's own. */
const darknessOf = (game) => Math.max(nightfall(game.quests.clock), game.weather.storm * 0.8, game.herald ? 1 : 0);

/** The lights that hold the dark off for good: each beacon that burns, and the village. {x, y, r} */
function safeLights(game) {
  if (game.herald) return []; // its storm lets no light through but the lantern's
  const r = BEACON_LIGHT + STORM_BEACON * game.weather.storm;
  return [VILLAGE, ...game.quests.beacons.filter((b) => b.lit).map((b) => ({ x: b.x, y: b.y, r, id: b.id }))];
}
/** Whether a beacon's own light falls here: by night the wild creatures hunt nobody in it. */
const inBeaconLight = (game, x, y) => safeLights(game).some((l) => l.id && Math.hypot(l.x - x, l.y - y) < l.r);
const inSafeLight = (game, x, y) => safeLights(game).some((l) => Math.hypot(l.x - x, l.y - y) < l.r);

function stepLight(game, controls, dt) {
  const { light, player, weather } = game;
  light.dark = darknessOf(game);
  light.flare = Math.max(0, light.flare - dt);
  light.rest = Math.max(0, light.rest - dt);
  const safe = inSafeLight(game, player.x, player.y);
  light.state = light.dark < 0.35 ? 'day' : safe ? 'safe' : light.charge < LOW ? 'low' : 'lantern';
  let gain = -(player.aboard ? 1.15 : 0.85) * (1 + 0.6 * weather.storm) * (1 - 0.14 * player.bag.lamp) * (1 - Isles.SHARD_SAVING * player.bag.shards);
  if (light.state === 'day') gain = 12;
  else if (safe) gain = 16;
  else if (game.herald) gain = 8; // the six beacons feed the lantern from afar
  light.charge = Math.max(0, Math.min(100, light.charge + gain * dt));
  light.full = (player.aboard ? REACH.boat : REACH.foot) * (1 + WIDER * player.bag.lamp);
  light.radius = light.full * (EMPTY + (1 - EMPTY) * (light.charge / 100)) * (1 + (FLARE.reach - 1) * (light.flare / FLARE.lasts));
  if (controls.flare) flareLantern(game);
  if (light.charge > 60) light.low = false;
  if (light.state === 'low' && !light.low) {
    light.low = true;
    game.sounds.push('wrong');
    Isles.announce(game, 'Your lantern gutters! Reach a lit beacon, or press R to burn oil');
  }
  stepHunters(game, safe, dt);
}

/** Flares the lantern; with too little light left, a flask of oil feeds it instead. */
function flareLantern(game) {
  const { light, player, effects, random } = game;
  if (light.rest > 0 || game.over) return false;
  const cost = player.bag.lens > 0 ? FLARE.lensCost : FLARE.cost;
  if (light.charge < cost) {
    if (player.bag.oil > 0) {
      player.bag.oil -= 1;
      light.charge = Math.min(100, light.charge + FLARE.oil);
      light.rest = FLARE.rest;
      game.sounds.push('brazier');
      Isles.announce(game, 'A flask of oil feeds the lantern');
    } else {
      game.sounds.push('tired');
      Isles.announce(game, 'The lantern is too low to flare: find light, or oil');
    }
    return false;
  }
  light.charge -= cost;
  game.stats.flares += 1;
  light.flare = FLARE.lasts;
  light.rest = FLARE.rest;
  const reach = light.full * FLARE.reach;
  const power = player.bag.lens > 0 ? 2 : 1;
  game.sounds.push('flare');
  Isles.flare(effects, player.x, player.y, 46, reach * 1.1, 0.7, '#ffdf94');
  Isles.emit(effects, 'ring', player.x, player.y, 14, { size: reach, life: 0.6 });
  Isles.burst(effects, 'spark', player.x, player.y, 40, 22, 260, random, { life: 0.8 });
  for (const h of [...light.hunters]) {
    if (Math.hypot(h.x - player.x, h.y - player.y) > reach) continue;
    h.away = Math.atan2(h.y - player.y, h.x - player.x);
    h.state = 'reel';
    h.clock = 1.6;
    hurtHunter(game, h, power);
  }
  // What lives here by day is only dazzled, and the King Crab not even that.
  for (const c of game.creatures) if (!Isles.KINDS[c.kind].boss && Math.hypot(c.x - player.x, c.y - player.y) < reach) Isles.dazzle(c, player.x, player.y);
  Isles.flareAtHerald?.(game, reach);
  return true;
}

/** Takes health from a hunter; one that is beaten leaves a glimmer behind. */
function hurtHunter(game, h, power) {
  h.health -= power;
  h.hurtFor = 0.3;
  if (h.health > 0) return false;
  game.light.hunters = game.light.hunters.filter((o) => o !== h);
  game.player.bag.glimmer += 1;
  game.stats.foes += 1;
  game.player.bag.coins += 2;
  Isles.say(game.effects, '+1 glimmer', h.x, h.y, 50, '#c9b2ff', 24);
  Isles.burst(game.effects, 'spark', h.x, h.y, 24, 14, 110, game.random);
  game.sounds.push('critical');
  return true;
}

/** Sets a hunter down in the dark, `out` from the player; false where there is no room for one. */
function raise(game, out, angle) {
  const { player, world, light } = game;
  const place = player.aboard ? 'sea' : 'land';
  const [x, y] = [player.x + Math.cos(angle) * out, player.y + Math.sin(angle) * out];
  if (!(place === 'sea' ? world.isSea(x, y) : world.isWalkable(x, y)) || inSafeLight(game, x, y)) return false;
  light.hunters.push({ place, x, y, angle, spin: game.random() < 0.5 ? -1 : 1, facing: angle + Math.PI, health: HUNTERS[place].health, state: 'prowl', clock: 0, seen: 0, age: game.random() * 9, hurtFor: 0, away: 0 });
  return true;
}

function stepHunters(game, safe, dt) {
  const { light, player, world, random } = game;
  const place = player.aboard ? 'sea' : 'land';
  const hunting = light.dark >= DARK_FROM && !safe;
  light.next = hunting ? light.next - dt : Math.max(light.next, 4);
  const most = game.herald ? 2 : 3 + (light.charge < LOW ? 1 : 0) + (game.weather.storm > 0.5 ? 1 : 0);
  if (hunting && light.next <= 0 && light.hunters.length < most) {
    light.next = raise(game, light.radius + 150 + random() * 90, random() * Math.PI * 2) ? 3 + random() * 3 : 0.4;
    if (!light.warned && light.hunters.length > 0) {
      light.warned = true;
      game.sounds.push('wrong');
      Isles.announce(game, 'Hunters in the dark! Your lantern holds them off. Press R to flare it');
    }
  }
  light.lunge -= dt;
  for (const h of light.hunters) {
    const kind = HUNTERS[h.place];
    h.age += dt;
    h.hurtFor = Math.max(0, h.hurtFor - dt);
    const gap = Math.hypot(h.x - player.x, h.y - player.y);
    if (h.place !== place || light.dark < DARK_FROM - 0.2 || gap > 1000 || inSafeLight(game, h.x, h.y) || safe) h.state = 'fade';
    h.seen = Math.max(0, Math.min(1, h.seen + (h.state === 'fade' ? -1.6 : 1.2) * dt));
    const go = (angle, speed) => {
      const [x, y] = [h.x + Math.cos(angle) * speed * dt, h.y + Math.sin(angle) * speed * dt];
      if (h.place === 'sea' ? world.isSea(x, y) : world.isWalkable(x, y)) Object.assign(h, { x, y });
      else h.spin = -h.spin;
    };
    const toPlayer = Math.atan2(player.y - h.y, player.x - h.x);
    if (h.state === 'prowl') {
      // It circles at the edge of the light, looking in.
      h.angle += h.spin * dt * 0.42;
      const ring = light.radius + 26;
      const [x, y] = [player.x + Math.cos(h.angle) * ring, player.y + Math.sin(h.angle) * ring];
      const away = Math.hypot(x - h.x, y - h.y);
      if (gap < light.radius) go(toPlayer + Math.PI, kind.lunge);
      else if (away > 3) go(Math.atan2(y - h.y, x - h.x), Math.min(kind.speed, away * 4));
      h.facing = toPlayer;
      if (light.lunge <= 0 && h.seen >= 1 && gap < light.radius + 70) {
        light.lunge = 2.6 + random() * 2;
        h.state = 'coil';
        h.clock = 0.6;
        game.sounds.push('hiss');
      }
    } else if (h.state === 'coil') {
      h.clock -= dt;
      h.facing = toPlayer;
      if (h.clock <= 0) h.state = 'lunge';
    } else if (h.state === 'lunge') {
      go(toPlayer, kind.lunge);
      h.facing = toPlayer;
      // A strong light burns it back half way in; a weak one lets it through.
      if (gap < kind.touch) {
        Isles.wound(game, kind.damage);
        Object.assign(h, { state: 'reel', clock: 0.9, away: toPlayer + Math.PI });
      } else if (gap < light.radius * 0.5) {
        Object.assign(h, { state: 'reel', clock: 0.8, away: toPlayer + Math.PI });
        Isles.burst(game.effects, 'spark', h.x, h.y, 20, 6, 80, random);
      }
    } else if (h.state === 'reel') {
      h.clock -= dt;
      go(h.away, 250);
      if (h.clock <= 0) {
        h.state = 'prowl';
        h.angle = Math.atan2(h.y - player.y, h.x - player.x);
      }
    }
  }
  light.hunters = light.hunters.filter((h) => h.state !== 'fade' || h.seen > 0);
}

Object.assign(Isles, { VILLAGE, BEACON_LIGHT, REACH, FLARE, HUNTERS, LOW, createLight, darknessOf, safeLights, inSafeLight, inBeaconLight, stepLight, flareLantern, hurtHunter, raise });
})();
