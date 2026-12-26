// What the new dangers and pastimes look like: the shades and gloomfins at the edge of the light, the Storm Herald and its
// lightning, the rain, the fishing float, and the light every lantern throws on ground and sea (the shaders read `uGlow`).
(() => {
const Isles = (globalThis.Isles ??= {});
const THREE = globalThis.THREE;
const { createKit, createRandom, plain, shapes, shared, FISH, FISHING_SPOTS, BOLT } = Isles;
const { ball, box, cone, lump, ring, soft, stem, swoop, tube, turned } = shapes;

const GLOWS = 5; // the hero's lantern, then the beacons nearest by
Object.assign(shared, { uGlow: { value: Array.from({ length: GLOWS }, () => new THREE.Vector4(0, 0, 1, 0)) } });

/** Shader code: how much lantern light falls on a spot (x), and how near it is to the light's edge (y). */
const LIGHT_GLSL = `
  uniform vec4 uGlow[${GLOWS}];
  vec2 lanternLight(vec2 spot) {
    vec2 lit = vec2(0.0);
    if (uGlow[0].w + uGlow[1].w < 0.01) return lit; // by day, which is most of the time, this costs nothing
    for (int i = 0; i < ${GLOWS}; i++) {
      vec4 g = uGlow[i];
      if (g.w < 0.01) continue;
      float d = distance(spot, g.xy);
      float wide = 4.0 + g.z * 0.012;
      float off = (d - g.z) / wide;
      lit.x = max(lit.x, g.w * (1.0 - smoothstep(g.z * 0.25, g.z, d)));
      lit.y = max(lit.y, g.w * (exp(-off * off) + 0.35 * step(d, g.z) * exp(off * 0.2)));
    }
    return lit;
  }`;

/** Weather and the Herald's dark laid over the hour's colours. Changes `hour`, which is made anew each frame. */
const STORM = { zenith: new THREE.Color('#0d1424'), horizon: new THREE.Color('#33425c'), sun: new THREE.Color('#9db4d8'), above: new THREE.Color('#5a6a90') };
const DOWN = new THREE.Vector3(0, -1, 0);
const mist = new THREE.Color();
function weatherHour(hour, weather) {
  const { storm, rain, fog, flash } = weather;
  const gloom = Math.min(1, storm * 0.96 + rain * 0.22 * (1 - storm));
  if (gloom > 0.01) {
    const night = 1 - 0.62 * hour.deep;
    hour.zenith.lerp(mist.copy(STORM.zenith).multiplyScalar(night), gloom);
    hour.horizon.lerp(mist.copy(STORM.horizon).multiplyScalar(night), gloom * 0.88);
    hour.sun.lerp(STORM.sun, gloom * 0.85);
    hour.above.lerp(mist.copy(STORM.above).multiplyScalar(0.5 + night * 0.5), gloom * 0.8);
    hour.sunPower *= 1 - gloom * 0.72;
    hour.fill *= 1 - gloom * 0.28;
    hour.dark = Math.max(hour.dark, storm * 0.72);
    hour.deep = Math.max(hour.deep, gloom * 0.8); // the clouds go dark too
    // Behind such clouds there is no sun or moon to see.
    if (gloom > 0.5) for (const disc of [hour.disc, hour.moon]) disc.lerp(DOWN, gloom).normalize();
  }
  if (fog > 0.01) {
    const grey = 0.75 - hour.dark * 0.6;
    hour.horizon.lerp(mist.setRGB(grey * 0.94, grey * 0.98, grey * 1.02), fog * 0.65);
    hour.zenith.lerp(hour.horizon, fog * 0.6);
    hour.sunPower *= 1 - fog * 0.4;
  }
  if (flash > 0) {
    const k = flash * flash * (0.55 + 0.45 * Math.sin(flash * 34)) * storm;
    hour.fill += k * 1.5;
    hour.horizon.lerp(mist.set('#c4d2f4'), k * 0.45);
    hour.zenith.lerp(mist.set('#8fa0d8'), k * 0.35);
  }
  return hour;
}

/** Lantern glass: always bright, and never see-through for the camera's sake. */
const lanternGlass = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
const shadeSkin = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: true, opacity: 0.9, emissive: '#36206e' });
/** A shade: a hooded rag of dark that hangs over the ground, with two cold eyes and reaching arms. */
function shadeModel() {
  const root = new THREE.Group();
  const kit = createKit()
    .add(turned([[2, 0], [13, 3], [10, 9], [15, 14], [11, 24], [12, 34], [9, 44], [5, 51], [0, 53]], 14), '#2b1a4e', {}, { shade: 0.25 })
    .add(lump(1, 0.25, 4), '#1c1036', { x: -5, y: 42, sx: 11, sy: 12, sz: 12 }, { shade: 0.5 });
  for (let i = 0; i < 5; i++) kit.add(cone(5), '#221340', { x: Math.cos(i * 1.26) * 10, y: 2, z: Math.sin(i * 1.26) * 10, rx: Math.PI, sx: 4, sy: 14, sz: 4 });
  for (const side of [-1, 1]) {
    kit.add(stem([[2, 34, side * 9], [12, 33, side * 15], [24, 29, side * 11]], 3.4, 1.6, 6, 6), '#38236a')
      .add(ball, '#d9c8ff', { x: 9.4, y: 43, z: side * 4, sx: 2, sy: 3.2, sz: 2.4 }, { lit: true });
    for (const spread of [-1, 0, 1]) kit.add(cone(4), '#5a3f9a', { x: 29, y: 28, z: side * 11 + spread * 3, rz: -Math.PI / 2, sx: 1.2, sy: 9, sz: 1.2 });
  }
  root.add(kit.mesh({ material: shadeSkin, light: lanternGlass, shadow: false }));
  return root;
}
/** A gloomfin: a long dark back, a torn fin and two eyes just over the water. */
function gloomfinModel() {
  const root = new THREE.Group();
  const kit = createKit()
    .add(ball, '#241746', { x: -8, y: -3, sx: 46, sy: 13, sz: 15 }, { shade: 0.4 })
    .add(shapes.facesOf([[-22, 5, 0], [14, 8, 0], [-26, 46, 0], [-22, 5, 1.5], [-26, 46, 1.5], [14, 8, 1.5], [-26, 46, 0], [-34, 30, 0], [-22, 5, 0]]), '#3c2674', {}, { shade: 0.6 })
    .add(shapes.facesOf([[-58, 0, 0], [-44, 2, 0], [-66, 22, 0]]), '#3c2674');
  for (let i = 0; i < 4; i++) kit.add(cone(4), '#4c338c', { x: 20 - i * 3, y: 9 - i * 0.4, z: 0, sx: 2.4, sy: 9, sz: 1.4 });
  for (const side of [-1, 1]) kit.add(ball, '#d9c8ff', { x: 29, y: 5, z: side * 8, sx: 3.2, sy: 2.6, sz: 2.2 }, { lit: true });
  root.add(kit.mesh({ material: shadeSkin, light: lanternGlass, shadow: false }));
  return root;
}

/** The Storm Herald: a tall robe of thundercloud, antlers of lightning, and a staff with a stolen beacon's light. */
function heraldModel(halo) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  const kit = createKit()
    .add(turned([[4, 8], [30, 12], [25, 24], [30, 38], [21, 56], [24, 74], [19, 92], [9, 104], [0, 107]], 20), '#5a6fa6', {}, { shade: 0.3, mottle: 0.05 })
    .add(turned([[25, 70], [31, 78], [25, 92], [12, 101]], 16), '#8ea3d6', {}, { shade: 0.6, mottle: 0.05 });
  const random = createRandom(3);
  for (let i = 0; i < 9; i++) kit.add(lump(2, 0.18, 1 + (i % 3)), i % 2 ? '#7f93c6' : '#667ab0', { x: Math.cos(i * 0.7) * 25, y: 13 + random() * 9, z: Math.sin(i * 0.7) * 25, s: 11 + random() * 5 }, { shade: 0.6 });
  for (const side of [-1, 1]) kit.add(lump(2, 0.16, 2), '#a3b6e4', { x: -1, y: 86, z: side * 24, sx: 14, sy: 10, sz: 13 }, { shade: 0.6 });
  // The face: a pale mask in the hood.
  kit.add(ball, '#141a2e', { x: 2, y: 105, sx: 14, sy: 17, sz: 15 })
    .add(ball, '#c4d6f4', { x: 11, y: 103, sx: 9, sy: 13, sz: 10.5 }, { lit: true })
    .add(ball, '#10152a', { x: 19.4, y: 106, z: 4, sx: 2, sy: 3.4, sz: 2.6 }).add(ball, '#10152a', { x: 19.4, y: 106, z: -4, sx: 2, sy: 3.4, sz: 2.6 })
    .add(ball, '#9fe6ff', { x: 21.2, y: 106, z: 4, s: 1.3 }, { lit: true }).add(ball, '#9fe6ff', { x: 21.2, y: 106, z: -4, s: 1.3 }, { lit: true });
  for (const side of [-1, 1]) {
    const horn = [[-2, 114, side * 8], [-8, 128, side * 20], [0, 140, side * 24], [-7, 158, side * 38]];
    kit.add(stem(horn, 3, 1, 10, 6), '#bfe6ff', {}, { lit: true })
      .add(stem([[-8, 128, side * 20], [2, 134, side * 34], [-2, 146, side * 44]], 1.9, 0.6, 6, 5), '#8fd0ff', {}, { lit: true })
      .add(stem([[0, 140, side * 24], [10, 148, side * 20], [8, 158, side * 26]], 1.6, 0.5, 6, 5), '#8fd0ff', {}, { lit: true });
  }
  body.add(kit.mesh({ material: Isles.solid, light: lanternGlass })); // so large that it must turn to glass where it would hide the hero
  const arm = new THREE.Group();
  arm.position.set(4, 84, 24);
  arm.add(createKit()
    .add(stem([[0, 0, 0], [14, -8, 6], [28, -4, 4]], 6.4, 4, 6, 8), '#8ea3d6')
    .add(ball, '#dfe8fa', { x: 30, y: -4, z: 4, s: 4.6 })
    .add(tube(1, 1, 8), '#4a5678', { x: 30, y: 2, z: 4, sx: 2.3, sy: 128, sz: 2.3 })
    .add(ring(0.12), '#d9a441', { x: 30, y: 78, z: 4, s: 13 })
    .add(shapes.ball, '#bfeaff', { x: 30, y: 78, z: 4, s: 7.5 }, { lit: true })
    .add(cone(4), '#d9a441', { x: 30, y: 97, z: 4, sx: 3, sy: 12, sz: 3 })
    .mesh({ material: plain, light: lanternGlass }));
  body.add(arm);
  root.add(body);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo, color: '#8fc8ff', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  glow.position.set(34, 162, 28);
  glow.scale.setScalar(150);
  root.add(glow);
  // The shroud: a turning husk of dark with violet seams.
  const shroud = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { time: { value: 0 } },
    vertexShader: 'varying vec3 vAt; varying float vEdge; void main() { vAt = position; vec4 p = modelViewMatrix * vec4(position, 1.0); vEdge = 1.0 - abs(dot(normalize(normalMatrix * normal), normalize(-p.xyz))); gl_Position = projectionMatrix * p; }',
    fragmentShader: `varying vec3 vAt; varying float vEdge; uniform float time; void main() {
      float swirl = sin(vAt.y * 7.0 + atan(vAt.z, vAt.x) * 3.0 + time * 3.0) * 0.5 + 0.5;
      float seam = smoothstep(0.86, 1.0, swirl);
      gl_FragColor = vec4(mix(vec3(0.05, 0.02, 0.12), vec3(0.62, 0.42, 1.0), seam * 0.8 + pow(vEdge, 3.0) * 0.7), 0.5 + 0.28 * swirl + 0.2 * vEdge);
      #include <colorspace_fragment>
    }`,
  }));
  shroud.position.y = 78;
  shroud.scale.set(56, 96, 56);
  shroud.renderOrder = 3;
  root.add(shroud);
  const skins = [];
  body.traverse((o) => o.isMesh && skins.push([o, o.material]));
  let white = false;
  function pose(h, time) {
    const hurt = h.hurtFor > 0.18;
    if (hurt !== white) for (const [mesh, own] of skins) mesh.material = hurt ? Isles.struck : own;
    white = hurt;
    const wind = h.state === 'windup' ? 1 - h.clock / Isles.SWEEP.windup : 0;
    const hit = h.state === 'strike' ? 1 : h.state === 'rest' ? Math.max(0, 1 - (Isles.SWEEP.rest - h.clock) * 4) : 0;
    const called = h.state === 'cast' || h.state === 'arrive';
    const dazed = h.state === 'dazed';
    body.position.y = 6 + Math.sin(time * 2) * 4 + (h.state === 'arrive' ? h.clock * h.clock * 70 : 0) - (dazed ? 8 : 0);
    body.rotation.z = dazed ? -0.28 + Math.sin(time * 6) * 0.05 : 0.18 * wind - 0.3 * hit;
    body.rotation.x = Math.sin(time * 1.3) * 0.04;
    arm.rotation.set(0, 1.3 * wind - 1.2 * hit, called ? 0.55 : 0.05);
    arm.position.y = 84 + (called ? 14 : 0);
    glow.scale.setScalar((called ? 260 : 150) + Math.sin(time * 13) * 12);
    glow.position.y = body.position.y + (called ? 176 : 156);
    shroud.visible = h.shroud;
    shroud.material.uniforms.time.value = time;
    shroud.rotation.y = time * 0.7;
    root.scale.setScalar(1.12);
  }
  return { root, pose, tip: new THREE.Vector3(34, 160, 28) };
}

/** Jagged light from a cloud to the ground, one unit wide and high; several shapes, used in turn. */
function boltShape(seed, forks) {
  const random = createRandom(seed);
  const strip = [];
  let foot = 0; // where the main stroke ends
  const branch = (x, y, to, wide, lean) => {
    const steps = Math.max(3, Math.round((y - to) * 16));
    for (let i = 0; i < steps; i++) {
      const next = [x + (random() - 0.5) * 0.09 + lean / steps, y - (y - to) / steps];
      const [w0, w1] = [wide * (1 - i / steps * 0.5), wide * (1 - (i + 1) / steps * 0.5)];
      strip.push([x - w0, y, 0], [x + w0, y, 0], [next[0] + w1, next[1], 0], [x - w0, y, 0], [next[0] + w1, next[1], 0], [next[0] - w1, next[1], 0]);
      if (forks > 0 && wide > 0.004 && random() < 0.22) branch(next[0], next[1], Math.max(to, next[1] - 0.3), wide * 0.45, (random() - 0.5) * 0.4);
      [x, y] = next;
    }
    return x;
  };
  foot = branch(0, 1, 0, 0.0065, 0);
  for (const p of strip) p[0] -= foot * (1 - p[1]); // it comes down where it was aimed
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(strip.flat(), 3));
  return g;
}

/** Rain as falling streaks that travel with the camera, all moved by the graphics card in one draw. */
function createRain(scene) {
  const random = createRandom(71);
  const MOST = 2600;
  const [at, end] = [[], []];
  for (let i = 0; i < MOST; i++) {
    const p = [random(), random(), random()];
    at.push(...p, ...p);
    end.push(0, 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute('end', new THREE.Float32BufferAttribute(end, 1));
  const uniforms = { time: { value: 0 }, eye: { value: new THREE.Vector3() }, wind: { value: new THREE.Vector2() }, much: { value: 0 }, tint: { value: new THREE.Color() } };
  const rain = new THREE.LineSegments(g, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: `attribute float end; uniform float time; uniform vec3 eye; uniform vec2 wind; varying float vFade;
      void main() {
        vec3 size = vec3(760.0, 520.0, 760.0);
        vec3 fall = vec3(wind.x, -620.0, wind.y);
        vec3 p = position * size + fall * time;
        p = mod(p - eye + size * 0.5, size) - size * 0.5;
        p += eye - fall * 0.034 * end;
        vec4 v = viewMatrix * vec4(p, 1.0);
        vFade = (1.0 - end * 0.8) * smoothstep(20.0, 90.0, -v.z) * (1.0 - smoothstep(240.0, 400.0, -v.z));
        gl_Position = projectionMatrix * v;
      }`,
    fragmentShader: `varying float vFade; uniform float much; uniform vec3 tint; void main() { gl_FragColor = vec4(tint, vFade * much);
      #include <colorspace_fragment>
    }`,
  }));
  rain.frustumCulled = false;
  rain.renderOrder = 6;
  scene.add(rain);
  return (weather, hour, camera, time, ultra) => {
    rain.visible = weather.rain > 0.03;
    if (!rain.visible) return;
    g.setDrawRange(0, Math.round((ultra ? MOST : 1100) * Math.min(1, 0.35 + weather.rain * 0.65)) * 2);
    uniforms.time.value = time;
    uniforms.eye.value.copy(camera.position);
    const push = 60 + weather.storm * 190;
    uniforms.wind.value.set(Math.cos(weather.windAngle) * push, Math.sin(weather.windAngle) * push);
    uniforms.much.value = (0.34 + weather.storm * 0.2) * Math.min(1, weather.rain * 1.6);
    uniforms.tint.value.copy(hour.above).lerp(mist.set('#e6f0ff'), 0.5);
  };
}

function createNightView(scene, world, halo) {
  const additive = (color, size) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    s.scale.setScalar(size);
    return s;
  };
  // A few of each hunter, lent out to whichever are about.
  const pool = { land: [], sea: [] };
  for (let i = 0; i < 6; i++) {
    for (const [place, make] of [['land', shadeModel], ['sea', gloomfinModel]]) {
      const root = make();
      const eyes = additive('#a98cff', 58);
      eyes.position.set(place === 'land' ? 14 : 30, place === 'land' ? 43 : 7, 0);
      root.add(eyes);
      root.visible = false;
      scene.add(root);
      pool[place].push({ root, eyes });
    }
  }
  const rain = createRain(scene);
  let herald = null; // built when it first comes, or for the ready-made shaders below
  const makeHerald = () => {
    herald = heraldModel(halo);
    herald.root.visible = false;
    scene.add(herald.root);
  };
  makeHerald();

  // Where lightning will fall: a ring that closes, and the bolt itself.
  const markShape = new THREE.RingGeometry(0.9, 1, 48).rotateX(-Math.PI / 2);
  const discShape = new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2);
  const boltShapes = [5, 6, 7].map((seed) => boltShape(seed, 1));
  const boltSkin = new THREE.MeshBasicMaterial({ color: '#e6f4ff', transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false });
  const marks = Array.from({ length: 7 }, (_, i) => {
    const skin = () => new THREE.MeshBasicMaterial({ color: '#8fd4ff', transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false });
    const [edge, closing, disc] = [new THREE.Mesh(markShape, skin()), new THREE.Mesh(markShape, skin()), new THREE.Mesh(discShape, skin())];
    const bolt = new THREE.Mesh(boltShapes[i % 3], boltSkin.clone());
    const flash = additive('#bfe2ff', 260);
    for (const o of [edge, closing, disc, bolt, flash]) {
      o.visible = false;
      o.renderOrder = 5;
      scene.add(o);
    }
    return { edge, closing, disc, bolt, flash };
  });
  const far = new THREE.Mesh(boltShapes[0], boltSkin.clone()); // a storm's lightning, out over the sea
  far.visible = false;
  far.frustumCulled = false;
  scene.add(far);

  // Fishing: rings on the water where fish rise, the float, the line and what comes up on it.
  const ripples = FISHING_SPOTS.map((s) => {
    const y = world.ponds.some((p) => Math.hypot(p.x - s.fx, p.y - s.fy) < p.rx) ? world.heightAt(world.ponds[0].x + world.ponds[0].rx * 1.12, world.ponds[0].y) - 3 : 2.4;
    const rings = [0, 1, 2].map(() => {
      const r = new THREE.Mesh(markShape, new THREE.MeshBasicMaterial({ color: '#f4ffff', transparent: true, depthWrite: false, side: THREE.DoubleSide }));
      r.position.set(s.fx, y, s.fy);
      r.renderOrder = 2;
      scene.add(r);
      return r;
    });
    const leap = createKit().add(ball, '#dff3ff', { sx: 9, sy: 4.4, sz: 2.6 }).add(cone(4), '#9fc4d8', { x: -11, rz: -Math.PI / 2, sx: 4.4, sy: 7, sz: 1.2 }).mesh({ material: plain });
    scene.add(leap);
    return { s, y, rings, leap };
  });
  const float = createKit().add(ball, '#e2483d', { y: 2, s: 3.4 }).add(ball, '#fff8e6', { y: -0.4, s: 3.2 }).add(tube(1, 1, 6), '#fff8e6', { y: 7, sx: 0.6, sy: 7, sz: 0.6 }).mesh({ material: plain });
  const rod = createKit().add(stem([[0, 0, 0], [26, 24, 0], [50, 40, 0]], 1.5, 0.5, 8, 6), '#8a5a34').add(tube(1, 1, 10), '#454854', { x: 5, y: 3, z: 1.6, rx: Math.PI / 2, sx: 2.6, sy: 2, sz: 2.6 }).mesh({ material: plain });
  const line = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(13 * 3), 3)), new THREE.LineBasicMaterial({ color: '#f6f2e6', transparent: true, opacity: 0.75 }));
  line.frustumCulled = false;
  const caught = Object.fromEntries(Object.entries(FISH).map(([id, f]) => {
    const long = id === 'eel' ? 1.9 : 1;
    const kit = createKit().add(ball, f.color, { sx: 13 * long, sy: id === 'sunfish' ? 9 : 6, sz: 3.6 }, { shade: 0.7 }).add(cone(4), f.fin, { x: -15 * long, rz: -Math.PI / 2, sx: 6, sy: 10, sz: 1.4 }).add(cone(4), f.fin, { y: id === 'sunfish' ? 9 : 6, sx: 6, sy: 6, sz: 1 });
    for (const side of [-1, 1]) kit.add(ball, '#241a30', { x: 8.6 * long, y: 1.6, z: side * 3, s: 1.3 });
    const root = kit.mesh({ material: plain });
    root.visible = false;
    scene.add(root);
    return [id, root];
  }));
  scene.add(float, rod, line);

  const spot = new THREE.Vector3();
  /** The lights that hold the dark off, for the ground and the sea to show. */
  function glows(game, hour) {
    const { light, player } = game;
    const list = shared.uGlow.value;
    const show = Math.max(0, Math.min(1, (light.dark - 0.3) / 0.45));
    const breath = 1 + 0.012 * Math.sin(game.time * 5) + (light.state === 'low' ? 0.05 * Math.sin(game.time * 17) * Math.sin(game.time * 7) : 0);
    list[0].set(player.x, player.y, light.radius * breath, Math.max(show, light.flare > 0 ? 1 : 0) * (light.state === 'safe' ? 0.5 : 1));
    const near = Isles.safeLights(game).filter((l) => l.id).map((l) => ({ ...l, d: Math.hypot(l.x - player.x, l.y - player.y) - l.r })).sort((a, b) => a.d - b.d);
    for (let i = 1; i < GLOWS; i++) near[i - 1] ? list[i].set(near[i - 1].x, near[i - 1].y, near[i - 1].r, show * 0.62) : (list[i].w = 0);
  }

  function hunters(game) {
    const used = { land: 0, sea: 0 };
    for (const h of game.light.hunters) {
      const model = pool[h.place][used[h.place]];
      if (!model) continue;
      used[h.place] += 1;
      const { root, eyes } = model;
      root.visible = h.seen > 0.02;
      const bob = h.place === 'sea' ? Math.sin(h.age * 2.2) * 3 - (1 - h.seen) * 30 : world.footingAt(h.x, h.y) + 7 + Math.sin(h.age * 2.6) * 4 - (1 - h.seen) * 50;
      root.position.set(h.x, bob, h.y);
      root.rotation.set(0, -h.facing, h.state === 'coil' ? 0.28 : h.state === 'lunge' ? -0.42 : Math.sin(h.age * 1.7) * 0.06, 'YXZ');
      const angry = h.state === 'coil' || h.state === 'lunge';
      root.scale.setScalar((h.place === 'sea' ? 1.15 : 1) * (angry ? 1.14 : 1) * (h.hurtFor > 0.15 ? 1.12 : 1));
      eyes.material.color.set(angry ? '#ff6a7a' : '#a98cff');
      eyes.scale.setScalar(angry ? 96 : 58);
      eyes.material.opacity = h.seen * 0.8;
    }
    for (const place of ['land', 'sea']) pool[place].forEach((m, i) => i >= used[place] && (m.root.visible = false));
  }

  function lightning(game, camera) {
    const { weather, time, herald: h } = game;
    const bolts = h?.bolts ?? [];
    marks.forEach(({ edge, closing, disc, bolt, flash }, i) => {
      const b = bolts[i];
      const on = Boolean(b) && b.age >= 0;
      const fallen = on && b.fallen;
      edge.visible = closing.visible = disc.visible = on && !fallen;
      bolt.visible = flash.visible = fallen;
      if (!on) return;
      const y = world.footingAt(b.x, b.y) + 9; // over the swells and most of the grass
      const k = Math.min(1, b.age / BOLT.fuse);
      for (const o of [edge, closing, disc, flash]) o.position.set(b.x, y, b.y);
      edge.scale.setScalar(BOLT.r);
      disc.scale.setScalar(BOLT.r);
      closing.scale.setScalar(BOLT.r * (2.1 - 1.1 * k));
      edge.material.color.set(k > 0.7 ? '#ffffff' : '#8fd4ff');
      disc.material.opacity = 0.12 + 0.3 * k;
      closing.material.opacity = k;
      if (!fallen) return;
      const age = (b.age - BOLT.fuse) / 0.4;
      bolt.position.set(b.x, y, b.y);
      bolt.scale.set(900, 900, 900);
      bolt.rotation.y = Math.atan2(camera.position.x - b.x, camera.position.z - b.y);
      bolt.material.opacity = (1 - age) * (0.6 + 0.4 * Math.sin(age * 40));
      flash.position.y += 30;
      flash.material.opacity = 1 - age;
    });
    const s = weather.strike;
    far.visible = Boolean(s) && weather.flash > 0.2;
    if (!far.visible) return;
    far.geometry = boltShapes[Math.abs(Math.round(s.x)) % 3];
    far.position.set(s.x, 0, s.y);
    far.scale.set(1700, 1300, 1);
    far.rotation.y = Math.atan2(camera.position.x - s.x, camera.position.z - s.y);
    far.material.opacity = weather.flash;
  }

  function fishing(game, hero) {
    const { fishing: f, time, player } = game;
    for (const { s, y, rings, leap } of ripples) {
      const near = Math.hypot(player.x - s.x, player.y - s.y) < 520;
      rings.forEach((r, i) => {
        r.visible = near;
        const k = (time * 0.32 + i / 3) % 1;
        r.scale.setScalar(5 + k * 34);
        r.material.opacity = (1 - k) * 0.75;
      });
      // Now and then a fish leaps.
      const k = ((time * 0.28 + s.x) % 1) * 2.6;
      leap.visible = near && k < 1 && f?.spot !== s;
      leap.position.set(s.fx + (k - 0.5) * 40, y + Math.sin(Math.PI * k) * 26 - 3, s.fy + 6);
      leap.rotation.z = Math.cos(Math.PI * k) * 0.9;
    }
    const on = Boolean(f);
    float.visible = rod.visible = line.visible = on;
    const last = game.lastCatch;
    const shown = last && time - last.at < 2.2;
    for (const [id, root] of Object.entries(caught)) root.visible = (shown && last.fish === id) || (f?.state === 'reel' && f.fish === id);
    if (shown) {
      const root = caught[last.fish];
      root.position.set(player.x, world.footingAt(player.x, player.y) + 84 + Math.sin(time * 4) * 2, player.y);
      root.rotation.set(0, time * 2.4, 0.2);
      root.scale.setScalar(1.25);
    }
    if (!on) return;
    const { y } = ripples.find((r) => r.s === f.spot);
    const tug = f.state === 'bite' ? 6 + Math.sin(time * 26) * 4 : f.state === 'reel' ? 3 + Math.sin(time * 15) * 3 : Math.sin(time * 2) * 1.2;
    float.position.set(f.spot.fx + (f.state === 'reel' ? Math.sin(time * 5) * 12 : 0), y - tug, f.spot.fy);
    if (f.state === 'reel') {
      const root = caught[f.fish];
      root.position.set(float.position.x - 8, y + 4 + Math.abs(Math.sin(time * 6)) * 14, f.spot.fy + Math.cos(time * 5) * 9);
      root.rotation.set(0.3, time * 3, Math.sin(time * 9) * 0.7);
      root.scale.setScalar(1.1);
    }
    const a = player.facing;
    const foot = world.footingAt(player.x, player.y);
    rod.position.set(player.x + Math.cos(a) * 11 - Math.sin(a) * 8, foot + 27, player.y + Math.sin(a) * 11 + Math.cos(a) * 8);
    rod.rotation.set(0, -a, f.state === 'wait' ? 0 : 0.22 + Math.sin(time * 18) * 0.03, 'YXZ');
    rod.updateMatrixWorld();
    spot.set(50, 40, 0).applyMatrix4(rod.matrixWorld);
    const p = line.geometry.attributes.position;
    for (let i = 0; i <= 12; i++) {
      const k = i / 12;
      const sag = f.state === 'wait' ? 26 * Math.sin(Math.PI * k) : 3 * Math.sin(Math.PI * k);
      p.setXYZ(i, spot.x + (float.position.x - spot.x) * k, spot.y + (float.position.y + 9 - spot.y) * k - sag, spot.z + (float.position.z - spot.z) * k);
    }
    p.needsUpdate = true;
  }

  /** `flares` is the shared pool of glints (scene.js). */
  function update(game, hour, camera, flares, ultra) {
    glows(game, hour);
    hunters(game);
    rain(game.weather, hour, camera, game.time, ultra);
    lightning(game, camera);
    fishing(game);
    const h = game.herald;
    herald.root.visible = Boolean(h);
    if (!h) return;
    herald.root.position.set(h.x, world.footingAt(h.x, h.y), h.y);
    herald.root.rotation.y = -h.facing;
    herald.pose(h, game.time);
    if (h.state !== 'windup' || h.clock > 0.36) return;
    herald.root.updateMatrixWorld();
    spot.copy(herald.tip).applyMatrix4(herald.root.matrixWorld);
    flares.add(spot.x, spot.y - 40, spot.z, 190, 0.15 + (1 - h.clock / 0.36) * 0.5, '#fff0b0');
  }
  return { update };
}

/** The boat's Great Lantern on its post, one size for each step Marlow has built, and the cargo on deck. */
function greatLantern() {
  return createKit()
    .add(stem([[0, 14, 0], [-3, 44, 0], [4, 66, 0], [16, 70, 0]], 2.2, 1.5, 12, 7), '#5a3a20')
    .add(ring(0.16), '#454854', { x: 16, y: 65, s: 3.2 })
    .add(swoop(12), '#454854', { x: 16, y: 56, sx: 11, sy: 9, sz: 11 })
    .add(turned([[7, 34], [9.4, 38], [9.4, 50], [7.4, 56]], 12), '#ffe48c', { x: 16 }, { lit: true })
    .add(turned([[0, 30], [9, 30], [9.6, 34], [0, 35]], 12), '#454854', { x: 16 })
    .add(box, '#454854', { x: 16, y: 45, z: 9, sx: 1.6, sy: 22, sz: 1.6 }).add(box, '#454854', { x: 16, y: 45, z: -9, sx: 1.6, sy: 22, sz: 1.6 })
    .add(box, '#454854', { x: 7, y: 45, sx: 1.6, sy: 22, sz: 1.6 }).add(box, '#454854', { x: 25, y: 45, sx: 1.6, sy: 22, sz: 1.6 });
}
function cargoCrate() {
  return createKit().add(soft(19, 15, 19, 1.4), '#c08a50', { x: -24, y: 15, z: 7, ry: 0.25 }, { mottle: 0.06 }).add(box, '#8a5a34', { x: -24, y: 15, z: 7, ry: 0.25, sx: 20, sy: 3, sz: 20 }).add(box, '#cf5546', { x: -24, y: 23, z: 7, ry: 0.25, sx: 4, sy: 0.8, sz: 19.4 });
}

Object.assign(Isles, { GLOWS, LIGHT_GLSL, weatherHour, createNightView, lanternGlass, greatLantern, cargoCrate });
})();
