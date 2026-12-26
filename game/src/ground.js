// The colours of the ground: beaches, meadows, rock, lava, roads and squares, painted once from the world's
// own data. The 3D terrain wears this painting, and the same painter makes the minimap and the full map.
(() => {
const Isles = (globalThis.Isles ??= {});
const { WORLD_H, WORLD_W } = Isles;

const TAU = Math.PI * 2;

const LOOKS = {
  green: { sand: '#eed9a4', wet: '#cdb27c', lip: '#6b9549', inner: '#82b356', light: '#a3c768', dark: '#669a4b', warm: '#b4bd62', road: '#d9b981', roadEdge: '#b3935c' },
  sand: { sand: '#f3deac', wet: '#d6ba84', lip: '#dcbb7c', inner: '#ecce90', light: '#f6e0ae', dark: '#dab477', warm: '#e8bc84', road: '#cba46c', roadEdge: '#ae8752' },
  volcano: { sand: '#75666a', wet: '#544a51', lip: '#41363b', inner: '#5f5053', light: '#736164', dark: '#4d4146', warm: '#775550', road: '#a5938a', roadEdge: '#4c4045' },
};

function pathOf(points, closed) {
  const path = new Path2D();
  points.forEach((p, i) => {
    const x = p.x ?? p[0];
    const y = p.y ?? p[1];
    if (i === 0) path.moveTo(x, y);
    else path.lineTo(x, y);
  });
  if (closed) path.closePath();
  return path;
}

function circle(ctx, x, y, rx, ry = rx) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
  ctx.fill();
}

function createGround(world) {
  const coasts = world.islands.map((island) => ({
    island,
    look: LOOKS[island.id],
    shallows: Array.from({ length: 30 }, (_, i) => pathOf(island.outline(-8 - (30 - i) ** 1.18 * 5), true)),
    shore: pathOf(island.outline(0), true),
    damp: pathOf(island.outline(15), true),
    inner: pathOf(island.outline(0, true), true),
    innerRim: pathOf(island.outline(16, true), true),
    bed: pathOf(island.outline(-60), true),
  }));
  const roads = world.roads.map((r, i) => ({ path: pathOf(r, false), look: LOOKS[world.nearestIsland(...r[Math.floor(r.length / 2)]).id], id: i }));
  const lava = world.lava.map((l) => ({ path: pathOf(l.points, false), width: l.width }));

  /** Paints the whole world. `terrain` is the 3D ground's coat: sea bed for sea, patches and marks, no docks. */
  function paint(ctx, terrain) {
    const box = { x: 0, y: 0, w: WORLD_W, h: WORLD_H };
    ctx.fillStyle = terrain ? '#3d8f98' : '#1d6f9f';
    ctx.fillRect(box.x, box.y, box.w, box.h);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const { shallows, bed, look } of coasts) {
      if (terrain) {
        ctx.fillStyle = look.wet;
        ctx.fill(bed);
        continue;
      }
      ctx.fillStyle = 'rgba(72, 205, 205, 0.04)';
      for (const path of shallows) ctx.fill(path);
    }
    for (const c of coasts) paintIsland(ctx, c, box, terrain);
    if (terrain) soften(ctx, 9); // sand runs into grass, and patch into patch
    for (const p of world.ponds) paintPond(ctx, p);
    for (const l of lava) paintLava(ctx, l);
    for (const road of roads) {
      ctx.strokeStyle = road.look.roadEdge;
      ctx.lineWidth = 46;
      ctx.stroke(road.path);
    }
    for (const road of roads) {
      ctx.strokeStyle = road.look.road;
      ctx.lineWidth = 38;
      ctx.stroke(road.path);
    }
    ctx.setLineDash([3, 34]);
    for (const road of roads) {
      ctx.strokeStyle = 'rgba(255, 240, 205, 0.35)';
      ctx.lineWidth = 9;
      ctx.stroke(road.path);
    }
    ctx.setLineDash([]);
    paintPlazas(ctx);
    if (terrain) soften(ctx, 2.2);
    if (terrain) for (const d of world.decals) paintDecal(ctx, d);
    else for (const d of world.docks) paintDock(ctx, d);
  }

  /** Blurs what has been painted so far, `by` in canvas pixels. */
  function soften(ctx, by) {
    const { canvas } = ctx;
    const copy = document.createElement('canvas');
    [copy.width, copy.height] = [canvas.width, canvas.height];
    copy.getContext('2d').drawImage(canvas, 0, 0);
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.filter = `blur(${by}px)`;
    ctx.drawImage(copy, 0, 0);
    ctx.restore();
    copy.width = copy.height = 0;
  }

  function paintIsland(ctx, { island, look, shore, damp, inner, innerRim }, box, terrain) {
    ctx.fillStyle = look.wet;
    ctx.fill(shore);
    ctx.fillStyle = look.sand;
    ctx.fill(damp);
    ctx.save();
    ctx.translate(0, 7);
    ctx.fillStyle = look.lip;
    ctx.fill(inner);
    ctx.restore();
    ctx.fillStyle = look.inner;
    ctx.fill(inner);
    ctx.strokeStyle = look.light;
    ctx.lineWidth = terrain ? 14 : 4;
    ctx.stroke(inner);
    if (!terrain) return;
    // Broad patches of lighter and darker ground, kept inside the inner rim.
    ctx.save();
    ctx.clip(innerRim);
    const size = 118;
    const tones = [look.light, look.dark, look.warm, look.light, look.dark, look.lip];
    for (let gx = Math.floor(box.x / size) - 2; gx <= (box.x + box.w) / size + 2; gx++) {
      for (let gy = Math.floor(box.y / size) - 2; gy <= (box.y + box.h) / size + 2; gy++) {
        const h = Math.abs(Math.sin(gx * 127.1 + gy * 311.7) * 43758.5453) % 1;
        const x = (gx + h) * size;
        const y = (gy + ((h * 7) % 1)) * size;
        if (island.inland(x, y) < 0) continue;
        ctx.fillStyle = tones[Math.floor(h * 6)];
        // Each patch is a few blots at odd angles, so that none reads as an oval.
        for (let i = 0; i < 4; i++) {
          const k = (h * (13 + i * 17)) % 1;
          ctx.globalAlpha = 0.16 + 0.12 * k;
          ctx.beginPath();
          ctx.ellipse(x + Math.cos(k * 40) * 58, y + Math.sin(k * 40) * 48, 34 + k * 62, 24 + h * 38, k * 6.3, 0, TAU);
          ctx.fill();
        }
        if (island.id === 'sand') {
          ctx.globalAlpha = 0.45; // ripples the wind leaves
          ctx.strokeStyle = h > 0.5 ? look.dark : '#fff0c8';
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.arc(x, y + 60, 80, -2.2, -1);
          ctx.stroke();
        }
      }
    }
    ctx.restore();
  }

  function paintPond(ctx, p) {
    ctx.fillStyle = p.kind === 'oasis' ? '#8fbf58' : '#e2c98a';
    circle(ctx, p.x, p.y, p.rx + 20, p.ry + 16);
    ctx.fillStyle = '#2b8fb3';
    circle(ctx, p.x, p.y, p.rx, p.ry);
    ctx.fillStyle = '#4bb8cc';
    circle(ctx, p.x, p.y + 8, p.rx - 12, p.ry - 14);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    circle(ctx, p.x - p.rx * 0.35, p.y - p.ry * 0.2, 26, 5);
    circle(ctx, p.x + p.rx * 0.2, p.y + p.ry * 0.35, 18, 4);
    if (p.kind !== 'pond') return;
    for (const [dx, dy] of [[-60, 28], [-38, 40], [62, -18], [80, 6], [40, 34]]) {
      ctx.fillStyle = '#4e9f4a';
      circle(ctx, p.x + dx, p.y + dy, 12, 7);
      ctx.fillStyle = '#ffc3de';
      circle(ctx, p.x + dx + 2, p.y + dy - 2, 4, 3);
    }
  }

  function paintLava(ctx, { path, width }) {
    for (const [extra, color] of [[26, '#2a1f25'], [10, '#a52a14'], [0, '#f0581c'], [-12, '#ffb43a']]) {
      ctx.strokeStyle = color;
      ctx.lineWidth = Math.max(5, width + extra);
      ctx.stroke(path);
    }
  }

  function paintPlazas(ctx) {
    const village = world.landmarks[0];
    ctx.fillStyle = '#b08a4e';
    circle(ctx, village.x, village.y + 75, 178, 92);
    ctx.fillStyle = '#e3c48a';
    circle(ctx, village.x, village.y + 72, 170, 85);
    ctx.fillStyle = 'rgba(160, 120, 66, 0.35)';
    for (let i = 0; i < 46; i++) {
      const a = i * 2.4;
      const r = Math.sqrt(i / 46);
      circle(ctx, village.x + Math.cos(a) * r * 155, village.y + 72 + Math.sin(a) * r * 74, 9, 5);
    }
    ctx.fillStyle = '#c9a469';
    circle(ctx, 4270, 990, 235, 150);
    ctx.fillStyle = '#e8cd95';
    circle(ctx, 4270, 990, 222, 138);
    for (const b of world.beacons) {
      ctx.fillStyle = 'rgba(50, 40, 40, 0.28)';
      circle(ctx, b.x, b.y - 18, 92);
      ctx.fillStyle = '#b9b2a6';
      circle(ctx, b.x, b.y - 20, 84);
      ctx.fillStyle = '#d5cfc2';
      circle(ctx, b.x, b.y - 20, 74);
    }
  }

  function paintDecal(ctx, d) {
    const { x, y, roll, variant } = d;
    if (d.beach) {
      if (roll > 0.35) return;
      ctx.fillStyle = d.island === 'volcano' ? '#85747a' : roll < 0.1 ? '#ffb7a5' : '#fff6da';
      circle(ctx, x, y, 3 + variant * 2, 2 + variant * 1.5);
    } else if (d.island === 'green') {
      ctx.globalAlpha = 0.2;
      ctx.fillStyle = roll < 0.5 ? '#5c8f42' : '#b7d077';
      circle(ctx, x, y, 7 + variant * 9);
      ctx.globalAlpha = 1;
    } else if (d.island === 'sand') {
      if (roll > 0.42) return;
      ctx.fillStyle = roll < 0.2 ? '#d3a65b' : '#fff0c4';
      circle(ctx, x, y, 4 + variant * 3, 2 + variant);
    } else if (roll < 0.12) {
      ctx.strokeStyle = '#ff7a2c';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x - 12, y);
      ctx.lineTo(x - 3, y - 4 + variant * 6);
      ctx.lineTo(x + 4, y + 2);
      ctx.lineTo(x + 13, y - 2 + variant * 4);
      ctx.stroke();
    } else if (roll < 0.6) {
      ctx.fillStyle = roll < 0.35 ? '#3d3238' : '#7a696b';
      circle(ctx, x, y, 4 + variant * 5, 2 + variant * 3);
    }
  }

  function paintDock(ctx, d) {
    const along = d.dx !== 0;
    const x0 = Math.min(d.shore.x, d.tip.x);
    const y0 = Math.min(d.shore.y, d.tip.y);
    const length = along ? Math.abs(d.tip.x - d.shore.x) : Math.abs(d.tip.y - d.shore.y);
    const w = along ? length : 46;
    const h = along ? 46 : length;
    const x = along ? x0 : x0 - 23;
    const y = along ? y0 - 23 : y0;
    ctx.fillStyle = 'rgba(10, 40, 70, 0.35)';
    ctx.fillRect(x + 5, y + 12, w, h);
    ctx.fillStyle = '#6b4526';
    ctx.fillRect(x, y + 7, w, h);
    ctx.fillStyle = '#b98249';
    ctx.fillRect(x, y, w, h);
    for (let i = 0; i < length; i += 13) {
      ctx.fillStyle = (i / 13) % 2 ? '#c99257' : '#ad7740';
      if (along) ctx.fillRect(x + i, y, 11, h);
      else ctx.fillRect(x, y + i, w, 11);
    }
    ctx.fillStyle = '#5a3a20';
    for (let i = 60; i <= length; i += 54) {
      for (const side of [0, 1]) {
        const px = along ? x + (d.dx > 0 ? i : length - i) : x + side * w;
        const py = along ? y + side * h : y + (d.dy > 0 ? i : length - i);
        ctx.fillRect(px - 5, py - 12, 10, 18);
        ctx.fillStyle = '#8a5f37';
        ctx.fillRect(px - 5, py - 14, 10, 5);
        ctx.fillStyle = '#5a3a20';
      }
    }
  }

  /** The whole world as a picture `width` pixels wide: the map, or the 3D terrain's coat. */
  function picture(width, terrain = false) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = Math.round((width * WORLD_H) / WORLD_W);
    const ctx = canvas.getContext('2d');
    ctx.scale(width / WORLD_W, width / WORLD_W);
    paint(ctx, terrain);
    return canvas;
  }

  return { picture };
}

Object.assign(Isles, { createGround });
})();
