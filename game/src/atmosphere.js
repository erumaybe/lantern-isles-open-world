// The small lights and vapours in the air: halos round lamps, fireflies at dusk, embers over the volcano and along
// its lava, and smoke from the chimneys. All are cards that the graphics card moves by itself, in one draw.
(() => {
const Isles = (globalThis.Isles ??= {});
const THREE = globalThis.THREE;
const { createRandom } = Isles;
const [HALO, FIREFLY, EMBER, SMOKE] = [0, 1, 2, 3];

function createAtmosphere(scene, world, lampPosts, halo) {
  const random = createRandom(77);
  let [home, trait] = [[], []];
  /** `size` in world units, `pace` in lives a second (or how fast a firefly wanders). */
  const add = (kind, x, height, y, size, pace) => {
    home.push(x, height, y);
    trait.push(kind, random(), size, pace);
  };
  const ground = world.heightAt;
  for (const [x, y] of lampPosts) {
    add(HALO, x, ground(x, y) + 77, y, 105, 1);
    for (let i = 0; i < 6; i++) add(FIREFLY, x + (random() - 0.5) * 190, ground(x, y) + 16 + random() * 46, y + (random() - 0.5) * 190, 3.4, 0.5 + random() * 0.5);
  }
  for (const d of world.docks) add(HALO, d.shore.x + d.dx * 172 + d.dy * 25, world.deck + 65, d.shore.y + d.dy * 172 - Math.abs(d.dx) * 25, 95, 1);
  for (const h of world.houses) {
    const [cos, sin] = [Math.cos(h.turn), Math.sin(h.turn)];
    const foot = ground(h.x, h.y);
    add(HALO, h.x + cos * 42, foot + 44, h.y + sin * 42, 120, 1);
    // The chimney stands at (28, -17) of the house's own floor, front along `turn`.
    const [cx, cy] = [h.x + sin * 28 - cos * 17, h.y - cos * 28 - sin * 17];
    for (let i = 0; i < 5; i++) add(SMOKE, cx, foot + 134, cy, 21, 0.13);
  }
  for (const p of world.ponds) for (let i = 0; i < 16; i++) {
    const a = random() * 6.283;
    add(FIREFLY, p.x + Math.cos(a) * p.rx * (0.7 + random() * 0.5), ground(p.x + p.rx * 1.12, p.y) + 10 + random() * 34, p.y + Math.sin(a) * p.ry * (0.7 + random() * 0.6), 3.4, 0.5 + random() * 0.5);
  }
  // Mist where the falls meet the pond.
  const { cliff } = world;
  for (let i = 0; i < 16; i++) {
    const [out, side] = [66 + random() * 26, (random() - 0.5) * 76];
    add(SMOKE, cliff.x + Math.cos(cliff.turn) * out - Math.sin(cliff.turn) * side, ground(cliff.x, cliff.y) - 4, cliff.y + Math.sin(cliff.turn) * out + Math.cos(cliff.turn) * side, 34, 0.24);
  }
  for (const p of world.props) if (p.kind === 'bush' && random() < 0.5) add(FIREFLY, p.x + 16, ground(p.x, p.y) + 24 + random() * 22, p.y + 12, 3.4, 0.4 + random() * 0.6);
  // More along the paths one walks by night: round the harbour, the village green and the cave.
  for (const [x, y, wide, count] of [[2420, 1470, 230, 22], [1900, 1540, 260, 22], [world.cave.x, world.cave.y + 120, 200, 14], [1050, 1840, 200, 12], [880, 960, 200, 12]]) for (let i = 0; i < count; i++) {
    const [px, py] = [x + (random() - 0.5) * wide * 2, y + (random() - 0.5) * wide * 1.4];
    if (world.isWalkable(px, py)) add(FIREFLY, px, ground(px, py) + 14 + random() * 40, py, 3.4, 0.4 + random() * 0.6);
  }
  const v = world.volcano;
  for (let i = 0; i < 90; i++) add(EMBER, v.x + (random() - 0.5) * 90, ground(v.x, v.y) + v.height - 34, v.y + (random() - 0.5) * 90, 5 + random() * 6, 0.09 + random() * 0.1);
  for (const l of world.lava) for (let i = 2; i < l.points.length; i += 2) add(EMBER, l.points[i][0], ground(...l.points[i]) + 3, l.points[i][1], 2.6 + random() * 2, 0.16 + random() * 0.14);
  // A few drift low over the ash wherever one stands on Cinderpeak.
  for (const b of world.beacons) if (b.island === 'volcano') for (let i = 0; i < 34; i++) add(EMBER, b.x + (random() - 0.5) * 520, ground(b.x, b.y) + 2, b.y + (random() - 0.4) * 460, 2 + random() * 2.2, 0.1 + random() * 0.12);

  /** The cards gathered so far, as one draw; the next ones start a new one. */
  const gather = () => {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('home', new THREE.InstancedBufferAttribute(new Float32Array(home), 3));
    g.setAttribute('trait', new THREE.InstancedBufferAttribute(new Float32Array(trait), 4));
    g.instanceCount = home.length / 3;
    [home, trait] = [[], []];
    const cards = new THREE.Mesh(g, material);
    cards.frustumCulled = false;
    cards.renderOrder = 4;
    scene.add(cards);
    return cards;
  };
  const uniforms = { halo: { value: halo }, time: { value: 0 }, dark: { value: 0 }, air: { value: new THREE.Color() }, reach: { value: 4200 } };
  // Light adds and smoke covers, so colours come out already weighed: a glow leaves alpha at 0.
  const material = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: `
      attribute vec3 home; attribute vec4 trait; uniform float time, dark, reach; uniform vec3 air; varying vec2 vAt; varying vec4 vTint;
      void main() {
        float seed = trait.y; float size = trait.z; float strength; float pull = 2.0; vec3 p = home; vec3 tint; float cover = 0.0;
        float wander = time * trait.w + seed * 60.0;
        if (trait.x < 0.5) {
          strength = dark * (0.5 + 0.04 * sin(time * 7.0 + seed * 40.0)) * trait.w; tint = vec3(1.0, 0.62, 0.24); pull = 16.0;
        } else if (trait.x < 1.5) {
          p += vec3(sin(wander) * 26.0 + sin(wander * 2.3) * 8.0, sin(wander * 1.7 + seed * 9.0) * 11.0, cos(wander * 0.8 + seed * 5.0) * 26.0);
          strength = smoothstep(0.12, 0.5, dark) * (0.15 + 0.85 * smoothstep(-0.2, 0.7, sin(time * (1.4 + seed) + seed * 90.0))); tint = vec3(0.86, 1.0, 0.36); size *= 2.6;
        } else {
          float life = fract(time * trait.w + seed);
          if (trait.x < 2.5) {
            float big = step(4.6, size);
            float swirl = seed * 44.0 + life * 7.0;
            p += vec3(sin(swirl) * mix(16.0, 70.0, big) * life + 60.0 * life * life * big, life * mix(110.0, 330.0, big), cos(swirl * 1.2) * mix(16.0, 70.0, big) * life);
            strength = (1.0 - life) * smoothstep(0.0, 0.06, life) * (0.45 + 0.75 * dark) * (0.75 + 0.25 * sin(time * 13.0 + seed * 70.0)); tint = mix(vec3(1.0, 0.66, 0.24), vec3(1.0, 0.24, 0.05), life); size *= 1.7;
          } else {
            p += vec3(life * 30.0 + sin(seed * 20.0 + life * 5.0) * 5.0, life * 74.0, life * 12.0);
            strength = 0.3 * (1.0 - life) * smoothstep(0.0, 0.15, life); tint = air; cover = 1.0; size *= 0.55 + life * 1.5;
          }
        }
        vec4 at = viewMatrix * vec4(p, 1.0);
        float far = -at.z;
        strength *= 1.0 - smoothstep(reach * 0.6, reach, far);
        at.xyz *= 1.0 - min(pull, far * 0.3) / max(far, 1.0); // in front of the lamp it belongs to
        if (trait.x > 0.5 && trait.x < 2.5) size = min(size, far * 0.022);
        at.xy += position.xy * size * step(0.004, strength);
        vAt = position.xy + 0.5; vTint = vec4(tint * strength, cover * strength);
        gl_Position = projectionMatrix * at;
      }`,
    fragmentShader: `uniform sampler2D halo; varying vec2 vAt; varying vec4 vTint; void main() { float a = texture2D(halo, vAt).a;
      if (vTint.a > 0.0) { // smoke: an even puff, its colour weighed after the screen's curve
        a = smoothstep(0.0, 0.35, a) * vTint.a;
        gl_FragColor = vec4(vTint.rgb / vTint.a, a);
        #include <colorspace_fragment>
        gl_FragColor.rgb *= a;
        return;
      }
      gl_FragColor = vTint * a;
      #include <colorspace_fragment>
    }`,
  });
  gather();

  let more = null;
  /** Ultra's extra lights: wide soft halos, several times the fireflies, and a storm of embers. */
  function setUltra(on) {
    if (on && !more) {
      for (const [x, y] of lampPosts) {
        add(HALO, x, ground(x, y) + 77, y, 200, 0.014);
        for (let i = 0; i < 14; i++) add(FIREFLY, x + (random() - 0.5) * 320, ground(x, y) + 12 + random() * 70, y + (random() - 0.5) * 320, 3.6, 0.4 + random() * 0.6);
      }
      for (const d of world.docks) add(HALO, d.shore.x + d.dx * 172 + d.dy * 25, world.deck + 65, d.shore.y + d.dy * 172 - Math.abs(d.dx) * 25, 180, 0.014);
      for (const h of world.houses) add(HALO, h.x + Math.cos(h.turn) * 42, ground(h.x, h.y) + 44, h.y + Math.sin(h.turn) * 42, 210, 0.01);
      for (const p of world.ponds) for (let i = 0; i < 44; i++) {
        const a = random() * 6.283;
        add(FIREFLY, p.x + Math.cos(a) * p.rx * (0.3 + random()), ground(p.x + p.rx * 1.12, p.y) + 8 + random() * 50, p.y + Math.sin(a) * p.ry * (0.3 + random()), 3.6, 0.4 + random() * 0.6);
      }
      for (const d of world.decals) {
        if (d.island === 'green' && !d.beach && random() < 0.3) add(FIREFLY, d.x, ground(d.x, d.y) + 14 + random() * 46, d.y, 3.4 + random() * 0.8, 0.35 + random() * 0.6);
        if (d.island === 'volcano' && random() < 0.16) add(EMBER, d.x, ground(d.x, d.y) + 2, d.y, 1.8 + random() * 2.4, 0.09 + random() * 0.12);
      }
      for (let i = 0; i < 260; i++) add(EMBER, v.x + (random() - 0.5) * 100, ground(v.x, v.y) + v.height - 34, v.y + (random() - 0.5) * 100, 4.7 + random() * 6, 0.07 + random() * 0.12);
      for (const l of world.lava) for (const [x, y] of l.points) for (let i = 0; i < 2; i++) add(EMBER, x + (random() - 0.5) * l.width, ground(x, y) + 3, y + (random() - 0.5) * l.width, 2.2 + random() * 2.3, 0.13 + random() * 0.2);
      for (const b of world.beacons) if (b.island === 'volcano') for (let i = 0; i < 90; i++) add(EMBER, b.x + (random() - 0.5) * 560, ground(b.x, b.y) + 2, b.y + (random() - 0.4) * 500, 1.8 + random() * 2.6, 0.1 + random() * 0.14);
      more = gather();
    }
    if (more) more.visible = on;
  }

  function update(hour, time) {
    uniforms.time.value = time;
    uniforms.dark.value = hour.dark;
    uniforms.air.value.set('#f4ece2').lerp(hour.horizon, 0.35).multiplyScalar(1 - hour.dark * 0.45);
  }
  return { update, setUltra };
}

/** Up to `most` soft round points that the caller sets anew each frame, in one draw. */
function createPoints(scene, most) {
  const place = new Float32Array(most * 3);
  const tint = new Float32Array(most * 4);
  const size = new Float32Array(most);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(place, 3));
  g.setAttribute('tint', new THREE.BufferAttribute(tint, 4));
  g.setAttribute('size', new THREE.BufferAttribute(size, 1));
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { tall: { value: 720 } },
    vertexShader: 'attribute vec4 tint; attribute float size; varying vec4 vTint; uniform float tall; void main() { vTint = tint; vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; float wide = size * tall * 1.8 / max(1.0, -p.z); gl_PointSize = size < 15.0 ? min(wide, tall * 0.018) : wide; }',
    fragmentShader: `varying vec4 vTint; void main() { float r = length(gl_PointCoord - 0.5) * 2.0; float a = vTint.a * (1.0 - smoothstep(0.45, 1.0, r)); if (a < 0.01) discard; gl_FragColor = vec4(vTint.rgb, a);
      #include <colorspace_fragment>
    }`,
  });
  const points = new THREE.Points(g, material);
  points.frustumCulled = false;
  points.renderOrder = 5;
  scene.add(points);
  let n = 0;
  return {
    points,
    /** Starts a frame on a picture `tall` pixels high. */
    begin(tall) {
      material.uniforms.tall.value = tall;
      n = 0;
    },
    full: () => n >= most,
    put(x, y, z, color, alpha, wide) {
      place.set([x, y, z], n * 3);
      tint.set([color.r, color.g, color.b, alpha], n * 4);
      size[n++] = wide;
    },
    end() {
      g.setDrawRange(0, n);
      for (const name of ['position', 'tint', 'size']) g.attributes[name].needsUpdate = true;
    },
  };
}

Object.assign(Isles, { createAtmosphere, createPoints });
})();
