// The beacons' trials as one sees them: braziers with their signs and fires, the temple's three glowing signs, and the
// sunbeam it sends to Fern Light.
(() => {
const Isles = (globalThis.Isles ??= {});
const THREE = globalThis.THREE;
const { createKit, fire, groupOf, LAMP_HEIGHT, plain, shapes } = Isles;
const { box, cone, lump, tube } = shapes;

const SIGN_COLORS = { sun: '#ffc23f', moon: '#a9dcff', star: '#ff9ad0', flame: '#ff8a3a' };
const BEAM_SECONDS = 14;

const outline = (points) => {
  const s = new THREE.Shape();
  points.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
  return new THREE.ShapeGeometry(s);
};
const signShapes = {
  star: outline(Array.from({ length: 10 }, (_, i) => [Math.sin((i * Math.PI) / 5) * (i % 2 ? 0.44 : 1), Math.cos((i * Math.PI) / 5) * (i % 2 ? 0.44 : 1)])),
  moon: (() => {
    const s = new THREE.Shape();
    s.absarc(0, 0, 1, 0.9, Math.PI * 2 - 0.9, false);
    s.quadraticCurveTo(-0.9, 0, Math.cos(0.9), Math.sin(0.9));
    return new THREE.ShapeGeometry(s, 20);
  })(),
  flame: outline([[0, 1], [0.45, 0.3], [0.62, -0.3], [0.35, -0.85], [-0.35, -0.85], [-0.62, -0.3], [-0.2, 0.1]]),
};

/** Adds a sign, `s` in half height, facing +Z (or -Z when turned) at (x, y, z). */
function addSign(kit, sign, { x = 0, y, z, s, turn = 0 }) {
  const color = SIGN_COLORS[sign];
  if (sign === 'sun') {
    kit.add(tube(1, 1, 20), color, { x, y, z, rx: Math.PI / 2, sx: s * 0.56, sy: 1, sz: s * 0.56 }, { lit: true });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      kit.add(box, color, { x: x + Math.cos(a) * s * 0.84, y: y + Math.sin(a) * s * 0.84, z, rz: a, sx: s * 0.32, sy: s * 0.17, sz: 1 }, { lit: true });
    }
  } else kit.add(signShapes[sign], color, { x, y, z, ry: turn, s }, { lit: true });
  return kit;
}

function brazierModel(sign) {
  const kit = createKit()
    .add(tube(0.92, 1, 8), '#9a8a78', { y: 3, sx: 19, sy: 8, sz: 19 }, { flat: true, shade: 0.7 })
    .add(box, '#6d6058', { y: 19, sx: 25, sy: 28, sz: 17 }, { shade: 0.75 })
    .add(tube(1, 0.6, 10), '#4a4450', { y: 38, sx: 20, sy: 12, sz: 20 }, { shade: 0.6 })
    .add(tube(1, 1, 10), '#d9a441', { y: 43, sx: 21, sy: 3, sz: 21 })
    .add(lump(0, 0.1, 2), '#2e2529', { y: 43, sx: 14, sy: 5, sz: 14 }, { flat: true });
  addSign(kit, sign, { y: 20, z: 9.4, s: 10.5 });
  addSign(kit, sign, { y: 20, z: -9.4, s: 10.5, turn: Math.PI });
  return kit;
}

function createTrialView(scene, world, halo) {
  const flameKit = createKit();
  for (let i = 0; i < 7; i++) flameKit.add(cone(6), ['#ff7a1f', '#ffc23f', '#fff0a0'][i % 3], { x: Math.cos(i * 0.9) * (i ? 8 : 0), y: i ? 55 : 62, z: Math.sin(i * 0.9) * (i ? 8 : 0), sx: 7, sy: i ? 24 : 38, sz: 7 }, { lit: true });
  const flameShape = flameKit.build().glow;
  const glowOf = (color, size) => {
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    glow.scale.setScalar(size);
    return glow;
  };
  const bowls = world.braziers.map((b) => {
    const root = brazierModel(b.sign).mesh({ material: plain, light: fire });
    root.position.set(b.x, world.heightAt(b.x, b.y), b.y);
    const flame = new THREE.Group();
    const tongues = new THREE.Mesh(flameShape, fire);
    const glow = glowOf('#ff9a3c', 130);
    glow.position.y = 58;
    flame.add(tongues, glow);
    root.add(flame);
    scene.add(root);
    return { id: b.id, root, flame, tongues };
  });

  // The temple's three signs, over its door. Each place holds all three; the game's order says which one shows.
  const temple = new THREE.Vector3(4270, world.heightAt(4270, 945), 945);
  const places = [-54, 0, 54].map((x) => {
    const root = new THREE.Group();
    root.position.set(temple.x + x, temple.y + 143, temple.z + 68);
    root.add(createKit().add(tube(1, 1, 24), '#3a2a44', { rx: Math.PI / 2, sx: 23, sy: 5, sz: 23 }).add(tube(1, 1, 24), '#ffd98a', { z: -1, rx: Math.PI / 2, sx: 25.5, sy: 4, sz: 25.5 }).mesh({ material: plain }));
    const signs = Object.fromEntries(['sun', 'moon', 'star'].map((sign) => {
      const mesh = addSign(createKit(), sign, { y: 0, z: 4, s: 18 }).mesh({ light: fire });
      root.add(mesh);
      return [sign, mesh];
    }));
    const glow = glowOf('#ffe9b0', 100);
    glow.material.opacity = 0.35;
    glow.position.z = 9;
    root.add(glow);
    scene.add(root);
    return { root, signs, glow };
  });

  const fern = world.beacons.find((b) => b.id === 'fern');
  const from = new THREE.Vector3(temple.x, temple.y + 192, temple.z + 74);
  const to = new THREE.Vector3(fern.x, world.heightAt(fern.x, fern.y - 20) + LAMP_HEIGHT + 10, fern.y - 20);
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(11, 11, from.distanceTo(to), 12, 1, true).rotateX(Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: '#ffd668', transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false }),
  );
  beam.position.copy(from).lerp(to, 0.5);
  beam.lookAt(to);
  scene.add(beam);

  /** What is further than `small` from the camera, and gives no light, is not drawn. */
  function update(game, camera, small = 1e9) {
    const far = (root) => Math.hypot(root.position.x - camera.position.x, root.position.z - camera.position.z) > small;
    const { trials, time } = game;
    for (const bowl of bowls) {
      const { lit } = trials.braziers.find((b) => b.id === bowl.id);
      bowl.flame.visible = lit;
      bowl.root.visible = lit || !far(bowl.root);
      bowl.tongues.scale.set(1, 1 + Math.sin(time * 11 + bowl.id.length) * 0.12, 1);
      bowl.tongues.rotation.y = time * 1.7;
    }
    const done = groupOf(trials, 'temple').filter((b) => b.lit).length;
    places.forEach((place, i) => {
      for (const [sign, mesh] of Object.entries(place.signs)) mesh.visible = trials.order[i] === sign;
      place.glow.visible = i < done; // what has been answered shines
      place.root.visible = done > 0 || !far(place.root);
    });
    beam.visible = trials.beamAge < BEAM_SECONDS;
    beam.material.opacity = 0.75 * Math.min(1, BEAM_SECONDS - trials.beamAge) * (0.85 + Math.sin(time * 8) * 0.15);
  }
  return { update };
}

Object.assign(Isles, { SIGN_COLORS, createTrialView });
})();
