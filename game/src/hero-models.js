// How the six heroes look and what they carry: the Voyager in a straw hat, the Assassin hooded with two daggers, the Archer in a feathered cap
// with a bow; and the arrows in the air. The bodies and their joints are actors.js.
(() => {
const Isles = (globalThis.Isles ??= {});
const THREE = globalThis.THREE;
const { createKit, plain, shapes, HERO } = Isles;
const { ball, box, cone, facesOf, lump, ring, soft, stem, tube, turned } = shapes;

const LOOKS = {
  voyager: {
    m: HERO,
    f: { ...HERO, woman: true, coat: '#3f94b8', dark: '#2f7492', trim: '#fbeccb', hat: '#f6e3b0', band: '#d8587c', scarf: '#f0b93f', hair: '#a8482a', flower: true, tail: true },
  },
  assassin: {
    m: { coat: '#3b3e50', dark: '#2a2c3a', trim: '#a5323d', scarf: '#c23643', hair: '#2a2028', hood: '#30323f', mask: '#22232e', cape: '#5a1f2a', legs: '#2c2b38', boots: '#3a2c2c', sword: true, daggers: true, lantern: true, belt: true },
    f: { woman: true, coat: '#5b4380', dark: '#412f5e', trim: '#d9b25a', scarf: '#2fb0a4', hair: '#ebe6f5', hood: '#4c3470', mask: '#2fa297', cape: '#2b7f86', legs: '#33284a', boots: '#3a2c40', sword: true, daggers: true, lantern: true, belt: true },
  },
  archer: {
    m: { coat: '#4f8f45', dark: '#dcc79a', trim: '#e3c88c', scarf: '#8a5a34', hair: '#9a5a2c', cap: '#2f6e40', plume: '#e2483d', legs: '#6b5a3f', boots: '#5d3d26', bow: true, lantern: true, belt: true },
    f: { woman: true, coat: '#c9653f', dark: '#f1e2c2', trim: '#f6e2ae', scarf: '#3f8a5a', hair: '#edbd55', circlet: '#6fae4e', plume: '#fbf6ea', tail: true, legs: '#5a4a3a', boots: '#6b4226', bow: true, lantern: true, belt: true },
  },
};

/** What a hero wears on the head, in place of the villagers' woven hat. */
function headwear(kit, look) {
  if (look.woman) {
    // Lashes, and hair that frames the face.
    for (const side of [-1, 1]) {
      kit.add(box, '#33283c', { x: 7, y: 8.3, z: side * 4.5, rx: side * -0.55, ry: side * -0.45, sx: 0.5, sy: 0.5, sz: 1.7 })
        .add(box, '#33283c', { x: 7, y: 7.5, z: side * 4.6, rx: side * -0.2, ry: side * -0.45, sx: 0.5, sy: 0.45, sz: 1.4 })
        .add(stem([[4.6, 12.5, side * 5.6], [6, 7, side * 7.6], [4.6, 0.5, side * 7.4], [5.2, -3.5, side * 6.4]], 2, 0.9, 7, 7), look.hair, {}, { shade: 0.8, mottle: 0.06 });
    }
    kit.add(ball, look.hair, { x: 4.4, y: 12.4, z: 2, sx: 4, sy: 2.6, sz: 5.4 }, { shade: 0.84, mottle: 0.06 });
  }
  if (look.tail) {
    // A long braid down the back.
    for (let i = 0; i < 6; i++) kit.add(ball, look.hair, { x: -8.8 - Math.sin(i * 0.7) * 2.2, y: 5 - i * 3.7, z: i % 2 ? 0.9 : -0.9, sx: 3.5 - i * 0.28, sy: 3, sz: 3.7 - i * 0.28 }, { shade: 0.78, mottle: 0.07 });
    kit.add(ring(0.4), look.scarf, { x: -9.4, y: -14.6, rx: Math.PI / 2, s: 1.9 }).add(cone(8), look.hair, { x: -9, y: -17.6, rx: Math.PI, sx: 2.1, sy: 5, sz: 2.1 });
  }
  if (look.flower) {
    for (let i = 0; i < 5; i++) kit.add(ball, '#ff8fb0', { x: 5 + Math.cos(i * 1.257) * 1.7, y: 14.4 + Math.sin(i * 1.257) * 1.7, z: 7.4, sx: 1.4, sy: 1.4, sz: 0.8 });
    kit.add(ball, '#ffe28a', { x: 5, y: 14.4, z: 8, s: 1 });
  }
  if (look.hood) {
    kit.add(ball, look.hood, { x: -2.4, y: 8, sx: 9.7, sy: 9.9, sz: 9.7 }, { shade: 0.7, mottle: 0.04 })
      .add(cone(12), look.hood, { x: -9.4, y: 13.2, rz: 1.1, sx: 5.4, sy: 10, sz: 5.6 }, { shade: 0.8 })
      .add(ring(0.13), look.trim, { x: 4.1, y: 7.9, ry: Math.PI / 2, sx: 7.4, sy: 7.9, sz: 7.4 })
      .add(turned([[6.2, -7.4], [7.6, -5], [8.35, -2.6], [8.5, -0.9]], 20), look.mask, { y: 7.2, x: 0.1 });
    return true;
  }
  if (look.cap) {
    kit.add(ball, look.cap, { x: -1.4, y: 12.6, sx: 9.3, sy: 6, sz: 9 }, { shade: 0.76, mottle: 0.04 })
      .add(turned([[8.4, 0], [10.4, 1.2], [10, 3.4], [8.6, 2.4]], 20), look.cap, { x: -1, y: 10.2, rz: 0.1 }, { shade: 0.9 })
      .add(cone(10), look.cap, { x: 11.2, y: 11, rz: -Math.PI / 2 - 0.12, sx: 2, sy: 8, sz: 6 }, { shade: 0.9 })
      .add(lump(1, 0.14, 3), look.hair, { x: 5.6, y: 0.6, sx: 2.8, sy: 2.6, sz: 3.4 }, { shade: 0.8 });
  }
  if (look.circlet) for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    kit.add(ball, i % 3 ? look.circlet : '#ffe08a', { x: -1 + Math.cos(a) * 8.9, y: 12 + Math.cos(a) * 0.6, z: Math.sin(a) * 8.7, ry: -a, sx: 1, sy: 1.5, sz: 2.3 });
  }
  if (look.plume) kit.add(stem([[0, 0, 0], [-5, 5, 0.6], [-13, 8, 1.4], [-20, 7, 2]], 2, 0.5, 8, 7), look.plume, { x: 0, y: 12.4, z: 8.4, sz: 0.5 }, { shade: 0.9 });
  return Boolean(look.cap || look.circlet);
}

/** A cape in the wind: hangs from the shoulders, its hem cut in points. */
function cape(color) {
  const corners = [];
  const at = (u, v) => {
    const side = (u - 0.5) * 2;
    const hem = v === 1 ? (Math.abs((u * 4) % 1 - 0.5) - 0.25) * 7 : 0;
    return [-1.4 - v * 5 - (1 - side * side) * 1.8, -v * 23 - hem, side * (7 + v * 3.4)];
  };
  const [across, down] = [8, 5];
  for (let i = 0; i < across; i++) for (let j = 0; j < down; j++) {
    const [a, b, c, d] = [at(i / across, j / down), at((i + 1) / across, j / down), at((i + 1) / across, (j + 1) / down), at(i / across, (j + 1) / down)];
    corners.push(a, b, c, a, c, d);
  }
  return createKit().add(facesOf(corners), color, {}, { shade: 0.6, mottle: 0.03 });
}

/** The quiver on the Archer's back, full of arrows. */
function quiver(torso) {
  const lean = { rx: 0.5, rz: 0.1 };
  torso.add(tube(1, 0.8, 12), '#8a5630', { x: -9, y: 9.6, z: 1, ...lean, sx: 3.8, sy: 18, sz: 3.8 }, { shade: 0.7 })
    .add(tube(1, 1, 12), '#e3c88c', { x: -9.7, y: 16.4, z: 4.7, ...lean, sx: 4.2, sy: 2.2, sz: 4.2 });
  for (const [dx, dz, tint] of [[-1.4, 0, '#e2483d'], [1.2, -1.2, '#fbf6ea'], [0.6, 1.6, '#e2483d'], [-0.6, -1.8, '#ffcf4a']]) {
    torso.add(tube(1, 1, 6), '#d9b27a', { x: -10 + dx, y: 19.4, z: 6.4 + dz, ...lean, sx: 0.4, sy: 7, sz: 0.4 })
      .add(box, tint, { x: -10.2 + dx, y: 21.8, z: 7.7 + dz, ...lean, sx: 0.5, sy: 3.6, sz: 2 })
      .add(box, tint, { x: -10.2 + dx, y: 21.8, z: 7.7 + dz, ...lean, sx: 2, sy: 3.6, sz: 0.5 });
  }
  torso.add(stem([[-6, 16, 7], [2, 17.2, 5.4], [7.6, 10, -1], [5, 3, -6.4]], 1, 1, 9, 5), '#6b4529');
}

/** An arrow along +X, its point at 0. */
const arrowKit = (long = 25) => createKit()
  .add(tube(1, 1, 6), '#e0b878', { x: -long / 2, rz: Math.PI / 2, sx: 0.55, sy: long, sz: 0.55 })
  .add(cone(5), '#eef4fa', { x: -1.5, rz: -Math.PI / 2, sx: 1.5, sy: 5, sz: 1.5 })
  .add(box, '#e2483d', { x: 3.4 - long, sx: 5.4, sy: 3.4, sz: 0.5 })
  .add(box, '#fbf6ea', { x: 3.4 - long, sx: 5.4, sy: 0.5, sz: 3.4 });

/** The Archer's bow, in the left hand while it is in use and on the back otherwise. In the hand up is +X and away from the archer -Y. */
function createBow({ body, left, right }) {
  const TIP = [20, 6.5];
  const wood = () => createKit()
    .add(stem([[-TIP[0], TIP[1], 0], [-17, 1.4, 0], [-9, -2.2, 0], [0, 0, 0], [9, -2.2, 0], [17, 1.4, 0], [TIP[0], TIP[1], 0]], 1.25, 1.25, 24, 7), '#8a4f26', {}, { shade: 0.85 })
    .add(tube(1, 1, 8), '#e3c88c', { rz: Math.PI / 2, sx: 1.8, sy: 6.4, sz: 1.8 })
    .add(ball, '#f0c65c', { x: TIP[0], y: TIP[1], s: 1.3 }).add(ball, '#f0c65c', { x: -TIP[0], y: TIP[1], s: 1.3 });
  const held = new THREE.Group();
  held.add(wood().mesh({ material: plain }));
  held.position.y = -8.6;
  held.scale.setScalar(1.18); // larger than life, to be read from behind
  left.elbow.add(held);
  const cord = createKit().add(tube(1, 1, 5), '#fdf6e0', { y: 0.5, sx: 0.32, sy: 1, sz: 0.32 }, { shade: 1 }).build().body;
  const cords = [-1, 1].map((side) => {
    const half = new THREE.Mesh(cord, plain);
    half.position.set(side * TIP[0], TIP[1], 0);
    held.add(half);
    return { half, side };
  });
  const arrow = arrowKit(27).mesh({ material: plain });
  arrow.rotation.z = -Math.PI / 2;
  held.add(arrow);
  const stowed = new THREE.Group();
  stowed.add(wood().add(tube(1, 1, 5), '#fdf6e0', { y: TIP[1], rz: Math.PI / 2, sx: 0.3, sy: TIP[0] * 2, sz: 0.3 }).mesh({ material: plain }));
  stowed.position.set(-13.4, 9, -1);
  stowed.rotation.set(0.75, Math.PI / 2, Math.PI / 2, 'YXZ');
  body.add(stowed);

  /** `aim` is how far the bow is raised, `draw` how far the string is back, `loosed` runs 0..1 after a shot; `mix` blends. */
  return function pose({ aim, draw, loosed, guard, mix, head }) {
    const up = Math.max(aim, guard);
    held.visible = up > 0.03;
    stowed.visible = !held.visible;
    if (!held.visible) return;
    if (guard > aim) {
      // The bow is thrust out crosswise to turn a blow.
      left.shoulder.rotation.set(0, mix(0, -0.5, guard), mix(0.3, 1.45, guard));
      left.elbow.rotation.z = 0.25;
      right.shoulder.rotation.set(0, mix(0, 0.4, guard), mix(0.3, 1.2, guard));
      right.elbow.rotation.z = 0.6;
    } else {
      // Side on to the target: the bow arm straight, the other elbow drawn back to the cheek.
      const turn = 1.1 * aim;
      body.rotation.set(0, -turn, 0);
      head.rotation.set(0, turn * 0.92, 0);
      left.shoulder.rotation.set(0, turn, mix(left.shoulder.rotation.z, 1.56, aim));
      left.elbow.rotation.z = mix(left.elbow.rotation.z, 0.02, aim);
      const flung = loosed > 0 ? Math.sin(Math.min(1, loosed * 1.6) * Math.PI) : 0;
      const back = Math.max(draw, flung);
      right.shoulder.rotation.set(mix(0, -Math.PI / 2, aim), 0, mix(0.6, mix(1.75, 1.2 - 0.5 * flung, back), aim));
      right.elbow.rotation.z = mix(right.elbow.rotation.z, mix(1.3, 2.4, back), aim);
    }
    const nock = TIP[1] + 12.5 * draw;
    for (const { half, side } of cords) {
      const [dx, dy] = [-side * TIP[0], nock - TIP[1]];
      half.scale.y = Math.hypot(dx, dy);
      half.rotation.z = Math.atan2(-dx, dy);
    }
    arrow.visible = draw > 0.02;
    arrow.position.y = nock - 27;
  };
}

/** The arrows that fly, and those just spent, each with a streak of light behind it while it goes. */
function createArrowsView(scene, world) {
  const MOST = 16;
  const shaft = new THREE.InstancedMesh(arrowKit(30).build().body, Isles.plainMany, MOST);
  shaft.castShadow = false;
  const streak = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).translate(-0.5, 0, 0), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 vAt; void main() { vAt = uv; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec2 vAt; void main() { gl_FragColor = vec4(vec3(1.0, 0.86, 0.5) * pow(vAt.x, 1.8) * (1.0 - abs(vAt.y * 2.0 - 1.0)), 1.0); }',
  }), MOST * 2);
  for (const mesh of [shaft, streak]) {
    mesh.frustumCulled = false;
    mesh.visible = false;
    scene.add(mesh);
  }
  const place = new THREE.Object3D();
  place.rotation.order = 'YXZ';
  const heights = new WeakMap(); // an arrow keeps its line over small bumps
  return function update(arrows, dt) {
    let [n, lines] = [0, 0];
    for (const a of arrows) {
      if (n === MOST) break;
      const foot = world.footingAt(a.x, a.y) + 33;
      const high = heights.has(a) ? heights.get(a) + (foot - heights.get(a)) * (1 - Math.exp(-9 * dt)) : foot;
      heights.set(a, high);
      const down = a.stuck > 0 && !world.isBlocked(a.x, a.y, 4); // spent in the ground, not in a trunk
      place.position.set(a.x, down ? foot - 30 : high, a.y);
      place.rotation.set(0, -a.angle, down ? -0.7 : 0);
      place.scale.set(1, 1, 1);
      place.updateMatrix();
      shaft.setMatrixAt(n++, place.matrix);
      if (a.stuck > 0) continue;
      for (const roll of [0, Math.PI / 2]) {
        place.position.set(a.x - Math.cos(a.angle) * 6, high, a.y - Math.sin(a.angle) * 6);
        place.rotation.set(roll, -a.angle, 0);
        place.scale.set(a.full ? 150 : 80, a.full ? 9 : 4.5, 1);
        place.updateMatrix();
        streak.setMatrixAt(lines++, place.matrix);
      }
    }
    shaft.count = n;
    streak.count = lines;
    shaft.visible = n > 0;
    streak.visible = lines > 0;
    shaft.instanceMatrix.needsUpdate = streak.instanceMatrix.needsUpdate = n > 0;
  };
}

Object.assign(Isles, { HERO_LOOKS: LOOKS, headwear, cape, quiver, createBow, createArrowsView });
})();
