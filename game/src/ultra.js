// What only the Ultra tier puts in the picture: wide glows round lit beacons and braziers, spray at the boat's bow,
// and dust where a dodge roll lands. It watches the game and never touches it, not even its dice.
(() => {
const Isles = (globalThis.Isles ??= {});
const THREE = globalThis.THREE;
const { createPoints, createRandom, LAMP_HEIGHT } = Isles;
const MOST = 500;
const DUST = { green: '#cdbb8c', sand: '#f0dcae', volcano: '#94827f' };

/** Long thin rays, for the star round a burning lamp. */
function rayTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.translate(128, 128);
  const fade = ctx.createRadialGradient(0, 0, 4, 0, 0, 126);
  for (const [at, a] of [[0, 0.8], [0.25, 0.3], [0.6, 0.08], [1, 0]]) fade.addColorStop(at, `rgba(255, 255, 255, ${a})`);
  ctx.fillStyle = fade;
  for (let i = 0; i < 14; i++) {
    const half = i % 2 ? 0.035 : 0.075;
    const long = i % 2 ? 90 : 126;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, long, (i / 14) * Math.PI * 2 - half, (i / 14) * Math.PI * 2 + half);
    ctx.fill();
  }
  return new THREE.CanvasTexture(canvas);
}

function createUltra(scene, world, halo) {
  const random = createRandom(101);
  let made = null; // the sprites and points, from when Ultra is first chosen
  const bits = [];
  let last = null; // the game, its time and the hero's roll as the last frame saw them
  let owed = 0;

  function make() {
    const rays = rayTexture();
    const sprite = (map, color) => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
      s.renderOrder = 4;
      scene.add(s);
      return s;
    };
    return {
      points: createPoints(scene, MOST),
      beacons: world.beacons.map((b) => ({ id: b.id, x: b.x, y: world.heightAt(b.x, b.y - 20) + LAMP_HEIGHT + 4, z: b.y - 20, glow: sprite(halo, '#ffae48'), star: sprite(rays, '#ffd58a') })),
      braziers: world.braziers.map((b) => ({ id: b.id, x: b.x, y: world.heightAt(b.x, b.y) + 60, z: b.y, glow: sprite(halo, '#ff8a30') })),
    };
  }

  function setUltra(on) {
    if (on) made ??= make();
    if (!made) return;
    for (const { glow, star } of [...made.beacons, ...made.braziers]) {
      glow.visible = on;
      if (star) star.visible = on;
    }
    made.points.points.visible = on;
    bits.length = 0;
    last = null;
  }

  /** Puts a glow at a flame, a little towards the camera so that the lamp's own housing does not cut it. */
  const toEye = new THREE.Vector3();
  function hold(sprite, at, camera, size, opacity) {
    toEye.set(camera.position.x - at.x, camera.position.y - at.y, camera.position.z - at.z);
    const far = toEye.length();
    sprite.position.set(at.x, at.y, at.z).addScaledVector(toEye, Math.min(30, far * 0.3) / far);
    sprite.scale.setScalar(size);
    sprite.material.opacity = opacity;
  }

  function glows(game, hour, camera) {
    const { time } = game;
    for (const spot of made.beacons) {
      const { lit } = game.quests.beacons.find((b) => b.id === spot.id);
      spot.glow.visible = spot.star.visible = lit;
      if (!lit) continue;
      // While a lamp is catching, its own flash is bright enough.
      const quiet = game.effects.flares.some((f) => f.x === spot.x && f.size > 300) ? 0.3 : 1;
      hold(spot.glow, spot, camera, 560 + Math.sin(time * 2.1 + spot.x) * 18, (0.2 + hour.dark * 0.4) * quiet);
      hold(spot.star, spot, camera, 430 + Math.sin(time * 3.3 + spot.x) * 22, (0.16 + hour.dark * 0.5) * quiet);
      spot.star.material.rotation = time * 0.05;
    }
    for (const spot of made.braziers) {
      spot.glow.visible = game.trials.braziers.find((b) => b.id === spot.id).lit;
      if (spot.glow.visible) hold(spot.glow, spot, camera, 310 + Math.sin(time * 11 + spot.x) * 14 + Math.sin(time * 17) * 8, 0.34 + hour.dark * 0.3);
    }
  }

  const add = (bit) => bits.length < MOST && bits.push({ age: 0, ...bit });

  /** Water thrown up on both sides of the bow, more of it the faster the boat goes. */
  function spray(hull, dt) {
    const speed = hull.speed / 330;
    if (speed < 0.25) return;
    owed += dt * 95 * speed;
    const [cos, sin] = [Math.cos(hull.heading), Math.sin(hull.heading)];
    for (; owed >= 1; owed -= 1) {
      const side = random() < 0.5 ? -1 : 1;
      const [on, off] = [58 - random() * 34, side * (7 + random() * 9)];
      const [out, along] = [side * (34 + random() * 62) * speed, hull.speed * (0.25 + random() * 0.4)];
      const mist = random() < 0.25;
      add({
        x: hull.x + cos * on - sin * off, y: hull.y + sin * on + cos * off, z: 3, vx: cos * along - sin * out, vy: sin * along + cos * out, vz: (44 + random() * 74) * speed,
        fall: mist ? 90 : 210, life: 0.5 + random() * 0.45, size: mist ? 11 + random() * 8 : 2.4 + random() * 3.2, grow: mist ? 1.4 : 0.2, alpha: mist ? 0.2 : 0.85, tint: '#f4ffff', floor: 0,
      });
    }
  }

  /** A ring of dust in the colour of the ground, rolling out from where the hero lands. */
  function puffs(player) {
    const floor = world.footingAt(player.x, player.y);
    const tint = DUST[world.nearestIsland(player.x, player.y).id];
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2 + random() * 0.3;
      const v = 48 + random() * 62;
      add({ x: player.x + Math.cos(a) * 8, y: player.y + Math.sin(a) * 8, z: floor + 3, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: 10 + random() * 26, fall: 24, drag: 2.6, life: 0.6 + random() * 0.45, size: 7 + random() * 8, grow: 1.7, alpha: 0.42, tint, floor });
    }
  }

  const color = new THREE.Color();
  function update(game, hour, camera, tall) {
    glows(game, hour, camera);
    const { player, boat, time } = game;
    // The game's own clock: a pause or a hit-stop holds the drops in the air too.
    const same = last?.game === game;
    const dt = same ? Math.max(0, Math.min(0.1, time - last.time)) : 0;
    if (!same) bits.length = 0;
    spray(boat, dt);
    if (same && last.roll > 0 && player.roll === 0 && !player.aboard) puffs(player);
    last = { game, time, roll: player.roll };
    made.points.begin(tall);
    for (let i = bits.length - 1; i >= 0; i--) {
      const b = bits[i];
      b.age += dt;
      const slow = Math.exp(-(b.drag ?? 0) * dt);
      b.vx *= slow;
      b.vy *= slow;
      b.vz -= b.fall * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z = Math.max(b.floor + 1, b.z + b.vz * dt);
      if (b.age >= b.life) {
        bits[i] = bits[bits.length - 1];
        bits.pop();
        continue;
      }
      const k = b.age / b.life;
      color.set(b.tint).multiplyScalar(1 - hour.dark * 0.45);
      made.points.put(b.x, b.z, b.y, color, b.alpha * (1 - k) * Math.min(1, k * 10 + 0.3), b.size * (1 + b.grow * k));
    }
    made.points.end();
  }
  return { update, setUltra };
}

Object.assign(Isles, { createUltra });
})();
