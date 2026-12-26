// The golden trail: the way from the player to the next target, found on a coarse grid over the same
// world the player moves in. On another island it runs in three legs: to the boat, by sea to the
// dock nearest the target, then along the roads.
(() => {
const Isles = (globalThis.Isles ??= {});
const { WORLD_H, WORLD_W } = Isles;

const CELL = 40;
const COLS = Math.ceil(WORLD_W / CELL);
const ROWS = Math.ceil(WORLD_H / CELL);
const NEIGHBOURS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];

function createRouteFinder(world) {
  const land = new Float32Array(COLS * ROWS); // cost to cross a cell; 0 cannot be crossed
  const sea = new Float32Array(COLS * ROWS);
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      const x = (col + 0.5) * CELL;
      const y = (row + 0.5) * CELL;
      const i = row * COLS + col;
      if (world.isWalkable(x, y) && !world.isBlocked(x, y, 16) && !world.inLava(x, y)) land[i] = world.nearRoad(x, y, 30) ? 1 : 2.6;
      if (world.isSea(x, y) && !world.dockAt(x, y) && !world.reefs.some((r) => Math.hypot(r.x - x, r.y - y) < r.r + 62)) {
        const shore = world.nearestIsland(x, y).inland(x, y);
        sea[i] = shore > -60 ? 5 : shore > -130 ? 1.8 : 1;
      }
    }
  }

  function snap(grid, x, y) {
    let best = -1;
    let bestD = Infinity;
    const c0 = Math.floor(x / CELL);
    const r0 = Math.floor(y / CELL);
    for (let r = Math.max(0, r0 - 5); r <= Math.min(ROWS - 1, r0 + 5); r++) {
      for (let c = Math.max(0, c0 - 5); c <= Math.min(COLS - 1, c0 + 5); c++) {
        const d = Math.hypot((c + 0.5) * CELL - x, (r + 0.5) * CELL - y);
        if (grid[r * COLS + c] > 0 && d < bestD) [best, bestD] = [r * COLS + c, d];
      }
    }
    return best;
  }

  /** A* over one grid; the points in between, smoothed, with the exact ends put back. */
  function leg(grid, from, to, mode) {
    const start = snap(grid, from.x, from.y);
    const goal = snap(grid, to.x, to.y);
    if (start < 0 || goal < 0) return null;
    const goalCol = goal % COLS;
    const goalRow = Math.floor(goal / COLS);
    const cost = new Float32Array(COLS * ROWS).fill(Infinity);
    const came = new Int32Array(COLS * ROWS).fill(-1);
    const heap = [[0, start]];
    cost[start] = 0;
    while (heap.length > 0) {
      const [, i] = popHeap(heap);
      if (i === goal) break;
      const col = i % COLS;
      const row = Math.floor(i / COLS);
      for (const [dc, dr, length] of NEIGHBOURS) {
        const c = col + dc;
        const r = row + dr;
        const j = r * COLS + c;
        if (c < 0 || r < 0 || c >= COLS || r >= ROWS || grid[j] === 0) continue;
        if (dc !== 0 && dr !== 0 && (grid[row * COLS + c] === 0 || grid[r * COLS + col] === 0)) continue;
        const next = cost[i] + length * grid[j];
        if (next >= cost[j]) continue;
        cost[j] = next;
        came[j] = i;
        pushHeap(heap, [next + Math.hypot(c - goalCol, r - goalRow), j]);
      }
    }
    if (cost[goal] === Infinity) return null;
    const cells = [];
    for (let i = goal; i !== -1; i = came[i]) cells.push([((i % COLS) + 0.5) * CELL, (Math.floor(i / COLS) + 0.5) * CELL]);
    cells.reverse();
    const middle = cells.slice(1, -1);
    const points = soften([[from.x, from.y], ...middle, [to.x, to.y]]);
    if (mode === 'sea') return { mode, points };
    // Rounding a corner can cut into a wall; the trail goes round it, where a walker can.
    const around = ([x, y], i) => {
      if (i === 0 || i === points.length - 1) return [x, y];
      const spot = { x, y };
      world.pushOut(spot, 18);
      return [spot.x, spot.y];
    };
    return { mode, points: points.map(around) };
  }

  /** The whole way to `target` as legs of {mode: 'foot' | 'sea', points}, with its length in pixels. */
  function find(player, boat, target) {
    const home = world.nearestIsland(target.x, target.y);
    const legs = [];
    let at = player;
    const sameIsland = !player.aboard && world.nearestIsland(player.x, player.y) === home;
    if (!sameIsland) {
      if (!player.aboard) legs.push(leg(land, player, boat, 'foot'));
      const docks = world.docks.filter((d) => d.island === home.id);
      const total = (d) => Math.hypot(d.tip.x - boat.x, d.tip.y - boat.y) + 1.3 * Math.hypot(d.tip.x - target.x, d.tip.y - target.y);
      const dock = docks.reduce((a, b) => (total(b) < total(a) ? b : a));
      legs.push(leg(sea, boat, dock.mooring, 'sea'));
      at = dock.tip;
    }
    legs.push(leg(land, at, target, 'foot'));
    const found = legs.filter(Boolean);
    let length = 0;
    for (const { points } of found) for (let i = 1; i < points.length; i++) length += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
    return { legs: found, length, target };
  }

  return { find };
}

/** Rounds a grid path's corners: average each point with its neighbours a few times, ends fixed. */
function soften(points) {
  let out = points;
  for (let pass = 0; pass < 4; pass++) {
    out = out.map((p, i) => (i === 0 || i === out.length - 1 ? p : [(out[i - 1][0] + p[0] * 2 + out[i + 1][0]) / 4, (out[i - 1][1] + p[1] * 2 + out[i + 1][1]) / 4]));
  }
  return out;
}

function pushHeap(heap, item) {
  let i = heap.push(item) - 1;
  while (i > 0) {
    const up = (i - 1) >> 1;
    if (heap[up][0] <= heap[i][0]) break;
    [heap[up], heap[i]] = [heap[i], heap[up]];
    i = up;
  }
}

function popHeap(heap) {
  const top = heap[0];
  const last = heap.pop();
  if (heap.length > 0) {
    heap[0] = last;
    let i = 0;
    for (;;) {
      let least = i;
      for (const child of [2 * i + 1, 2 * i + 2]) if (child < heap.length && heap[child][0] < heap[least][0]) least = child;
      if (least === i) break;
      [heap[least], heap[i]] = [heap[i], heap[least]];
      i = least;
    }
  }
  return top;
}

Object.assign(Isles, { createRouteFinder });
})();
