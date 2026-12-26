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

Object.assign(Isles, { createGulls });
})();
