// A small kit for making models in code: coloured primitive parts are merged into one geometry, so a whole
// house or tree is one draw. Parts marked `glow` go to a second, unlit geometry (windows, lamps, lava).
(() => {
const Isles = (globalThis.Isles ??= {});
const THREE = globalThis.THREE;

/** Uniforms every world material shares; the scene sets them once per frame. */
const shared = {
  uTime: { value: 0 },
  uSeeRadius: { value: 0 }, // how wide the see-through window around the hero is, as a part of the screen's height
  uSeeDepth: { value: 0 }, // only what is nearer than this turns see-through
  uSeeAt: { value: new THREE.Vector2() },
  uHero: { value: new THREE.Vector3() }, // where the hero's feet are, for the grass to part
  // Only the Ultra tier's shaders read these: the haze's colour, the sun's on it, and the way to the setting sun as the camera sees it.
  uHaze: { value: new THREE.Color() },
  uHazeSun: { value: new THREE.Color() },
  uSunView: { value: new THREE.Vector3() },
};

/** Ultra's shadows: an even blur six texels wide where the usual one is three or four, smooth between texels. */
const SOFT_SHADOW = `
      vec2 grid = shadowCoord.xy * shadowMapSize + 0.5;
      vec2 part = fract(grid);
      vec2 corner = (floor(grid) - 0.5) / shadowMapSize;
      shadow = 0.0;
      for (int i = -2; i <= 3; i++) for (int j = -2; j <= 3; j++) {
        vec2 weight = vec2(i == -2 ? 1.0 - part.x : i == 3 ? part.x : 1.0, j == -2 ? 1.0 - part.y : j == 3 ? part.y : 1.0);
        shadow += weight.x * weight.y * texture2DCompare(shadowMap, corner + vec2(i, j) / shadowMapSize, shadowCoord.z);
      }
      shadow /= 25.0;
    `;
const softShadows = THREE.ShaderChunk.shadowmap_pars_fragment.replace(/(#elif defined\( SHADOWMAP_TYPE_PCF_SOFT \))[\s\S]*?(#elif defined\( SHADOWMAP_TYPE_VSM \))/, (_, from, to) => `${from}\n${SOFT_SHADOW}\n${to}`);

/** Materials that have a second, richer shader for Ultra. The first is untouched by it, and is what every other tier uses. */
const dressed = [];
let rich = false;
/** Gives a lit material its Ultra shader when that tier is on. Call it last in onBeforeCompile. */
function enrich(shader) {
  Object.assign(shader.uniforms, shared);
  if (!rich || !shader.fragmentShader.includes('#include <shadowmap_pars_fragment>')) return;
  // Far land takes the glow of the low sun behind it, as the sky there does.
  shader.fragmentShader = `uniform vec3 uHaze, uHazeSun, uSunView;\n${shader.fragmentShader}`
    .replace('#include <shadowmap_pars_fragment>', softShadows)
    .replace('#include <fog_fragment>', `
      float hazed = 1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
      float sunward = max(dot(normalize(-vViewPosition), uSunView), 0.0);
      gl_FragColor.rgb = mix(gl_FragColor.rgb, linearToOutputTexel(vec4(uHaze + uHazeSun * pow(sunward, 5.0), 1.0)).rgb, hazed);`);
}
function dress(material, key) {
  dressed.push(material);
  material.customProgramCacheKey = () => (rich ? `${key}-ultra` : key);
  return material;
}
/** Switches every dressed material to its Ultra shader, or back. */
function setRich(on) {
  if (rich === on) return;
  rich = on;
  for (const material of dressed) material.needsUpdate = true;
}

/** Adds swaying in the wind, and a dithered window so that nothing hides the hero from the camera. */
function outfit(material, { sway = 0, window = true, upright = false, rustle = false } = {}) {
  material.onBeforeCompile = (shader) => {
    if (sway > 0) {
      // The wind blows one way over the whole land, in gusts that travel; the instance's own turn is undone first.
      shader.vertexShader = `uniform float uTime; uniform vec3 uHero;\n${shader.vertexShader}`.replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec3 root = instanceMatrix[3].xyz;
          float phase = root.x * 0.013 + root.z * 0.017;
          float gust = 0.6 + 0.5 * sin(uTime * 0.7 - root.x * 0.004 - root.z * 0.003);
          float bend = max(0.0, position.y) * ${sway.toFixed(4)};
          vec3 blown = vec3((sin(uTime * 1.6 + phase) + 0.5 * gust) * gust, 0.0, cos(uTime * 1.3 + phase * 1.7) * 0.6 * gust) * bend;
          ${upright ? `vec2 aside = root.xz - uHero.xz;
          float near = length(aside);
          blown.xz += aside / max(near, 4.0) * (1.0 - smoothstep(8.0, 40.0, near)) * position.y * 0.9;` : ''}
          transformed += (blown * mat3(instanceMatrix)) / dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz);
        #endif`);
    }
    // Leaves: the light breaks up over a canopy, as if it were many small leaves.
    if (rustle) {
      shader.vertexShader = `varying vec3 vLeaf;\n${shader.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\nvLeaf = position;');
      shader.fragmentShader = `varying vec3 vLeaf;\n${shader.fragmentShader}`.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        vec3 leaf = vLeaf * 0.8;
        normal = normalize(normal + 0.42 * sin(leaf * vec3(1.3, 1.2, 1.4) + 2.0 * sin(leaf.yzx)));`);
    }
    // The edge of the hero's lantern light runs over the grass as it does over the ground (night-view.js).
    if (upright) {
      shader.vertexShader = `uniform vec4 uGlow[5]; varying float vRim;\n${shader.vertexShader}`.replace('#include <begin_vertex>', `#include <begin_vertex>
        vRim = 0.0;
        #ifdef USE_INSTANCING
          if (uGlow[0].w > 0.01) {
            float off = (distance(instanceMatrix[3].xz + position.xz, uGlow[0].xy) - uGlow[0].z) / 8.0;
            vRim = uGlow[0].w * exp(-off * off);
          }
        #endif`);
      shader.fragmentShader = `varying float vRim;\n${shader.fragmentShader}`.replace('#include <opaque_fragment>', 'outgoingLight += vec3(1.0, 0.7, 0.28) * vRim * 0.6;\n#include <opaque_fragment>');
    }
    // Thin blades are lit as the ground is, from whichever side one looks.
    if (upright) shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);');
    if (window) {
      shader.fragmentShader = `uniform float uSeeRadius; uniform float uSeeDepth; uniform vec2 uSeeAt;\n${shader.fragmentShader}`.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        float nearness = 1.0 / gl_FragCoord.w;
        if (nearness < uSeeDepth) {
          float hole = 1.0 - smoothstep(uSeeRadius * 0.55, uSeeRadius, distance(gl_FragCoord.xy, uSeeAt));
          hole = max(hole, 1.0 - smoothstep(40.0, 95.0, nearness));
          float grain = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715)))); // fine and even, so that it reads as glass
          if (hole * 0.94 > grain) discard;
        }`);
    }
    enrich(shader);
  };
  return dress(material, `isles-${sway}-${window}-${upright}-${rustle}`);
}

const solid = outfit(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
/** The same skin for what is drawn many at once: a material shared by both kinds would be set up anew at every change between them. */
const solidMany = outfit(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
const leafy = outfit(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { sway: 0.02, rustle: true });
/** The same for trees far off, without the play of light, which costs a slow computer more than it shows. */
const leafyFar = outfit(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { sway: 0.02 });
const grassy = outfit(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { sway: 0.16, window: false, upright: true });
const plain = outfit(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { window: false });
const plainMany = outfit(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { window: false });
/** Lit from within: windows and lamps, dimmer by day. */
const lamplight = outfit(new THREE.MeshBasicMaterial({ vertexColors: true }));
/** Lava, embers and the sun disc: always bright. */
const fire = outfit(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));

/**
 * One mesh for each skin out of many still models: every part of `models` that shares a material and a square of the world (`cell` wide;
 * 0 for no squares) becomes one draw. The models themselves are not needed afterwards.
 */
function fuse(models, cell = 0) {
  const heaps = new Map();
  for (const model of models) {
    model.updateMatrixWorld(true);
    model.traverse((o) => {
      if (!o.isMesh || !o.visible) return;
      const at = cell > 0 ? `${Math.floor(model.position.x / cell)}/${Math.floor(model.position.z / cell)}` : '';
      const key = `${o.material.uuid}/${o.castShadow}/${at}`;
      if (!heaps.has(key)) heaps.set(key, { material: o.material, shadow: o.castShadow, parts: [] });
      heaps.get(key).parts.push((o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(o.matrixWorld));
    });
  }
  return [...heaps.values()].map(({ material, shadow, parts }) => {
    const mesh = new THREE.Mesh(merged(parts), material);
    mesh.castShadow = mesh.receiveShadow = shadow;
    return mesh;
  });
}
/** Tells three.js that a thing never moves, which saves it working out where it is every frame. */
function settle(o) {
  o.updateMatrix();
  o.updateMatrixWorld(true);
  o.matrixAutoUpdate = o.matrixWorldAutoUpdate = false;
  return o;
}

const place = new THREE.Matrix4();
const turn = new THREE.Euler();
const spin = new THREE.Quaternion();
const color = new THREE.Color();
const capColor = new THREE.Color();
const away = new THREE.Vector3();
const facing = new THREE.Vector3();
/** -1..1, the same for the same place, so that neighbouring faces share it. */
const speck = (x, y, z) => ((Math.abs(Math.sin(Math.round(x * 4) * 12.9898 + Math.round(y * 4) * 78.233 + Math.round(z * 4) * 37.719) * 43758.5453) % 1) - 0.5) * 2;

/** Gives points at the same place one common normal, so that a surface reads as round. */
function smooth(g) {
  g.computeVertexNormals();
  const [p, n] = [g.attributes.position, g.attributes.normal];
  const sums = new Map();
  const keys = [];
  for (let i = 0; i < p.count; i++) {
    const key = `${Math.round(p.getX(i) * 500)}/${Math.round(p.getY(i) * 500)}/${Math.round(p.getZ(i) * 500)}`;
    keys.push(key);
    if (!sums.has(key)) sums.set(key, new THREE.Vector3());
    sums.get(key).add(facing.fromBufferAttribute(n, i));
  }
  for (const sum of sums.values()) sum.normalize();
  keys.forEach((key, i) => n.setXYZ(i, ...sums.get(key).toArray()));
  return g;
}

/** Loose leaves over a unit ball, `count` of them, to break up a canopy's outline. */
function leafCoat(count, size, seed) {
  const corners = [];
  const [out, across, along] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (let i = 0; i < count; i++) {
    // Evenly spread, less the underside; each leaf points outwards and a little to one side.
    const y = 1 - (1.62 * (i + 0.5)) / count;
    const a = i * 2.39996 + seed;
    out.set(Math.cos(a) * Math.sqrt(1 - y * y), y, Math.sin(a) * Math.sqrt(1 - y * y));
    along.set(Math.sin(i * 7.1 + seed), Math.cos(i * 4.3) * 0.8 - 0.25, Math.cos(i * 5.7 + seed)).addScaledVector(out, 0.75).normalize();
    across.crossVectors(out, along).normalize();
    const at = (u, v) => [0, 1, 2].map((n) => out.getComponent(n) * 0.97 + along.getComponent(n) * u * size + across.getComponent(n) * v * size);
    corners.push(at(-0.3, 0), at(0.35, 0.42), at(1, 0), at(-0.3, 0), at(1, 0), at(0.35, -0.42));
  }
  return facesOf(corners);
}

/** A geometry from a list of [x, y, z] corners, three to a face. */
function facesOf(corners) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(corners.flat(), 3));
  return smooth(g);
}

/** A tapering stalk through [x, y, z] points: trunks, branches, bent posts. */
function stem(points, from, to, steps = 6, sides = 7) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const g = new THREE.TubeGeometry(curve, steps, 1, sides);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = Math.floor(i / (sides + 1)) / steps;
    const mid = curve.getPointAt(t);
    const r = to + (from - to) * (1 - t) ** 1.4;
    p.setXYZ(i, mid.x + (p.getX(i) - mid.x) * r, mid.y + (p.getY(i) - mid.y) * r, mid.z + (p.getZ(i) - mid.z) * r);
  }
  g.computeVertexNormals();
  return g;
}

function merged(parts) {
  if (parts.length === 0) return null;
  const out = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'color']) {
    const all = new Float32Array(parts.reduce((n, g) => n + g.attributes[name].array.length, 0));
    let from = 0;
    for (const g of parts) {
      all.set(g.attributes[name].array, from);
      from += g.attributes[name].array.length;
    }
    out.setAttribute(name, new THREE.BufferAttribute(all, 3));
  }
  return out;
}

function createKit() {
  const body = [];
  const glow = [];
  /**
   * Adds a part. `at` may set x, y, z, rx, ry, rz and s, sx, sy, sz; `flat` gives it facets; `shade` is how dark
   * its foot is against its top (1 is even), a cheap stand-in for soft shadow. `mottle` varies the colour from
   * point to point, `cap` tints what faces the sky, and `puff` rounds the light off around a middle [x, y, z].
   */
  function add(geometry, tint, at = {}, { flat = false, shade = 0.82, lit = false, mottle = 0, cap = null, puff = null } = {}) {
    const part = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    const s = at.s ?? 1;
    place.compose(
      new THREE.Vector3(at.x ?? 0, at.y ?? 0, at.z ?? 0),
      spin.setFromEuler(turn.set(at.rx ?? 0, at.ry ?? 0, at.rz ?? 0, 'YXZ')),
      new THREE.Vector3(at.sx ?? s, at.sy ?? s, at.sz ?? s),
    );
    part.applyMatrix4(place);
    if (flat) part.computeVertexNormals();
    part.computeBoundingBox();
    const { min, max } = part.boundingBox;
    const p = part.attributes.position;
    const n = part.attributes.normal;
    if (puff) {
      for (let i = 0; i < p.count; i++) {
        away.set(p.getX(i) - puff[0], p.getY(i) - puff[1], p.getZ(i) - puff[2]).normalize();
        away.multiplyScalar(0.9).add(facing.fromBufferAttribute(n, i)).normalize();
        n.setXYZ(i, away.x, away.y, away.z);
      }
    }
    const colors = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const up = max.y - min.y > 0.01 ? (p.getY(i) - min.y) / (max.y - min.y) : 1;
      color.set(tint);
      if (cap) color.lerp(capColor.set(cap), Math.max(0, Math.min(1, (n.getY(i) - 0.35) * 2.2)));
      if (!lit) color.multiplyScalar((shade + (1 - shade) * up) * (1 + mottle * speck(p.getX(i), p.getY(i), p.getZ(i))));
      color.toArray(colors, i * 3);
    }
    part.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    (lit ? glow : body).push(part);
    return kit;
  }
  const kit = {
    add,
    build: () => ({ body: merged(body), glow: merged(glow) }),
    /** The finished model as an object for the scene. */
    mesh({ material = solid, light = lamplight, shadow = true } = {}) {
      const model = kit.build();
      const group = new THREE.Group();
      if (model.body) {
        const m = new THREE.Mesh(model.body, material);
        m.castShadow = shadow;
        m.receiveShadow = shadow;
        group.add(m);
      }
      if (model.glow) group.add(new THREE.Mesh(model.glow, light));
      return group;
    },
  };
  return kit;
}

// Shapes used all over, each made once.
const kept = new Map();
const once = (key, make) => {
  if (!kept.has(key)) kept.set(key, make());
  return kept.get(key);
};
const shapes = {
  box: once('box', () => new THREE.BoxGeometry(1, 1, 1)),
  ball: once('ball', () => new THREE.SphereGeometry(1, 16, 12)),
  dome: once('dome', () => new THREE.SphereGeometry(1, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2)),
  tube: (top, bottom, sides = 14) => once(`tube${top}/${bottom}/${sides}`, () => new THREE.CylinderGeometry(top, bottom, 1, sides)),
  cone: (sides = 14) => once(`cone${sides}`, () => new THREE.ConeGeometry(1, 1, sides)),
  ring: (thick) => once(`ring${thick}`, () => new THREE.TorusGeometry(1, thick, 8, 24)),
  pill: (length) => once(`pill${length}`, () => new THREE.CapsuleGeometry(1, length, 5, 10)),
  /** A ball with knocks in it, for leaves and stone. */
  lump: (detail, rough, seed) => once(`lump${detail}/${rough}/${seed}`, () => {
    const g = new THREE.IcosahedronGeometry(1, detail);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
      const k = 1 + rough * (Math.sin(x * 4.1 + seed) * Math.cos(z * 3.7 + seed * 2) + 0.6 * Math.sin(y * 5.3 + seed * 3 + x * 2));
      p.setXYZ(i, x * k, y * k, z * k);
    }
    return smooth(g);
  }),
  /** A box with round edges, at its true size so that the edges stay round. */
  soft: (w, h, d, r) => once(`soft${w}/${h}/${d}/${r}`, () => {
    const g = new THREE.BoxGeometry(1, 1, 1, 3, 3, 3).toNonIndexed();
    const [p, n] = [g.attributes.position, g.attributes.normal];
    const v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).normalize();
      n.setXYZ(i, v.x, v.y, v.z);
      p.setXYZ(i, Math.sign(v.x) * (w / 2 - r) + v.x * r, Math.sign(v.y) * (h / 2 - r) + v.y * r, Math.sign(v.z) * (d / 2 - r) + v.z * r);
    }
    return g;
  }),
  /** A pointed cap whose sides sweep outwards, one unit wide and high, its foot at 0. */
  swoop: (sides = 12) => once(`swoop${sides}`, () => new THREE.LatheGeometry([[0, 1], [0.09, 0.86], [0.24, 0.58], [0.5, 0.28], [0.86, 0.06], [1, 0], [0.9, -0.05], [0, 0]].map(([x, y]) => new THREE.Vector2(x, y)), sides)),
  /** A round body from [radius, height] pairs, foot first. */
  turned: (profile, sides = 16) => new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), sides),
  leafCoat: (count, size, seed) => once(`leaves${count}/${size}/${seed}`, () => leafCoat(count, size, seed)),
  stem,
  facesOf,
  /** A roof: a prism one unit wide, high and deep, its ridge along X. */
  roof: once('roof', () => {
    const g = new THREE.BufferGeometry();
    const [a, b, c, d] = [[-0.5, 0, 0.5], [0.5, 0, 0.5], [0.5, 0, -0.5], [-0.5, 0, -0.5]];
    const [l, r] = [[-0.5, 1, 0], [0.5, 1, 0]];
    g.setAttribute('position', new THREE.Float32BufferAttribute([a, b, r, a, r, l, c, d, l, c, l, r, b, c, r, d, a, l, a, d, c, a, c, b].flat(), 3));
    g.computeVertexNormals();
    return g;
  }),
};

Object.assign(Isles, { shared, outfit, enrich, dress, setRich, smooth, createKit, shapes, fuse, settle, solid, solidMany, plainMany, leafy, leafyFar, grassy, plain, lamplight, fire });
})();
