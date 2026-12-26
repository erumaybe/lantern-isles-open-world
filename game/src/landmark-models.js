// The isles' sights, modelled in code: the ruined watchtower on Sunspit, the cliff of Fernveil Falls and its water,
// the harbour's fish stall and the village's fruit stall, moon shells, and the lantern string Wren gives for the boat.
(() => {
const Isles = (globalThis.Isles ??= {});
const THREE = globalThis.THREE;
const { createKit, rippleTile, shapes, shared } = Isles;
const { box, ball, tube, lump, soft, stem, swoop, turned } = shapes;
const TAU = Math.PI * 2;

/** A round tower, broken off in steps, with ivy, a doorway, a torn banner and its fallen stones. Its door looks along +Z. */
function watchtower() {
  const kit = createKit();
  const [pale, stone, dark] = ['#e2cfa6', '#cdb48a', '#a98f6b'];
  const worn = { shade: 0.86, mottle: 0.08 };
  kit.add(tube(0.95, 1.05, 20), dark, { y: 5, sx: 58, sy: 24, sz: 58 }, { shade: 0.7, mottle: 0.08 });
  const [rows, blocks, tall] = [15, 14, 15];
  // How many rows still stand on each side: highest at the back left, broken away to the front right.
  const left = (a) => 10.2 + 4.8 * Math.cos(a - 3.9) + 0.8 * Math.sin(a * 5);
  for (let row = 0; row < rows; row++) {
    const r = 46 - row * 0.75;
    for (let i = 0; i < blocks; i++) {
      const a = ((i + (row % 2) * 0.5) / blocks) * TAU;
      const door = Math.abs(Math.atan2(Math.sin(a - Math.PI / 2), Math.cos(a - Math.PI / 2))) < 0.3 && row < 4;
      const slit = (row === 7 || row === 8) && i % 4 === 1;
      if (row > left(a) || door || slit) continue;
      const tint = [pale, stone, stone, dark][(i * 7 + row * 3) % 4];
      kit.add(soft((TAU * 46) / blocks - 0.6, tall - 0.6, 15, 2.2), tint, { x: Math.cos(a) * r, y: 22 + row * tall, z: Math.sin(a) * r, ry: Math.PI / 2 - a, sx: r / 46 }, worn);
    }
  }
  kit.add(tube(1, 1, 18), '#3a2d2a', { y: 17, sx: 40, sy: 2, sz: 40 });
  kit.add(soft(42, 11, 20, 3), pale, { y: 82, z: 46 }, worn); // the lintel
  for (let i = 0; i < 6; i++) kit.add(soft(8, 5, 34, 1.4), '#7d5736', { x: -20 + i * 8, y: 112, z: -16 + (i % 2) * 4, ry: 0.05 * i }, { mottle: 0.1 }); // what is left of a floor
  // Ivy up the tall side.
  for (let i = 0; i < 17; i++) {
    const a = 2.5 + 0.55 * Math.sin(i * 1.9);
    kit.add(lump(1, 0.25, i % 4), ['#6f9a48', '#5b8940', '#86ae55'][i % 3], { x: Math.cos(a) * 52, y: 8 + i * 8.6, z: Math.sin(a) * 52, sx: 10 - i * 0.25, sy: 8, sz: 9 - i * 0.2 }, { shade: 0.7, mottle: 0.12 });
  }
  // The old watch's banner still flies from a leaning pole.
  kit.add(stem([[-30, 190, -30], [-33, 240, -32], [-39, 292, -35]], 2.4, 1.6, 4, 6), '#6b4526');
  const cloth = [];
  const at = (i, j) => [-38 + i * 9 + j * 0.3, 286 - j * 11 - i * 1.5 - (j === 3 ? (i % 2) * 8 : 0), -35 + Math.sin(i * 1.1) * 5];
  for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) cloth.push(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j), at(i + 1, j + 1), at(i, j + 1));
  kit.add(shapes.facesOf(cloth), '#d2574a', {}, { shade: 0.9 });
  [[66, 4, 30, 1], [80, 3, 2, 0.7], [58, 3, 58, 0.8], [-20, 3, 78, 0.6], [40, 14, 44, 0.6]].forEach(([x, y, z, s], i) => kit.add(soft(22, 15, 17, 2.6), i % 2 ? stone : pale, { x, y, z, ry: i * 1.3, rx: 0.2 * i, s }, worn));
  return kit;
}

const FALL = { top: 167, lip: 26, foot: 66, wide: 58 }; // the water leaves the cliff `lip` in front of its middle and lands `foot` in front

/** The cliff of Fernveil Falls: stepped rock with a mossy crown, open along +Z where the water comes down. */
function fallsCliff() {
  const kit = createKit();
  const look = { shade: 0.55, mottle: 0.09, cap: '#8fb35c' };
  const rocks = [
    [0, 62, -34, 66, 112, 48], [-74, 48, -22, 50, 92, 46], [76, 52, -24, 52, 98, 46], [-52, 96, -36, 42, 74, 40], [54, 104, -38, 44, 76, 42], [0, 122, -48, 44, 50, 36],
    [0, 138, -12, 36, 27, 30], [-122, 24, -12, 38, 46, 36], [124, 26, -14, 40, 50, 38], [-46, 26, 16, 24, 44, 24], [48, 28, 16, 25, 48, 24], [-88, 16, 22, 26, 24, 22], [92, 16, 20, 26, 26, 22], [-34, 4, 58, 14, 11, 13], [36, 4, 62, 16, 12, 14], [-14, 1, 78, 9, 7, 9],
  ];
  rocks.forEach(([x, y, z, sx, sy, sz], i) => kit.add(lump(3, 0.2, i * 1.3 + 2), ['#8f8a84', '#a19a91', '#7e7a78'][i % 3], { x, y, z, ry: i, sx, sy, sz }, look));
  // Ferns hang from the ledges.
  for (let i = 0; i < 26; i++) {
    const side = i % 2 ? 1 : -1;
    const k = i / 26;
    kit.add(lump(1, 0.28, i % 5), ['#5d9447', '#79ad50', '#4c8445'][i % 3], { x: side * (40 + ((i * 37) % 82)), y: 26 + k * 128 - ((i * 37) % 82) * 0.5 * k, z: 22 - k * 34, sx: 11 + (i % 4) * 2, sy: 7 + (i % 3) * 2, sz: 9 }, { shade: 0.62, mottle: 0.14 });
  }
  return kit;
}

/** Falling water as a curved sheet with a ring of foam at its foot; `drop` is how far below the cliff's foot the pond lies. */
function fallsWater(drop) {
  const [across, down] = [8, 18];
  const g = new THREE.PlaneGeometry(1, 1, across, down);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [u, v] = [p.getX(i), 0.5 - p.getY(i)]; // v: 0 at the lip, 1 in the pond
    const fall = Math.max(0, (v - 0.08) / 0.92);
    p.setXYZ(i, u * FALL.wide * (0.8 + 0.35 * v), FALL.top - fall ** 1.6 * (FALL.top + drop), FALL.lip - 30 * (1 - Math.min(1, v / 0.08)) + (FALL.foot - FALL.lip) * Math.sqrt(fall) + 5 * Math.cos(u * 3));
  }
  const day = { value: new THREE.Color(1, 1, 1) };
  const uniforms = { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ripples: { value: rippleTile() }, uTime: shared.uTime, day };
  const material = (body) => new THREE.ShaderMaterial({
    uniforms, fog: true, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `varying vec2 vAt;
      #include <fog_pars_vertex>
      void main() { vAt = uv; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
      }`,
    fragmentShader: `varying vec2 vAt; uniform sampler2D ripples; uniform float uTime; uniform vec3 day;
      #include <fog_pars_fragment>
      void main() { ${body}
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  const sheet = new THREE.Mesh(g, material(`
    float run = vAt.y * 0.55 + uTime * 0.5;
    float streak = texture2D(ripples, vec2(vAt.x * 1.1, run * 0.35)).b * 0.55 + texture2D(ripples, vec2(vAt.x * 2.7 + 0.3, run * 0.62)).b * 0.45;
    float white = smoothstep(0.36, 0.68, streak) + (1.0 - smoothstep(0.0, 0.3, vAt.y)) * 0.6;
    float edge = smoothstep(0.0, 0.14, vAt.x + (streak - 0.5) * 0.12) * smoothstep(0.0, 0.14, 1.0 - vAt.x + (streak - 0.5) * 0.12);
    gl_FragColor = vec4(mix(vec3(0.24, 0.62, 0.74), vec3(0.93, 0.99, 1.0), min(1.0, white)) * day, edge * (0.8 + 0.2 * white));`));
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(130, 92).rotateX(-Math.PI / 2).translate(0, 1.6 - drop, FALL.foot + 16), material(`
    vec2 q = (vAt - vec2(0.5, 0.62)) * 2.0;
    float r = length(q);
    float torn = texture2D(ripples, vAt * 0.7 + uTime * 0.05).b;
    float rings = smoothstep(0.55, 0.95, sin(r * 17.0 - uTime * 4.0 + torn * 6.0));
    float foam = max(1.0 - smoothstep(0.1, 0.5, r + (torn - 0.5) * 0.4), rings * 0.6 * (1.0 - r));
    gl_FragColor = vec4(vec3(0.95, 1.0, 1.0) * day, clamp(foam, 0.0, 1.0) * (1.0 - smoothstep(0.7, 1.0, r)) * 0.9);`));
  const root = new THREE.Group();
  root.add(pool, sheet);
  pool.renderOrder = 1;
  sheet.renderOrder = 2;
  /** Water is as bright as the light on it. */
  const light = (hour) => day.value.copy(hour.above).multiplyScalar(0.42).add(hour.sun.clone().multiplyScalar(hour.sunPower * 0.19));
  return { root, light };
}

/** A stall's counter, posts and striped awning; goods are laid out by `fill(kit)`. */
function stall(stripe, fill) {
  const kit = createKit();
  kit.add(soft(84, 28, 26, 3), '#a5754a', { y: 12 }, { shade: 0.7, mottle: 0.07 }).add(soft(90, 5, 33, 2), '#cc9860', { y: 28 }, { mottle: 0.05 });
  for (const x of [-41, 41]) for (const [z, h] of [[-22, 96], [20, 76]]) kit.add(tube(1, 1, 6), '#7a4f2c', { x, y: h / 2, z, sx: 2.4, sy: h, sz: 2.4 });
  for (let i = 0; i < 7; i++) {
    const at = { x: -44 + i * 14.7, sx: 14.7 };
    const tint = i % 2 ? '#fff4dc' : stripe;
    kit.add(box, tint, { ...at, y: 85, rx: 0.36, sy: 2.6, sz: 62 }, { shade: 0.95 }).add(tube(1, 1, 14), tint, { x: at.x, y: 73, z: 30, rx: Math.PI / 2, sx: 7.3, sy: 2, sz: 8 });
  }
  fill(kit);
  return kit;
}
const fish = (kit, tint, x, y, z, turn) => kit.add(ball, tint, { x, y, z, ry: turn, sx: 8, sy: 2.6, sz: 3.4 }).add(shapes.cone(4), tint, { x: x - Math.cos(turn) * 9, y, z: z + Math.sin(turn) * 9, ry: turn, rz: -Math.PI / 2, sx: 3.6, sy: 6, sz: 1.4 });
const fishStall = () => stall('#2f8fa3', (kit) => {
  for (let i = 0; i < 6; i++) fish(kit, ['#8fc7d8', '#f0a27a', '#c9d7de'][i % 3], -30 + i * 12, 33, (i % 2) * 7 - 2, 1.2 + (i % 3) * 0.2);
  for (const [x, z] of [[62, 4], [58, -18]]) kit.add(turned([[10, 0], [12.6, 8], [13, 15], [11, 24], [0, 22]], 14), '#96673c', { x, z }, { shade: 0.75 }).add(ball, '#c9d7de', { x, y: 22, z, sx: 8, sy: 4, sz: 8 });
  kit.add(stem([[-41, 80, 20], [-52, 70, 26], [-55, 52, 28]], 0.8, 0.8, 5, 5), '#e4d6b8');
  fish(kit, '#f0a27a', -55, 46, 28, 0.2);
});
const fruitStall = () => stall('#6aa84f', (kit) => {
  const heap = (tint, x) => [[-5, 0], [5, 0], [0, 6], [-4, -6], [5, -6]].forEach(([dx, dz], i) => kit.add(ball, tint, { x: x + dx, y: 34 + (i === 2 ? 5 : 0), z: dz, s: 4.6 }));
  [['#e4574a', -30], ['#f2b53c', -9], ['#9ccc52', 12], ['#c77bd1', 32]].forEach(([tint, x]) => heap(tint, x));
  kit.add(soft(24, 18, 22, 2.5), '#b07c48', { x: -60, y: 8, z: 8, ry: 0.3 }, { mottle: 0.07 });
  for (const [x, z] of [[-64, 6], [-56, 11], [-59, 3]]) kit.add(ball, '#ef8f3a', { x, y: 19, z, sx: 6, sy: 5, sz: 6 });
});

/** A moon shell: a ribbed fan that glows, large enough to see on the sand. */
function moonShell() {
  const kit = createKit();
  for (let i = -3; i <= 3; i++) {
    const a = i * 0.3;
    kit.add(ball, i % 2 ? '#fff3ff' : '#bfe6ff', { x: Math.sin(a) * 8, y: 5 + Math.cos(a) * 9, rz: -a, sx: 2.6, sy: 9.5, sz: 3 }, { lit: true });
  }
  return kit.add(soft(9, 4, 5, 1.4), '#e9b8e8', { y: 3 }, { lit: true });
}

/** Coloured lanterns from the boat's mast to its bow and stern. */
function boatLanterns() {
  const kit = createKit();
  const tints = ['#ff8d6b', '#ffd75e', '#8fe6c0', '#8fc9ff', '#f7a8e0'];
  for (const [foot, height, count] of [[84, 44, 5], [-56, 50, 5]]) {
    const at = (t) => [12 + (foot - 12) * t, 140 + (height - 140) * t - 22 * Math.sin(Math.PI * t), 0];
    kit.add(stem([0, 0.25, 0.5, 0.75, 1].map(at), 0.6, 0.6, 12, 4), '#5a3a20');
    for (let i = 1; i <= count; i++) {
      const [x, y] = at(i / (count + 1));
      kit.add(ball, tints[i % 5], { x, y: y - 6, sx: 4, sy: 5, sz: 4 }, { lit: true }).add(swoop(8), '#454854', { x, y: y - 2.4, sx: 3, sy: 2.6, sz: 3 });
    }
  }
  return kit;
}

Object.assign(Isles, { FALL, watchtower, fallsCliff, fallsWater, fishStall, fruitStall, moonShell, boatLanterns });
})();
