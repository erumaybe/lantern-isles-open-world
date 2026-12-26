// The land in 3D: the ground's surface and its coat, Mount Cinder, lava, ponds, grass and flowers.
(() => {
const Isles = (globalThis.Isles ??= {});
const THREE = globalThis.THREE;
const { WORLD_W, WORLD_H, createGround, createKit, createRandom, dress, enrich, fire, grassy, plain, plainMany, rippleTile, shapes, shared, smooth } = Isles;
const CELL = 20;
const COAT = 4096; // pixels across the ground's painting

/** How high Mount Cinder's flank stands over its foot at (x, y); 0 outside it. */
function flankAt(volcano, x, y) {
  const [dx, dy] = [(x - volcano.x) / volcano.rx, (y - volcano.y) / volcano.ry];
  const r = Math.hypot(dx, dy);
  if (r >= 1) return 0;
  const a = Math.atan2(dy, dx);
  const rim = 0.17;
  if (r < rim) return volcano.height - 70 + 70 * (r / rim) ** 3;
  const t = (r - rim) / (1 - rim);
  const gullies = (Math.sin(a * 9 + 1) * 0.5 + Math.sin(a * 17 + r * 5) * 0.3 + Math.sin(a * 5 - r * 7) * 0.4) * 34 * Math.sin(Math.PI * Math.min(1, t * 1.05));
  return Math.max(0, volcano.height * (1 - t) ** 1.7 + gullies * (1 - t * 0.6));
}

/** A band draped along a line of [x, y] points, `lift` over whatever `heightAt` says. */
function ribbon(points, width, lift, heightAt) {
  const out = [];
  const uv = [];
  let run = 0;
  const edge = (i, side) => {
    const [a, b] = [points[Math.max(0, i - 1)], points[Math.min(points.length - 1, i + 1)]];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const w = (typeof width === 'function' ? width(i) : width) / 2;
    const [x, y] = [points[i][0] - ((b[1] - a[1]) / l) * w * side, points[i][1] + ((b[0] - a[0]) / l) * w * side];
    return [x, heightAt(x, y) + lift, y];
  };
  for (let i = 0; i < points.length - 1; i++) {
    const next = run + Math.hypot(points[i + 1][0] - points[i][0], points[i + 1][1] - points[i][1]);
    const [a, b, c, d] = [edge(i, -1), edge(i, 1), edge(i + 1, 1), edge(i + 1, -1)];
    out.push(...a, ...b, ...c, ...a, ...c, ...d);
    uv.push(0, run, 1, run, 1, next, 0, run, 1, next, 0, next);
    run = next;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(out, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

function createTerrain(scene, world) {
  const patches = [];
  const lush = []; // Ultra's growth between the patches, sown when it is first asked for
  const ripples = rippleTile();
  scene.add(...[...ground(), mountain(), ...ponds()].map(Isles.settle)); // the land stays where it is
  const lava = createLava();
  const sow = meadow();

  function ground() {
    const [cols, rows] = [WORLD_W / CELL, WORLD_H / CELL];
    const g = new THREE.PlaneGeometry(WORLD_W, WORLD_H, cols, rows).rotateX(-Math.PI / 2).translate(WORLD_W / 2, 0, WORLD_H / 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, world.heightAt(p.getX(i), p.getZ(i)));
    g.computeVertexNormals();
    const coat = new THREE.CanvasTexture(createGround(world).picture(COAT, true));
    coat.colorSpace = THREE.SRGBColorSpace;
    coat.anisotropy = 8;
    const material = new THREE.MeshLambertMaterial({ map: coat });
    // Close up, the painting gets a grain of its own, so that the ground at the hero's feet is never a blur.
    material.onBeforeCompile = (shader) => {
      shader.uniforms.grain = { value: ripples };
      shader.vertexShader = `varying vec3 vPlace;\n${shader.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\nvPlace = position;');
      shader.fragmentShader = `varying vec3 vPlace; uniform sampler2D grain;\n${Isles.LIGHT_GLSL}\n${shader.fragmentShader}`.replace('#include <opaque_fragment>', `
        vec2 lamp = lanternLight(vPlace.xz);
        outgoingLight += diffuseColor.rgb * vec3(1.0, 0.68, 0.34) * lamp.x * 0.75 + vec3(1.0, 0.7, 0.28) * lamp.y * 0.5;
        #include <opaque_fragment>`).replace('#include <map_fragment>', `
        vec3 rough = texture2D(grain, vPlace.zx / 131.0).rgb;
        vec3 broad = texture2D(grain, vPlace.xz / 610.0).rgb;
        // Painted edges fray by a few steps, so that shores and roads are not drawn with a ruler.
        vec4 sampledDiffuseColor = texture2D(map, vMapUv + ((rough.rg - 0.5) * 17.0 + (broad.rg - 0.5) * 16.0) / vec2(${WORLD_W}.0, -${WORLD_H}.0));
        diffuseColor *= sampledDiffuseColor;
        float fine = texture2D(grain, vPlace.xz / 47.0).b + rough.b + broad.b - 1.5;
        diffuseColor.rgb *= 1.0 + fine * vec3(0.27, 0.21, 0.13);
        diffuseColor.rgb *= mix(vec3(0.68, 0.72, 0.76), vec3(1.0), smoothstep(-2.0, 6.0, vPlace.y + broad.b * 3.0));`);
      enrich(shader);
    };
    dress(material, 'isles-ground');
    // Tiles that share one set of points, so that only those in view are drawn. Deep sea bed is left out.
    const tiles = new Map();
    const index = g.index.array;
    for (let i = 0; i < index.length; i += 3) {
      const [a, b, c] = [index[i], index[i + 1], index[i + 2]];
      if (Math.max(p.getY(a), p.getY(b), p.getY(c)) < -62) continue;
      const key = `${Math.floor(p.getX(a) / 600)}/${Math.floor(p.getZ(a) / 600)}`;
      if (!tiles.has(key)) tiles.set(key, []);
      tiles.get(key).push(a, b, c);
    }
    return [...tiles].map(([key, corners]) => {
      const tile = new THREE.BufferGeometry();
      for (const name of ['position', 'normal', 'uv']) tile.setAttribute(name, g.attributes[name]);
      tile.setIndex(corners);
      const [col, row] = key.split('/').map(Number);
      tile.boundingSphere = new THREE.Sphere(new THREE.Vector3(col * 600 + 300, 0, row * 600 + 300), 470);
      const mesh = new THREE.Mesh(tile, material);
      mesh.receiveShadow = true;
      return mesh;
    });
  }

  function mountain() {
    const v = world.volcano;
    const base = world.heightAt(v.x, v.y);
    const [rings, spokes] = [44, 96];
    const point = (i, j) => {
      const r = (i / rings) ** 0.9 * 0.999;
      const a = (j / spokes) * Math.PI * 2;
      const [x, y] = [v.x + Math.cos(a) * r * v.rx, v.y + Math.sin(a) * r * v.ry];
      return [x, base - 3 + flankAt(v, x, y), y];
    };
    const positions = [];
    for (let i = 0; i < rings; i++) for (let j = 0; j < spokes; j++) {
      const [a, b, c, d] = [point(i, j), point(i, j + 1), point(i + 1, j + 1), point(i + 1, j)];
      positions.push(...a, ...b, ...c, ...a, ...c, ...d);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    smooth(g);
    const n = g.attributes.normal;
    const colors = [];
    const c = new THREE.Color();
    const [foot, warm, pale, burnt] = ['#5f4f53', '#8d6860', '#a68478', '#38262c'].map((t) => new THREE.Color(t));
    for (let i = 0; i < positions.length; i += 3) {
      const [x, up, y] = [positions[i], positions[i + 1] - base, positions[i + 2]];
      const k = up / v.height;
      // Old flows and ash lie in bands that wander round the cone; steep rock is darker than the ledges.
      const band = Math.sin(up * 0.075 + 1.6 * Math.sin(x * 0.021) + 1.4 * Math.cos(y * 0.024));
      const blot = Math.sin(x * 0.043 + 2 * Math.sin(y * 0.031)) * Math.cos(y * 0.047 + up * 0.02);
      c.copy(foot).lerp(warm, Math.min(1, k * 1.7)).lerp(pale, Math.max(0, band) * 0.28).multiplyScalar(1 + blot * 0.13 + (n.getY(i / 3) - 0.6) * 0.35);
      if (k > 0.76) c.lerp(burnt, Math.min(1, (k - 0.76) * 4.5));
      colors.push(c.r, c.g, c.b);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    const mesh = new THREE.Mesh(g, plain);
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  }

  /** Lava: a molten lake in the crater, falls down the flanks, and the two streams to the sea. */
  function createLava() {
    const v = world.volcano;
    const base = world.heightAt(v.x, v.y);
    const uniforms = { ripples: { value: ripples }, uTime: shared.uTime };
    const material = new THREE.ShaderMaterial({
      uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...uniforms }, fog: true, side: THREE.DoubleSide,
      vertexShader: `varying vec2 vRun; varying vec2 vAt;
        #include <fog_pars_vertex>
        void main() { vRun = uv; vAt = position.xz; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
        }`,
      fragmentShader: `varying vec2 vRun; varying vec2 vAt; uniform sampler2D ripples; uniform float uTime;
        #include <fog_pars_fragment>
        void main() {
          float flow = texture2D(ripples, vec2(vRun.x * 0.22, vRun.y / 330.0 - uTime * 0.045)).b * 0.6 + texture2D(ripples, vec2(vRun.x * 0.4 + 0.3, vRun.y / 150.0 - uTime * 0.08)).b * 0.4;
          float middle = 1.0 - abs(vRun.x - 0.5) * 2.0;
          float heat = clamp(smoothstep(0.0, 0.55, middle) * 0.75 + (flow - 0.5) * 1.5, 0.0, 1.0);
          vec3 c = mix(vec3(0.12, 0.02, 0.015), vec3(0.95, 0.12, 0.01), smoothstep(0.05, 0.4, heat));
          c = mix(c, vec3(1.0, 0.52, 0.06), smoothstep(0.45, 0.85, heat));
          c = mix(c, vec3(1.0, 0.88, 0.42), smoothstep(0.86, 1.0, heat));
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
          #include <fog_fragment>
        }`,
    });
    const add = (g) => scene.add(new THREE.Mesh(g, material));
    for (const l of world.lava) {
      const points = l.points.filter(([x, y]) => world.heightAt(x, y) > -6);
      add(ribbon(points, l.width * 1.5, 2.6, world.heightAt));
      // Where the stream leaves the mountain, a fall comes down from the crater to meet it.
      const a = Math.atan2(points[0][1] - v.y, points[0][0] - v.x);
      const reach = Math.hypot(points[0][0] - v.x, points[0][1] - v.y);
      fall(a, reach);
    }
    for (const a of [2.75, 1.95, -2.1, 3.7]) fall(a, 205, true);
    function fall(a, reach, stops = false) {
      const points = [];
      for (let i = 0; i <= 44; i++) {
        const r = 36 + ((reach + 14 - 36) * i) / 44;
        const bend = a + Math.sin(i * 0.33 + a) * 0.055;
        points.push([v.x + Math.cos(bend) * r, v.y + Math.sin(bend) * r]);
      }
      add(ribbon(points, (i) => (stops && i > 26 ? 27 * (1 - (i - 26) / 18.5) : 15 + i * 0.42), 3.4, (x, y) => base - 3 + flankAt(v, x, y)));
    }
    const lake = new THREE.CircleGeometry(48, 28).rotateX(-Math.PI / 2).translate(v.x, base + v.height - 38, v.y);
    add(lake);

    // Glowing cracks in the ground around the mountain.
    const random = createRandom(23);
    const crack = [];
    for (const d of world.decals) {
      if (d.island !== 'volcano' || d.beach || d.roll > 0.13 || world.nearRoad(d.x, d.y, 40)) continue;
      const turn = random() * 6.3;
      const line = Array.from({ length: 5 }, (_, i) => [d.x + Math.cos(turn) * (i - 2) * 12 + (random() - 0.5) * 9, d.y + Math.sin(turn) * (i - 2) * 12 + (random() - 0.5) * 9]);
      crack.push(ribbon(line, (i) => [0.5, 5, 6, 4, 0.5][i], 1.2, world.heightAt));
    }
    const kit = createKit();
    for (const g of crack) kit.add(g, '#ff6420', {}, { lit: true });
    scene.add(new THREE.Mesh(kit.build().glow, fire));
    return { material };
  }

  function ponds() {
    return world.ponds.map((p) => {
      const kit = createKit().add(shapes.tube(1, 1, 36), '#3fb0c8', { sx: p.rx * 0.98, sy: 1, sz: p.ry * 0.98 }, { shade: 1 });
      const random = createRandom(p.x);
      if (p.kind === 'pond') for (let i = 0; i < 12; i++) {
        const a = random() * 6.3;
        const r = 0.4 + random() * 0.42;
        const at = { x: Math.cos(a) * r * p.rx, y: 1, z: Math.sin(a) * r * p.ry };
        kit.add(shapes.tube(1, 1, 10), '#4e9f4a', { ...at, sx: 11, sy: 1.4, sz: 11 });
        if (i % 2) kit.add(shapes.ball, '#ffc3de', { ...at, y: 4, sx: 5, sy: 4, sz: 5 });
      }
      for (let i = 0; i < 26; i++) {
        const a = random() * 6.3;
        kit.add(shapes.tube(0.2, 1, 5), '#5f9a45', { x: Math.cos(a) * p.rx * 0.97, y: 10, z: Math.sin(a) * p.ry * 0.97, rz: (random() - 0.5) * 0.3, sx: 1.8, sy: 24 + random() * 14, sz: 1.8 });
      }
      const water = kit.mesh({ material: plain });
      water.position.set(p.x, world.heightAt(p.x + p.rx * 1.12, p.y) - 5, p.y);
      return water;
    });
  }

  /** Grass, flowers, pebbles and shells in 3D, gathered in squares so that far ones are not drawn. */
  function meadow() {
    const blades = (tint, tip, tall) => {
      const g = new THREE.BufferGeometry();
      const p = [];
      const c = [];
      const [low, high] = [new THREE.Color(tint), new THREE.Color(tip)];
      const half = low.clone().lerp(high, 0.55);
      for (let i = 0; i < 6; i++) {
        // A blade in two pieces: it rises, then bows outwards to a point.
        const a = i * 2.4;
        const [dx, dz] = [Math.cos(a), Math.sin(a)];
        const [wx, wz] = [Math.cos(a + 1.5) * 1.25, Math.sin(a + 1.5) * 1.25];
        const h = tall * (0.62 + (i % 3) * 0.2);
        const [r0, r1, r2] = [2.6, 4 + (i % 2), 8.4 + (i % 3) * 1.6];
        const [a0, b0] = [[dx * r0 - wx, 0, dz * r0 - wz], [dx * r0 + wx, 0, dz * r0 + wz]];
        const [a1, b1] = [[dx * r1 - wx * 0.8, h * 0.6, dz * r1 - wz * 0.8], [dx * r1 + wx * 0.8, h * 0.6, dz * r1 + wz * 0.8]];
        p.push(...a0, ...b0, ...b1, ...a0, ...b1, ...a1, ...a1, ...b1, dx * r2, h, dz * r2);
        for (const t of [low, low, half, low, half, half, half, half, high]) c.push(...t.toArray());
      }
      g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(p.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
      return g;
    };
    const flower = (tint) => {
      const kit = createKit().add(shapes.tube(1, 1, 4), '#5ba23f', { y: 5, sx: 0.7, sy: 11, sz: 0.7 });
      for (let i = 0; i < 5; i++) kit.add(shapes.lump(0, 0, 1), tint, { x: Math.cos(i * 1.257) * 2.6, y: 11, z: Math.sin(i * 1.257) * 2.6, sx: 2.1, sy: 0.9, sz: 2.1 }, { shade: 1 });
      return kit.add(shapes.lump(0, 0, 1), '#f5b54a', { y: 11.6, s: 1.5 }).build().body;
    };
    const stone = (tint) => createKit().add(shapes.lump(1, 0.18, 1), tint, { y: 1, sx: 5, sy: 3.2, sz: 4 }, { shade: 0.65 }).build().body;
    const kinds = {
      grass: blades('#6d9f49', '#b4d071', 11), tall: blades('#5f9444', '#a2c765', 15), dry: blades('#c2a765', '#efdc9c', 14), ash: blades('#64545a', '#978384', 12),
      white: flower('#fff9ee'), yellow: flower('#ffdf78'), pink: flower('#f7a8c0'), blue: flower('#b3a6ee'),
      pebble: stone('#b7b0a6'), shell: stone('#ffc9b4'), cinder: stone('#443840'),
    };
    const spots = new Map();
    const put = (kind, x, y, size) => {
      const key = `${kind}/${Math.floor(x / 350)}/${Math.floor(y / 350)}`;
      if (!spots.has(key)) spots.set(key, []);
      spots.get(key).push([x, y, size]);
    };
    const pick = (d) => {
      if (d.beach) return d.roll < 0.1 ? (d.island === 'volcano' ? 'cinder' : 'shell') : d.roll < 0.16 ? 'pebble' : null;
      if (d.island === 'green') return d.roll < 0.16 ? ['white', 'yellow', 'pink', 'blue'][Math.floor(d.variant * 4)] : d.roll < 0.6 ? 'grass' : 'tall';
      if (d.island === 'sand') return d.roll < 0.24 ? 'dry' : d.roll < 0.3 ? 'pebble' : null;
      return d.roll < 0.2 ? null : d.roll < 0.45 ? 'cinder' : d.roll < 0.52 ? 'ash' : null;
    };
    const random = createRandom(31);
    for (const d of world.decals) {
      const kind = pick(d);
      if (!kind || world.isBlocked(d.x, d.y, 4)) continue;
      const many = kind === 'grass' || kind === 'tall' ? 7 : kind === 'dry' ? 4 : 1;
      for (let i = 0; i < many; i++) {
        const [x, y] = i === 0 ? [d.x, d.y] : [d.x + (random() - 0.5) * 72, d.y + (random() - 0.5) * 72];
        if (i > 0 && (world.nearRoad(x, y, 27) || world.isBlocked(x, y, 2) || !world.islandAt(x, y) || world.islandAt(x, y).onBeach(x, y))) continue;
        if (Math.hypot((x - 1900) / 180, (y - 1514) / 94) < 1) continue;
        put(kind, x, y, 0.75 + random() * 0.6);
      }
    }
    const m = new THREE.Matrix4();
    const turn = new THREE.Matrix4();
    const grow = (into) => {
      for (const [key, list] of spots) {
        const kind = key.split('/')[0];
        const patch = new THREE.InstancedMesh(kinds[kind], kind === 'pebble' || kind === 'shell' || kind === 'cinder' ? plainMany : grassy, list.length);
        list.forEach(([x, y, size], i) => {
          m.makeScale(size, size, size).premultiply(turn.makeRotationY(x * 7.3 + y));
          m.setPosition(x, world.heightAt(x, y) - 0.4, y);
          patch.setMatrixAt(i, m);
        });
        patch.computeBoundingSphere();
        patch.receiveShadow = true;
        into.push(patch);
        scene.add(Isles.settle(patch));
      }
      spots.clear();
    };
    grow(patches);
    /** Sows the thicker growth: round every tuft that is there, `more` others. */
    return () => {
      const seeds = createRandom(47);
      for (const d of world.decals) {
        if (d.beach) continue;
        const kind = d.island === 'green' ? (d.roll < 0.6 ? 'grass' : 'tall') : d.island === 'sand' ? (d.roll < 0.34 ? 'dry' : null) : d.roll > 0.4 && d.roll < 0.56 ? 'ash' : null;
        if (!kind) continue;
        const more = { grass: 15, tall: 13, dry: 6, ash: 3 }[kind];
        for (let i = 0; i < more; i++) {
          const [x, y] = [d.x + (seeds() - 0.5) * 84, d.y + (seeds() - 0.5) * 84];
          const size = 0.55 + seeds() * 0.7;
          const land = world.islandAt(x, y);
          if (!land || land.onBeach(x, y) || world.nearRoad(x, y, 27) || world.isBlocked(x, y, 2)) continue;
          if (Math.hypot((x - 1900) / 180, (y - 1514) / 94) < 1) continue;
          put(kind, x, y, size);
        }
      }
      grow(lush);
    };
  }

  /** Leaves out small growth too far away to see. */
  function update(camera, reach) {
    for (const p of patches) p.visible = p.boundingSphere.center.distanceTo(camera.position) - p.boundingSphere.radius < reach;
    for (const p of lush) p.visible = thick && p.boundingSphere.center.distanceTo(camera.position) - p.boundingSphere.radius < reach * 0.7;
  }
  let thick = false;
  function setUltra(on) {
    thick = on;
    if (on && lush.length === 0) sow();
  }
  return { update, lava, setUltra };
}

Object.assign(Isles, { createTerrain, flankAt });
})();
