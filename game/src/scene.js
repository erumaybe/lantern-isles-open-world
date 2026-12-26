// The 3D view: builds the isles from the world's data, follows the hero with a third-person camera, and
// each frame puts everything where the game says it is. The screen's own furniture is hud.js.
(() => {
const Isles = (globalThis.Isles ??= {});
const THREE = globalThis.THREE;
const { createBoatModel, createCreatureModel, createKit, createPerson, createSea, createSky, createTerrain, flankAt, fuse, settle, hourAt, plain, shared, solidMany, leafy, leafyFar, lamplight, fire, shapes } = Isles;
const { createAtmosphere, createPoints, createTrialView, createUltra, duskOf, lower, setRich, tierOf, PILGRIM, PILGRIM_LOOK } = Isles;
const { createButterflies, createGulls, createNightView, fallsWater, TOWNSFOLK, weatherHour } = Isles;
const { ELDER, MARKET, KEEPER, VILLAGERS, LAMP_HEIGHT, SCENERY_MODELS } = Isles;

const FOV = 58;
const HAZE = 4100; // how far one sees before the air turns to horizon
const NIGHT_HAZE = 2700; // and how far in the deep of the night
const SQUARE = 550; // scenery is drawn in squares this wide
const LAMP_POSTS = [[1770, 1470], [2085, 1545], [1745, 1575], [1962, 1412], [2405, 1632], [2560, 1572]];
const TRADER_LOOKS = {
  marlow: { coat: '#3f8f94', dark: '#2f6f74', trim: '#f3e4c8', hat: '#33485e', band: '#efc766', scarf: '#e6863f', hair: '#c9c2b8', beard: true, pack: true },
  suli: { coat: '#b86fc4', dark: '#8f519c', trim: '#ffe3a8', hat: '#f2d9a0', band: '#5fc0c4', scarf: '#5fc0c4', hair: '#2b2028' },
  ondra: { coat: '#8c4a3c', dark: '#6c362b', trim: '#d9b27a', hat: '#4a4456', band: '#ff8d3a', scarf: '#4a4456', hair: '#a84a24' },
};
const LOOKS = { wren: VILLAGERS[2], tilda: VILLAGERS[1], bram: VILLAGERS[4], fen: VILLAGERS[3], marlow: TRADER_LOOKS.marlow, suli: TRADER_LOOKS.suli, ondra: TRADER_LOOKS.ondra };
const PEOPLE = [
  { ...ELDER, look: KEEPER, facing: -0.5 },
  { x: MARKET.x + 4, y: MARKET.y - 22, look: VILLAGERS[0], facing: 1.6, fixed: true },
  { ...PILGRIM, look: PILGRIM_LOOK, facing: 1.2 },
  ...TOWNSFOLK.map((v) => ({ ...v, look: LOOKS[v.id] })),
];
/** The ladder of levels, from High's full beauty to what an old laptop can draw: pixels, shadow map, how often it is redrawn, reach of the grass, lamps, reach of the finer trees.
 * The low ones also stop drawing what is only a few points high from there: `small` things beyond that far, and `folk` in one piece, without
 * their idle sway. */
const LEVELS = [
  { ratio: 2, shadow: 2048, every: 1, grass: 1300, lamps: 6, fine: 1100 },
  { ratio: 1, shadow: 2048, every: 2, grass: 900, lamps: 6, fine: 800 },
  { ratio: 0.85, shadow: 1024, every: 3, grass: 480, lamps: 3, fine: 360, small: 1900, folk: 420 },
  { ratio: 0.7, shadow: 1024, every: 4, grass: 320, lamps: 3, fine: 220, small: 1600, folk: 260 },
  { ratio: 0.55, shadow: 512, every: 6, grass: 170, lamps: 3, fine: 110, small: 1300, folk: 190 },
];
/**
 * Ultra: only ever by the player's own choice (quality.js). `least` draws at more pixels than a plain screen has, and
 * shrinks the picture; `span` is how far its shadows reach to each side, `ahead` how far before the hero their middle is.
 */
const ULTRA = { ratio: 2, least: 1.5, shadow: 4096, every: 1, grass: 2600, lamps: 10, fine: 2800, rich: 750, span: 1100, ahead: 760 };
const BY_KEYS = 12; // seconds without the mouse after which the keys lead the view again
const SPAN = 620; // the reach of every other tier's shadows
const turnTo = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
const ease = (rate, dt) => 1 - Math.exp(-rate * dt);

function createView(canvas, world) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.debug.checkShaderErrors = false; // asking for errors stalls every new shader
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2('#ffffff', 1 / HAZE);
  const camera = new THREE.PerspectiveCamera(FOV, 16 / 9, 5, 24000);

  const sun = new THREE.DirectionalLight('#ffffff', 2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -SPAN, right: SPAN, top: SPAN, bottom: -SPAN, near: 100, far: 3600 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 1.6;
  const fill = new THREE.HemisphereLight('#ffffff', '#888888', 1);
  scene.add(sun, sun.target, fill);
  // A fixed handful of lamps, given each frame to the burning things nearest the hero.
  const lamps = Array.from({ length: 6 }, () => new THREE.PointLight('#ffb45a', 0, 700, 1.1));
  scene.add(...lamps);
  // Ultra has some to spare; unseen, they cost the other tiers nothing.
  for (let i = lamps.length; i < ULTRA.lamps; i++) {
    lamps.push(new THREE.PointLight('#ffb45a', 0, 700, 1.1));
    lamps[i].visible = false;
    scene.add(lamps[i]);
  }

  const sky = createSky(scene);
  const sea = createSea(scene, world);
  const terrain = createTerrain(scene, world);
  const still = buildStill(scene, world);
  const tops = createTops(scene, world);
  const halo = haloTexture();
  const trials = createTrialView(scene, world, halo);
  const air = createAtmosphere(scene, world, LAMP_POSTS, halo);
  const gulls = createGulls(scene);
  const butterflies = createButterflies(scene, world);
  const trail = createTrail(scene, world);
  const loot = createLootView(scene, world);
  const sparkle = createSparkle(scene, world);

  /** The hero as chosen (heroes.js); each is built when first worn. */
  const wardrobe = new Map();
  let hero = null;
  function wear({ role, sex }) {
    const name = `${role}-${sex}`;
    if (!wardrobe.has(name)) wardrobe.set(name, createPerson(Isles.HERO_LOOKS[role][sex]));
    const next = wardrobe.get(name);
    if (next === hero) return;
    if (hero) scene.remove(hero.root);
    scene.add(next.root);
    if (heroGlow) next.lamp.add(heroGlow);
    hero = next;
  }
  let heroGlow = null;
  wear(Isles.DEFAULT_HERO);
  const boat = createBoatModel();
  const slash = createSlash();
  const wake = createWake();
  const flares = createFlares(scene);
  const night = createNightView(scene, world, halo);
  const ultra = createUltra(scene, world, halo);
  scene.add(boat.root, slash.mesh, wake.mesh);
  // The lantern in the hero's hand and the one on the stern glow as it gets dark.
  const glows = [[hero.lamp, 0, -8, 0, 46], [boat.root, -70, 46, -17, 190]].map(([on, x, y, z, size]) => {
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo, color: '#ffb35a', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    glow.position.set(x, y, z);
    glow.scale.setScalar(size);
    on.add(glow);
    return { glow, size };
  });
  heroGlow = glows[0].glow;
  const flyArrows = Isles.createArrowsView(scene, world);
  const folk = PEOPLE.map((p) => {
    const person = createPerson(p.look);
    person.root.position.set(p.x, world.footingAt(p.x, p.y), p.y);
    scene.add(person.root);
    // The same person in one piece, for when they are far away.
    const statue = new THREE.Group();
    person.root.position.set(0, 0, 0);
    statue.add(...fuse([person.root]));
    person.root.position.set(p.x, world.footingAt(p.x, p.y), p.y);
    statue.position.copy(person.root.position);
    scene.add(statue);
    return { ...p, person, statue, turn: p.facing };
  });
  const beasts = new Map();
  // Everything that only shows in a fight is made ready now, so that the first blow does not wait for its shaders.
  const sample = createCreatureModel('slime').root;
  sample.children[0].children[0].material = Isles.struck;
  scene.add(sample);
  renderer.compile(scene, camera);
  scene.remove(sample);

  // ---- the camera
  const look = { ...Isles.createLook(), steered: false, aim: 0, zoom: 1, distance: 190, free: 99, set: false, at: new THREE.Vector3(), shift: 0 };
  const size = { w: 0, h: 0, ratio: 1 };
  let tier = tierOf('auto');
  let draws = LEVELS[0]; // what the tier draws: a line of LEVELS, or ULTRA
  let frames = 0;
  let heroTurn = 0;
  let heroHeight = 0;
  const motion = { go: 0, lean: 0, rest: 0, kick: 0, guard: 0, aim: 0 }; // how the hero moves, eased from frame to frame

  function resize() {
    const ratio = Math.min(Math.max(draws.least ?? 0, window.devicePixelRatio || 1), draws.ratio);
    const [w, h] = [Math.max(1, window.innerWidth), Math.max(1, window.innerHeight)];
    if (size.w === w && size.h === h && size.ratio === ratio) return;
    Object.assign(size, { w, h, ratio });
    renderer.setPixelRatio(ratio);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
  }

  /** Draws less from now on, when the computer cannot keep up; false when there is nothing left to leave out, or under Ultra. */
  function drawLess() {
    const next = lower(tier);
    if (next === tier) return false;
    use(next);
    return true;
  }

  /** Draws at the setting `name` (quality.js) from now on. */
  const setQuality = (name) => use(tierOf(name));

  function use(next) {
    const wasUltra = tier.ultra;
    tier = next;
    draws = tier.ultra ? ULTRA : LEVELS[tier.level];
    const { shadow, lamps: kept, span = SPAN } = draws;
    const wide = Math.min(shadow, renderer.capabilities.maxTextureSize);
    if (sun.shadow.mapSize.x !== wide) {
      sun.shadow.mapSize.set(wide, wide);
      sun.shadow.map?.dispose();
      sun.shadow.map = null;
    }
    lamps.forEach((lamp, i) => (lamp.visible = i < kept));
    renderer.shadowMap.autoUpdate = false;
    frames = 0; // the shadows are redrawn at once
    if (tier.ultra === wasUltra) return;
    Object.assign(sun.shadow.camera, { left: -span, right: span, top: span, bottom: -span });
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.normalBias = tier.ultra ? 2.4 : 1.6;
    setRich(tier.ultra);
    for (const part of [sky, sea, terrain, still, air, ultra]) part.setUltra(tier.ultra);
    for (const { glow, size: usual } of glows) glow.scale.setScalar(usual * (tier.ultra ? 1.12 : 1));
  }

  /** Turns the camera as the mouse moves, in CSS pixels; `follow` eases it there. */
  function orbit(dx, dy) {
    Isles.turnLook(look, dx, dy, look.aim > 0.5);
    look.free = 0;
    look.steered = true;
    if (look.settle) look.settle.pitch = look.pitch + look.owedPitch;
  }
  const zoomBy = (k) => (look.zoom = Math.max(0.6, Math.min(1.9, look.zoom * k)));

  /** How high something solid stands at (x, y), so that the camera stays out of it. */
  function wallAt(x, y) {
    for (const h of world.houses) if (Math.hypot(h.x - x, h.y - y) < 66) return 140;
    for (const b of world.beacons) if (Math.hypot(b.x - x, b.y - 20 - y) < 44) return 300;
    if (Math.hypot(world.cliff.x - x, world.cliff.y - y) < 130) return 190;
    if (Math.hypot(world.sights[1].x - x, world.sights[1].y - y) < 56) return 200;
    if (Math.abs(x - 4270) < 158 && Math.abs(y - 945) < 86) return 240;
    return flankAt(world.volcano, x, y) + 10;
  }

  function follow(game, dt) {
    const { player, boat: hull } = game;
    look.free += dt;
    Isles.easeLook(look, dt);
    look.aim += ((player.aiming ? 1 : 0) - look.aim) * (look.set ? ease(player.aiming ? 13 : 9, dt) : 1);
    if (look.settle) {
      const k = ease(2.6, dt);
      look.pitch += (look.settle.pitch - look.pitch) * k;
      look.shift *= 1 - k;
      if (Math.abs(look.shift) < 0.001) Object.assign(look, { shift: 0, settle: null });
    }
    const moving = player.aboard ? hull.speed > 30 : player.moving;
    // For whoever plays by the keys alone the view drifts round behind the way they go, unless they run towards it. A hand on the mouse rules it.
    if (moving && look.free > (look.steered ? BY_KEYS : 1.4)) {
      const off = turnTo(look.yaw, player.facing);
      const pull = Math.max(0, Math.cos(off / 2)) * Math.min(1, Math.abs(off) * 2);
      if (Math.abs(off) < 2.5) look.yaw += Math.sign(off) * Math.min(Math.abs(off), pull * dt * (player.aboard ? 1.1 : 0.75));
    }
    // The view opens a little at speed.
    const rush = player.aboard ? Math.min(1.25, hull.speed / 330) * 6.5 : player.moving ? 3.5 : 0;
    motion.kick += (rush - motion.kick) * (look.set ? ease(2.2, dt) : 1);
    camera.fov = FOV + motion.kick - 12 * look.aim;
    const wanted = (player.aboard ? 330 : 185) * look.zoom * (1 - look.aim) + 138 * look.aim; // an aim brings it in over the shoulder
    look.distance += (wanted - look.distance) * (look.set ? ease(look.aim > 0.02 ? 12 : 3, dt) : 1);
    const [sin, cos] = [Math.sin(look.yaw), Math.cos(look.yaw)];
    const shoulder = (player.aboard ? 34 : 20) + 12 * look.aim;
    const aim = new THREE.Vector3(player.x - sin * shoulder, heroHeight + (player.aboard ? 62 : 52), player.y + cos * shoulder);
    if (look.set) {
      const k = ease(9.5, dt);
      look.at.x += (aim.x - look.at.x) * k;
      look.at.z += (aim.z - look.at.z) * k;
      look.at.y += (aim.y - look.at.y) * ease(5.5, dt);
      if (look.at.distanceTo(aim) > 400) look.at.copy(aim);
    } else look.at.copy(aim);
    look.set = true;
    let reach = look.distance;
    const [flat, rise] = [Math.cos(look.pitch), Math.sin(look.pitch)];
    for (let i = 3; i <= 16; i++) {
      const d = (look.distance * i) / 16;
      const [x, y] = [look.at.x - cos * flat * d, look.at.z - sin * flat * d];
      if (wallAt(x, y) > look.at.y + rise * d - world.footingAt(x, y)) {
        reach = Math.max(50, d - look.distance / 10);
        break;
      }
    }
    const [x, z] = [look.at.x - cos * flat * reach, look.at.z - sin * flat * reach];
    const y = Math.max(look.at.y + rise * reach, world.footingAt(x, z) + 16);
    const shake = game.shake * 5 * (1 - 0.6 * look.aim);
    camera.position.set(x + Math.sin(game.time * 71) * shake, y + Math.cos(game.time * 83) * shake, z);
    // Look a little past the hero, which sets them in the lower part of the picture.
    camera.lookAt(look.at.x + cos * 130, look.at.y + 26 - rise * 60, look.at.z + sin * 130);
    if (look.shift) camera.setViewOffset(size.w, size.h, -size.w * look.shift, 0, size.w, size.h);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }

  /** Sets the camera where a film wants it; play afterwards starts afresh behind the hero. */
  function shoot({ eye, at, hero: shown, shift = 0 }) {
    hero.root.visible = shown;
    camera.fov = 50;
    camera.position.set(eye[0], Math.max(eye[1], world.footingAt(eye[0], eye[2]) + 20), eye[2]);
    camera.lookAt(...at);
    if (shift) camera.setViewOffset(size.w, size.h, -size.w * shift, 0, size.w, size.h);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    look.yaw = Math.atan2(at[2] - eye[2], at[0] - eye[0]);
    look.set = false;
  }

  // ---- one frame
  /** `film` (ending.js) takes the camera and the hour out of the game's hands. */
  function draw(real, dt, film = null) {
    resize();
    // For the film the hero stands where it looks, so that lights and shadows go there too. The game itself is not touched.
    const game = film ? { ...real, player: { ...real.player, ...film.focus, aboard: false, moving: false, roll: 0, swing: 0, guard: 0, parried: 0, hurtFor: 0 }, creatures: [], herald: null, light: { ...real.light, hunters: [], dark: 0, flare: 0, state: 'day' } } : real;
    const { player, quests, time } = game;
    const { weather, light } = game;
    const hour = weatherHour(hourAt(film?.clock ?? quests.clock), weather);
    wear(player);
    placeHero(game, dt);
    flyArrows(film ? [] : game.arrows, dt);
    if (film) shoot(film);
    else follow(game, dt);

    const haze = (HAZE + (NIGHT_HAZE - HAZE) * hour.deep) * (1 - 0.7 * weather.fog) * (1 - 0.3 * weather.storm);
    scene.fog.color.copy(hour.horizon);
    scene.fog.density = 1 / haze;
    sun.color.copy(hour.sun);
    sun.intensity = hour.sunPower;
    fill.color.copy(hour.above);
    fill.groundColor.copy(hour.below);
    fill.intensity = hour.fill;
    // Shadows cover what lies ahead of the camera; whole steps keep their edges from crawling.
    const freshShadows = frames++ % draws.every === 0;
    renderer.shadowMap.needsUpdate = freshShadows;
    if (freshShadows) aimSun(player, hour);
    lamplight.color.setScalar(0.78 + hour.dark * 0.6);

    shared.uTime.value = time;
    shared.uHero.value.set(player.x, heroHeight, player.aboard ? 1e6 : player.y);
    const eye = new THREE.Vector3(player.x, heroHeight + 36, player.y);
    shared.uSeeDepth.value = film ? 0 : eye.distanceTo(camera.position) - 34; // a film looks at more than the hero
    eye.project(camera);
    const [pw, ph] = [size.w * size.ratio, size.h * size.ratio];
    shared.uSeeAt.value.set((eye.x * 0.5 + 0.5) * pw, (eye.y * 0.5 + 0.5) * ph);
    shared.uSeeRadius.value = ph * 0.27;

    if (tier.ultra) {
      const { hazeSun, flatSun } = duskOf(hour);
      shared.uHaze.value.copy(hour.horizon);
      shared.uHazeSun.value.copy(hazeSun);
      shared.uSunView.value.copy(flatSun).transformDirection(camera.matrixWorldInverse);
    }

    wake.shine.value = 1 - hour.dark * 0.4;
    const lit = shareLamps(game, hour);
    sky.update(hour, camera, time);
    sea.update(hour, time, haze, lit, weather.storm);
    terrain.update(camera, draws.grass);
    still.update(camera, draws, sun.target.position);
    air.update(hour, time);
    gulls.update(hour, time);
    butterflies.update(hour, time, weather);
    still.falls.light(hour);
    for (const { glow } of glows) glow.material.opacity = Math.min(1, hour.dark * (0.3 + 0.0055 * light.charge + 0.06 * Math.sin(time * 9)) + light.flare * 0.5);
    tops.update(game, hour, camera);
    trials.update(game, camera, draws.small);
    trail.update(game);
    loot.update(game, camera, draws.small);
    sparkle.update(game, hour, size.h * size.ratio);
    if (tier.ultra) ultra.update(game, hour, camera, size.h * size.ratio);
    flares.begin();
    placeBeasts(game);
    for (const f of game.effects.flares) flares.add(f.x, world.footingAt(f.x, f.y) + f.z, f.y, f.size, f.age / f.life, f.color);
    night.update(game, hour, camera, flares, tier.ultra);
    flares.end();
    folk.forEach((f, i) => {
      const spot = film?.gather ? Isles.gatherAt(i, folk.length) : f;
      const away = Math.hypot(player.x - spot.x, player.y - spot.y);
      const whole = away < (draws.folk ?? 1000);
      f.person.root.visible = whole;
      f.statue.visible = !whole && away < 1000;
      if (!whole && !f.statue.visible) return;
      const near = !f.fixed && !film && away < 170;
      const wanted = near ? Math.atan2(player.y - f.y, player.x - f.x) : spot.facing;
      f.turn = film ? wanted : f.turn + turnTo(f.turn, wanted) * (dt === 0 ? 1 : ease(5, dt));
      const body = whole ? f.person.root : f.statue;
      body.position.set(spot.x, world.footingAt(spot.x, spot.y), spot.y);
      body.rotation.y = -f.turn;
      if (whole) f.person.pose({ time: time * 0.9 + f.x });
    });
    renderer.render(scene, camera);
  }

  function aimSun(player, hour) {
    const { span = SPAN, ahead = 330 } = draws;
    const step = (span * 2) / sun.shadow.mapSize.x;
    const whole = (v) => Math.round(v / step) * step;
    sun.target.position.set(whole(player.x + Math.cos(look.yaw) * ahead), 0, whole(player.y + Math.sin(look.yaw) * ahead));
    sun.position.copy(sun.target.position).addScaledVector(hour.sunAt, 1800);
    sun.target.updateMatrixWorld();
  }

  function placeHero(game, dt) {
    const { player, boat: hull, time } = game;
    const rough = 1 + game.weather.storm * 2.4; // a storm throws the boat about
    const swell = Math.sin(time * 1.5) * 2.4 * rough;
    boat.root.position.set(hull.x, swell - 1, hull.y);
    const turning = dt > 0 ? turnTo(motion.heading ?? hull.heading, hull.heading) / dt : 0;
    motion.heading = hull.heading;
    motion.heel = (motion.heel ?? 0) + (Math.max(-1, Math.min(1, turning * 0.5)) * 0.13 - (motion.heel ?? 0)) * ease(3, dt);
    const speed = hull.speed / 330;
    boat.root.rotation.set(Math.sin(time * 1.1) * 0.045 * rough + motion.heel, -hull.heading, Math.sin(time * 1.5 + 1) * 0.025 * rough + speed * (0.045 + 0.02 * Math.sin(time * 2.6)), 'YXZ');
    wake.update(hull, speed);
    boat.garland.visible = game.tasks.shells === 'done';
    boat.cargo.visible = player.bag.cargo > 0;
    boat.lantern.scale.setScalar(1 + 0.14 * player.bag.lamp);
    boat.trim(player.aboard ? hull.sail : 0.15, time);
    if (player.aboard) {
      const { x, y, z } = boat.helm;
      boat.root.updateMatrixWorld();
      hero.root.position.set(x, y, z).applyMatrix4(boat.root.matrixWorld);
      hero.root.rotation.copy(boat.root.rotation);
      heroTurn = hull.heading;
      heroHeight = 8;
      hero.pose({ time, steering: true });
    } else {
      const foot = world.footingAt(player.x, player.y);
      heroHeight = Math.abs(foot - heroHeight) > 60 || dt === 0 ? foot : heroHeight + (foot - heroHeight) * ease(16, dt);
      const turned = turnTo(heroTurn, player.facing) * (dt === 0 ? 1 : ease(player.aiming || player.swing > 0 ? 30 : 11, dt));
      heroTurn += turned;
      motion.go += ((player.moving ? 1 : 0) - motion.go) * (dt === 0 ? 1 : ease(11, dt));
      const bank = dt === 0 ? 0 : Math.max(-0.26, Math.min(0.26, (turned / dt) * 0.06)) * motion.go;
      motion.lean += (bank - motion.lean) * (dt === 0 ? 1 : ease(9, dt));
      motion.rest = player.swing > 0 ? 1 : Math.max(0, motion.rest - dt / 0.22);
      hero.root.position.set(player.x, heroHeight, player.y);
      hero.root.rotation.set(0, -heroTurn, 0);
      const roll = player.roll > 0 ? 1 - player.roll / Isles.roleOf(player).roll.time : 0;
      if (roll > 0) {
        // Head over heels about the middle of the curled-up body.
        const over = -(3 * roll * roll - 2 * roll ** 3) * Math.PI * 2;
        const mid = 21 - 7 * Math.min(1, roll * 6, (1 - roll) * 5);
        hero.root.rotation.z = over;
        const back = mid * Math.sin(over);
        hero.root.position.x += Math.cos(heroTurn) * back;
        hero.root.position.z += Math.sin(heroTurn) * back;
        hero.root.position.y += mid * (1 - Math.cos(over)) + Math.sin(Math.PI * roll) * 7;
      }
      const wants = player.guard > 0 || player.parried > 0 ? 1 : 0;
      motion.guard += (wants - motion.guard) * (dt === 0 ? 1 : ease(wants ? 40 : 12, dt));
      const { bow, swing } = Isles.roleOf(player);
      const raised = bow && (player.aiming || player.swing > 0) ? 1 : 0;
      motion.aim += (raised - motion.aim) * (dt === 0 ? 1 : ease(raised ? 26 : 9, dt));
      hero.pose({ aim: motion.aim, draw: player.aiming ? 0.3 + 0.7 * player.draw : 0, roll, guard: motion.guard > 0.03 ? motion.guard : 0, go: motion.go, stride: player.stride * 1.15, swing: player.swing > 0 ? Math.max(0.01, 1 - player.swing / swing) : 0, rest: motion.rest, lean: motion.lean, time });
    }
    hero.root.visible = !(player.hurtFor > 0 && Math.sin(time * 40) > 0.4);
    slash.update(player, heroHeight, dt);
  }

  function placeBeasts(game) {
    for (const [c, model] of beasts) {
      if (game.creatures.includes(c)) continue;
      scene.remove(model.root);
      beasts.delete(c);
    }
    for (const c of game.creatures) {
      let model = beasts.get(c);
      if (!model) {
        model = createCreatureModel(c.kind);
        beasts.set(c, model);
        scene.add(model.root);
      }
      model.root.visible = Math.hypot(c.x - game.player.x, c.y - game.player.y) < 1700;
      if (!model.root.visible) continue;
      model.root.position.set(c.x, world.footingAt(c.x, c.y), c.y);
      model.root.rotation.y = -c.facing;
      model.pose(c);
      if (!Isles.glinting(c)) continue;
      // The glint: gold for a blow that can be parried, red for a charge.
      const move = Isles.MOVES[c.kind][c.move];
      const k = 1 - Isles.blowIn(c) / Isles.GLINT;
      model.root.updateMatrixWorld();
      const at = model.tip.clone().applyMatrix4(model.root.matrixWorld);
      flares.add(at.x, at.y, at.z, c.kind === 'king' ? 130 : 80, 0.15 + k * 0.5, move.daze ? '#fff0b0' : '#ff5038');
    }
  }

  /** Hands the lamps to the nearest fires. Returns the burning beacons nearest by, for the sea to mirror. */
  function shareLamps(game, hour) {
    const { player, quests, light, boat: hull } = game;
    const fires = [];
    const add = (x, y, z, strength, reach, tint) => fires.push({ x, y, z, strength, reach, tint, d: Math.hypot(x - player.x, z - player.y) - reach });
    const burning = [];
    for (const b of quests.beacons) {
      if (!b.lit) continue;
      const foot = world.heightAt(b.x, b.y);
      burning.push({ x: b.x, y: foot + LAMP_HEIGHT, z: b.y - 20, d: Math.hypot(b.x - player.x, b.y - player.y) });
      add(b.x, foot + 150, b.y + 60, 200 + hour.dark * 620, 760, '#ffc266');
    }
    for (const b of game.trials.braziers) if (b.lit) add(b.x, world.heightAt(b.x, b.y) + 70, b.y + 10, 150 + hour.dark * 420, 340, '#ff9a3c');
    if (hour.dark > 0.02) {
      for (const [x, y] of LAMP_POSTS) add(x, world.heightAt(x, y) + 80, y, hour.dark * 62, 330, '#ffb866');
      if (!player.aboard) add(player.x, heroHeight + 40, player.y, (hour.dark * (30 + 0.9 * light.charge) + light.flare * 260), light.radius * 1.9, '#ffc67a');
      else add(hull.x, 60, hull.y, (hour.dark * (40 + 1.3 * light.charge) + light.flare * 320), light.radius * 1.9, '#ffc67a');
      for (const h of world.houses) add(h.x, world.heightAt(h.x, h.y) + 50, h.y + 60, hour.dark * 45, 220, '#ffb866');
    }
    for (const l of world.lava) for (let i = 6; i < l.points.length; i += 16) add(l.points[i][0], world.heightAt(...l.points[i]) + 34, l.points[i][1], 130 + hour.dark * 420, 330, '#ff5a1e');
    const v = world.volcano;
    add(v.x, v.height + 90, v.y, 700 + hour.dark * 2600, 900, '#ff6a28');
    fires.sort((a, b) => a.d - b.d);
    lamps.forEach((lamp, i) => {
      const f = fires[i];
      lamp.intensity = f ? f.strength : 0;
      if (!f) return;
      lamp.position.set(f.x, f.y, f.z);
      lamp.distance = f.reach;
      lamp.color.set(f.tint);
    });
    return burning.sort((a, b) => a.d - b.d).slice(0, 4);
  }

  /** Points the camera at once: behind the hero, or at the given yaw, pitch, zoom and sideways shift. */
  function aim(options = {}) {
    look.yaw = options.yaw ?? look.yaw;
    look.pitch = options.pitch ?? 0.3;
    look.zoom = options.zoom ?? 1;
    look.shift = options.shift ?? 0;
    look.free = 99;
    look.set = false;
    look.settle = null;
    look.owedYaw = look.owedPitch = 0;
  }

  /**
   * What the middle of the picture lies on, for an archer: the first foe the camera's line meets within `range` of the hero, or the
   * ground there. {angle, foe}: the way to shoot from where the hero stands, and the foe or null.
   */
  const line = new THREE.Vector3();
  function sight(game, range) {
    const { player } = game;
    camera.getWorldDirection(line);
    const from = camera.position;
    const near = Math.hypot(player.x - from.x, player.y - from.z);
    const flat = Math.max(0.2, Math.hypot(line.x, line.z));
    const foes = Isles.foesOf(game).filter((f) => Math.hypot(f.x - player.x, f.y - player.y) < range + 40);
    let at = null;
    let foe = null;
    for (let d = near + 24; d < near + range && !foe; d += 9) {
      const k = d / flat;
      const [x, y, z] = [from.x + line.x * k, from.y + line.y * k, from.z + line.z * k];
      foe = foes.find((f) => Math.hypot(f.x - x, f.y - z) < Isles.girthOf(f) + 24 && y < world.footingAt(f.x, f.y) + 96 + Isles.girthOf(f) * 2.4 && y > world.footingAt(f.x, f.y) - 24) ?? null;
      if (y < world.footingAt(x, z) && d > near + 120) break;
      at = [x, z];
    }
    if (foe) at = [foe.x, foe.y];
    if (!at) return { angle: look.yaw, foe: null };
    return { angle: Math.atan2(at[1] - player.y, at[0] - player.x), foe };
  }

  /** Eases from wherever the camera is to its usual place behind the hero. */
  function glide() {
    look.zoom = 1;
    look.settle = { pitch: 0.3 };
  }

  /** Whether Mount Cinder stands between the camera and a place beyond it. */
  function hiddenByMountain(x, y, height) {
    const v = world.volcano;
    if (Math.hypot(x - v.x, y - v.y) < 200) return false;
    const eye = camera.position;
    for (let k = 0.04; k < 1; k += 0.04) if (flankAt(v, eye.x + (x - eye.x) * k, eye.z + (y - eye.z) * k) > eye.y + (height - eye.y) * k) return true;
    return false;
  }

  /** Where a place in the world is on the page, in CSS pixels; `far` is its distance, `behind` when it cannot be seen. */
  const spot = new THREE.Vector3();
  function project(x, y, height) {
    spot.set(x, height, y);
    const far = spot.distanceTo(camera.position);
    const depth = spot.clone().applyMatrix4(camera.matrixWorldInverse).z;
    spot.project(camera);
    if (depth > -5 || hiddenByMountain(x, y, height)) return { x: 0, y: 0, far, behind: true };
    return { x: (spot.x * 0.5 + 0.5) * size.w, y: (0.5 - spot.y * 0.5) * size.h, far, behind: false };
  }

  return { draw, drawLess, setQuality, quality: () => (tier.ultra ? 'ultra' : tier.level), orbit, zoomBy, aim, glide, sight, project, look, renderer };
}

/** How much each kind varies in girth, in height, and how far it leans. */
const GROWTH = {
  oak: [0.3, 0.4, 0.1], pine: [0.26, 0.5, 0.06], palm: [0.16, 0.32, 0.1], bush: [0.4, 0.4, 0.05], rock: [0.6, 0.7, 0.16],
  basalt: [0.24, 0.55, 0.07], deadtree: [0.2, 0.4, 0.1], cactus: [0.2, 0.42, 0.06], ruin: [0.08, 0.3, 0.05], reef: [0.3, 0.3, 0.1],
};
/** Stones take after the ground they lie on. */
const EARTH = { green: new THREE.Color(0.97, 1, 0.93), sand: new THREE.Color(1.22, 1.04, 0.8), volcano: new THREE.Color(0.56, 0.46, 0.47), other: new THREE.Color(1, 1, 1) };
/** A steady 0..1 for a thing in the world, `n` for another one. */
const chance = (p, n) => Math.abs(Math.sin(p.x * 12.9898 * n + p.y * 78.233) * 43758.5453) % 1;

/** Scenery and buildings: one instanced draw for each kind of thing in each square of the world. */
function buildStill(scene, world) {
  const squares = [];
  const models = new Map();
  const groups = new Map();
  for (const p of [...world.props, ...world.reefs]) {
    const key = `${p.kind}/${p.variant}/${Math.floor(p.x / SQUARE)}/${Math.floor(p.y / SQUARE)}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(p);
  }
  const place = new THREE.Object3D();
  const tint = new THREE.Color();
  for (const [key, list] of groups) {
    const [kind, variant] = key.split('/');
    const name = `${kind}/${variant}`;
    if (!models.has(name)) models.set(name, [true, false].map((fine) => SCENERY_MODELS[kind](Number(variant), fine).build().body));
    const leaves = ['oak', 'pine', 'palm', 'bush'].includes(kind);
    const [near, far] = models.get(name).map((shape, i) => new THREE.InstancedMesh(shape, leaves ? [leafy, leafyFar][i] : solidMany, list.length));
    list.forEach((p, i) => {
      // Each one is its own: how tall, how stout, which way it leans, and a shade of its own colour.
      const [a, b, c] = [chance(p, 1), chance(p, 2), chance(p, 3)];
      const s = p.size * (kind === 'palm' ? 1.1 : 1.06);
      const [stout, tall, lean] = GROWTH[kind];
      place.scale.set(s * (1 + (a - 0.5) * stout), s * (1 + (b - 0.45) * tall), s * (1 + (c - 0.5) * stout));
      const tilt = lean * (c > 0.82 ? 1.9 : 0.25 + b * 0.6);
      place.rotation.set(Math.cos(a * 6.283) * tilt, (p.x * 1.7 + p.y * 2.3) % 6.283, Math.sin(a * 6.283) * tilt, 'XZY');
      place.position.set(p.x, kind === 'reef' ? 0 : world.heightAt(p.x, p.y) - 1.5, p.y);
      place.updateMatrix();
      near.setMatrixAt(i, place.matrix);
      const light = 0.9 + b * 0.2;
      if (leaves) tint.setRGB(light * (0.9 + a * 0.26 + (c > 0.9 ? 0.16 : 0)), light, light * (0.8 + c * 0.24));
      else tint.setRGB(light, light, light).multiply(EARTH[kind === 'rock' ? world.nearestIsland(p.x, p.y).id : 'other']);
      near.setColorAt(i, tint);
    });
    near.computeBoundingSphere();
    Object.assign(far, { instanceMatrix: near.instanceMatrix, instanceColor: near.instanceColor, boundingSphere: near.boundingSphere });
    for (const mesh of [near, far]) {
      mesh.castShadow = mesh.receiveShadow = true;
      scene.add(settle(mesh));
    }
    squares.push({ near, far, rich: null, name, n: squares.length });
  }

  const buildings = []; // they never move: fused below into one draw for each skin and square
  const put = (kit, x, y, turn = 0, height = world.heightAt(x, y)) => {
    const model = kit.mesh();
    model.position.set(x, height, y);
    model.rotation.y = turn;
    buildings.push(model);
  };
  for (const h of world.houses) put(Isles.house(h.hue), h.x, h.y, Math.PI / 2 - h.turn);
  put(Isles.temple(), 4270, 945);
  put(Isles.market(), MARKET.x, MARKET.y);
  put(Isles.well(), 1900, 1492, 0.3);
  for (const s of world.stalls) put(s.id === 'fish' ? Isles.fishStall() : Isles.fruitStall(), s.x, s.y, Math.PI / 2 - s.turn);
  const tower = world.sights.find((s) => s.id === 'tower');
  put(Isles.watchtower(), tower.x, tower.y, -2.2);
  put(Isles.smugglersCave(world.cave), world.cave.x, world.cave.y, -world.cave.turn);
  const [cliff, pond] = [world.cliff, world.ponds[0]];
  put(Isles.fallsCliff(), cliff.x, cliff.y, Math.PI / 2 - cliff.turn);
  const falls = fallsWater(world.heightAt(cliff.x, cliff.y) - world.heightAt(pond.x + pond.rx * 1.12, pond.y) + 5);
  falls.root.position.set(cliff.x, world.heightAt(cliff.x, cliff.y), cliff.y);
  falls.root.rotation.y = Math.PI / 2 - cliff.turn;
  scene.add(falls.root);
  for (const [x, y] of LAMP_POSTS) put(Isles.lampPost(), x, y);
  for (const b of world.beacons) put(Isles.lighthouse(b.island), b.x, b.y - 20);
  for (const d of world.docks) put(Isles.dock(175, world.deck), d.shore.x, d.shore.y, -Math.atan2(d.dy, d.dx), 0);
  // Bridges, where a road meets a lava stream.
  for (const l of world.lava) {
    for (const road of world.roads) {
      let best = null;
      road.forEach(([x, y], i) => {
        for (const [lx, ly] of l.points) {
          const d = Math.hypot(lx - x, ly - y);
          if (d < 14 && (!best || d < best.d)) best = { d, i, x, y };
        }
      });
      if (!best) continue;
      const [a, b] = [road[Math.max(0, best.i - 2)], road[Math.min(road.length - 1, best.i + 2)]];
      put(Isles.bridge(), best.x, best.y, -Math.atan2(b[1] - a[1], b[0] - a[0]));
    }
  }

  for (const mesh of fuse(buildings, 1100)) scene.add(settle(mesh));

  // The low levels draw all rough trees and stones of a kind at once, however many squares they stand in: one draw for those near
  // enough to throw a shadow into the picture, and one for the rest in view.
  const herds = new Map();
  for (const square of squares) {
    if (!herds.has(square.name)) herds.set(square.name, { squares: [], sets: null });
    herds.get(square.name).squares.push(square);
  }
  const frustum = new THREE.Frustum();
  const seen = new THREE.Matrix4();
  const wide = new THREE.Sphere();
  function herd(shadowsAt) {
    for (const h of herds.values()) {
      if (!h.sets) {
        const { far } = h.squares[0];
        const most = h.squares.reduce((n, s) => n + s.far.count, 0);
        h.sets = [true, false].map((shadow) => {
          const mesh = new THREE.InstancedMesh(far.geometry, far.material, most);
          mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(most * 3), 3);
          mesh.castShadow = shadow;
          mesh.receiveShadow = true;
          mesh.frustumCulled = false; // its squares are looked at one by one below
          scene.add(settle(mesh));
          return { mesh, key: null };
        });
      }
      const chosen = [[], []];
      for (const square of h.squares) {
        const { far } = square;
        if (!far.visible) continue;
        far.visible = false;
        const { center, radius } = far.boundingSphere;
        const shades = Math.abs(center.x - shadowsAt.x) < SPAN * 1.45 + radius && Math.abs(center.z - shadowsAt.z) < SPAN * 1.45 + radius;
        wide.set(center, radius + 60);
        if (shades || frustum.intersectsSphere(wide)) chosen[shades ? 0 : 1].push(square);
      }
      h.sets.forEach((set, i) => {
        const key = chosen[i].map((s) => s.n).join();
        set.mesh.visible = chosen[i].length > 0;
        if (key === set.key) return;
        set.key = key;
        let n = 0;
        for (const { far } of chosen[i]) {
          set.mesh.instanceMatrix.array.set(far.instanceMatrix.array, n * 16);
          set.mesh.instanceColor.array.set(far.instanceColor.array, n * 3);
          n += far.count;
        }
        set.mesh.count = n;
        set.mesh.instanceMatrix.needsUpdate = set.mesh.instanceColor.needsUpdate = true;
      });
    }
  }

  /** Draws each square's models fine up to `fine` away, rough beyond, and (Ultra) at their richest up to `rich`. */
  function update(camera, { fine, rich: lush = 0, small }, shadowsAt) {
    for (const { near, far, rich } of squares) {
      const away = near.boundingSphere.center.distanceTo(camera.position) - near.boundingSphere.radius;
      const best = rich !== null && away < lush;
      if (rich) rich.visible = best;
      near.visible = !best && away < fine;
      far.visible = !best && !near.visible && away < 4200;
    }
    if (small) {
      frustum.setFromProjectionMatrix(seen.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      herd(shadowsAt);
    } else for (const { sets } of herds.values()) for (const { mesh } of sets ?? []) mesh.visible = false;
  }
  /** Ultra's trees and bushes, made when first asked for; they stand exactly where the others do. */
  function setUltra(on) {
    if (!on || squares.some((s) => s.rich)) return;
    const shapesOf = new Map();
    for (const square of squares) {
      const [kind, variant] = square.name.split('/');
      if (!['oak', 'pine', 'palm', 'bush'].includes(kind)) continue;
      if (!shapesOf.has(square.name)) shapesOf.set(square.name, SCENERY_MODELS[kind](Number(variant), 2).build().body);
      const { near } = square;
      square.rich = new THREE.InstancedMesh(shapesOf.get(square.name), leafy, near.count);
      Object.assign(square.rich, { instanceMatrix: near.instanceMatrix, instanceColor: near.instanceColor, boundingSphere: near.boundingSphere, castShadow: true, receiveShadow: true });
      scene.add(square.rich);
    }
  }
  return { update, setUltra, falls };
}

/** The lamp rooms: dark glass, or a burning lamp with its halo and two turning beams. */
function createTops(scene, world) {
  const { ball, tube } = shapes;
  const halo = haloTexture();
  const beamShape = new THREE.CylinderGeometry(6, 92, 900, 24, 1, true).translate(0, -450, 0).rotateZ(Math.PI / 2);
  const beamMaterial = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { strength: { value: 0.4 } },
    vertexShader: `varying float vOut; varying float vFace;
      void main() { vOut = abs(position.x) / 900.0; vec4 p = modelViewMatrix * vec4(position, 1.0); vFace = abs(dot(normalize(normalMatrix * normal), normalize(-p.xyz))); gl_Position = projectionMatrix * p; }`,
    fragmentShader: 'varying float vOut; varying float vFace; uniform float strength; void main() { gl_FragColor = vec4(vec3(1.0, 0.80, 0.42) * pow(1.0 - vOut, 1.7) * pow(vFace, 1.6) * strength, 1.0); }',
  });
  const pillarShape = new THREE.CylinderGeometry(13, 20, 900, 20, 1, true).translate(0, 450, 0);
  const pillarMaterial = beamMaterial.clone();
  pillarMaterial.vertexShader = beamMaterial.vertexShader.replace('abs(position.x)', 'position.y');
  const glass = createKit().add(tube(1, 1, 8), '#6f93ad', { sx: 15, sy: 30, sz: 15 }).build().body;
  const flame = createKit().add(ball, '#fff3b8', { sx: 13, sy: 15, sz: 13 }, { lit: true }).add(tube(1, 1, 8), '#ffc845', { sx: 15.5, sy: 30, sz: 15.5 }, { lit: true }).build().glow;
  const tops = world.beacons.map((b) => {
    const root = new THREE.Group();
    root.position.set(b.x, world.heightAt(b.x, b.y - 20) + LAMP_HEIGHT + 2, b.y - 20);
    const dark = new THREE.Mesh(glass, plain);
    const burning = new THREE.Group();
    burning.add(new THREE.Mesh(flame, fire));
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo, color: '#ffc65a', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    burning.add(glow);
    const beams = new THREE.Group();
    for (const turn of [0, Math.PI]) {
      const beam = new THREE.Mesh(beamShape, beamMaterial);
      beam.rotation.y = turn;
      beams.add(beam);
    }
    burning.add(beams);
    root.add(dark, burning);
    scene.add(root);
    // The flare as it catches: a flash, and a pillar of light that thins away.
    const flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo, color: '#ffe9b0', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    const pillar = new THREE.Mesh(pillarShape, pillarMaterial);
    root.add(flash, pillar);
    return { id: b.id, dark, burning, glow, beams, flash, pillar, litAt: null };
  });
  // The crater's glow on the smoke above it.
  const v = world.volcano;
  // The crystals of the Smugglers' Cave light its walls.
  const { cave } = world;
  for (const [along, side, wide] of [[-50, 34, 150], [-50, -30, 140], [122, 56, 90], [120, -60, 100]]) {
    const shine = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo, color: '#4fb4ff', transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    const [x, y] = [cave.x + Math.cos(cave.turn) * along - Math.sin(cave.turn) * side, cave.y + Math.sin(cave.turn) * along + Math.cos(cave.turn) * side];
    shine.position.set(x, world.footingAt(x, y) + 26, y);
    shine.scale.setScalar(wide);
    scene.add(shine);
  }
  const crater = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo, color: '#ff5a1c', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  crater.position.set(v.x, world.heightAt(v.x, v.y) + v.height + 20, v.y);
  scene.add(crater);

  function update(game, hour) {
    beamMaterial.uniforms.strength.value = 0.2 + hour.dark * 0.6 + game.weather.storm * 0.12 + game.weather.fog * 0.25; // they cut through bad weather
    for (const top of tops) {
      const b = game.quests.beacons.find((q) => q.id === top.id);
      // The rules send out a ring when a beacon catches; one that burnt before this view began has none.
      if (!b.lit) top.litAt = null;
      else if (top.litAt === null) {
        const ring = game.effects.particles.find((p) => p.kind === 'ring' && p.x === b.x);
        top.litAt = ring ? game.time - ring.age : -99;
      }
      const age = b.lit ? game.time - top.litAt : 99;
      const flare = Math.exp(-age * 1.1);
      top.dark.visible = !b.lit;
      top.burning.visible = b.lit;
      top.glow.scale.setScalar((150 + hour.dark * 170 + Math.sin(game.time * 9) * 5) * (1 + flare * 0.8));
      // The beams whip round once as the lamp catches, then settle to their steady sweep; they swell while they do.
      top.beams.rotation.y = -game.time * 0.45 - 7 * (1 - Math.exp(-age * 1.3));
      top.beams.scale.set(Math.min(1, 0.25 + age * 1.6), 1 + flare * 1.6, 1 + flare * 1.6);
      top.flash.visible = top.pillar.visible = age < 3.4;
      if (!top.flash.visible) continue;
      const swell = Math.min(1, age * 6);
      top.flash.scale.setScalar(120 + 760 * swell * Math.exp(-age * 0.55));
      top.flash.material.opacity = Math.min(1, 1.15 * Math.exp(-age * 1.5));
      top.pillar.scale.set(0.4 + flare * 1.5, swell, 0.4 + flare * 1.5);
      pillarMaterial.uniforms.strength.value = 0.95 * Math.exp(-age * 1.05) * (1 - age / 3.4);
    }
    crater.scale.set(420 + Math.sin(game.time * 2) * 20, 330, 1);
    crater.material.opacity = 0.35 + hour.dark * 0.5;
  }
  return { update };
}

function haloTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [at, a] of [[0, 1], [0.12, 0.75], [0.35, 0.25], [0.7, 0.06], [1, 0]]) g.addColorStop(at, `rgba(255, 255, 255, ${a})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}

/** The golden trail: arrowheads that run along the ground and the sea to the next beacon. */
function createTrail(scene, world) {
  const MOST = 420;
  const arrow = (grow, lift) => {
    const s = new THREE.Shape();
    for (const [x, y] of [[15 + grow * 1.6, 0], [2 + grow * 0.4, 11 + grow], [-13 - grow, 11 + grow], [-3 - grow, 0], [-13 - grow, -11 - grow], [2 + grow * 0.4, -11 - grow]]) s.lineTo(x, y);
    return new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2).translate(0, lift, 0);
  };
  const kit = createKit().add(arrow(2.4, 0), '#7a3f0c', {}, { lit: true }).add(arrow(0, 1), '#ffd02e', {}, { lit: true });
  const marks = new THREE.InstancedMesh(kit.build().glow, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }), MOST);
  marks.frustumCulled = false;
  scene.add(marks);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffd43b', transparent: true, side: THREE.DoubleSide, depthWrite: false }));
  const ring2 = new THREE.Mesh(ring.geometry, ring.material.clone());
  scene.add(ring, ring2);
  const place = new THREE.Object3D();
  place.rotation.order = 'YXZ';

  function update(game) {
    const { route, time } = game;
    let n = 0;
    for (const { points, mode } of route?.legs ?? []) {
      const sea = mode === 'sea';
      const gap = sea ? 62 : 36;
      const size = sea ? 1.9 : 1;
      const height = (x, y) => (sea ? 4 : world.footingAt(x, y) + 6);
      let need = (time * (sea ? 60 : 40)) % gap;
      if (need < (sea ? 24 : 12)) need += gap;
      for (let i = 1; i < points.length && n < MOST; i++) {
        const [a, b] = [points[i - 1], points[i]];
        const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
        while (need <= length && n < MOST) {
          const k = need / length;
          const [x, y] = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
          const [cx, cy] = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
          const tilt = (height(x + cx * 8, y + cy * 8) - height(x - cx * 8, y - cy * 8)) / 16;
          place.position.set(x, height(x, y), y);
          place.rotation.set(0, -Math.atan2(cy, cx), Math.atan(tilt));
          place.scale.setScalar(size);
          place.updateMatrix();
          marks.setMatrixAt(n++, place.matrix);
          need += gap;
        }
        need -= length;
      }
    }
    marks.count = n;
    marks.instanceMatrix.needsUpdate = true;
    ring.visible = ring2.visible = Boolean(route);
    if (!route) return;
    const { target } = route;
    [ring, ring2].forEach((r, i) => {
      const k = (time * 0.7 + i * 0.5) % 1;
      r.position.set(target.x, world.footingAt(target.x, target.y) + 3, target.y);
      r.scale.setScalar(14 + k * 42);
      r.material.opacity = 1 - k;
    });
  }
  return { update };
}

/** Chests and things to pick up. */
function createLootView(scene, world) {
  const shapesOf = { oil: Isles.flask, bread: Isles.bread, crate: Isles.crate, key: Isles.lostKey, shells: Isles.moonShell, shards: Isles.starShard };
  const shown = new Map();
  const coinShape = Isles.coin().build().glow;
  const coins = new THREE.InstancedMesh(coinShape, new THREE.MeshBasicMaterial({ vertexColors: true }), 400);
  coins.frustumCulled = false;
  scene.add(coins);
  const m = new THREE.Matrix4();
  let seen = new Set();
  const show = (thing, key, make) => {
    let model = shown.get(thing);
    if (model && model.key !== key) {
      scene.remove(model.root);
      model = null;
    }
    if (!model) {
      model = { key, root: make().mesh({ light: fire }) };
      scene.add(model.root);
      shown.set(thing, model);
    }
    seen.add(thing);
    return model.root;
  };
  /** Things further than `small` from the camera are not drawn. */
  function update(game, camera, small = 1e9) {
    const { time } = game;
    seen = new Set();
    let n = 0;
    for (const c of game.loot.chests) show(c, String(c.open), () => Isles.chest(c.open, Boolean(c.relic))).position.set(c.x, world.footingAt(c.x, c.y), c.y);
    for (const p of game.loot.pickups) {
      if (p.kind === 'coins') {
        if (n >= 400) continue;
        m.makeRotationY(time * 2.4 + p.x);
        m.setPosition(p.x, world.footingAt(p.x, p.y) + 2 + Math.sin(time * 3 + p.x) * 2, p.y);
        coins.setMatrixAt(n++, m);
        continue;
      }
      const root = show(p, p.kind, shapesOf[p.kind]);
      const afloat = p.kind === 'crate';
      root.position.set(p.x, afloat ? Math.sin(time * 1.6 + p.x) * 3 : world.footingAt(p.x, p.y) + 4 + Math.sin(time * 3) * 2, p.y);
      root.rotation.y = afloat ? Math.sin(time * 0.6 + p.x) * 0.5 : time * 1.4;
    }
    for (const [thing, model] of shown) {
      if (seen.has(thing)) continue;
      scene.remove(model.root);
      shown.delete(thing);
    }
    for (const { root } of shown.values()) root.visible = Math.hypot(root.position.x - camera.position.x, root.position.z - camera.position.z) < small;
    coins.count = n;
    coins.instanceMatrix.needsUpdate = true;
  }
  return { update };
}

/** Sparks, smoke and foam as soft points, and the ring of light from a new beacon. */
function createSparkle(scene, world) {
  const points = createPoints(scene, 420);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.025, 8, 64).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffe078', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  scene.add(ring);
  const c = new THREE.Color();
  const hot = new THREE.Color('#ff5a1c');

  function update(game, hour, tall) {
    points.begin(tall);
    ring.visible = false;
    for (const p of game.effects.particles) {
      const k = p.age / p.life;
      const floor = p.kind === 'foam' ? 0 : world.footingAt(p.x, p.y);
      if (p.kind === 'ring') {
        ring.visible = true;
        ring.position.set(p.x, floor + p.z, p.y);
        ring.scale.setScalar(20 + p.size * k);
        ring.material.opacity = 1 - k;
        continue;
      }
      if (points.full()) break;
      let alpha = 1;
      if (p.kind === 'spark') c.set('#ffe27a').lerp(hot, k);
      else if (p.kind === 'smoke') {
        c.set('#8a7f88').lerp(hour.horizon, 0.25).multiplyScalar(1 - hour.dark * 0.45);
        alpha = 0.5 * (1 - k) * Math.min(1, k * 8);
      } else if (p.kind === 'dust') {
        c.set('#e9d3a6').multiplyScalar(1 - hour.dark * 0.5);
        alpha = 0.6 * (1 - k);
      } else {
        c.set('#f2ffff').multiplyScalar(1 - hour.dark * 0.45);
        alpha = 0.62 * (1 - k);
      }
      points.put(p.x, floor + p.z, p.y, c, alpha, p.kind === 'spark' ? p.size * 1.6 * (1 - k * 0.8) : p.size * (1.2 + k * 1.5));
    }
    points.end();
  }
  return { update };
}

/** Stars of light: the glint of a coming blow, a parry's flash, a beacon catching. A few sprites, shared. */
function createFlares(scene) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.translate(64, 64);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 40);
  g.addColorStop(0, 'rgba(255, 255, 255, 1)');
  g.addColorStop(0.25, 'rgba(255, 255, 255, 0.55)');
  g.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(-64, -64, 128, 128);
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 8; i++) {
    const long = i % 2 ? 30 : 62;
    ctx.beginPath();
    ctx.moveTo(0, -4);
    ctx.lineTo(long, 0);
    ctx.lineTo(0, 4);
    ctx.fill();
    ctx.rotate(Math.PI / 4);
  }
  const map = new THREE.CanvasTexture(canvas);
  const sprites = Array.from({ length: 5 }, () => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, fog: false }));
    s.visible = false;
    s.renderOrder = 7;
    scene.add(s);
    return s;
  });
  let used = 0;
  /** `k` runs 0..1 over the flash: it leaps up, turns a little and thins away. */
  function add(x, y, z, size, k, color) {
    if (used === sprites.length) return;
    const s = sprites[used++];
    s.position.set(x, y, z);
    s.scale.setScalar(size * (0.35 + 0.65 * Math.min(1, k * 5)) * (1 - k * 0.25));
    s.material.rotation = 0.2 + k * 0.7;
    s.material.color.set(color);
    s.material.opacity = Math.min(1, (1 - k) * 1.6);
  }
  return { add, begin: () => (used = 0), end: () => sprites.forEach((s, i) => (s.visible = i < used)) };
}

/** The bright arc a sword leaves in the air: it follows the blade round, thinning and fading behind it. */
function createSlash() {
  const [from, to] = [-1.25, 1.35]; // right of the aim to left of it, as the arm goes
  const g = new THREE.RingGeometry(24, 78, 36, 3, from, to - from).rotateX(-Math.PI / 2);
  const material = new THREE.ShaderMaterial({
    transparent: true, side: THREE.DoubleSide, depthWrite: false, depthTest: false, uniforms: { head: { value: 0 }, fade: { value: 1 }, hot: { value: 0 } },
    vertexShader: 'varying vec2 vAt; void main() { vAt = vec2(atan(-position.z, position.x), (length(position.xz) - 24.0) / 54.0); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec2 vAt; uniform float head, fade, hot; void main() {
      float behind = head - vAt.x;
      float tail = step(0.0, behind) * exp(-behind * 0.6);
      float edge = smoothstep(1.0 - tail * 0.75, 1.0 - tail * 0.2, vAt.y) * (1.0 - smoothstep(0.92, 1.0, vAt.y));
      // White at the rim and blue (gold, on a dazed foe) within, laid over the picture so that it also shows on bright sand.
      vec3 body = mix(vec3(0.22, 0.58, 1.0), vec3(1.0, 0.62, 0.08), hot);
      gl_FragColor = vec4(mix(body, vec3(1.0), smoothstep(0.45, 0.9, vAt.y) * tail), min(1.0, tail * edge * fade));
    }`,
  });
  const mesh = new THREE.Mesh(g, material);
  mesh.rotation.order = 'YXZ';
  mesh.renderOrder = 6;
  const LINGER = 0.12; // the arc hangs a moment after the blade is through
  let after = LINGER;
  function update(player, height, dt) {
    after = player.swing > 0 ? 0 : after + dt;
    const { swing, reach } = Isles.roleOf(player);
    mesh.visible = reach > 0 && after < LINGER && player.roll === 0 && player.guard === 0;
    if (!mesh.visible) return;
    const k = 1 - player.swing / swing;
    mesh.scale.setScalar(reach / 78);
    material.uniforms.hot.value = player.keen ? 1 : 0;
    mesh.position.set(player.x, height + 26, player.y);
    mesh.rotation.set(0.3, -player.swingAngle, 0.34); // a rising cut, so that it also reads from behind
    material.uniforms.head.value = from + (to - from) * (1 - (1 - k) ** 2.2);
    material.uniforms.fade.value = 2.1 * (1 - after / LINGER);
  }
  return { mesh, update };
}

/** The water the boat parts: foam at the bow and two lines that spread behind. */
function createWake() {
  const g = new THREE.PlaneGeometry(420, 200, 1, 1).rotateX(-Math.PI / 2).translate(-140, 0, 0);
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { speed: { value: 0 }, run: { value: 0 }, shine: { value: 1 } },
    vertexShader: 'varying vec2 vAt; void main() { vAt = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec2 vAt; uniform float speed, run, shine; void main() {
      float back = 62.0 - vAt.x; // behind the bow
      float side = abs(vAt.y);
      float ragged = sin((vAt.x + run) * 0.21 + vAt.y * 0.3) * 0.5 + sin((vAt.x + run) * 0.093 - vAt.y * 0.17 + 1.7) * 0.5;
      float line = 4.0 + back * 0.235 + ragged * 3.0;
      float wide = 3.0 + back * 0.03;
      float arms = (1.0 - smoothstep(wide * 0.3, wide, abs(side - line))) * step(0.0, back);
      float churn = (1.0 - smoothstep(9.0, 21.0 + back * 0.03, side)) * smoothstep(112.0, 135.0, back) * (0.35 + 0.35 * ragged);
      float a = (arms * 0.5 + 0.8 * max(0.0, churn)) * (1.0 - smoothstep(90.0, 390.0, back)) * smoothstep(0.08, 0.7, speed);
      gl_FragColor = vec4(vec3(shine), a);
    }`,
  });
  const mesh = new THREE.Mesh(g, material);
  mesh.renderOrder = 1;
  function update(hull, speed) {
    mesh.visible = speed > 0.08;
    mesh.position.set(hull.x, 1.2, hull.y);
    mesh.rotation.y = -hull.heading;
    const u = material.uniforms;
    u.speed.value = speed;
    u.run.value = hull.x * Math.cos(hull.heading) + hull.y * Math.sin(hull.heading);
  }
  return { mesh, update, shine: material.uniforms.shine };
}

Object.assign(Isles, { createView });
})();
