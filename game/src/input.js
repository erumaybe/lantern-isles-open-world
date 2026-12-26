// Keyboard and mouse, turned into what the player means: a direction, a turn of the camera, a stroke or a drawn bow, a roll,
// a parry, an E press, a click. Any movement of the mouse turns the camera, with no button held; main.js locks the pointer while one plays.
(() => {
const Isles = (globalThis.Isles ??= {});
const MOVE_KEYS = {
  KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0],
};
const PRESS_KEYS = { KeyE: 'interact', KeyM: 'map', KeyH: 'help', KeyQ: 'eat', Space: 'dodge', KeyF: 'parry', KeyR: 'flare', KeyB: 'music', Enter: 'confirm', Escape: 'pause', KeyP: 'pause', KeyN: 'mute', Digit1: 'pick1', Digit2: 'pick2', Digit3: 'pick3', Digit4: 'pick4', Digit5: 'pick5' };
/** What the walking keys mean on the title, where they choose a hero. */
const CHOICE_KEYS = { KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', KeyW: 'other', ArrowUp: 'other', KeyS: 'other', ArrowDown: 'other' };
const ATTACK_KEY = 'KeyJ';

function createInput(surface) {
  const held = new Set();
  let presses = new Set();
  let strike = null; // where the attack button went down, {x, y}; without a place when it was the key
  let click = null; // where the mouse was let go
  let released = null; // how many seconds the attack button had been down when it was let go
  let downAt = null; // when it went down, while it still is
  let turn = { x: 0, y: 0 };
  let wheel = 0;

  const press = (at) => {
    if (downAt !== null) return;
    strike = at;
    downAt = performance.now();
  };
  const letGo = () => {
    if (downAt === null) return;
    released = (performance.now() - downAt) / 1000;
    downAt = null;
  };

  window.addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (!(event.code in MOVE_KEYS) && !(event.code in PRESS_KEYS) && event.code !== ATTACK_KEY) return;
    event.preventDefault();
    if (event.repeat) return;
    held.add(event.code);
    if (event.code in PRESS_KEYS) presses.add(PRESS_KEYS[event.code]);
    if (event.code in CHOICE_KEYS) presses.add(CHOICE_KEYS[event.code]);
    if (event.code === ATTACK_KEY) press({});
  });
  window.addEventListener('keyup', (event) => {
    held.delete(event.code);
    if (event.code === ATTACK_KEY) letGo();
  });
  window.addEventListener('blur', () => {
    held.clear();
    downAt = null; // a drawn bow is put down, not loosed
  });
  // The right button parries as it goes down, even while the left one is held: a parry is a matter of moments.
  surface.addEventListener('mousedown', (event) => {
    if (event.button === 2) presses.add('parry');
    if (event.button === 0) press({ x: event.clientX, y: event.clientY });
  });
  window.addEventListener('mouseup', (event) => {
    if (event.button !== 0 || downAt === null) return;
    click = { x: event.clientX, y: event.clientY };
    letGo();
  });
  surface.addEventListener('mousemove', (event) => {
    turn.x += event.movementX;
    turn.y += event.movementY;
  });
  surface.addEventListener('contextmenu', (event) => event.preventDefault());
  surface.addEventListener('wheel', (event) => {
    event.preventDefault();
    wheel += Math.sign(event.deltaY);
  }, { passive: false });

  /** The held direction as seen on screen, {right, ahead}, at most one long. */
  function direction() {
    let right = 0;
    let ahead = 0;
    for (const code of held) {
      if (!(code in MOVE_KEYS)) continue;
      right += MOVE_KEYS[code][0];
      ahead += MOVE_KEYS[code][1];
    }
    right = Math.sign(right);
    ahead = Math.sign(ahead);
    const length = Math.hypot(right, ahead) || 1;
    return { right: right / length, ahead: ahead / length };
  }

  /** Everything pressed, clicked or moved since the last call, and how long the attack button has been held (0 when it is up). */
  function take() {
    const taken = { presses, strike, click, released, holding: downAt === null ? 0 : (performance.now() - downAt) / 1000, turn, wheel };
    presses = new Set();
    strike = click = released = null;
    turn = { x: 0, y: 0 };
    wheel = 0;
    return taken;
  }

  return { direction, take };
}

Object.assign(Isles, { createInput });
})();
