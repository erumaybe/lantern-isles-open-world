// Gulls that wheel over the harbours and beaches by day. One instanced draw: the graphics card flies them.
(() => {
const Isles = (globalThis.Isles ??= {});
const THREE = globalThis.THREE;
const { createRandom } = Isles;
const FLOCKS = [[2700, 1470, 9], [3420, 1330, 7], [5380, 1240, 6], [3850, 1700, 5], [2440, 1800, 4]]; // x, y, how many

function createGulls(scene) {
  const random = createRandom(61);
  const g = new THREE.InstancedBufferGeometry();
  // Body along +X, then two wings of two pieces each; z is how far out on the wing a point lies.
  const points = [[9, 0, 0], [-8, 1, 1.8], [-8, 1, -1.8], [9, 0, 0], [-8, 1, -1.8], [-1, -2, 0], [9, 0, 0], [-1, -2, 0], [-8, 1, 1.8]];
  for (const s of [-1, 1]) points.push([4, 0, s], [-4, 0, s], [3, 0, s * 11], [-4, 0, s], [-3, 0, s * 11], [3, 0, s * 11], [3, 0, s * 11], [-3, 0, s * 11], [-5, 0, s * 23]);
  g.setAttribute('position', new THREE.Float32BufferAttribute(points.flat(), 3));
  const [home, flight] = [[], []];
  for (const [x, y, count] of FLOCKS) for (let i = 0; i < count; i++) {
    home.push(x + (random() - 0.5) * 260, 185 + random() * 150, y + (random() - 0.5) * 220);
    flight.push(random() * 6.28, 90 + random() * 170, (0.2 + random() * 0.14) * (random() < 0.5 ? -1 : 1), 0.85 + random() * 0.4);
  }
  g.setAttribute('home', new THREE.InstancedBufferAttribute(new Float32Array(home), 3));
  g.setAttribute('flight', new THREE.InstancedBufferAttribute(new Float32Array(flight), 4)); // phase, circle, pace, size
  g.instanceCount = home.length / 3;
  const uniforms = { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), time: { value: 0 }, day: { value: new THREE.Color() } };
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms, fog: true, side: THREE.DoubleSide,
    vertexShader: `attribute vec3 home; attribute vec4 flight; uniform float time; varying float vTip;
      #include <fog_pars_vertex>
      void main() {
        float a = flight.x + time * flight.z;
        float out_ = abs(position.z);
        // They beat their wings a while, then glide.
        float beat = sin(time * 7.0 + flight.x * 9.0) * smoothstep(-0.2, 0.5, sin(time * 0.7 + flight.x * 5.0));
        vec3 p = position * flight.w;
        p.y += (out_ * 0.16 + beat * out_ * 0.5 - max(0.0, out_ - 11.0) * (0.35 + beat * 0.3)) * flight.w;
        float bank = 0.35 * sign(flight.z);
        p.yz = mat2(cos(bank), sin(bank), -sin(bank), cos(bank)) * p.yz;
        vec2 ahead = vec2(-sin(a), cos(a)) * sign(flight.z);
        vec3 at = home + vec3(cos(a) * flight.y, sin(a * 2.0 + flight.x) * 16.0, sin(a) * flight.y);
        at += vec3(ahead.x * p.x - ahead.y * p.z, p.y, ahead.y * p.x + ahead.x * p.z);
        vTip = smoothstep(15.0, 21.0, out_);
        vec4 mvPosition = viewMatrix * vec4(at, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `uniform vec3 day; varying float vTip;
      #include <fog_pars_fragment>
      void main() { gl_FragColor = vec4(mix(vec3(0.97, 0.98, 1.0), vec3(0.22, 0.24, 0.3), vTip) * day, 1.0);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  }));
  mesh.frustumCulled = false;
  scene.add(mesh);
  /** They roost once it is dark. */
  function update(hour, time) {
    mesh.visible = hour.dark < 0.85;
    uniforms.time.value = time;
    uniforms.day.value.copy(hour.above).multiplyScalar(0.55).add(hour.sun.clone().multiplyScalar(hour.sunPower * 0.16));
  }
  return { update };
}

/** Butterflies over the meadows and gardens by day: two wings each, one instanced draw, flown by the graphics card. */
function createButterflies(scene, world) {
  const random = createRandom(83);
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([[0, 0, 0], [4.4, 0, 6.4], [-1, 0, 6], [0, 0, 0], [-1, 0, 6], [-4.6, 0, 4.2], [0, 0, 0], [-1, 0, -6], [4.4, 0, -6.4], [0, 0, 0], [-4.6, 0, -4.2], [-1, 0, -6]].flat(), 3));
  const [home, flight, tint] = [[], [], []];
  const colors = ['#ffb13d', '#fff2b0', '#8fc4ff', '#ff8fae', '#ffffff'].map((c) => new THREE.Color(c));
  const near = [[2300, 1450, 260, 14], [1900, 1560, 300, 14], [1420, 1330, 240, 12], [2520, 1470, 160, 6], [1700, 980, 240, 8], [900, 960, 220, 8], [1050, 1800, 220, 8], [4700, 1420, 200, 8]];
  for (const [x, y, wide, count] of near) for (let i = 0; i < count; i++) {
    const [px, py] = [x + (random() - 0.5) * wide * 2, y + (random() - 0.5) * wide * 1.4];
    if (!world.isWalkable(px, py)) continue;
    home.push(px, world.heightAt(px, py) + 18 + random() * 26, py);
    flight.push(random() * 6.28, 16 + random() * 34, 0.35 + random() * 0.4, 0.8 + random() * 0.5);
    tint.push(...colors[Math.floor(random() * colors.length)].toArray());
  }
  g.setAttribute('home', new THREE.InstancedBufferAttribute(new Float32Array(home), 3));
  g.setAttribute('flight', new THREE.InstancedBufferAttribute(new Float32Array(flight), 4)); // phase, circle, pace, size
  g.setAttribute('tint', new THREE.InstancedBufferAttribute(new Float32Array(tint), 3));
  g.instanceCount = home.length / 3;
  const uniforms = { time: { value: 0 }, day: { value: 1 } };
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms, side: THREE.DoubleSide,
    vertexShader: `attribute vec3 home, tint; attribute vec4 flight; uniform float time; varying vec3 vTint;
      void main() {
        float a = flight.x + time * flight.z;
        vec3 at = home + vec3(cos(a) * flight.y + sin(a * 2.7) * 9.0, sin(a * 3.1 + flight.x) * 8.0, sin(a * 1.3) * flight.y + cos(a * 3.3) * 7.0);
        float beat = abs(sin(time * 9.0 + flight.x * 7.0)) * 1.25;
        vec3 p = position * flight.w;
        p = vec3(p.x, abs(p.z) * sin(beat), p.z * cos(beat));
        vec2 ahead = normalize(vec2(-sin(a) * flight.y, cos(a * 1.3) * flight.y * 1.3) + 0.01);
        vec4 v = viewMatrix * vec4(at + vec3(ahead.x * p.x - ahead.y * p.z, p.y, ahead.y * p.x + ahead.x * p.z), 1.0);
        vTint = tint * (0.72 + 0.28 * step(0.5, abs(position.x)));
        gl_Position = -v.z > 900.0 ? vec4(0.0, 0.0, 2.0, 1.0) : projectionMatrix * v;
      }`,
    fragmentShader: `varying vec3 vTint; uniform float day; void main() { gl_FragColor = vec4(vTint * day, 1.0);
      #include <colorspace_fragment>
    }`,
  }));
  mesh.frustumCulled = false;
  scene.add(mesh);
  /** They fly by daylight, and not in the rain. */
  function update(hour, time, weather) {
    mesh.visible = hour.dark < 0.4 && weather.rain < 0.3;
    uniforms.time.value = time;
    uniforms.day.value = 1 - hour.dark * 0.6;
  }
  return { update };
}

Object.assign(Isles, { createGulls, createButterflies });
})();
