// The day and the night over the isles: the colours of sky, light and haze round the clock, the sky dome with its
// sun, moon, stars and clouds, and the sea.
(() => {
const Isles = (globalThis.Isles ??= {});
const THREE = globalThis.THREE;
const { CYCLE, nightfall, timeOfDay, WORLD_W, WORLD_H, createRandom } = Isles;

// seconds into the cycle (cycle.js): zenith, horizon, sunlight and its strength, light from above, light from below, their strength
const MORNING = ['#4a93d6', '#ffe6c2', '#ffd9a0', 2.7, '#d6e2fb', '#b39d78', 1.45];
const NIGHT = ['#040820', '#121a42', '#a9bdff', 0.62, '#43559f', '#1f2447', 0.7];
const HOURS = [
  [0, ...MORNING],
  [101, '#3a89d8', '#d8ecf5', '#ffe9c2', 3.0, '#d3e4fb', '#b0a077', 1.45],
  [360, '#3a86d2', '#e2edee', '#ffe4b4', 3.0, '#d4e2f8', '#b49f76', 1.45],
  [475, '#4f7cc0', '#ffdca4', '#ffc77c', 2.9, '#cfcdee', '#ad8765', 1.3],
  [576, '#4c4c9e', '#ff9d5e', '#ff9150', 2.4, '#a093d6', '#7f5762', 1.1],
  [648, '#2a2a70', '#c95f84', '#ee7870', 1.2, '#7672c2', '#4d3f60', 0.98],
  [700, ...NIGHT],
  [880, ...NIGHT],
  [925, '#22306f', '#8a6590', '#c79ac0', 0.7, '#6f78bd', '#4a4467', 0.9],
  [965, '#4a70b4', '#ffab86', '#ffa878', 1.7, '#aeb2e2', '#80686d', 1.2],
  [1020, ...MORNING],
].map(([at, ...rest]) => [at, ...rest.map((v) => (typeof v === 'string' ? new THREE.Color(v) : v))]);

const smooth = (from, to, v) => {
  const k = Math.max(0, Math.min(1, (v - from) / (to - from)));
  return k * k * (3 - 2 * k);
};
/** The way to a light `high` up (a sine) and `round` the compass. */
const wayTo = (high, round) => {
  const flat = Math.sqrt(Math.max(0.05, 1 - high * high));
  return new THREE.Vector3(Math.cos(round) * flat, high, Math.sin(round) * flat).normalize();
};
/** The sun climbs in the south-west and sets in the north-east as night falls, over the open sea; at dawn it is back. */
function sunWay(second) {
  if (second >= 800) return wayTo(-0.12 + 0.81 * smooth(895, CYCLE, second), 2.45 + (CYCLE - second) * 0.0065);
  const t = second / 720;
  return wayTo(0.66 * Math.cos(Math.max(0, t - 0.2) * 1.78) + 0.03 - 0.4 * smooth(560, 675, second), 2.45 - t * 2.9);
}
/** The moon follows it up from the sea, and is down again before the sun is back. */
function moonWay(second) {
  const m = (second - 645) / 270;
  return wayTo(0.56 * Math.sin(Math.PI * Math.max(-0.1, Math.min(1.1, m))) - 0.02, -0.3 - 2.3 * m);
}

/**
 * The look of the isles `clock` seconds into a voyage. `dark` runs from 0 by day to 1 at night and lights the lamps;
 * `deep` is 1 only once dusk's colours are gone. `sunAt` is where the light comes from: the sun, or at night the moon.
 */
function hourAt(clock) {
  const { second } = timeOfDay(clock);
  let i = 1;
  while (i < HOURS.length - 1 && HOURS[i][0] < second) i++;
  const [a, b] = [HOURS[i - 1], HOURS[i]];
  const k = Math.max(0, Math.min(1, (second - a[0]) / (b[0] - a[0])));
  const mix = (n) => (typeof a[n] === 'number' ? a[n] + (b[n] - a[n]) * k : a[n].clone().lerp(b[n], k));
  const [disc, moon] = [sunWay(second), moonWay(second)];
  const sunAt = disc.clone().lerp(moon, smooth(640, 690, second) * (1 - smooth(885, 925, second)));
  sunAt.y = Math.max(0.1, sunAt.y);
  return {
    zenith: mix(1), horizon: mix(2), sun: mix(3), sunPower: mix(4), above: mix(5), below: mix(6), fill: mix(7),
    sunAt: sunAt.normalize(), disc, moon,
    dark: nightfall(clock),
    deep: smooth(640, 700, second) * (1 - smooth(880, 930, second)),
  };
}

/** Ultra's dusk: how strongly it colours sky, sea and haze, and the sun's glow on the haze. */
function duskOf(hour) {
  const dusk = Math.min(1, hour.dark * 2.2) * (1 - 0.6 * Math.max(0, (hour.dark - 0.7) / 0.3)) * (1 - hour.deep);
  return { dusk, hazeSun: hour.sun.clone().multiplyScalar(0.03 + dusk * 0.07), flatSun: new THREE.Vector3(hour.sunAt.x, 0, hour.sunAt.z).normalize() };
}
/** Ultra's sky colour `rise` above the horizon: a rose band low down and violet over it, stronger towards the sun. */
const BANDS = `
      vec3 banded(vec3 c, float rise, float sunSide, vec3 sunColor, float much) {
        vec3 rose = mix(vec3(0.95, 0.27, 0.26), sunColor, 0.35);
        c = mix(c, rose, much * 0.42 * smoothstep(0.01, 0.13, rise) * (1.0 - smoothstep(0.17, 0.46, rise)) * (0.3 + 0.7 * sunSide));
        return mix(c, vec3(0.22, 0.10, 0.40), much * 0.4 * smoothstep(0.22, 0.48, rise) * (1.0 - smoothstep(0.6, 1.0, rise)));
      }`;
/** The uniforms Ultra's sky and sea share. */
const duskUniforms = () => ({ dusk: { value: 0 }, hazeSun: { value: new THREE.Color() }, flatSun: { value: new THREE.Vector3() } });
function setDusk(uniforms, hour) {
  const { dusk, hazeSun, flatSun } = duskOf(hour);
  uniforms.dusk.value = dusk;
  uniforms.hazeSun.value.copy(hazeSun);
  uniforms.flatSun.value.copy(flatSun);
}
/** Compiles a shader's `#ifdef ULTRA` parts in, or leaves them out. */
function setDefine(material, on) {
  if (on) material.defines.ULTRA = 1;
  else delete material.defines.ULTRA;
  material.needsUpdate = true;
}

function createSky(scene) {
  const ripples = rippleTile();
  const uniforms = { ...duskUniforms(), ripples: { value: ripples }, time: { value: 0 },  zenith: { value: new THREE.Color() }, horizon: { value: new THREE.Color() }, sun: { value: new THREE.Color() }, sunAt: { value: new THREE.Vector3() }, disc: { value: new THREE.Vector3() }, moon: { value: new THREE.Vector3() }, dark: { value: 0 }, deep: { value: 0 } };
  const dome = new THREE.Mesh(new THREE.SphereGeometry(11000, 32, 20), new THREE.ShaderMaterial({
    uniforms, side: THREE.BackSide, depthWrite: false, depthTest: false,
    vertexShader: 'varying vec3 way; void main() { way = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      varying vec3 way; uniform vec3 zenith, horizon, sun, sunAt, disc, moon; uniform float dark, deep;
      #ifdef ULTRA
      uniform float dusk, time; uniform vec3 hazeSun, flatSun; uniform sampler2D ripples;
      ${BANDS}
      #endif
      float hash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
      void main() {
        vec3 d = normalize(way);
        float up = clamp(d.y, 0.0, 1.0);
        float s = max(dot(d, sunAt), 0.0);
        // The band over the sea is broad and warm towards the sun, and cooler with its back to it.
        float side = 0.5 + 0.5 * dot(normalize(d.xz + 1e-4), normalize(sunAt.xz));
        vec3 low = mix(mix(horizon, zenith, 0.28), horizon + sun * 0.07, side);
        vec3 c = mix(low, zenith, pow(up, 0.62 - 0.14 * (1.0 - side)));
        #ifdef ULTRA
        c = banded(c, up, side, sun, dusk);
        // High thin cloud, combed out by the wind.
        vec2 over = d.xz / (up + 0.2);
        float wisps = texture2D(ripples, over * vec2(0.10, 0.34) + time * 0.0009).b * 0.55 + texture2D(ripples, over.yx * vec2(0.62, 0.21) - time * 0.0006).b * 0.45;
        c = mix(c, mix(vec3(1.0), sun, 0.25 + 0.6 * dark) * (1.0 - 0.45 * dark) * (1.0 - 0.72 * deep), smoothstep(0.52, 0.86, wisps) * 0.4 * smoothstep(0.1, 0.36, up));
        c = mix(horizon + hazeSun * pow(max(dot(d, flatSun), 0.0), 5.0), c, smoothstep(0.0, 0.07, up));
        #else
        c = mix(horizon, c, smoothstep(0.0, 0.07, up)); // where it meets the haze it is the haze
        #endif
        c += sun * (pow(s, 6.0) * 0.16 + pow(s, 60.0) * 0.28);
        float risen = smoothstep(-0.004, 0.002, d.y); // what has set does not show through the shallows
        c = mix(c, vec3(1.0, 0.95, 0.8), smoothstep(0.9982, 0.9988, dot(d, disc)) * risen);
        // The moon, with its grey seas.
        float m = dot(d, moon);
        vec3 seas = d - moon;
        float grey = smoothstep(0.020, 0.008, length(seas - vec3(0.010, 0.012, -0.006))) + smoothstep(0.014, 0.005, length(seas + vec3(0.012, 0.008, 0.010)));
        c = mix(c, vec3(0.90, 0.94, 1.0) * (1.0 - 0.16 * min(grey, 1.0)), smoothstep(0.9988, 0.9991, m) * dark * risen);
        vec3 cell = floor(d * 150.0);
        float star = step(0.9965, hash(cell)) * smoothstep(0.5, 0.0, length(fract(d * 150.0) - 0.5));
        c += star * dark * smoothstep(0.08, 0.4, up);
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  dome.renderOrder = -10;
  dome.frustumCulled = false;
  scene.add(dome);

  // Clouds: painted heaps on cards far out on the dome, which turns very slowly; lit from the sun's side.
  const random = createRandom(11);
  const [cards, uvs, tones] = [[], [], []];
  for (let i = 0; i < 15; i++) {
    const a = (i / 15) * Math.PI * 2 + random() * 0.3;
    const up = 0.13 + (i % 3) * 0.11 + random() * 0.07;
    const wide = 0.15 + random() * 0.13 + up * 0.16;
    const tall = wide * 0.44;
    const kind = i % 4;
    const corner = (u, v) => {
      const [way, rise] = [a + (u - 0.5) * wide * 1.8, up + (v - 0.35) * tall * 1.7];
      const flat = Math.cos(rise);
      cards.push(Math.cos(way) * flat, Math.sin(rise), Math.sin(way) * flat);
      uvs.push(((kind % 2) + 0.01 + u * 0.98) / 2, (Math.floor(kind / 2) + 0.01 + v * 0.98) / 2);
      tones.push(0.75 + (i % 5) * 0.06);
    };
    for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) corner(u, v);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(cards, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setAttribute('tone', new THREE.Float32BufferAttribute(tones, 1));
  const cloudMaterial = (map) => new THREE.ShaderMaterial({
    uniforms: { ...uniforms, map: { value: map } }, side: THREE.DoubleSide, depthWrite: false, depthTest: false,
    blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, // not `transparent`, which would draw them after the land
    vertexShader: 'attribute float tone; varying vec2 vAt; varying vec3 vWay; varying float vTone; void main() { vAt = uv; vTone = tone; vWay = mat3(modelMatrix) * position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      varying vec2 vAt; varying vec3 vWay; varying float vTone; uniform sampler2D map; uniform vec3 zenith, horizon, sun, sunAt; uniform float dark, deep;
      void main() {
        vec4 t = texture2D(map, vAt);
        vec3 d = normalize(vWay);
        float s = max(dot(d, sunAt), 0.0);
        vec3 bright = mix(vec3(1.0, 0.985, 0.95), sun * 1.05 + 0.08, 0.25 + 0.6 * dark) * (1.0 - 0.5 * dark * dark) * (1.0 - 0.8 * deep);
        vec3 shade = mix(horizon, zenith, 0.42 + 0.2 * dark) * (1.0 - 0.45 * deep);
        vec3 c = mix(shade, bright, clamp((0.3 + 0.8 * t.r) * (0.8 + 0.4 * s), 0.0, 1.0)) + sun * pow(s, 12.0) * 0.25;
        c = mix(horizon, c, 0.35 + 0.65 * smoothstep(0.03, 0.3, d.y));
        gl_FragColor = vec4(c, t.a * t.a * vTone * smoothstep(0.01, 0.09, d.y));
        #include <colorspace_fragment>
      }`,
  });
  const hang = (shape, map) => {
    const mesh = new THREE.Mesh(shape, cloudMaterial(map));
    mesh.scale.setScalar(10000);
    mesh.renderOrder = -9;
    mesh.frustumCulled = false;
    scene.add(mesh);
    return mesh;
  };
  const clouds = hang(g, cloudAtlas(random));
  let full = null; // Ultra's clouds, painted when first asked for
  function setUltra(on) {
    setDefine(dome.material, on);
    if (on && !full) {
      const other = createRandom(29);
      full = hang(cloudBanks(other), cloudAtlas(other, 2, 170));
    }
    clouds.visible = !on;
    if (full) full.visible = on;
  }

  function update(hour, camera, time) {
    uniforms.zenith.value.copy(hour.zenith);
    uniforms.horizon.value.copy(hour.horizon);
    uniforms.sun.value.copy(hour.sun);
    uniforms.sunAt.value.copy(hour.sunAt);
    uniforms.disc.value.copy(hour.disc);
    uniforms.moon.value.copy(hour.moon);
    uniforms.dark.value = hour.dark;
    uniforms.deep.value = hour.deep;
    dome.position.copy(camera.position);
    clouds.position.copy(camera.position);
    clouds.rotation.y = time * 0.0022;
    uniforms.time.value = time;
    setDusk(uniforms, hour);
    if (!full) return;
    full.position.copy(camera.position);
    full.rotation.y = time * 0.0022;
  }
  return { update, setUltra };
}

/** Ultra's sky: a low bank along the horizon, heaps over it, and a few great ones high up, far ones first. */
function cloudBanks(random) {
  const [cards, uvs, tones] = [[], [], []];
  const layers = [[17, 0.075, 0.03, 0.2, 0.62], [15, 0.2, 0.08, 0.27, 0.92], [9, 0.42, 0.14, 0.38, 0.86]];
  let i = 0;
  for (const [count, low, spread, width, tone] of layers) {
    for (let n = 0; n < count; n++, i++) {
      const a = ((n + random() * 0.7) / count) * Math.PI * 2;
      const up = low + random() * spread;
      const wide = width * (0.8 + random() * 0.5);
      const tall = wide * 0.44;
      const [kind, flip, shade] = [i % 4, i % 3 === 0, tone * (0.88 + random() * 0.12)];
      for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) {
        const rise = up + (v - 0.35) * tall * 1.7;
        const way = a + ((u - 0.5) * wide * 1.8) / Math.cos(up);
        cards.push(Math.cos(way) * Math.cos(rise), Math.sin(rise), Math.sin(way) * Math.cos(rise));
        uvs.push(((kind % 2) + 0.01 + (flip ? 1 - u : u) * 0.98) / 2, (Math.floor(kind / 2) + 0.01 + v * 0.98) / 2);
        tones.push(shade);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(cards, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setAttribute('tone', new THREE.Float32BufferAttribute(tones, 1));
  return g;
}

/** Four painted clouds: how lit each spot is in red, how thick in alpha. `fluff` adds that many small bright heads to each. */
function cloudAtlas(random, scale = 1, fluff = 0) {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [1024 * scale, 512 * scale];
  const ctx = canvas.getContext('2d');
  ctx.scale(scale, scale);
  const puff = (x, y, r, light, alpha) => {
    const g = ctx.createRadialGradient(x - r * 0.15, y - r * 0.25, r * 0.1, x, y, r);
    const [top, foot] = [Math.round(255 * light), Math.round(255 * Math.max(0, light - 0.3))];
    g.addColorStop(0, `rgba(${top}, ${top}, ${top}, ${alpha})`);
    g.addColorStop(0.62, `rgba(${Math.round((top + foot) / 2)}, 0, 0, ${alpha * 0.8})`);
    g.addColorStop(1, `rgba(${foot}, 0, 0, 0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  };
  for (let kind = 0; kind < 4; kind++) {
    const [x0, y0] = [(kind % 2) * 512, Math.floor(kind / 2) * 256];
    ctx.save();
    ctx.beginPath();
    ctx.rect(x0, y0, 512, 256);
    ctx.clip();
    // Heaps from the back forwards: high ones first, then the broad flat foot.
    const heads = Array.from({ length: 3 + (kind % 3) }, (_, n) => ({ x: 130 + (n + random() * 0.6) * (260 / (2.6 + (kind % 3))), h: 60 + random() * 60 }));
    for (let i = 0; i < 95; i++) {
      const head = heads[i % heads.length];
      const k = i / 95;
      const lift = (1 - k) * head.h * (0.5 + random() * 0.5);
      const spread = 34 + 74 * k;
      const r = 26 + random() * 26 + 10 * (1 - k);
      puff(x0 + head.x + (random() - 0.5) * 2 * spread, y0 + 186 - lift - random() * 12, r, Math.min(1, 0.52 + lift / 130 + random() * 0.14), 0.2);
    }
    for (let i = 0; i < fluff; i++) {
      const head = heads[i % heads.length];
      const [a, out] = [random() * Math.PI, 0.55 + random() * 0.5];
      const lift = Math.sin(a) * head.h * 0.85 * out;
      const r = 9 + random() * 15;
      puff(Math.max(x0 + r, Math.min(x0 + 512 - r, x0 + head.x + Math.cos(a) * 82 * out)), y0 + 184 - lift, r, Math.min(1, 0.6 + lift / 105 + random() * 0.12), 0.24);
    }
    ctx.restore();
  }
  const map = new THREE.CanvasTexture(canvas);
  map.generateMipmaps = false;
  map.minFilter = THREE.LinearFilter;
  return map;
}

/** A tile of rolling noise, as slopes in red and green and height in blue. It repeats without a seam. */
function rippleTile() {
  const n = 256;
  const random = createRandom(5);
  const waves = Array.from({ length: 26 }, () => ({ a: Math.round((random() - 0.5) * 16), b: Math.round((random() - 0.5) * 16), p: random() * 7 })).filter((w) => w.a || w.b);
  const data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      let [dx, dy, h] = [0, 0, 0];
      for (const w of waves) {
        const at = ((w.a * x + w.b * y) / n) * Math.PI * 2 + w.p;
        const size = 1 / Math.hypot(w.a, w.b);
        h += Math.sin(at) * size;
        dx += Math.cos(at) * w.a * size;
        dy += Math.cos(at) * w.b * size;
      }
      data.set([128 + dx * 14, 128 + dy * 14, Math.max(0, Math.min(255, 128 + h * 52)), 255], (y * n + x) * 4);
    }
  }
  const tile = new THREE.DataTexture(data, n, n);
  tile.wrapS = tile.wrapT = THREE.RepeatWrapping;
  tile.minFilter = THREE.LinearMipmapLinearFilter;
  tile.magFilter = THREE.LinearFilter;
  tile.generateMipmaps = true;
  tile.anisotropy = 8;
  tile.needsUpdate = true;
  return tile;
}

function createSea(scene, world) {
  // How far each patch of sea is from the nearest shore, for the shallows and the surf.
  const [cols, rows] = [600, 430];
  const shore = new Uint8Array(cols * rows * 4);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const [x, y] = [((c + 0.5) / cols) * WORLD_W, ((r + 0.5) / rows) * WORLD_H];
      shore[(r * cols + c) * 4] = Math.max(0, Math.min(255, -world.nearestIsland(x, y).inland(x, y) * 0.5 + 20));
    }
  }
  const field = new THREE.DataTexture(shore, cols, rows);
  field.minFilter = field.magFilter = THREE.LinearFilter;
  field.needsUpdate = true;
  const uniforms = {
    field: { value: field }, ripples: { value: rippleTile() }, time: { value: 0 }, sunAt: { value: new THREE.Vector3() }, sun: { value: new THREE.Color() },
    zenith: { value: new THREE.Color() }, horizon: { value: new THREE.Color() }, light: { value: new THREE.Color() }, haze: { value: new THREE.Vector2() },
    size: { value: new THREE.Vector2(WORLD_W, WORLD_H) }, dark: { value: 0 }, deep: { value: 0 }, uGlow: Isles.shared.uGlow, storm: { value: 0 }, ...duskUniforms(), lamps: { value: Array.from({ length: 4 }, () => new THREE.Vector4()) },
  };
  const surface = new THREE.Mesh(new THREE.PlaneGeometry(26000, 26000).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms, transparent: true,
    vertexShader: 'varying vec3 at; void main() { vec4 w = modelMatrix * vec4(position, 1.0); at = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `
      varying vec3 at;
      uniform sampler2D field, ripples; uniform float time; uniform vec3 sunAt, sun, zenith, horizon, light; uniform vec2 haze, size; uniform vec4 lamps[4]; uniform float storm;
      ${Isles.LIGHT_GLSL}
      #ifdef ULTRA
      uniform float dark, deep, dusk; uniform vec3 hazeSun, flatSun;
      ${BANDS}
      #endif
      void main() {
        vec2 uv = at.xz / size;
        float off = (uv.x > 0.0 && uv.y > 0.0 && uv.x < 1.0 && uv.y < 1.0) ? (texture2D(field, uv).r * 255.0 - 20.0) * 2.0 : 470.0;
        vec3 a = texture2D(ripples, at.xz / 420.0 + vec2(time * 0.018, time * 0.011)).rgb - 0.5;
        vec3 b = texture2D(ripples, at.zx / 1130.0 - vec2(time * 0.009, time * 0.006)).rgb - 0.5;
        vec3 c = texture2D(ripples, at.xz / 137.0 + vec2(-time * 0.03, time * 0.041)).rgb - 0.5;
        vec2 slope = a.xy * 0.42 + b.xy * 0.36 + c.xy * 0.22;
        vec3 toEye = cameraPosition - at;
        float far = length(toEye);
        vec3 eye = toEye / far;
        #ifdef ULTRA
        // Close by, small quick ripples run over the others.
        slope += (texture2D(ripples, at.xz / 58.0 + vec2(time * 0.055, -time * 0.041)).rg - 0.5) * 0.2 * (1.0 - smoothstep(150.0, 1500.0, far));
        #endif
        vec3 n = normalize(vec3(slope.x, 1.0 + far * 0.0006, slope.y));
        float deep = smoothstep(0.0, 420.0, off + b.z * 150.0);
        vec3 body = mix(vec3(0.13, 0.60, 0.58), vec3(0.025, 0.27, 0.41), pow(deep, 0.6));
        body = mix(body, vec3(0.46, 0.80, 0.68), (1.0 - smoothstep(0.0, 80.0, off)) * 0.75);
        // Long swells roll past, one side lit.
        float swell = sin(dot(at.xz, vec2(0.021, 0.013)) + time * 0.9 + b.x * 5.0) * 0.5 + sin(dot(at.xz, vec2(-0.011, 0.024)) + time * 0.7 + a.z * 3.0) * 0.5;
        body *= 1.0 + swell * (0.11 + storm * 0.3) * (1.0 - smoothstep(300.0, 2600.0, far));
        body += (a.z + c.z * 0.6) * 0.09;
        vec3 col = body * light;
        float glance = pow(1.0 - max(dot(n, eye), 0.0), 4.0);
        #ifdef ULTRA
        // The sky as this spot of water sees it: its colours, its glow and its clouds, moving with the waves and the wind.
        vec3 r = reflect(-eye, normalize(vec3(slope.x * 0.6, 1.0 + far * 0.0004, slope.y * 0.6)));
        float rise = abs(r.y);
        float sunSide = 0.5 + 0.5 * dot(normalize(r.xz + 1e-4), flatSun.xz);
        vec3 mirrored = banded(mix(horizon + hazeSun * pow(max(dot(r, flatSun), 0.0), 5.0), zenith, pow(rise, 0.62)), rise, sunSide, sun, dusk);
        vec2 over = r.xz / (rise + 0.16);
        float heaps = texture2D(ripples, over * 0.13 + time * 0.0022).b * 0.62 + texture2D(ripples, over.yx * 0.31 - time * 0.0016).b * 0.38;
        mirrored = mix(mirrored, mix(vec3(1.0, 0.98, 0.95), sun, 0.25 + 0.5 * dark) * (1.0 - 0.45 * dark) * (1.0 - 0.72 * deep), smoothstep(0.5, 0.78, heaps) * 0.38);
        col = mix(col, mirrored, min(0.66, 0.05 + 0.68 * glance));
        #else
        col = mix(col, mix(horizon, zenith, 0.35), glance * 0.62);
        #endif
        vec3 half_ = normalize(sunAt + eye);
        float glint = max(dot(n, half_), 0.0);
        col += sun * (pow(glint, 260.0) * 1.3 + pow(glint, 28.0) * 0.16);
        #ifdef ULTRA
        col += sun * (pow(glint, 1100.0) * 1.3 + pow(glint, 90.0) * 0.07);
        #endif
        for (int i = 0; i < 4; i++) {
          vec3 toLamp = lamps[i].xyz - at;
          float reach = length(toLamp);
          col += vec3(1.0, 0.72, 0.34) * lamps[i].w * (pow(max(dot(n, normalize(toLamp / reach + eye)), 0.0), 70.0) * 0.9 + 0.10) * (1.0 - smoothstep(0.0, 900.0, reach));
        }
        // Surf: a bright line at the sand, and rings that roll in and break.
        float wobble = c.z * 16.0 + a.z * 22.0;
        float line = 1.0 - smoothstep(4.0, 13.0, off + wobble * 0.5 + sin(time * 1.1) * 3.0);
        float roll = fract((off + wobble) / 46.0 + time * 0.16);
        float ringed = smoothstep(0.80, 0.90, roll) * (1.0 - smoothstep(0.93, 1.0, roll)) * (1.0 - smoothstep(30.0, 135.0, off));
        float caps = smoothstep(0.30 - storm * 0.17, 0.42 - storm * 0.1, a.z + b.z * 0.8 + c.z * 0.35) * smoothstep(150.0, 300.0, off) * smoothstep(-0.12, 0.2, c.x + a.y * 0.6) * (0.26 + storm * 0.5);
        // Lace: the foam opens into holes as it thins.
        float lace = smoothstep(-0.26, 0.16, c.z + a.x * 0.5);
        float wash = (1.0 - smoothstep(6.0, 34.0, off + wobble * 0.7 + sin(time * 0.8 + at.x * 0.01) * 7.0)) * lace * 0.6;
        float foam = clamp(max(max(line, wash), max(ringed * (0.35 + 0.6 * lace), caps)), 0.0, 1.0);
        col = mix(col, vec3(0.95, 1.0, 1.0) * mix(light, vec3(1.0), 0.25), foam);
        vec2 lamp = lanternLight(at.xz);
        col += (body * vec3(1.0, 0.66, 0.34) * 1.3 + vec3(0.16, 0.085, 0.02) * (0.6 + c.z + a.z)) * lamp.x + vec3(1.0, 0.68, 0.26) * lamp.y * (0.5 + c.z * 0.7);
        float mist = 1.0 - exp(-pow(far / haze.y, 2.0));
        #ifdef ULTRA
        col = mix(col, horizon + hazeSun * pow(max(dot(-eye, flatSun), 0.0), 5.0), mist);
        #else
        col = mix(col, horizon, mist);
        #endif
        gl_FragColor = vec4(col, max(foam, mix(0.62, 0.985, smoothstep(0.0, 190.0, off))));
        #include <colorspace_fragment>
      }`,
  }));
  surface.position.set(WORLD_W / 2, 0, WORLD_H / 2);
  scene.add(surface);

  function update(hour, time, haze, lit, storm = 0) {
    uniforms.storm.value = storm;
    uniforms.time.value = time;
    uniforms.sunAt.value.copy(hour.sunAt);
    uniforms.sun.value.copy(hour.sun).multiplyScalar(hour.sunPower / 2.8);
    uniforms.zenith.value.copy(hour.zenith);
    uniforms.horizon.value.copy(hour.horizon);
    uniforms.light.value.copy(hour.above).multiplyScalar(0.4).add(hour.sun.clone().multiplyScalar(hour.sunPower * 0.2));
    uniforms.haze.value.set(0, haze);
    uniforms.lamps.value.forEach((v, i) => (lit[i] ? v.set(lit[i].x, lit[i].z, lit[i].y, hour.dark) : v.set(0, 1e5, 0, 0)));
    uniforms.dark.value = hour.dark;
    uniforms.deep.value = hour.deep;
    setDusk(uniforms, hour);
  }
  return { update, setUltra: (on) => setDefine(surface.material, on) };
}

Object.assign(Isles, { hourAt, duskOf, createSky, createSea, rippleTile });
})();
