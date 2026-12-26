// Short-lived things that are only for show: spray, smoke, sparks, rings and rising words.
// z is height over the ground at (x, y).
(() => {
const Isles = (globalThis.Isles ??= {});
const LIMIT = 420;
const SLOW_PACE = 0.28;

function createEffects() {
  return { particles: [], words: [], flares: [], freeze: 0, slow: 0 };
}

function emit(effects, kind, x, y, z, options = {}) {
  if (effects.particles.length >= LIMIT) effects.particles.shift();
  effects.particles.push({ kind, x, y, z, vx: 0, vy: 0, vz: 0, fall: 0, size: 6, life: 1, age: 0, ...options });
}

function burst(effects, kind, x, y, z, count, speed, random, options = {}) {
  for (let i = 0; i < count; i++) {
    const a = random() * Math.PI * 2;
    const v = speed * (0.4 + random() * 0.6);
    emit(effects, kind, x, y, z, { vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: speed * (random() - 0.2), fall: speed, size: 3 + random() * 4, life: 0.5 + random() * 0.6, ...options });
  }
}

function say(effects, text, x, y, z, color = '#fff4c8', size = 20) {
  effects.words.push({ text, x, y, z, age: 0, color, size });
}

/** A star of light that flashes up and is gone. */
function flare(effects, x, y, z, size, life, color) {
  effects.flares.push({ x, y, z, size, life, color, age: 0 });
}

/** Real seconds in, game seconds out: a hit stops the game for a moment, and a parry slows it for a beat. */
function tempo(effects, dt) {
  const held = Math.min(effects.freeze, dt);
  effects.freeze -= held;
  const slowed = Math.min(effects.slow, dt - held);
  effects.slow -= slowed;
  return dt - held - slowed * (1 - SLOW_PACE);
}

function stepEffects(effects, dt) {
  for (const p of effects.particles) {
    p.age += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vz -= p.fall * dt;
    p.z = Math.max(1, p.z + p.vz * dt);
  }
  for (const w of effects.words) w.age += dt;
  for (const f of effects.flares) f.age += dt;
  effects.flares = effects.flares.filter((f) => f.age < f.life);
  effects.particles = effects.particles.filter((p) => p.age < p.life);
  effects.words = effects.words.filter((w) => w.age < 1.4);
}

Object.assign(Isles, { createEffects, emit, burst, say, flare, tempo, stepEffects });
})();
