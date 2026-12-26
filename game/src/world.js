// The world itself: three islands, their coastlines, roads, docks, landmarks, scenery and what is
// solid, and how high the ground is. Everything that needs to know "what is at x, y" (walking, sailing,
// the route, the 3D terrain and both maps) asks this one object, so the map can never disagree with the
// world. x runs east, y runs south; the 3D view puts them on its X and Z axes and heights on Y.
(() => {
const Isles = (globalThis.Isles ??= {});
const { createRandom } = Isles;

const WORLD_W = 6000;
const WORLD_H = 4300;
const TAU = Math.PI * 2;

const ISLANDS = [
  {
    id: 'green', name: 'Fernhollow', x: 1450, y: 1350, rx: 1080, ry: 880, beach: 78,
    waves: [[2, 0.05, 0.6], [3, 0.07, 1.9], [5, 0.045, 0.4], [8, 0.022, 2.2], [13, 0.01, 1]],
  },
  {
    id: 'sand', name: 'Sunspit', x: 4550, y: 1100, rx: 1000, ry: 700, beach: 95,
    waves: [[2, 0.06, 2.6], [3, 0.06, 0.2], [4, 0.05, 2.8], [7, 0.025, 0.7], [12, 0.012, 2]],
  },
  {
    id: 'volcano', name: 'Cinderpeak', x: 3400, y: 3200, rx: 1180, ry: 740, beach: 66,
    waves: [[2, 0.03, 1.2], [3, 0.05, 2.9], [5, 0.05, 1.4], [9, 0.03, 0.5], [14, 0.014, 0.2]],
  },
];

/** The seven lighthouses the quest is about. */
const BEACONS = [
  { id: 'harbor', name: 'Harbor Light', island: 'green', x: 2530, y: 1400 },
  { id: 'fern', name: 'Fern Light', island: 'green', x: 830, y: 900 },
  { id: 'moss', name: 'Moss Light', island: 'green', x: 1050, y: 1880 },
  { id: 'shell', name: 'Shell Light', island: 'sand', x: 3590, y: 1430 },
  { id: 'dune', name: 'Dune Light', island: 'sand', x: 5180, y: 1250 },
  { id: 'ash', name: 'Ash Light', island: 'volcano', x: 2720, y: 3090 },
  { id: 'ember', name: 'Ember Light', island: 'volcano', x: 4180, y: 3080 },
];

/** Places with a name on the map. `lift` is how high above the ground a landmark's label floats. */
const LANDMARKS = [
  { id: 'village', name: 'Lantern Village', kind: 'village', x: 1900, y: 1440, lift: 205, clear: 330 },
  { id: 'temple', name: 'Sun Temple', kind: 'temple', x: 4270, y: 1010, lift: 275, clear: 230 },
  { id: 'volcano', name: 'Mount Cinder', kind: 'volcano', x: 3050, y: 3170, lift: 530, clear: 330 },
];

/** Old places to find for oneself (discoveries.js), named on the map too. */
const SIGHTS = [
  { id: 'falls', name: 'Fernveil Falls', kind: 'falls', x: 1290, y: 1330, lift: 205 },
  { id: 'tower', name: 'Old Watchtower', kind: 'tower', x: 3790, y: 1545, lift: 335 },
];
/**
 * The Smugglers' Cave: a ring of rock with a roof, open towards `turn`. `ring` is how far out its walls stand. It is on nobody's map
 * until it is found.
 */
const CAVE = { id: 'cave', name: "Smugglers' Cave", kind: 'cave', x: 1720, y: 870, lift: 175, turn: 1.25, ring: 96, wall: 31, gap: 0.62, chest: { x: 1720 - 44 * Math.cos(1.25), y: 870 - 44 * Math.sin(1.25) } };
/** The cliff the water falls from, on the pond's far shore; `turn` is the way it looks. The tower's door looks to the harbour. */
const CLIFF = { x: 1166, y: 1231, turn: Math.atan2(80, 100) };
/** The two small stalls: `turn` is the way their counter looks. */
const STALLS = [{ id: 'fish', x: 2474, y: 1562, turn: -2.2 }, { id: 'fruit', x: 1976, y: 1602, turn: -1.75 }];

/** Docks: `angle` picks the spot on the coast, `dx, dy` the way the planks run out to sea. */
const DOCKS = [
  { id: 'green-dock', island: 'green', angle: 0.13, dx: 1, dy: 0 },
  { id: 'sand-dock', island: 'sand', angle: 3.02, dx: -1, dy: 0 },
  { id: 'ash-dock', island: 'volcano', angle: 3.24, dx: -1, dy: 0 },
  { id: 'north-dock', island: 'volcano', angle: -1.5, dx: 0, dy: -1 },
];

/**
 * Fire bowls. The three before the Sun Temple carry its signs and are lit in the order the temple shows; the two
 * beside Ember Light must burn at the same time.
 */
const BRAZIERS = [
  { id: 'temple-sun', group: 'temple', sign: 'sun', x: 4120, y: 1125 },
  { id: 'temple-moon', group: 'temple', sign: 'moon', x: 4270, y: 1165 },
  { id: 'temple-star', group: 'temple', sign: 'star', x: 4420, y: 1125 },
  { id: 'ember-west', group: 'pair', sign: 'flame', x: 4000, y: 3090 },
  { id: 'ember-east', group: 'pair', sign: 'flame', x: 4360, y: 3090 },
];

/** Roads as control points; a string is the shore end of that dock. */
const ROADS = [
  ['green-dock', [2340, 1450], [2130, 1490], [1900, 1520]],
  [[2340, 1450], [2430, 1462], [2530, 1436]],
  [[1900, 1520], [1640, 1420], [1500, 1130], [1180, 990], [830, 935]],
  [[1900, 1520], [1700, 1720], [1380, 1800], [1050, 1915]],
  [[830, 935], [700, 1250], [780, 1600], [1050, 1915]],
  ['sand-dock', [3740, 1130], [3890, 1080], [4080, 1090], [4270, 1075]],
  [[3740, 1130], [3720, 1310], [3590, 1464]],
  [[4270, 1075], [4560, 1180], [4860, 1170], [5180, 1290]],
  ['ash-dock', [2520, 3130], [2720, 3124]],
  [[2720, 3124], [2800, 3250], [3000, 3320], [3230, 3370], [3560, 3440], [3900, 3280], [4180, 3120]],
  ['north-dock', [3440, 2640], [3760, 2760], [4020, 2920], [4180, 3120]],
];

/** Lava runs from the volcano to the sea; walking in it burns. */
const LAVA = [
  { width: 30, points: [[3230, 3120], [3350, 3150], [3470, 3260], [3420, 3480], [3500, 3700], [3460, 3900]] },
  { width: 24, points: [[3240, 3030], [3400, 3010], [3580, 2960], [3700, 2760], [3900, 2620], [3960, 2480]] },
];

const PONDS = [
  { x: 1290, y: 1330, rx: 150, ry: 88, kind: 'pond' },
  { x: 4700, y: 1420, rx: 125, ry: 70, kind: 'oasis' },
];

/** Houses by the middle of their floor; `turn` is the way the front door looks (PI / 2 is south). */
const HOUSES = [
  { x: 1690, y: 1354, hue: 0, turn: 1.2 }, { x: 1830, y: 1294, hue: 1, turn: 1.5 }, { x: 1985, y: 1299, hue: 2, turn: 1.65 },
  { x: 2115, y: 1364, hue: 3, turn: 2 }, { x: 1670, y: 1604, hue: 2, turn: -0.7 }, { x: 2050, y: 1672, hue: 0, turn: -1.9 },
];

/** Mount Cinder: the middle of its foot, its half widths there, and its height. */
const VOLCANO = { x: 3050, y: 2990, rx: 300, ry: 275, height: 480 };
/** How tall the hills of each island grow. */
const HILLS = { green: 76, sand: 60, volcano: 56 };
const DECK = 15; // how high the dock planks stand over the sea

const smooth = (a, b, v) => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

function createIsland(def) {
  /** Distance from the centre to the waterline in direction `a`. */
  function radiusAt(a) {
    let k = 1;
    for (const [n, amp, phase] of def.waves) k += amp * Math.sin(n * a + phase);
    return (k * def.rx * def.ry) / Math.hypot(def.ry * Math.cos(a), def.rx * Math.sin(a));
  }
  /** How far the beach reaches inland in direction `a`. */
  const beachAt = (a) => def.beach + 16 * Math.sin(7 * a + 1) + 9 * Math.sin(13 * a + 2);
  /** Pixels inland of the waterline (negative at sea), measured towards the centre. */
  function inland(x, y) {
    const dx = x - def.x;
    const dy = y - def.y;
    return radiusAt(Math.atan2(dy, dx)) - Math.hypot(dx, dy);
  }
  function pointAt(a, inset) {
    const r = radiusAt(a) - inset;
    return { x: def.x + Math.cos(a) * r, y: def.y + Math.sin(a) * r };
  }
  /** The closed coast outline moved `inset` pixels inland; `inner` follows the beach's inner edge. */
  function outline(inset, inner = false) {
    const points = [];
    for (let i = 0; i < 260; i++) {
      const a = (i / 260) * TAU;
      points.push(pointAt(a, inset + (inner ? beachAt(a) : 0)));
    }
    return points;
  }
  const onBeach = (x, y) => inland(x, y) < beachAt(Math.atan2(y - def.y, x - def.x));
  return { ...def, radiusAt, inland, pointAt, outline, onBeach };
}

/** A Catmull-Rom curve through the control points, sampled about every 16 px. */
function smoothCurve(points) {
  const out = [];
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];
    const steps = Math.max(2, Math.round(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / 16));
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      const at = (k) => 0.5 * (2 * p1[k] + (p2[k] - p0[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t * t
        + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * t * t * t);
      out.push([at(0), at(1)]);
    }
  }
  out.push(points[points.length - 1]);
  return out;
}

/** A curve in pieces of a dozen points, each with the box round it, worked out once: most of a road is far from any place one asks about. */
const pieces = new WeakMap();
function piecesOf(points) {
  if (!pieces.has(points)) {
    const list = [];
    for (let i = 0; i < points.length; i += 12) {
      const part = points.slice(i, i + 12);
      const [xs, ys] = [part.map((p) => p[0]), part.map((p) => p[1])];
      list.push({ part, left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) });
    }
    pieces.set(points, list);
  }
  return pieces.get(points);
}
function nearPolyline(points, x, y, radius) {
  const r2 = radius * radius;
  for (const { part, left, right, top, bottom } of piecesOf(points)) {
    if (x < left - radius || x > right + radius || y < top - radius || y > bottom + radius) continue;
    for (const [px, py] of part) if ((px - x) ** 2 + (py - y) ** 2 < r2) return true;
  }
  return false;
}

/** Smooth 0..1 noise, used to gather trees into woods and leave meadows between them. */
function noise(x, y) {
  return 0.5 + 0.25 * (Math.sin(x * 0.0061 + 1.3) * Math.cos(y * 0.0073) + Math.sin(x * 0.0113 - y * 0.0091));
}

/** What grows where: [kind, collision radius (0 = walk through), how many tries, spacing]. */
const SCENERY = {
  green: { inner: [['oak', 15, 900, 74], ['pine', 13, 900, 66], ['bush', 0, 260, 60], ['rock', 17, 70, 90]], shore: [['palm', 10, 70, 110], ['rock', 17, 40, 110]] },
  sand: { inner: [['palm', 10, 330, 92], ['cactus', 11, 120, 100], ['bush', 0, 80, 80], ['ruin', 18, 60, 140]], shore: [['palm', 10, 110, 100], ['rock', 17, 40, 130]] },
  volcano: { inner: [['deadtree', 11, 260, 96], ['basalt', 22, 330, 92], ['rock', 17, 100, 90]], shore: [['basalt', 22, 90, 110]] },
};

function createWorld() {
  const random = createRandom(7);
  const islands = ISLANDS.map(createIsland);
  const islandById = Object.fromEntries(islands.map((i) => [i.id, i]));

  const docks = DOCKS.map((d) => {
    const coast = islandById[d.island].pointAt(d.angle, 0);
    return {
      ...d,
      shore: { x: coast.x - d.dx * 50, y: coast.y - d.dy * 50 },
      tip: { x: coast.x + d.dx * 125, y: coast.y + d.dy * 125 },
      // Where a boat lies beside the planks.
      mooring: { x: coast.x + d.dx * 72 + d.dy * 62, y: coast.y + d.dy * 72 + Math.abs(d.dx) * 58 },
    };
  });
  const dockById = Object.fromEntries(docks.map((d) => [d.id, d]));

  const roads = ROADS.map((road) => smoothCurve(road.map((p) => (typeof p === 'string' ? [dockById[p].shore.x, dockById[p].shore.y] : p))));
  const lava = LAVA.map((l) => ({ width: l.width, points: smoothCurve(l.points) }));
  const nearRoad = (x, y, radius) => roads.some((r) => nearPolyline(r, x, y, radius));

  // ---- solid things, in 200 px buckets
  const solids = new Map();
  function addSolid(x, y, rx, ry) {
    const solid = { x, y, rx, ry };
    for (let cx = Math.floor((x - rx - 30) / 200); cx <= Math.floor((x + rx + 30) / 200); cx++) {
      for (let cy = Math.floor((y - ry - 30) / 200); cy <= Math.floor((y + ry + 30) / 200); cy++) {
        const key = cx * 1000 + cy;
        if (!solids.has(key)) solids.set(key, []);
        solids.get(key).push(solid);
      }
    }
  }
  const solidsNear = (x, y) => solids.get(Math.floor(x / 200) * 1000 + Math.floor(y / 200)) ?? [];

  for (const b of BEACONS) addSolid(b.x, b.y - 20, 42, 42);
  for (const h of HOUSES) addSolid(h.x, h.y, 60, 60);
  for (const p of PONDS) addSolid(p.x, p.y, p.rx - 8, p.ry - 8);
  addSolid(4270, 945, 158, 84); // the temple
  addSolid(VOLCANO.x, VOLCANO.y, 245, 225);
  addSolid(1900, 1492, 26, 24); // the village well
  addSolid(2010, 1500, 46, 24); // the market stall
  for (const s of STALLS) addSolid(s.x, s.y, 40, 34);
  addSolid(SIGHTS[1].x, SIGHTS[1].y, 54, 54); // the watchtower
  for (const along of [-105, -40, 40, 105]) addSolid(CLIFF.x - Math.sin(CLIFF.turn) * along, CLIFF.y + Math.cos(CLIFF.turn) * along, 58, 58);
  for (let a = CAVE.gap; a < TAU - CAVE.gap + 0.01; a += (TAU - CAVE.gap * 2) / 11) addSolid(CAVE.x + Math.cos(CAVE.turn + a) * CAVE.ring, CAVE.y + Math.sin(CAVE.turn + a) * CAVE.ring, CAVE.wall, CAVE.wall);

  // ---- scenery
  const props = [];
  const clearings = [
    ...LANDMARKS.map((l) => ({ x: l.x, y: l.kind === 'volcano' ? l.y - 170 : l.y + (l.kind === 'village' ? 60 : -50), r: l.clear })),
    ...BEACONS.map((b) => ({ x: b.x, y: b.y, r: 135 })),
    ...PONDS.map((p) => ({ x: p.x, y: p.y, r: p.rx + 24 })),
    ...docks.map((d) => ({ x: d.shore.x, y: d.shore.y, r: 120 })),
    { x: 2470, y: 1590, r: 130 }, // the harbour, open to see from the road
  ];
  function scatter(island, kind, tries, spacing, shore) {
    for (let i = 0; i < tries; i++) {
      const a = random() * TAU;
      const r = Math.sqrt(random()) * island.radiusAt(a);
      const x = island.x + Math.cos(a) * r;
      const y = island.y + Math.sin(a) * r;
      const depth = island.inland(x, y);
      if (depth < 26 || island.onBeach(x, y) !== shore) continue;
      if (!shore && spacing < 95 && noise(x, y) < 0.3 + random() * 0.35) continue;
      if (clearings.some((c) => Math.hypot(c.x - x, c.y - y) < c.r)) continue;
      if (nearRoad(x, y, 62) || lava.some((l) => nearPolyline(l.points, x, y, 60))) continue;
      if (props.some((p) => Math.abs(p.x - x) < spacing && Math.hypot(p.x - x, p.y - y) < spacing)) continue;
      props.push({ kind, x, y, size: 0.85 + random() * 0.35, variant: Math.floor(random() * 3) });
    }
  }
  for (const island of islands) {
    for (const [kind, , tries, gap] of SCENERY[island.id].inner) scatter(island, kind, tries, gap, false);
    for (const [kind, , tries, gap] of SCENERY[island.id].shore) scatter(island, kind, tries, gap, true);
  }
  // The court before the temple stays open, so that its signs can be read from every brazier.
  const inCourt = (p) => p.x > 4070 && p.x < 4480 && p.y > 1035 && p.y < 1400;
  // Nothing grows through the sights, or between them and those who come to see them.
  const inSight = (p) => Math.hypot(p.x - CLIFF.x, p.y - CLIFF.y) < 175 || Math.hypot(p.x - SIGHTS[1].x, p.y - SIGHTS[1].y) < 125 || STALLS.some((s) => Math.hypot(p.x - s.x, p.y - s.y) < 80)
    || Math.hypot(p.x - CAVE.x, p.y - CAVE.y) < 160 || Math.hypot(p.x - CAVE.x - Math.cos(CAVE.turn) * 190, p.y - CAVE.y - Math.sin(CAVE.turn) * 190) < 110 // the cave, and the way in
    || Math.hypot(p.x - 1410, p.y - 1310) < 245 || Math.hypot(p.x - 2395, p.y - 1365) < 40 || (p.x > 2190 && p.x < 2340 && p.y > 1590 && p.y < 1800) || (p.kind === 'cactus' && Math.hypot(p.x - 3630, p.y - 1290) < 150); // the pond's near shore, and the first look at each harbour
  for (let i = props.length - 1; i >= 0; i--) if (inCourt(props[i]) || inSight(props[i])) props.splice(i, 1);
  const girth = Object.fromEntries(Object.values(SCENERY).flatMap((s) => [...s.inner, ...s.shore]).map(([kind, r]) => [kind, r]));
  for (const p of props) if (girth[p.kind] > 0) addSolid(p.x, p.y, girth[p.kind], girth[p.kind]);
  const placed = [
    ['palm', 4060, 950], ['palm', 4480, 965], ['palm', 4100, 860], ['palm', 4450, 850], ['palm', 4560, 1350], ['palm', 4845, 1400], ['palm', 4640, 1310],
    ['oak', 1590, 1500], ['oak', 2190, 1290], ['pine', 2130, 1735], ['bush', 1610, 1580], ['bush', 2170, 1580],
  ];
  for (const [kind, x, y] of placed) {
    props.push({ kind, x, y, size: 1.05, variant: 1 });
    if (kind !== 'bush') addSolid(x, y, 12, 9);
  }

  for (const b of BRAZIERS) addSolid(b.x, b.y, 15, 15);

  // Small marks on the ground: tufts, flowers, shells, cinders. Drawn into the ground, never solid.
  const decals = [];
  for (const island of islands) {
    for (let i = 0; i < 3400; i++) {
      const a = random() * TAU;
      const r = Math.sqrt(random()) * island.radiusAt(a);
      const x = island.x + Math.cos(a) * r;
      const y = island.y + Math.sin(a) * r;
      if (island.inland(x, y) < 18 || nearRoad(x, y, 30)) continue;
      decals.push({ x, y, island: island.id, beach: island.onBeach(x, y), roll: random(), variant: random() });
    }
  }

  // ---- reefs at sea
  const reefs = [];
  for (let i = 0; i < 400 && reefs.length < 30; i++) {
    const x = 200 + random() * (WORLD_W - 400);
    const y = 200 + random() * (WORLD_H - 400);
    const shore = Math.max(...islands.map((s) => s.inland(x, y)));
    if (shore > -170 || shore < -900 || docks.some((d) => Math.hypot(d.tip.x - x, d.tip.y - y) < 420)) continue;
    if (reefs.some((q) => Math.hypot(q.x - x, q.y - y) < 330)) continue;
    reefs.push({ kind: 'reef', x, y, r: 34, size: 0.9 + random() * 0.4, variant: Math.floor(random() * 3) });
  }

  // ---- the lie of the land: hills inland, level ground wherever something is built
  const level = [
    { x: 1900, y: 1480, r: 330 }, { x: 4270, y: 980, r: 250 }, { x: VOLCANO.x, y: VOLCANO.y, r: 340 }, { x: SIGHTS[1].x, y: SIGHTS[1].y, r: 90 }, { x: CLIFF.x, y: CLIFF.y, r: 130 }, { x: CAVE.x, y: CAVE.y, r: 150 },
    ...BEACONS.map((b) => ({ x: b.x, y: b.y - 20, r: 80 })), ...PONDS.map((p) => ({ x: p.x, y: p.y, r: p.rx + 30 })),
  ];
  /** Height of the bare ground over the sea; below zero it is sea bed. */
  function heightAt(x, y) {
    const island = nearestIsland(x, y);
    const inland = island.inland(x, y);
    if (inland <= 0) return Math.max(-70, inland * 0.28);
    let h = 12 * (1 - Math.exp(-inland / 42)) + 8 * smooth(island.beach - 10, island.beach + 50, inland);
    let hill = smooth(island.beach + 20, island.beach + 280, inland);
    for (const l of level) if (hill > 0) hill *= smooth(l.r, l.r + 220, Math.hypot(x - l.x, y - l.y));
    if (hill > 0) h += hill * HILLS[island.id] * (0.5 + 0.28 * Math.sin(x * 0.0094 + 0.6) * Math.cos(y * 0.0083 + 0.4) + 0.22 * Math.sin(x * 0.0041 - y * 0.0063 + 2));
    // Soft swells everywhere inland, the village green too, so that no ground lies dead flat. Heights are only for the eye.
    const roll = smooth(20, 190, inland);
    if (roll > 0) h += roll * (3.4 * Math.sin(x * 0.021 + 1.1 * Math.sin(y * 0.011)) * Math.cos(y * 0.019 + 0.7) + 2.2 * Math.sin(x * 0.033 - y * 0.027 + 1.4));
    for (const p of PONDS) h -= 16 * (1 - smooth(0.72, 1.06, Math.hypot((x - p.x) / p.rx, (y - p.y) / p.ry)));
    return h;
  }
  /** Where feet stand: the ground, or the planks of a dock. */
  const footingAt = (x, y) => (dockAt(x, y) ? Math.max(DECK, heightAt(x, y)) : Math.max(0, heightAt(x, y)));

  // ---- questions about a place
  function dockAt(x, y) {
    return docks.find((d) => {
      const x0 = Math.min(d.shore.x, d.tip.x) - (d.dx ? 0 : 24);
      const x1 = Math.max(d.shore.x, d.tip.x) + (d.dx ? 0 : 24);
      const y0 = Math.min(d.shore.y, d.tip.y) - (d.dx ? 24 : 0);
      const y1 = Math.max(d.shore.y, d.tip.y) + (d.dx ? 24 : 0);
      return x >= x0 && x <= x1 && y >= y0 && y <= y1;
    });
  }
  const islandAt = (x, y) => islands.find((i) => i.inland(x, y) > 0) ?? null;
  const isWalkable = (x, y) => islands.some((i) => i.inland(x, y) > 8) || dockAt(x, y) !== undefined;
  const isSea = (x, y) => x > 60 && y > 60 && x < WORLD_W - 60 && y < WORLD_H - 60 && !islands.some((i) => i.inland(x, y) > -14);
  const inLava = (x, y) => lava.some((l) => nearPolyline(l.points, x, y, l.width * 0.6)) && !nearRoad(x, y, 30);
  /** The nearest island to a place, for naming a stretch of sea or a beacon's home. */
  const nearestIsland = (x, y) => islands.reduce((best, i) => (i.inland(x, y) > best.inland(x, y) ? i : best));

  /** Pushes a round body out of every solid thing it overlaps. */
  function pushOut(body, radius) {
    for (const s of solidsNear(body.x, body.y)) {
      const dx = (body.x - s.x) / (s.rx + radius);
      const dy = (body.y - s.y) / (s.ry + radius);
      const d = Math.hypot(dx, dy);
      if (d >= 1) continue;
      const k = 1 / Math.max(d, 0.001);
      body.x = s.x + dx * k * (s.rx + radius);
      body.y = s.y + dy * k * (s.ry + radius);
    }
  }
  const isBlocked = (x, y, radius) => solidsNear(x, y).some((s) => Math.hypot((x - s.x) / (s.rx + radius), (y - s.y) / (s.ry + radius)) < 1);

  return {
    islands, islandById, docks, dockById, roads, lava, ponds: PONDS, houses: HOUSES, beacons: BEACONS, braziers: BRAZIERS, landmarks: [...LANDMARKS, ...SIGHTS], sights: [...SIGHTS, CAVE], cave: CAVE, cliff: CLIFF, stalls: STALLS, volcano: VOLCANO, deck: DECK,
    props, decals, reefs, islandAt, nearestIsland, dockAt, isWalkable, isSea, inLava, nearRoad, pushOut, isBlocked, heightAt, footingAt,
  };
}

Object.assign(Isles, { WORLD_W, WORLD_H, smoothCurve, createWorld });
})();
