// Everything that moves on its own legs, keel or claws: the hero, the villagers, the boat and the creatures.
// Models look along +X, so an actor facing `a` in the world is turned by -a around Y.
(() => {
const Isles = (globalThis.Isles ??= {});
const THREE = globalThis.THREE;
const { createKit, plain, shapes } = Isles;
const TAU = Math.PI * 2;
const { box, ball, tube, cone, ring, lump, soft, swoop, turned, stem } = shapes;

const HERO = { coat: '#4483c9', dark: '#336aa8', trim: '#e9d9b4', hat: '#efc766', band: '#cf5546', scarf: '#d85a48', hair: '#6f4527', pack: true, sword: true, lantern: true };
const KEEPER = { coat: '#7d5ba6', dark: '#634788', trim: '#e6cf8a', hat: '#ece7de', band: '#7d5ba6', scarf: '#efcf74', hair: '#dcd8d2', lantern: true, beard: true };
const VILLAGERS = [
  { coat: '#cf7d56', dark: '#ab6342', trim: '#f3e4c8', hat: '#83593a', band: '#f3e4c8', scarf: '#f3e4c8', hair: '#46301f' },
  { coat: '#5fa474', dark: '#48855c', trim: '#f0dfa8', hat: '#e2d5ba', band: '#5fa474', scarf: '#efc766', hair: '#8c4a2c' },
  { coat: '#e0a63f', dark: '#b98230', trim: '#fff3d6', hat: '#3f8fa0', band: '#fff3d6', scarf: '#d85a48', hair: '#2f2430' },
  { coat: '#c9708a', dark: '#a4556e', trim: '#f6e3d0', hat: '#cdb98c', band: '#a4556e', scarf: '#8fc3a0', hair: '#e6e1da', beard: true },
  { coat: '#4f6fb0', dark: '#3c568d', trim: '#ffd98a', hat: '#4a4456', band: '#ffcf4a', scarf: '#ffcf4a', hair: '#5a3a24', lantern: true },
];
const PILGRIM_LOOK = { coat: '#ebdcbc', dark: '#d2bb8c', trim: '#b8694a', hat: '#d99a48', band: '#a8593a', scarf: '#3d9ca3', hair: '#523422', pack: true };
const SKIN = '#f0bd95';
const [THIGH, SHIN] = [9.6, 11]; // hip to knee, knee to sole

/**
 * A person with joints. `pose` takes what they are doing: `go` (0 still .. 1 running), `stride` (the walk's phase), `lean`
 * into a turn, `swing` (0..1 through a sword stroke, 0 when idle), `rest` (1..0 while the sword arm settles), `roll` (0..1 through a
 * dodge roll), `guard` (the weapon held up against a blow), `aim` and `draw` (a bow raised, and its string drawn, 0..1) and `steering`.
 */
function createPerson(look) {
  const root = new THREE.Group();
  const joint = (kit, x, y, z, parent = root) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    if (kit) g.add(kit.mesh({ material: plain }));
    parent.add(g);
    return g;
  };
  const cloth = { shade: 0.72, mottle: 0.03 };
  // A tunic that flares over the hips and rounds in at the shoulders.
  const torso = createKit()
    .add(turned(look.woman ? [[8.8, -8.6], [10.6, -8], [8.7, -2], [6.1, 3], [6.5, 8], [7.3, 12], [6.7, 16], [4.4, 18.8], [0, 19.8]] : [[7.2, -6.4], [8.7, -6], [7.9, -1], [7, 3], [7.4, 8], [8, 12.5], [7.3, 16.4], [4.6, 19], [0, 19.8]], 18), look.coat, { sx: 0.88 }, cloth)
    .add(turned(look.woman ? [[10.4, -8.9], [10.9, -8.1], [10.1, -6.4]] : [[8.55, -6.8], [9, -6.1], [8.55, -4.6]], 18), look.trim, { sx: 0.88 })
    .add(turned(look.woman ? [[6.5, 1.4], [6.9, 1.8], [6.7, 4.1], [6.3, 4.4]] : [[7.3, 1], [7.75, 1.4], [7.6, 3.9], [7.1, 4.2]], 18), '#6b4529', { sx: 0.9 })
    .add(soft(1.8, 3.6, 4.2, 0.7), '#f3cf6c', { x: 7, y: 2.6 })
    .add(ring(0.36), look.scarf, { y: 18.8, rx: Math.PI / 2, sx: 4.9, sy: 5.2, sz: 6 })
    .add(ball, look.scarf, { x: 5.2, y: 17.4, z: 2, sx: 2.2, sy: 2.6, sz: 2.4 });
  if (look.pack) {
    torso.add(soft(7.6, 13, 12.6, 2.8), '#a8734a', { x: -10, y: 9.6 }, { shade: 0.72, mottle: 0.05 })
      .add(soft(8.6, 5.4, 13.4, 2.2), '#c0895a', { x: -10.2, y: 14.6 })
      .add(soft(1.6, 3.6, 2.8, 0.6), '#f3cf6c', { x: -14.4, y: 11.6 })
      .add(tube(1, 1, 12), '#e4d6b8', { x: -10, y: 19, rx: Math.PI / 2, sx: 3.2, sy: 15, sz: 3.2 })
      .add(tube(1, 1, 12), '#8f6240', { x: -10, y: 19, z: 4.6, rx: Math.PI / 2, sx: 3.4, sy: 1.4, sz: 3.4 })
      .add(tube(1, 1, 12), '#8f6240', { x: -10, y: 19, z: -4.6, rx: Math.PI / 2, sx: 3.4, sy: 1.4, sz: 3.4 });
    for (const z of [-5.4, 5.4]) torso.add(stem([[-6, 17, z], [2, 18.2, z], [7, 12, z], [5.6, 5, z]], 0.95, 0.95, 7, 5), '#8f6240');
  }
  if (look.bow) Isles.quiver(torso);
  const body = joint(torso, 0, THIGH + SHIN, 0);
  const tail = joint(look.cape ? Isles.cape(look.cape) : createKit()
    .add(stem([[0, 0, 0], [-2.6, -5, 0.6], [-3.4, -12, 1.6]], 2, 1.5, 4, 6), look.scarf, { sz: 1.3 })
    .add(stem([[0, 0, -1], [-2, -4, -2.4], [-2.6, -9, -3.4]], 1.8, 1.3, 4, 6), look.scarf, { sz: 1.3 }), look.pack ? -4.4 : -5.6, 19, look.pack ? -5.4 : 1.6, body);

  const headKit = createKit()
    .add(tube(1, 1, 8), SKIN, { y: 0.4, sx: 2.6, sy: 4, sz: 2.6 })
    .add(ball, SKIN, { y: 7.2, sx: 8, sy: 8.3, sz: 7.9 }, { shade: 0.88 })
    .add(ball, look.hair, { x: -1.8, y: 8.6, sx: 8.1, sy: 7.9, sz: 8.6 }, { shade: 0.76, mottle: 0.08 })
    .add(lump(1, 0.16, 3), look.hair, { x: -4.6, y: 3.6, sx: 4.6, sy: 4.6, sz: 6.6 }, { shade: 0.76, mottle: 0.08 })
    .add(ball, '#33283c', { x: 7.3, y: 7.4, z: 3.1, sx: 0.9, sy: 1.5, sz: 1.05 })
    .add(ball, '#33283c', { x: 7.3, y: 7.4, z: -3.1, sx: 0.9, sy: 1.5, sz: 1.05 })
    .add(ball, '#e8a27e', { x: 8.1, y: 5.4, s: 1.15 })
    .add(ball, '#eea78a', { x: 6.6, y: 4.4, z: 4.2, sx: 1, sy: 1, sz: 1.3 })
    .add(ball, '#eea78a', { x: 6.6, y: 4.4, z: -4.2, sx: 1, sy: 1, sz: 1.3 });
  for (const z of [-7.7, 7.7]) headKit.add(ball, SKIN, { x: 0.2, y: 6.4, z, sx: 1.6, sy: 2, sz: 1.1 });
  // A woven hat with a brim that curls.
  if (!Isles.headwear?.(headKit, look)) headKit.add(turned([[8, 0.6], [11.4, 0], [14.2, 1.1], [15.2, 2.6], [14, 1.9], [11, 1], [8.2, 1.6], [8, 4.4], [7, 7.2], [4.4, 9.1], [0, 9.6]], 22), look.hat, { x: -0.6, y: 11.4, rz: 0.07 }, { shade: 0.78, mottle: 0.05 })
    .add(turned([[8.5, 1.4], [8.6, 3.9], [8.1, 4.4]], 22), look.band, { x: -0.6, y: 11.4, rz: 0.07 });
  if (look.beard) headKit.add(lump(2, 0.14, 2), '#f0ece6', { x: 4.8, y: 1.4, sx: 4.6, sy: 6.6, sz: 5.8 }, { shade: 0.84 });
  const head = joint(headKit, 0.4, 20.4, 0, body);

  const [hose, leather] = [look.legs ?? '#5b5270', look.boots ?? '#7a5134'];
  const legs = [-1, 1].map((side) => {
    const hip = joint(createKit().add(stem([[0, 1, 0], [0.4, -5, 0], [0, -THIGH, 0]], 3.9, 2.9, 4, 9), hose, {}, cloth).add(ball, hose, { y: -THIGH, s: 2.9 }), 0, THIGH + SHIN, side * 3.9);
    const knee = joint(createKit()
      .add(stem([[0, 0, 0], [-0.4, -3, 0], [0, -6, 0]], 2.9, 2.5, 3, 9), hose)
      .add(turned([[2.6, -10.2], [3.1, -8], [3.5, -4.4], [3.8, -3.6], [3, -3.4]], 12), leather, {}, { shade: 0.75 })
      .add(ball, leather, { x: 1.9, y: -9, sx: 4.9, sy: 2.5, sz: 3.2 }, { shade: 0.8 })
      .add(soft(9, 1.4, 5.8, 0.6), '#503421', { x: 1.6, y: -10.5 }), 0, -THIGH, 0, hip);
    return { hip, knee };
  });
  const arms = [-1, 1].map((side) => {
    const shoulder = joint(createKit().add(ball, look.dark, { y: 0, s: 3.7 }).add(stem([[0, 0, 0], [0, -4, side * 0.6], [0, -7.6, 0]], 3.5, 2.7, 4, 9), look.dark, {}, cloth), 0, 14.6, side * 8, body);
    const elbow = joint(createKit()
      .add(ball, look.dark, { s: 2.75 })
      .add(stem([[0, 0, 0], [0.2, -3.4, 0], [0, -6, 0]], 2.7, 3, 3, 9), look.dark, {}, cloth)
      .add(tube(1, 1, 12), look.trim, { y: -6, sx: 3.2, sy: 1.5, sz: 3.2 })
      .add(ball, SKIN, { x: 0.3, y: -8.4, sx: 2.6, sy: 2.9, sz: 2.4 })
      .add(ball, SKIN, { x: 2, y: -7.8, z: -side * 1.2, s: 1.1 }), 0, -7.6, 0, shoulder);
    return { shoulder, elbow };
  });
  const [left, right] = arms;
  let lamp = null;
  if (look.lantern) {
    lamp = look.belt ? joint(null, 2, 1.4, look.woman ? -8.6 : -9, body) : joint(null, 0.4, -9.6, 0, left.elbow); // whoever needs both hands wears it
    lamp.add(createKit()
      .add(ring(0.13), '#454854', { y: -1.4, s: 2.6 })
      .add(swoop(10), '#454854', { y: -5.2, sx: 3.6, sy: 3, sz: 3.6 })
      .add(turned([[2.2, -11.6], [3.1, -9.6], [3, -7], [2.3, -5.2]], 10), '#ffe48c', {}, { lit: true })
      .add(turned([[0, -13], [3.3, -13], [3, -11.6], [0, -11.4]], 10), '#454854')
      .mesh({ material: plain, light: Isles.fire }));
  }
  let sword = null;
  let sheathed = null;
  let second = null; // the blade in the other hand
  const dagger = () => createKit()
    .add(box, '#dfe8f2', { x: 9, sx: 12, sy: 1, sz: 3 })
    .add(cone(4), '#f6fafd', { x: 17.4, rz: -Math.PI / 2, sx: 0.7, sy: 5, sz: 2.1 })
    .add(soft(1.7, 2.2, 6.6, 0.7), look.trim, { x: 2.8 })
    .add(tube(1, 1, 8), '#2a2430', { x: -1, rz: Math.PI / 2, sx: 1.2, sy: 6.4, sz: 1.2 })
    .add(ball, look.trim, { x: -4.6, s: 1.5 })
    .mesh({ material: plain });
  if (look.sword) {
    const blade = () => look.daggers ? dagger() : createKit()
      .add(box, '#e9eff5', { x: 16, sx: 24, sy: 1.1, sz: 3.6 })
      .add(cone(4), '#f6fafd', { x: 30.4, rz: -Math.PI / 2, sx: 0.8, sy: 5, sz: 2.5 })
      .add(box, '#b9c6d4', { x: 15, sx: 22, sy: 1.5, sz: 0.9 })
      .add(soft(1.9, 2.4, 9.6, 0.8), '#f0c65c', { x: 3.4 })
      .add(tube(1, 1, 8), '#6b4529', { x: -1, rz: Math.PI / 2, sx: 1.2, sy: 7, sz: 1.2 })
      .add(ball, '#f0c65c', { x: -5, s: 1.7 })
      .mesh({ material: plain });
    sword = blade();
    sword.position.y = -8.4;
    right.elbow.add(sword);
    sheathed = blade();
    sheathed.position.set(-15.2, 23, 8);
    sheathed.rotation.set(0, 0, -Math.PI / 2);
    sheathed.rotateY(-0.72);
    if (look.daggers) {
      // Two of them, crossed at the small of the back.
      sheathed = new THREE.Group();
      for (const side of [-1, 1]) {
        const one = dagger();
        one.position.set(-10.4 - side * 0.8, 6.4, side * 7);
        one.rotation.set(0, side * Math.PI / 2, 0);
        one.rotateZ(-0.35);
        sheathed.add(one);
      }
      second = dagger();
      second.position.y = -8.4;
      left.elbow.add(second);
    }
    body.add(sheathed);
  }

  const bow = look.bow ? Isles.createBow({ body, left, right }) : null;

  const mix = (a, b, k) => a + (b - a) * k;
  function pose({ go = 0, stride = 0, swing = 0, rest = 0, time = 0, steering = false, lean = 0, roll = 0, guard = 0, aim = 0, draw = 0 }) {
    const breath = Math.sin(time * 1.9);
    // Still: weight on one leg, then the other. Running: the free leg folds up as it comes forward.
    const shift = Math.sin(time * 0.55) * (1 - go);
    let drop = 0;
    legs.forEach(({ hip, knee }, i) => {
      const phase = stride + i * Math.PI;
      const side = i ? 1 : -1;
      hip.rotation.z = mix(0.05 + 0.05 * side * shift, 0.14 + 0.68 * Math.sin(phase), go);
      knee.rotation.z = -mix(0.08 + 0.05 * side * shift, 0.22 + 1.15 * Math.max(0, Math.cos(phase - 0.25)), go);
      drop = Math.max(drop, THIGH * Math.cos(hip.rotation.z) + SHIN * Math.cos(hip.rotation.z + knee.rotation.z));
    });
    // The lower foot carries the body, which is what makes it bob.
    const high = drop + go * 1.6 * Math.abs(Math.cos(stride));
    for (const { hip } of legs) hip.position.y = high;
    body.position.set(0, high + breath * 0.22 * (1 - go), shift * 0.7);
    body.scale.set(1 + breath * 0.012 * (1 - go), 1 + breath * 0.01 * (1 - go), 1 + breath * 0.012 * (1 - go));
    const twist = Math.sin(stride) * go;
    body.rotation.set(lean + shift * 0.02, twist * 0.2, -0.17 * go);
    head.rotation.set(-lean * 0.5, -twist * 0.16 + Math.sin(time * 0.43) * Math.sin(time * 0.19) * 0.4 * (1 - go), 0.13 * go + breath * 0.012);
    tail.rotation.set(Math.sin(stride * 2) * 0.12 * go, 0, -go * (0.75 + 0.14 * Math.sin(stride * 2)) - 0.03 * breath);
    arms.forEach(({ shoulder, elbow }, i) => {
      const side = i ? 1 : -1;
      const carries = i === 0 && look.lantern && !look.belt;
      const beat = Math.sin(stride + (i ? 0 : Math.PI)) * (carries ? 0.45 : 1);
      shoulder.rotation.set(-side * (0.13 + 0.02 * breath + 0.05 * go), 0, mix(0.04 + (carries ? 0.2 : 0), 0.05 + 0.72 * beat, go));
      elbow.rotation.set(0, 0, mix(carries ? 0.5 : 0.2, 0.85 + 0.35 * beat, go));
    });
    if (steering) {
      right.shoulder.rotation.set(-0.2, 0, 0.75 + Math.sin(time * 0.9) * 0.05);
      right.elbow.rotation.z = 0.7;
    }
    if (sword) {
      const active = swing > 0 || rest > 0;
      sword.visible = active;
      sheathed.visible = !active;
      if (second) second.visible = active;
      if (active) {
        // Wound up over the right shoulder, then across the front to the left, fast at first; then the arm comes home.
        const k = swing > 0 ? 1 - (1 - swing) ** 2.2 : 1;
        const home = swing > 0 ? 1 : rest;
        body.rotation.y = mix(body.rotation.y, -0.95 + 1.85 * k, home);
        body.rotation.z -= 0.12 * Math.sin(Math.PI * k) * home;
        right.shoulder.rotation.set(0, mix(0, -0.75 + 1.35 * k, home), mix(0.5, 1.72 - 0.42 * k, home));
        right.elbow.rotation.z = mix(0.6, 0.55 * (1 - k) + 0.05, home);
        sword.rotation.set(0, 0, -1.4 + 0.5 * (1 - home));
        if (second) {
          // The other dagger follows from the far side, low.
          left.shoulder.rotation.set(0, mix(0, 0.9 - 1.5 * k, home), mix(0.4, 1.15 + 0.3 * k, home));
          left.elbow.rotation.z = mix(0.6, 0.7 * (1 - k), home);
          second.rotation.set(0, 0, -1.4 + 0.5 * (1 - home));
        }
      }
    }
    if (guard > 0 && sword) {
      // The blade goes up across the chest, and the body sets itself behind it.
      sword.visible = true;
      sheathed.visible = false;
      body.rotation.y = mix(body.rotation.y, 0.35, guard);
      body.rotation.z = mix(body.rotation.z, 0.06, guard);
      right.shoulder.rotation.set(0, mix(0, 0.5, guard), mix(0.5, 1.25, guard));
      right.elbow.rotation.z = mix(0.5, 0.75, guard);
      sword.rotation.set(0.55 * guard, 0, -0.45 * guard);
      if (second) {
        second.visible = true;
        left.shoulder.rotation.set(0, mix(0, -0.5, guard), mix(0.4, 1.25, guard));
        left.elbow.rotation.z = mix(0.5, 0.75, guard);
        second.rotation.set(-0.55 * guard, 0, -0.45 * guard);
      }
    }
    bow?.({ aim: roll > 0 ? 0 : aim, draw, loosed: swing, guard, mix, head });
    if (roll > 0) {
      // Curled up: knees to the chest, head down, arms round them.
      const tuck = Math.min(1, roll * 6, (1 - roll) * 5);
      legs.forEach(({ hip, knee }, i) => {
        hip.position.y = mix(high, 11, tuck);
        hip.rotation.z = mix(hip.rotation.z, 1.75 + i * 0.25, tuck);
        knee.rotation.z = mix(knee.rotation.z, -2.1, tuck);
      });
      body.position.y = mix(body.position.y, 11, tuck);
      body.rotation.set(0, 0, -0.75 * tuck);
      head.rotation.z = -0.6 * tuck;
      for (const { shoulder, elbow } of arms) {
        shoulder.rotation.z = mix(shoulder.rotation.z, 1.1, tuck);
        elbow.rotation.z = mix(elbow.rotation.z, 1.2, tuck);
      }
    }
    if (lamp) lamp.rotation.z = -(body.rotation.z + (look.belt ? 0 : left.shoulder.rotation.z + left.elbow.rotation.z)) + Math.sin(stride + 0.8) * 0.3 * go + breath * 0.04;
  }
  pose({});
  return { root, pose, lamp };
}

/** The hull's half width, sheer and depth at `t` from stern (0) to bow (1). */
const hullAt = (t) => ({ w: 23 * Math.pow(Math.max(0, 1 - Math.pow(t, 3.2)), 0.72) * (0.76 + 0.24 * Math.min(1, t * 4)), top: 19 + 13 * t ** 3 + 3 * (1 - t) ** 3, keel: -9 + 13 * t ** 5 });

function hullPart(from, to, shrink) {
  // A strip of the hull's skin between two heights (0 keel, 1 rim), on both sides.
  const points = [];
  const at = (i, k, side) => {
    const t = i / 16;
    const h = hullAt(t);
    const w = h.w * shrink * Math.pow(k, 0.45);
    return [-60 + 124 * t - (t > 0.9 ? (1 - shrink) * 20 : 0), h.keel + (h.top - h.keel) * k + (1 - shrink) * 14 * (1 - k), side * w];
  };
  for (let i = 0; i < 16; i++) {
    for (const side of [-1, 1]) {
      for (let j = 0; j < 4; j++) {
        const [k0, k1] = [from + ((to - from) * j) / 4, from + ((to - from) * (j + 1)) / 4];
        const [a, b, c, d] = [at(i, k0, side), at(i + 1, k0, side), at(i + 1, k1, side), at(i, k1, side)];
        points.push(...(side > 0 ? [a, b, c, a, c, d] : [a, c, b, a, d, c]).flat());
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  g.computeVertexNormals();
  return g;
}

/** A sail: three corners, bellied out sideways, painted by `art(ctx, size)`. */
function sailCloth(foot, head, back, art) {
  const N = 10;
  const points = [];
  const uvs = [];
  const at = (i, j) => {
    const u = (i / N) * (1 - j / N);
    const v = j / N;
    const belly = Math.sin(Math.PI * Math.min(1, u + v * 0.35)) * Math.sin(Math.PI * Math.min(1, v * 0.85 + 0.12)) * 11;
    return { p: [foot[0] + (back[0] - foot[0]) * u + (head[0] - foot[0]) * v, foot[1] + (back[1] - foot[1]) * u + (head[1] - foot[1]) * v, belly], uv: [u, v] };
  };
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < N; j++) {
      const q = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)];
      for (const n of [0, 1, 2, 0, 2, 3]) {
        points.push(...q[n].p);
        uvs.push(...q[n].uv);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.computeVertexNormals();
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  art(canvas.getContext('2d'), 256);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const cloth = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide, emissive: '#4a3a28' }));
  cloth.castShadow = true;
  return cloth;
}

function mainSail(ctx, n) {
  ctx.fillStyle = '#fff3d6';
  ctx.fillRect(0, 0, n, n);
  ctx.fillStyle = '#e2483d';
  ctx.fillRect(0, n * 0.82, n, n);
  ctx.fillStyle = '#ffcf4a';
  ctx.fillRect(0, n * 0.78, n, n * 0.04);
  ctx.strokeStyle = 'rgba(150, 110, 60, 0.3)';
  ctx.lineWidth = 2;
  for (let y = 0.1; y < 0.8; y += 0.13) ctx.strokeRect(-4, n * y, n + 8, 0.1);
  ctx.translate(n * 0.29, n * 0.62);
  ctx.fillStyle = '#ffae2b';
  ctx.beginPath();
  for (let i = 0; i < 24; i++) ctx.lineTo(Math.cos((i / 24) * TAU) * (i % 2 ? 30 : 42), Math.sin((i / 24) * TAU) * (i % 2 ? 30 : 42));
  ctx.fill();
  ctx.fillStyle = '#ffd75e';
  ctx.beginPath();
  ctx.arc(0, 0, 24, 0, TAU);
  ctx.fill();
}

/** The sailing boat. `trim(sail, time)` sets the boom; `helm` is where the sailor stands. */
function createBoatModel() {
  const root = new THREE.Group();
  const hull = createKit()
    .add(hullPart(0.02, 0.62, 1), '#96603a', {}, { shade: 0.62, mottle: 0.05 })
    .add(hullPart(0.62, 0.8, 1.01), '#fff0d2', {}, { shade: 1 })
    .add(hullPart(0.8, 1, 1.03), '#cf5546', {}, { shade: 0.95 })
    .add(hullPart(0.3, 1, 0.88), '#b98049', {}, { shade: 0.7 });
  // The deck boards inside, the seats, and the flat stern.
  for (let i = 0; i < 9; i++) {
    const t = 0.06 + i * 0.095;
    hull.add(box, i % 2 ? '#c99a66' : '#b98a58', { x: -60 + 124 * t, y: 6, sx: 11.4, sy: 2, sz: hullAt(t).w * 1.62 }, { mottle: 0.05 });
  }
  hull.add(box, '#a5642f', { x: -59, y: 9, sx: 4, sy: 25, sz: 33 }, { shade: 0.7 }).add(box, '#ffcf4a', { x: -61.4, y: 14, sx: 1, sy: 6, sz: 16 });
  for (const x of [-10, 30]) hull.add(box, '#e0ae6c', { x, y: 14, sx: 9, sy: 3, sz: hullAt((x + 60) / 124).w * 1.8 });
  hull.add(tube(0.7, 1, 10), '#7a4c28', { x: 12, y: 80, sx: 3.4, sy: 150, sz: 3.4 });
  hull.add(tube(0.8, 1, 8), '#7a4c28', { x: 72, y: 34, rz: -1.2, sx: 2.2, sy: 40, sz: 2.2 });
  hull.add(tube(1, 1, 8), '#5a3a20', { x: -50, y: 24, rz: 1.1, sx: 1.6, sy: 26, sz: 1.6 });
  hull.add(soft(13, 13, 13, 1.6), '#b07c48', { x: 44, y: 12, z: 3, ry: 0.3 }, { mottle: 0.06 }).add(turned([[4.8, 15], [6.4, 19], [6.4, 24], [4.8, 28], [0, 28]], 12), '#96673c', { x: 28, z: -9 });
  hull.add(ring(0.24), '#fff0d2', { x: -20, y: 20, z: 21.5, s: 6.5 }).add(ring(0.24), '#fff0d2', { x: -20, y: 20, z: -21.5, s: 6.5 });
  root.add(hull.mesh({ material: plain }));

  const boom = new THREE.Group();
  boom.position.set(12, 0, 0);
  boom.add(createKit().add(tube(1, 1, 8), '#7a4c28', { x: -33, y: 40, rz: Math.PI / 2, sx: 2, sy: 70, sz: 2 }).mesh({ material: plain }));
  boom.add(sailCloth([-3, 42], [-2, 148], [-66, 44], mainSail));
  root.add(boom);
  const jib = sailCloth([88, 42], [14, 138], [20, 42], (ctx, n) => {
    ctx.fillStyle = '#fff8e6';
    ctx.fillRect(0, 0, n, n);
    ctx.fillStyle = '#ffcf4a';
    ctx.fillRect(0, n * 0.86, n, n);
  });
  root.add(jib);
  const flag = createKit().add(box, '#ffcf4a', { x: -13, y: 0, sx: 26, sy: 11, sz: 1 }).add(box, '#e2483d', { x: -13, y: -7, sx: 26, sy: 4, sz: 1 }).mesh({ material: plain });
  flag.position.set(12, 152, 0);
  root.add(flag);

  const garland = Isles.boatLanterns().mesh({ material: plain, light: Isles.fire });
  garland.visible = false; // until Wren strings it up
  root.add(garland);

  // The Great Lantern hangs over the stern, and grows as Marlow builds on it.
  const lantern = Isles.greatLantern().mesh({ material: plain, light: Isles.lanternGlass });
  lantern.position.set(-54, 0, -17);
  lantern.rotation.y = Math.PI;
  root.add(lantern);
  const cargo = Isles.cargoCrate().mesh({ material: plain });
  cargo.visible = false;
  root.add(cargo);

  function trim(sail, time) {
    boom.rotation.y = 0.25 + sail * 0.55 + Math.sin(time * 1.4) * 0.03;
    flag.rotation.y = 0.5 + Math.sin(time * 5) * 0.25;
  }
  return { root, trim, garland, lantern, cargo, helm: { x: -40, y: 7, z: 4 } };
}

/** What a creature is painted with for the moment a sword bites. */
const struck = new THREE.MeshBasicMaterial({ color: '#fff4e2', side: THREE.DoubleSide });

function createCreatureModel(kind) {
  const root = new THREE.Group();
  const moving = [];
  const eyes = (kit, x, y, z, s) => {
    for (const side of [-1, 1]) kit.add(ball, '#ffffff', { x, y, z: side * z, s }, { shade: 1 }).add(ball, '#241a30', { x: x + s * 0.62, y, z: side * z, s: s * 0.6 }, { shade: 1 });
    return kit;
  };
  if (kind === 'slime') {
    const kit = createKit().add(turned([[0, -1], [19, -1], [22, 3], [20.5, 10], [15.5, 20], [8, 27], [2.5, 33], [0, 34]], 20), '#74c987', {}, { shade: 0.62 }).add(ball, '#d6fbdc', { x: 7.4, y: 21, z: -8.4, sx: 3.4, sy: 4, sz: 3.4 }, { shade: 1 });
    root.add(eyes(kit, 17, 17, 7, 4.2).mesh({ material: plain }));
  } else if (kind === 'crab' || kind === 'king') {
    const kit = createKit().add(ball, kind === 'king' ? '#c8323c' : '#ee6a3c', { y: 14, sx: 17, sy: 10, sz: 22 }, { shade: 0.65 });
    if (kind === 'king') {
      kit.add(tube(1, 1, 12), '#ffcf4a', { x: -2, y: 25, sx: 9, sy: 5, sz: 9 });
      for (let i = 0; i < 6; i++) kit.add(cone(5), '#ffcf4a', { x: -2 + Math.cos(i * 1.047) * 8, y: 30, z: Math.sin(i * 1.047) * 8, sx: 2.6, sy: 8, sz: 2.6 });
    }
    for (const side of [-1, 1]) {
      kit.add(tube(1, 1, 6), '#ee6a3c', { x: 12, y: 24, z: side * 7, sx: 1.6, sy: 10, sz: 1.6 });
      for (const x of [-10, -2, 6]) kit.add(tube(0.6, 1, 6), '#c94f28', { x, y: 7, z: side * 23, rx: side * -0.8, sx: 2.4, sy: 20, sz: 2.4 });
    }
    root.add(eyes(kit, 12, 30, 7, 3.6).mesh({ material: plain }));
    for (const side of [-1, 1]) {
      const claw = createKit().add(ball, '#ff7f4d', { x: 10, sx: 10, sy: 7, sz: 6 }).add(cone(6), '#ff9a6a', { x: 21, z: 3, rz: -Math.PI / 2, sx: 3.4, sy: 12, sz: 3.4 }).add(cone(6), '#ff9a6a', { x: 21, z: -3, rz: -Math.PI / 2, sx: 3.4, sy: 12, sz: 3.4 }).mesh({ material: plain });
      claw.position.set(12, 14, side * 19);
      root.add(claw);
      moving.push(claw);
    }
  } else {
    const kit = createKit().add(lump(1, 0.12, 3), '#3a2a30', { y: 18, s: 15 }, { flat: true, shade: 0.7 });
    for (let i = 0; i < 7; i++) kit.add(cone(5), i % 2 ? '#ff7a1f' : '#ffc23f', { x: Math.cos(i * 0.9) * 8 - 3, y: 34 + (i % 3) * 4, z: Math.sin(i * 0.9) * 8, sx: 5, sy: 20, sz: 5 }, { lit: true });
    kit.add(ring(0.12), '#ff5a1c', { y: 17, rx: 1.4, s: 15 }, { lit: true });
    for (const side of [-1, 1]) kit.add(ball, '#ffe27a', { x: 13, y: 20, z: side * 6, s: 3.6 }, { lit: true });
    root.add(kit.mesh({ material: plain, light: Isles.fire }));
  }
  const whole = kind === 'king' ? 2.1 : 1;
  // Where a blow glints: the slime's brow, a crab's right claw, an ember's heart.
  const tip = { slime: [24, 26, 0], crab: [40, 26, 19], king: [38, 40, 19], ember: [16, 44, 0] }[kind];
  // Little stars that circle a dazed head.
  const stars = new THREE.Group();
  const kitOfStars = createKit();
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU;
    kitOfStars.add(cone(4), '#ffe04a', { x: Math.cos(a) * 17, y: 2.2, z: Math.sin(a) * 17, sx: 3, sy: 5, sz: 3 }, { lit: true }).add(cone(4), '#ffb52e', { x: Math.cos(a) * 17, y: -2.2, z: Math.sin(a) * 17, rx: Math.PI, sx: 3, sy: 5, sz: 3 }, { lit: true });
  }
  stars.add(kitOfStars.mesh({ light: Isles.fire }));
  stars.position.y = { slime: 44, crab: 44, king: 46, ember: 62 }[kind];
  const skins = [];
  root.traverse((o) => o.isMesh && skins.push([o, o.material]));
  root.add(stars);
  let white = false;

  /** `c` is the creature: how it stands says what it is about to do. */
  function pose(c) {
    const { age, state } = c;
    const move = c.move && Isles.MOVES[c.kind][c.move];
    const dazed = state === 'dazed';
    // 0..1 as it gathers itself, then as it throws itself forward.
    const wind = state === 'windup' ? Math.min(1, (1 - c.clock / move.windup) * 1.7) : 0;
    const hit = state === 'strike' ? 1 : state === 'rest' ? Math.max(0, 1 - (move.rest - c.clock) * 4) : 0;
    const hurt = c.hurtFor > 0.17;
    if (hurt !== white) {
      white = hurt;
      for (const [mesh, own] of skins) mesh.material = hurt ? struck : own;
    }
    stars.visible = dazed;
    stars.rotation.y = age * 5;
    const beat = Math.sin(age * 7);
    if (kind === 'slime') {
      // It gathers itself, hops, and lands soft.
      const hop = Math.max(0, beat);
      root.children[0].position.y = hop * 7;
      root.scale.set(1.08 - hop * 0.16, 0.88 + hop * 0.24, 1.08 - hop * 0.16);
    } else if (kind !== 'ember') {
      root.children[0].position.y = Math.abs(Math.sin(age * 9)) * 1.4;
      root.children[0].rotation.x = Math.sin(age * 9) * 0.05;
    }
    if (moving.length > 0) moving.forEach((c, i) => c.rotation.set(0, (i ? -0.3 : 0.3) + beat * 0.25, 0));
    if (moving.length > 0) {
      // A slam: the right claw goes high and comes down. A charge: both claws level, the body low.
      const high = c.move === 'charge' ? 0 : wind * 1.45 - hit * 0.55;
      moving[1].rotation.z = high;
      if (c.move === 'charge') moving.forEach((claw, i) => claw.rotation.set(0, (i ? 0.5 : -0.5) * Math.max(wind, hit), 0));
      moving[1].scale.setScalar(1 + (c.move === 'charge' ? 0 : 0.35 * Math.max(wind, hit)));
    }
    if (kind === 'ember') root.children[0].position.y = 5 + beat * 4;
    const charge = c.move === 'charge';
    // Leaning back before the blow, forward into it; swaying when dazed. A charge trembles as it builds.
    root.rotation.z = charge ? -0.1 * wind - 0.16 * hit : 0.34 * wind - 0.3 * hit;
    root.rotation.x = dazed ? Math.sin(age * 6) * 0.17 : charge && wind > 0 ? Math.sin(age * 60) * 0.05 : 0;
    if (kind !== 'slime') root.scale.setScalar(whole);
    else if (wind > 0) root.scale.set(1 + wind * 0.2, 1 - wind * 0.3, 1 + wind * 0.2);
    if (c.hurtFor > 0.17) root.scale.multiplyScalar(1.1);
  }
  return { root, pose, tip: new THREE.Vector3(...tip) };
}

Object.assign(Isles, { HERO, KEEPER, VILLAGERS, PILGRIM_LOOK, createPerson, createBoatModel, createCreatureModel, struck });
})();
