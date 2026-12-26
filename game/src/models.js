// Everything that stands still on the isles, modelled in code: trees, rocks, houses, the temple, lighthouses,
// docks and loot. One unit is one world pixel; a person is about 60 tall. Fronts look along +Z.
(() => {
const Isles = (globalThis.Isles ??= {});
const THREE = globalThis.THREE;
const { createKit, shapes } = Isles;
const TAU = Math.PI * 2;
const { box, ball, dome, tube, cone, ring, lump, roof, soft, swoop, turned, stem, leafCoat, facesOf } = shapes;

// Trees, bushes and stones come `fine` for close by, and rough for far away, where nobody can tell. `fine` is
// RICH for the Ultra tier: more leaves, more points to each skirt, more fronds.
const RICH = 2;
function oak(v, fine = true) {
  const kit = createKit();
  const [deep, mid, bright] = [['#5a9642', '#78ae4f', '#aace66'], ['#4e9052', '#69aa5f', '#98c872'], ['#7ba043', '#99ba52', '#c8d470']][v];
  const [steps, sides] = fine ? [6, 7] : [2, 5];
  const bark = '#7d5636';
  // A broad crown, a tall one, and one the wind has pushed over.
  const shape = [
    {
      trunk: [[0, -6, 0], [2, 22, 1], [-2, 44, 0], [0, 70, 0]], boughs: [[[0, 38, 0], [14, 52, 4], [25, 66, 8]], [[-1, 34, 0], [-14, 50, 5], [-25, 64, 6]]],
      crown: [[0, 80, 0, 33, 1], [27, 71, 8, 24, 0], [-28, 69, 7, 25, 0], [6, 70, -26, 25, 0], [-4, 73, 27, 23, 1], [-14, 98, -6, 23, 2], [15, 101, 5, 22, 2]],
    },
    {
      trunk: [[0, -6, 0], [-3, 26, 0], [3, 54, 2], [0, 84, 0]], boughs: [[[1, 44, 0], [11, 58, -5], [16, 72, -8]]],
      crown: [[0, 72, 0, 27, 0], [15, 84, 9, 21, 0], [-15, 88, -6, 22, 1], [3, 104, 2, 25, 1], [-2, 126, -1, 18, 2], [12, 66, -14, 17, 0]],
    },
    {
      trunk: [[0, -6, 0], [6, 20, 0], [8, 42, 2], [24, 68, 0]], boughs: [[[8, 40, 0], [-4, 54, 5], [-14, 60, 8]], [[13, 52, 0], [32, 62, -6], [46, 68, -8]]],
      crown: [[22, 82, 0, 28, 1], [46, 76, -8, 21, 0], [0, 74, 6, 22, 0], [26, 72, 23, 19, 0], [31, 98, 0, 20, 2], [-18, 68, 8, 14, 1]],
    },
  ][v];
  kit.add(stem(shape.trunk, 9.5, 4, steps, sides), bark, {}, { shade: 0.62, mottle: 0.1 });
  if (fine) for (const bough of shape.boughs) kit.add(stem(bough, 4, 1.8, 4, 5), bark, {}, { shade: 0.8 });
  const middle = [shape.crown[0][0], 70, 0];
  shape.crown.forEach(([x, y, z, r, c], i) => {
    const at = { x, y, z, ry: i, sx: r * 1.04, sy: r * 0.84, sz: r };
    kit.add(lump(fine ? 3 : 1, 0.13, i * 1.7 + v), [deep, mid, bright][c], at, { shade: 0.7, mottle: 0.03, puff: middle });
    if (fine === RICH) {
      kit.add(leafCoat(150, 0.17, i % 3), [mid, bright, bright][c], at, { shade: 0.74, mottle: 0.14, puff: middle });
      kit.add(leafCoat(70, 0.2, (i % 3) + 5), [deep, mid, bright][c], { ...at, ry: i + 1.3, sx: r * 0.99, sy: r * 0.8, sz: r * 0.95 }, { shade: 0.7, mottle: 0.16, puff: middle });
    } else if (fine) kit.add(leafCoat(44, 0.24, i % 3), [mid, bright, bright][c], at, { shade: 0.74, mottle: 0.12, puff: middle });
  });
  return kit;
}

/** One skirt of a fir: an umbrella of drooping, uneven points. */
function skirt(seed, points, under) {
  const corners = [];
  const at = (i, r, y) => {
    const a = (i / (points * 2)) * TAU;
    return [Math.cos(a) * r, y, Math.sin(a) * r];
  };
  const rim = (i) => {
    const k = i % (points * 2);
    const out = k % 2 ? 0.8 : 1 + 0.1 * Math.sin(k * 2.3 + seed * 1.9);
    return at(k, out, k % 2 ? -0.32 : -0.5 - 0.07 * Math.sin(k * 1.7 + seed));
  };
  const waist = (i) => at(i % (points * 2), 0.47, 0.06);
  for (let i = 0; i < points * 2; i += 2) {
    corners.push([0, 0.55, 0], waist(i + 2), waist(i), waist(i), waist(i + 2), rim(i + 1), waist(i), rim(i + 1), rim(i), waist(i + 2), rim(i + 2), rim(i + 1));
    if (under) corners.push([0, -0.2, 0], rim(i), rim(i + 1), [0, -0.2, 0], rim(i + 1), rim(i + 2));
  }
  return facesOf(corners);
}
function pine(v, fine = true) {
  const kit = createKit();
  const [deep, bright] = [['#2f6f52', '#5c9f68'], ['#2c6a4c', '#4f9560'], ['#3a7350', '#79a862']][v];
  kit.add(stem([[0, -6, 0], [1, 30, 0], [0, 60, 0]], 7, 4, fine ? 3 : 1, 6), '#75503a', {}, { shade: 0.6 });
  // A full one, a slender one, and a squat old one with a crooked top.
  const tiers = [
    [[38, 40, 38], [32, 62, 38], [26, 84, 36], [19, 105, 34], [11, 126, 32]],
    [[27, 38, 34], [25, 58, 36], [21, 79, 36], [17, 100, 36], [12, 122, 36], [7, 145, 32]],
    [[43, 36, 40, 0, 2], [36, 60, 40, 3, -2], [26, 82, 38, 6, 0], [15, 104, 38, 11, 3]],
  ][v];
  const lush = fine === RICH;
  tiers.forEach(([r, y, h, x = 0, z = 0], i) => {
    const k = i / (tiers.length - 1);
    // Between two skirts, a smaller, darker one fills the gap.
    if (lush) kit.add(skirt(i * 3 + v + 7, 11, true), deep, { x, y: y - 7, z, ry: i * 0.9 + 0.4, sx: r * 0.86, sy: h * 0.9, sz: r * 0.86 }, { shade: 0.62, mottle: 0.1 });
    const tint = `#${new THREE.Color(deep).lerp(new THREE.Color(bright), k).getHexString()}`;
    kit.add(skirt(i * 2 + v, lush ? 13 : fine ? 8 : 5, Boolean(fine)), tint, { x, y, z, ry: i * 0.9, rx: Math.sin(i * 2.1 + v) * 0.05, rz: Math.cos(i * 1.7) * 0.05, sx: r, sy: h, sz: r }, { shade: 0.6, mottle: 0.07 });
  });
  return kit;
}
function palm(v, fine = true) {
  const kit = createKit();
  // The trunk leaves the ground at a slant and straightens towards the light.
  const [lean, tall] = [[16, 104], [44, 98], [30, 122]][v];
  const [x, y] = [lean, tall];
  const path = [[0, -6, 0], [lean * 0.42, tall * 0.33, 0], [lean * 0.82, tall * 0.7, 0], [lean, tall, 0]];
  kit.add(stem(path, 8, 4.4, fine ? 9 : 3, fine ? 8 : 5), '#a3805a', {}, { shade: 0.72, mottle: 0.12 });
  if (fine) {
    const curve = new THREE.CatmullRomCurve3(path.map((p) => new THREE.Vector3(...p)));
    for (let i = 1; i < 9; i++) {
      const p = curve.getPointAt(i / 9.5);
      kit.add(tube(1, 0.86, 8), '#86633f', { x: p.x, y: p.y, rz: -lean * 0.006, sx: 7.4 - i * 0.28, sy: 3, sz: 7.4 - i * 0.28 }, { shade: 0.9 });
    }
    for (const a of [0.4, 2.5, 4.4]) kit.add(ball, '#7b4a26', { x: x + Math.cos(a) * 6, y: y - 4, z: Math.sin(a) * 6, s: 5 });
  }
  // A frond: a folded leaf that arches out, droops, and narrows to a point.
  const steps = fine === RICH ? 11 : fine ? 7 : 3;
  const frond = (droop) => {
    const corners = [];
    const at = (t, side) => {
      const w = side * 10.5 * Math.sin(Math.PI * Math.min(1, t ** 0.7 * 0.94 + 0.06));
      return [t * 56, 24 * t - droop * t * t - Math.abs(w) * 0.45, w];
    };
    for (let i = 0; i < steps; i++) {
      for (const side of [-1, 1]) {
        const [a, b, c, d] = [at(i / steps, 0), at((i + 1) / steps, 0), at((i + 1) / steps, side), at(i / steps, side)];
        corners.push(a, b, c, a, c, d);
      }
    }
    return facesOf(corners);
  };
  const leaves = [frond(38), frond(56), frond(74)];
  const count = fine === RICH ? 17 : fine ? 11 : 8;
  for (let i = 0; i < count; i++) kit.add(leaves[i % 3], ['#8fb84e', '#6ba046', '#4d8a45'][i % 3], { x, y, ry: (i / count) * TAU + v, s: 0.88 + ((i * 5) % 4) * 0.09 }, { shade: 0.66, mottle: 0.06 });
  return kit;
}
function bush(v, fine = true) {
  const kit = createKit();
  const tint = ['#5f9a48', '#7aa94c', '#528f52'][v];
  const lumps = [[[0, 0, 19], [16, 5, 13], [-15, 6, 15], [2, -13, 13]], [[0, 0, 15], [13, -7, 16], [-11, 8, 12]], [[-6, 0, 17], [12, 9, 12], [22, -3, 9], [-18, -8, 10]]][v];
  for (const [x, z, r] of lumps) {
    const at = { x, y: r * 0.55, z, sx: r * 1.08, sy: r * 0.82, sz: r };
    kit.add(lump(fine ? 2 : 1, 0.14, r + v), tint, at, { shade: 0.55, mottle: 0.03, puff: [0, 0, 0] });
    if (fine) kit.add(fine === RICH ? leafCoat(90, 0.24, r % 3) : leafCoat(26, 0.36, r % 3), tint, at, { shade: 0.75, mottle: 0.14, puff: [0, 0, 0] });
  }
  if (!fine) return kit;
  const bloom = ['#f7a8c0', '#ffdc78', '#fff6ea'][v];
  for (let i = 0; i < 9; i++) {
    const [x, z, r] = lumps[i % lumps.length];
    const a = i * 2.4;
    kit.add(lump(0, 0, 1), bloom, { x: x + Math.cos(a) * r * 0.6, y: r * (1.12 + (i % 3) * 0.05), z: z + Math.sin(a) * r * 0.6, s: 2.3 }, { shade: 1 });
  }
  return kit;
}
function rock(v, fine = true) {
  const kit = createKit();
  const look = { shade: 0.58, mottle: 0.09, cap: '#c3bfa8' };
  const d = fine ? 3 : 1;
  // A boulder, a cracked standing stone, and a low heap.
  const stones = [
    [[0, 8, 0, 23, 18, 19, 0.2], [20, 4, 10, 10, 8, 9, 1], [-17, 3, 13, 7, 5, 6, 2]],
    [[-4, 14, 0, 14, 26, 13, 0.6], [12, 8, 5, 12, 15, 11, 1.5], [-15, 3, 11, 8, 6, 7, 2]],
    [[0, 5, 0, 19, 11, 16, 0], [18, 5, -8, 13, 10, 11, 1], [-17, 4, 7, 13, 8, 12, 2.2], [6, 3, 17, 8, 5, 7, 1]],
  ][v];
  stones.forEach(([x, y, z, sx, sy, sz, ry], i) => kit.add(lump(i ? Math.min(d, 2) : d, 0.2, v * 2 + i * 1.3 + 2), i % 2 ? '#94897f' : '#a69c90', { x, y, z, ry, rz: 0.12 * Math.sin(i * 3 + v), sx, sy, sz }, look));
  return kit;
}
function basalt(v, fine = true) {
  const kit = createKit();
  for (let i = 0; i < (fine ? 11 : 8); i++) {
    const a = i * 2.4 + v;
    const r = Math.sqrt(i) * 8.6;
    const thick = 10 - (i % 4) * 1.3;
    const h = [84, 62, 104][v] - i * 6.5 + ((i * 7 + v * 5) % 5) * 8;
    // The columns fan out a little, as cooled lava does.
    const [fan, side] = [(r / 26) * 0.13, { x: Math.cos(a), z: Math.sin(a) }];
    const at = { x: side.x * (r + fan * h * 0.5), y: h / 2 - 5, z: side.z * (r + fan * h * 0.5), rx: side.z * fan, rz: -side.x * fan };
    kit.add(tube(0.9, 1.08, 6), i % 3 ? '#574a52' : '#67575d', { ...at, sx: thick, sy: h, sz: thick }, { flat: true, shade: 0.5, mottle: 0.08 });
    kit.add(tube(0.7, 0.92, 6), '#8d7a7c', { ...at, x: side.x * (r + fan * h), y: h - 4.4, z: side.z * (r + fan * h), sx: thick, sy: 2.6, sz: thick }, { flat: true, shade: 0.9 });
  }
  return kit;
}
function deadtree(v, fine = true) {
  const kit = createKit();
  const limb = (points, from, to) => kit.add(stem(points, from, to, fine ? 6 : 2, fine ? 6 : 4), '#5b444a', {}, { shade: 0.62, mottle: 0.1 });
  const w = [6, -9, 16][v];
  limb([[0, -6, 0], [w * 0.4, 18, 2], [-w * 0.3, 40, 0], [w, 66, -3]], 9, 3.4);
  limb([[-w * 0.2, 36, 0], [-15, 52, 6], [-20, 70, 8], [-33, 86, 6]], 4.4, 0.9);
  limb([[w * 0.2, 46, 0], [19, 58, -7], [25, 76, -10], [40, 84, -16]], 4, 0.8);
  limb([[w, 62, -3], [w + 5, 80, 5], [w - 3, 97, 8], [w + 4, 112, 13]], 3.4, 0.7);
  if (!fine) return kit;
  limb([[25, 74, -10], [23, 88, -4], [30, 99, 0]], 1.9, 0.5);
  limb([[-20, 69, 8], [-13, 82, 13], [-16, 94, 17]], 1.9, 0.5);
  if (v !== 1) limb([[0, 28, 0], [10, 36, 13], [11, 50, 22]], 3, 0.7);
  return kit;
}
function cactus(v, fine = true) {
  const kit = createKit();
  const [green, sides] = ['#679d5c', fine ? 9 : 6];
  const arm = (points, r) => {
    kit.add(stem(points, r, r * 0.92, fine ? 7 : 3, sides), green, {}, { shade: 0.7, mottle: 0.09 });
    kit.add(lump(1, 0, 1), green, { x: points.at(-1)[0], y: points.at(-1)[1], z: points.at(-1)[2], s: r * 0.94 }, { shade: 0.95 });
  };
  arm([[0, -4, 0], [1, 30, 0], [v - 1, 60 + v * 8, 0]], 10.5);
  arm([[4, 30, 0], [17, 31, 0], [22, 40, 1], [23, 58, 2]], 5.4);
  if (v > 0) arm([[-4, 22, 0], [-17, 24, 1], [-21, 32, 2], [-22, 46 + v * 5, 3]], 4.8);
  for (const [x, y] of [[v - 1, 70 + v * 8], [23, 64]]) kit.add(ball, '#f58fae', { x, y, sx: 5, sy: 3.6, sz: 5 });
  return kit;
}
function ruin(v) {
  const kit = createKit();
  const h = 34 + v * 24;
  const worn = { shade: 0.72, mottle: 0.07 };
  kit.add(soft(36, 12, 36, 3), '#d3b78c', { y: 3, ry: 0.1 }, worn);
  kit.add(tube(0.88, 1, 12), '#e6cda0', { y: 8 + h / 2, rz: 0.03 * (v + 1), sx: 12, sy: h, sz: 12 }, worn);
  if (v === 2) kit.add(soft(34, 9, 32, 2.5), '#e3c995', { x: -2, y: h + 11, rz: 0.08 }, worn);
  else kit.add(lump(1, 0.25, v), '#dcc293', { y: 8 + h, sx: 10, sy: 4, sz: 10 }, worn);
  kit.add(tube(0.94, 1, 12), '#d6bb8b', { x: 26, y: 7, z: 16, rx: Math.PI / 2, ry: 0.7, sx: 10, sy: 24, sz: 10 }, worn);
  kit.add(lump(2, 0.2, v), '#cdb287', { x: -22, y: 2, z: 17, sx: 9, sy: 6, sz: 7 }, worn);
  return kit;
}
function reef(v, fine = true) {
  const kit = createKit();
  for (const [x, z, r, h] of [[0, 0, 22, 44 - v * 6], [22, 10, 14, 22 + v * 5], [-18, 12, 15, 26], [4, -20, 13, 18]]) kit.add(lump(fine ? 3 : 1, 0.2, r + v), '#7d7a80', { x, y: h * 0.2, z, ry: r, sx: r, sy: h * 0.8, sz: r }, { shade: 0.42, mottle: 0.09, cap: '#aaa49c' });
  return kit;
}

const ROOF = { half: 58, eave: 53, foot: 57, high: 62 };
/** A point of a house's roof: `t` from eave to ridge, `u` along the ridge -1..1. The slope sweeps out, the ridge sags. */
const roofAt = (t, u, side) => [u * (ROOF.half + (1 - t) * 2), ROOF.foot + ROOF.high * t ** 1.28 - 6 * (1 - u * u) * t + 3.5 * u ** 4, side * (ROOF.eave * (1 - t) + 0.5)];

/** One row of rounded tiles on one slope of the roof. */
function tileRow(row, rows, side) {
  const corners = [];
  const n = 13;
  const [t0, t1] = [row / rows, Math.min(1, (row + 1.15) / rows)];
  const at = (t, i, lift) => {
    const [x, y, z] = roofAt(Math.max(0, t), Math.max(-1, Math.min(1, ((i + (row % 2) * 0.5) / n) * 2 - 1)), side);
    return [x, y + lift, z + side * lift * 0.5];
  };
  for (let i = -(row % 2); i < n; i++) {
    const [low, high] = [at(t0 - 0.045, i + 0.5, 3.4), [at(t1, i, 0.4), at(t1, i + 1, 0.4)]];
    const [l, r] = [at(t0 + 0.012, i + 0.06, 3), at(t0 + 0.012, i + 0.94, 3)];
    const [lu, ru] = [at(t0 + 0.02, i + 0.06, -0.6), at(t0 + 0.02, i + 0.94, -0.6)];
    corners.push(l, low, r, l, r, high[1], l, high[1], high[0], l, lu, low, low, ru, r);
  }
  return facesOf(corners);
}

/** The boards under the tiles, so that no light falls through between them. */
function underRoof(side) {
  const corners = [];
  const at = (i, j) => roofAt(j / 7, (i / 5 - 1) * 0.985, side);
  for (let i = 0; i < 10; i++) for (let j = 0; j < 7; j++) corners.push(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j), at(i + 1, j + 1), at(i, j + 1));
  return facesOf(corners);
}

function house(hue) {
  const kit = createKit();
  const [tiles, dark] = [['#d4694e', '#b04b3b'], ['#5b8bbd', '#41709f'], ['#dfa04c', '#c07f38'], ['#9270b4', '#735594']][hue];
  const beam = '#83593a';
  const wall = { shade: 0.84, mottle: 0.025 };
  kit.add(soft(106, 22, 78, 6), '#a59686', { y: -1 }, { shade: 0.66, mottle: 0.09 });
  for (let i = 0; i < 12; i++) {
    const front = i % 2 ? 1 : -1;
    kit.add(lump(1, 0.16, i), i % 3 ? '#b3a594' : '#94867a', { x: -47 + i * 8.5, y: 3 + (i % 3) * 2, z: front * 38, sx: 7, sy: 5, sz: 4 }, { shade: 0.7, mottle: 0.06 });
  }
  kit.add(soft(98, 68, 70, 7), '#f6e6c8', { y: 37 }, wall);
  // The gables fill what is under the sweep of the roof.
  const gable = new THREE.Shape([[-35, 0], [35, 0]].concat([0.36, 0.5, 0.65, 0.8, 0.92].map((t) => [ROOF.eave * (1 - t), roofAt(t, 0.8, 1)[1] - 69]), [0.92, 0.8, 0.65, 0.5, 0.36].map((t) => [-ROOF.eave * (1 - t), roofAt(t, 0.8, 1)[1] - 69])).map(([x, y]) => new THREE.Vector2(x, y)));
  for (const x of [-48, 44]) kit.add(new THREE.ExtrudeGeometry(gable, { depth: 4, bevelEnabled: false }), '#efdcb8', { x, y: 65.5, ry: Math.PI / 2 }, { flat: true, shade: 0.9, mottle: 0.02 });
  for (const x of [-47, 47]) for (const z of [-33.5, 33.5]) kit.add(stem([[x, 4, z], [x * 1.012, 36, z], [x, 68, z]], 4.2, 3.6, 3, 7), beam, {}, { mottle: 0.08 });
  for (const z of [-35.6, 35.6]) kit.add(soft(100, 5.4, 3.4, 1.5), beam, { y: 64, z }, { mottle: 0.06 });
  for (const x of [-49.4, 49.4]) {
    kit.add(soft(3.4, 5.4, 72, 1.5), beam, { x, y: 66 }, { mottle: 0.06 });
    kit.add(soft(3.4, 38, 5, 1.5), beam, { x, y: 85 }, { mottle: 0.06 });
  }
  const rows = 7;
  for (const side of [-1, 1]) {
    kit.add(underRoof(side), dark, {}, { shade: 0.7 });
    for (let row = 0; row < rows; row++) {
      const tint = `#${new THREE.Color(dark).lerp(new THREE.Color(tiles), 0.25 + 0.5 * (row / rows) + (row % 2) * 0.25).getHexString()}`;
      kit.add(tileRow(row, rows, side), tint, {}, { shade: 0.9, mottle: 0.085 });
    }
  }
  kit.add(stem([-1.03, -0.6, 0, 0.6, 1.03].map((u) => [roofAt(1, u, 1)[0], roofAt(1, u, 1)[1] + 1, 0]), 4.6, 4.6, 8, 8), dark, {}, { mottle: 0.06 });
  kit.add(soft(16, 46, 15, 3), '#b08a76', { x: 28, y: 108, z: -17, rz: 0.03 }, { shade: 0.78, mottle: 0.1 });
  kit.add(soft(20, 7, 19, 2.5), '#8b6757', { x: 27.3, y: 131, z: -17, rz: 0.03 }, { mottle: 0.08 });
  // A round-headed door under a small lintel, with a worn step.
  kit.add(box, '#6a4529', { x: 2, y: 27, z: 35.4, sx: 28, sy: 40, sz: 3 });
  kit.add(tube(1, 1, 18), '#6a4529', { x: 2, y: 46, z: 35.4, rx: Math.PI / 2, sx: 14, sy: 3, sz: 14 });
  kit.add(box, '#a3724a', { x: 2, y: 27, z: 36.6, sx: 22, sy: 38, sz: 3 }, { shade: 0.75 });
  kit.add(tube(1, 1, 18), '#a3724a', { x: 2, y: 46, z: 36.6, rx: Math.PI / 2, sx: 11, sy: 3, sz: 11 });
  for (const x of [-3.4, 1.9, 7.2]) kit.add(box, '#7f5636', { x, y: 32, z: 38.2, sx: 0.9, sy: 44, sz: 0.6 });
  kit.add(ball, '#ffd66b', { x: 9, y: 32, z: 39.4, s: 1.8 });
  kit.add(soft(36, 10, 17, 3), '#b8ab9b', { x: 2, y: 4, z: 44 }, { mottle: 0.07 });
  const windows = [[-30, 35.6, 0], [33, 35.6, 0], [-26, -35.6, 0], [26, -35.6, 0], [49.4, 0, 1], [-49.4, 0, 1]];
  for (const [x, z, side] of windows) {
    const turn = side ? Math.PI / 2 : 0;
    kit.add(soft(26, 24, 3, 1.4), beam, { x, y: 40, z, ry: turn });
    kit.add(tube(1, 1, 16), beam, { x, y: 51, z, rx: Math.PI / 2, ry: turn, sx: 13, sy: 3, sz: 8 });
    kit.add(box, '#ffdf90', { x, y: 41, z, ry: turn, sx: 20, sy: 19, sz: 4 }, { lit: true });
    kit.add(tube(1, 1, 16), '#ffe6a4', { x, y: 50.4, z, rx: Math.PI / 2, ry: turn, sx: 10, sy: 4, sz: 5.4 }, { lit: true });
    kit.add(box, beam, { x, y: 43, z, ry: turn, sx: 1.8, sy: 25, sz: 5 });
    kit.add(box, beam, { x, y: 42, z, ry: turn, sx: 20, sy: 1.8, sz: 5 });
    if (side || z < 0) continue;
    kit.add(soft(27, 7, 9, 2), '#8f6240', { x, y: 27, z: z + 4 });
    for (let i = -2; i <= 2; i++) kit.add(lump(1, 0.1, 1), i % 2 ? '#f59ab4' : '#ffdc6e', { x: x + i * 5, y: 32, z: z + 5, s: 3.6 });
    kit.add(lump(1, 0.12, 4), '#6f9f4c', { x, y: 29.6, z: z + 5, sx: 13, sy: 3, sz: 4.4 });
  }
  return kit;
}

function temple() {
  const kit = createKit();
  const [stone, light, dark] = ['#ecd09a', '#fbe8bd', '#c99f60'];
  [[300, 152, 12], [276, 132, 12], [252, 114, 12]].forEach(([w, d, h], i) => kit.add(soft(w, h + 6, d, 4), i % 2 ? light : stone, { y: i * 11 - 2 }, { mottle: 0.04 }));
  kit.add(box, '#c79c62', { y: 88, z: -8, sx: 170, sy: 118, sz: 66 }, { shade: 0.7 });
  kit.add(box, '#3f2a22', { y: 74, z: 25, sx: 46, sy: 86, sz: 4 });
  kit.add(box, '#ffbe4d', { y: 64, z: 26, sx: 30, sy: 62, sz: 4 }, { lit: true });
  for (const x of [-106, -64, -28, 28, 64, 106]) {
    for (const z of [-42, 42]) {
      kit.add(tube(0.86, 1, 12), light, { x, y: 86, z, sx: 10.5, sy: 112, sz: 10.5 }, { flat: true, shade: 0.76, mottle: 0.03 });
      kit.add(soft(27, 9, 27, 3), stone, { x, y: 34, z });
      kit.add(soft(28, 9, 28, 3), light, { x, y: 142, z });
    }
  }
  kit.add(soft(254, 16, 118, 3), stone, { y: 153 }, { mottle: 0.04 });
  kit.add(soft(268, 7, 130, 2.5), light, { y: 163 });
  kit.add(roof, dark, { y: 166, sx: 268, sy: 62, sz: 130 }, { flat: true, shade: 0.8 });
  // The front gable stands proud above the steps and carries the sun.
  kit.add(roof, light, { y: 166, z: 40, ry: Math.PI / 2, sx: 56, sy: 74, sz: 200 }, { flat: true, shade: 0.85 });
  kit.add(tube(1, 1, 24), '#ffc23f', { y: 192, z: 70, rx: Math.PI / 2, sx: 17, sy: 5, sz: 17 }, { lit: true });
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    kit.add(box, '#f09a2c', { x: Math.cos(a) * 24, y: 192 + Math.sin(a) * 24, z: 70, rz: a, sx: 9, sy: 3, sz: 3 }, { lit: true });
  }
  return kit;
}

const TOWER = { green: ['#d95a48', '#fff3de'], sand: ['#3d9ca3', '#fff3de'], volcano: ['#8d5fb5', '#f6eaf4'] };
/** A lighthouse. Its lamp burns at Isles.LAMP_HEIGHT; the lamp itself is the scene's, since it can be dark. */
function lighthouse(island) {
  const kit = createKit();
  const [stripe, pale] = TOWER[island];
  const iron = '#454b55';
  kit.add(tube(0.94, 1, 24), '#9a9087', { y: 4, sx: 50, sy: 22, sz: 50 }, { shade: 0.7, mottle: 0.08 });
  kit.add(tube(0.96, 1, 24), '#c9bfb0', { y: 20, sx: 42, sy: 12, sz: 42 }, { mottle: 0.05 });
  const wide = (y) => 20 + 6 * (1 - (y - 24) / 186) + 8 * (1 - (y - 24) / 186) ** 4; // it flares towards the foot
  for (let i = 0; i < 6; i++) {
    const [y0, y1] = [24 + i * 31, 24 + (i + 1) * 31];
    const steps = [0, 0.33, 0.67, 1].map((k) => y0 + (y1 - y0) * k);
    kit.add(turned(steps.map((y) => [wide(y), y]), 24), i % 2 ? pale : stripe, {}, { shade: 0.93, mottle: 0.02 });
  }
  for (let i = 0; i < 9; i++) {
    const a = 0.9 + i * 0.56; // round the back and sides, clear of the door
    kit.add(lump(2, 0.2, i), i % 2 ? '#a0968b' : '#8b8179', { x: Math.sin(a) * 51, y: 2, z: Math.cos(a) * 51, ry: i, sx: 10 + (i % 3) * 3, sy: 7 + (i % 4) * 2, sz: 9 }, { shade: 0.6, mottle: 0.08, cap: '#b9b3a2' });
  }
  kit.add(soft(24, 42, 12, 3), '#75523a', { y: 44, z: 25.7, rx: -0.14 });
  kit.add(soft(17, 35, 8, 2), '#4f3524', { y: 42, z: 28.9, rx: -0.14 });
  kit.add(ball, '#ffd66b', { x: 5, y: 42, z: 33.4, s: 1.6 });
  kit.add(soft(32, 13, 20, 3), '#b8ab9b', { y: 6, z: 50 }, { mottle: 0.06 }).add(soft(30, 22, 16, 3), '#b8ab9b', { y: 14, z: 42 }, { mottle: 0.06 });
  for (const [y, a] of [[104, 0], [150, 0.5], [104, Math.PI], [150, Math.PI + 0.6]]) {
    const r = wide(y);
    kit.add(box, iron, { x: Math.sin(a) * r, y, z: Math.cos(a) * r, ry: a, sx: 13, sy: 20, sz: 4 });
    kit.add(box, '#ffe08a', { x: Math.sin(a) * r, y, z: Math.cos(a) * r, ry: a, sx: 9, sy: 16, sz: 5 }, { lit: true });
  }
  kit.add(tube(1, 0.72, 24), iron, { y: 208, sx: 34, sy: 9, sz: 34 });
  for (const y of [220, 227]) kit.add(ring(0.035), iron, { y, rx: Math.PI / 2, s: 32 });
  for (let i = 0; i < 12; i++) kit.add(tube(1, 1, 5), iron, { x: Math.cos((i / 12) * TAU) * 32, y: 219, z: Math.sin((i / 12) * TAU) * 32, sx: 1.3, sy: 18, sz: 1.3 });
  kit.add(tube(1, 1, 16), iron, { y: 215, sx: 19, sy: 8, sz: 19 });
  for (let i = 0; i < 8; i++) kit.add(box, iron, { x: Math.cos((i / 8) * TAU) * 17.5, y: 234, z: Math.sin((i / 8) * TAU) * 17.5, sx: 2.2, sy: 34, sz: 2.2 });
  kit.add(tube(1, 1, 18), iron, { y: 251, sx: 24, sy: 5, sz: 24 });
  kit.add(dome, stripe, { y: 253, sx: 23, sy: 21, sz: 23 }, { shade: 0.75 });
  kit.add(tube(1, 1, 6), iron, { y: 282, sx: 1.6, sy: 20, sz: 1.6 });
  kit.add(ball, '#ffcf4a', { y: 292, s: 3.4 });
  return kit;
}

/** A striped stall with the merchant's goods on it. */
function market() {
  const kit = createKit();
  kit.add(soft(88, 30, 26, 3), '#a5754a', { y: 13 }, { shade: 0.7, mottle: 0.07 });
  kit.add(soft(94, 5, 32, 2), '#cc9860', { y: 29 }, { mottle: 0.05 });
  for (const x of [-42, 42]) for (const z of [-24, 20]) kit.add(tube(1, 1, 6), '#7a4f2c', { x, y: 42, z, sx: 2.4, sy: 84, sz: 2.4 });
  for (let i = 0; i < 8; i++) {
    const at = { x: -45 + i * 12.9, sx: 12.9 };
    const tint = i % 2 ? '#fff4dc' : '#e2483d';
    kit.add(box, tint, { ...at, y: 82, z: 0, rx: 0.32, sy: 2.6, sz: 62 }, { shade: 0.95 });
    kit.add(box, tint, { ...at, y: 71, z: 30, sy: 5, sz: 2 }).add(tube(1, 1, 14), tint, { x: at.x, y: 69, z: 30, rx: Math.PI / 2, sx: 6.45, sy: 2, sz: 7 });
  }
  [['#ffb52e', -32], ['#ffb52e', -22], ['#8fd45c', -6], ['#e85a4a', 5], ['#e6a552', 20], ['#e6a552', 32]].forEach(([c, x], i) => {
    if (i < 2) kit.add(tube(0.6, 1, 10), c, { x, y: 38, sx: 4.5, sy: 14, sz: 4.5 });
    else kit.add(ball, c, { x, y: 35, z: 2, sx: i > 3 ? 7 : 5, sy: 4.4, sz: 5 });
  });
  kit.add(soft(22, 22, 22, 2.5), '#b07c48', { x: 60, y: 10, z: 6, ry: 0.3 }, { mottle: 0.07 });
  kit.add(turned([[9.5, 0], [12, 7], [13, 14], [12, 21], [9.5, 28], [0, 28]], 14), '#96673c', { x: -62 }, { shade: 0.75 });
  for (const y of [6, 21]) kit.add(tube(1, 1, 14), '#5e5148', { x: -62, y, sx: 12.6, sy: 2, sz: 12.6 });
  return kit;
}
function well() {
  const kit = createKit();
  kit.add(tube(1, 1.08, 16), '#a89d90', { y: 9, sx: 21, sy: 24, sz: 21 }, { shade: 0.65 });
  for (let i = 0; i < 24; i++) kit.add(lump(1, 0.12, i % 5), i % 3 ? '#b9ae9f' : '#9b9084', { x: Math.cos((i / 12) * TAU + (i > 11 ? 0.26 : 0)) * 21, y: i > 11 ? 18 : 7, z: Math.sin((i / 12) * TAU + (i > 11 ? 0.26 : 0)) * 21, ry: -(i / 12) * TAU, sx: 4.4, sy: 6, sz: 6.2 }, { shade: 0.75, mottle: 0.06 });
  kit.add(tube(1, 1, 14), '#2f7f9c', { y: 23.4, sx: 17, sy: 1, sz: 17 });
  for (const x of [-20, 20]) kit.add(stem([[x, 12, 0], [x * 1.05, 38, 0], [x * 0.95, 66, 0]], 2.8, 2.2, 3, 7), '#83593a');
  kit.add(tube(1, 1, 8), '#94623a', { y: 52, rz: Math.PI / 2, sx: 3, sy: 40, sz: 3 });
  kit.add(tube(1, 0.8, 8), '#8d5c30', { y: 38, sx: 6, sy: 10, sz: 6 });
  kit.add(swoop(12), '#5b8bbd', { y: 61, sx: 35, sy: 32, sz: 31 }, { shade: 0.72, mottle: 0.06 });
  return kit;
}
function lampPost() {
  const kit = createKit();
  const iron = '#454854';
  kit.add(turned([[7, -2], [6.6, 2], [4, 5], [2.8, 11], [2.3, 30], [2, 62], [3.4, 65], [6.4, 67], [6.8, 69], [0, 69]], 10), iron);
  kit.add(turned([[4.6, 69], [6.4, 74], [6.2, 80], [4.8, 84]], 10), '#ffdc82', {}, { lit: true });
  for (let i = 0; i < 4; i++) {
    const [x, z] = [Math.cos(i * 1.571 + 0.785), Math.sin(i * 1.571 + 0.785)];
    kit.add(stem([[x * 5, 69, z * 5], [x * 7.2, 75, z * 7.2], [x * 5.4, 84, z * 5.4]], 0.9, 0.9, 4, 4), iron);
  }
  kit.add(swoop(12), '#383a46', { y: 83.5, sx: 9.6, sy: 12, sz: 9.6 }).add(ball, '#383a46', { y: 96, s: 1.7 });
  return kit;
}
/** Planks and posts of a dock; length runs along +X from the shore end. */
function dock(length, deck) {
  const kit = createKit();
  for (let x = 6; x < length; x += 12.4) kit.add(soft(11.2, 4.4, 48, 1.2), ['#c99a66', '#b5854f', '#bf9160'][Math.round(x / 12.4) % 3], { x, y: deck - 2.2 + Math.sin(x) * 0.4, z: Math.sin(x * 1.7) * 1.4, ry: Math.sin(x * 2.3) * 0.02 }, { shade: 0.9, mottle: 0.06 });
  for (const z of [-18, 18]) kit.add(box, '#7a4f2c', { x: length / 2, y: deck - 6, z, sx: length, sy: 5, sz: 5 });
  for (let x = length; x > 40; x -= 44) {
    for (const z of [-25, 25]) {
      kit.add(tube(1, 1.1, 8), '#6b4526', { x: x - 3, y: deck - 18, z, sx: 5, sy: 74, sz: 5 }, { shade: 0.5 });
      kit.add(tube(1, 1, 8), '#f2e6cf', { x: x - 3, y: deck + 16, z, sx: 5.6, sy: 4, sz: 5.6 });
    }
  }
  kit.add(tube(1, 1, 6), '#3b3f47', { x: length - 3, y: deck + 38, z: -25, sx: 1.8, sy: 44, sz: 1.8 });
  kit.add(turned([[3.6, -6], [5.4, -1], [5.2, 3], [4, 6]], 10), '#ffdc82', { x: length - 3, y: deck + 65, z: -25 }, { lit: true });
  kit.add(swoop(10), '#383a46', { x: length - 3, y: deck + 70, z: -25, sx: 8, sy: 9, sz: 8 });
  return kit;
}
/** A stone slab that carries a road over lava; the road runs along X. */
function bridge() {
  const kit = createKit();
  kit.add(soft(108, 9, 64, 2.5), '#948580', { y: 6 }, { mottle: 0.06 });
  for (const z of [-32, 32]) {
    kit.add(soft(112, 12, 8, 3), '#a99a93', { y: 15, z }, { mottle: 0.06 });
    for (const x of [-52, 52]) kit.add(soft(13, 26, 13, 3.5), '#7f7172', { x, y: 17, z }, { mottle: 0.06 });
  }
  return kit;
}

function chest(open, relic) {
  const kit = createKit();
  const [wood, dark, metal] = relic ? ['#8a4fc0', '#5c3390', '#ffd75e'] : ['#b9783a', '#8a5528', '#ffc94f'];
  kit.add(soft(34, 19, 22, 2.5), wood, { y: 8.5 }, { mottle: 0.05 });
  const lid = open ? { y: 27, z: -13, rx: -1.25 } : { y: 18, z: 0, rx: 0 };
  kit.add(tube(1, 1, 16), dark, { ...lid, rx: lid.rx, rz: Math.PI / 2, sx: open ? 9 : 9.5, sy: 34, sz: 11 });
  for (const x of [-15, 15]) kit.add(box, metal, { x, y: 9, sx: 5, sy: 19, sz: 23.4 });
  if (open) kit.add(box, '#2b1b14', { y: 17.6, sx: 28, sy: 2, sz: 17 });
  else {
    for (const x of [-15, 15]) kit.add(tube(1, 1, 16), metal, { x, y: 18, rz: Math.PI / 2, sx: 10, sy: 5, sz: 11.6 });
    kit.add(box, metal, { y: 17, z: 11.4, sx: 8, sy: 10, sz: 3 });
  }
  return kit;
}
function flask() {
  return createKit().add(ball, '#ffb52e', { y: 10, s: 9 }, { lit: true }).add(tube(0.8, 1, 10), '#ffe28d', { y: 20, sx: 4, sy: 8, sz: 4 }).add(tube(1, 1, 8), '#8a5a34', { y: 26, sx: 4.6, sy: 5, sz: 4.6 });
}
function bread() {
  const kit = createKit().add(ball, '#d08a3e', { y: 9, sx: 16, sy: 8, sz: 9 });
  for (const x of [-7, 0, 7]) kit.add(box, '#ffe9b8', { x, y: 16, ry: 0.5, sx: 2.4, sy: 2, sz: 9 });
  return kit;
}
function crate() {
  const kit = createKit().add(soft(36, 34, 36, 3), '#b8854e', { y: 8 }, { mottle: 0.07 });
  for (const y of [-6, 23]) kit.add(box, '#7a4c22', { y, sx: 39, sy: 6, sz: 39 });
  for (const x of [-18, 18]) for (const z of [-18, 18]) kit.add(box, '#7a4c22', { x, y: 8, z, sx: 6, sy: 34, sz: 6 });
  return kit;
}
/** The Keeper's key, large enough to see in the grass. */
function lostKey() {
  return createKit().add(ring(0.24), '#ffd75e', { y: 30, s: 8 }, { lit: true }).add(box, '#ffc23f', { y: 13, sx: 4, sy: 22, sz: 4 }, { lit: true })
    .add(box, '#ffc23f', { x: 5, y: 5, sx: 8, sy: 4, sz: 4 }, { lit: true }).add(box, '#ffc23f', { x: 4, y: 12, sx: 6, sy: 4, sz: 4 }, { lit: true });
}
const coin = () => createKit().add(tube(1, 1, 16), '#ffcf3a', { y: 13, rx: Math.PI / 2, sx: 7.6, sy: 2.4, sz: 7.6 }, { lit: true }).add(tube(1, 1, 12), '#e09a1c', { y: 13, rx: Math.PI / 2, sx: 4.6, sy: 3.2, sz: 4.6 }, { lit: true });

Object.assign(Isles, { SCENERY_MODELS: { oak, pine, palm, bush, rock, basalt, deadtree, cactus, ruin, reef }, house, temple, lighthouse, market, well, lampPost, dock, bridge, chest, flask, bread, crate, lostKey, coin });
})();
