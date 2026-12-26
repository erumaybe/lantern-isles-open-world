// Keyboard and mouse, turned into what the player means: a direction, a turn of the camera, a swing, a roll,
// a parry, an E press, a click. A press of the mouse that moves is a drag and turns the camera; one that does not is a click.
(() => {
const Isles = (globalThis.Isles ??= {});
const MOVE_KEYS = {
  KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0],
};
const PRESS_KEYS = { KeyE: 'interact', KeyM: 'map', KeyH: 'help', KeyQ: 'eat', KeyJ: 'attack', Space: 'dodge', KeyF: 'parry', KeyR: 'flare', KeyB: 'music', Enter: 'confirm', Escape: 'pause', KeyP: 'pause', KeyN: 'mute', Digit1: 'pick1', Digit2: 'pick2', Digit3: 'pick3', Digit4: 'pick4', Digit5: 'pick5' };
const DRAG_FROM = 6; // CSS pixels a press may wander and still be a click

function createInput(surface) {
  const held = new Set();
  let presses = new Set();
  let click = null;
  let drag = { x: 0, y: 0 };
  let wheel = 0;
  let press = null;

  window.addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (!(event.code in MOVE_KEYS) && !(event.code in PRESS_KEYS)) return;
    event.preventDefault();
    if (event.repeat) return;
    held.add(event.code);
    if (event.code in PRESS_KEYS) presses.add(PRESS_KEYS[event.code]);
  });
  window.addEventListener('keyup', (event) => held.delete(event.code));
  window.addEventListener('blur', () => {
    held.clear();
    press = null;
  });
  surface.addEventListener('pointerdown', (event) => {
    if (press) return;
    press = { id: event.pointerId, button: event.button, x: event.clientX, y: event.clientY, fromX: event.clientX, fromY: event.clientY, dragging: false };
    try {
      surface.setPointerCapture(event.pointerId);
    } catch {
      // the pointer is already gone: the press simply ends at the next one
    }
  });
  // The right button parries as it goes down, even while the left one is held: a parry is a matter of moments.
  surface.addEventListener('mousedown', (event) => {
    if (event.button === 2) presses.add('parry');
  });
  surface.addEventListener('pointermove', (event) => {
    if (!press || event.pointerId !== press.id) return;
    if (!press.dragging && Math.hypot(event.clientX - press.fromX, event.clientY - press.fromY) < DRAG_FROM) return;
    press.dragging = true;
    drag.x += event.clientX - press.x;
    drag.y += event.clientY - press.y;
    press.x = event.clientX;
    press.y = event.clientY;
  });
  const release = (event) => {
    if (!press || event.pointerId !== press.id) return;
    if (event.type === 'pointerup' && !press.dragging && press.button === 0) click = { x: event.clientX, y: event.clientY };
    press = null;
  };
  surface.addEventListener('pointerup', release);
  surface.addEventListener('pointercancel', release);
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

  /** Everything pressed, clicked or dragged since the last call. */
  function take() {
    const taken = { presses, click, drag, wheel };
    presses = new Set();
    click = null;
    drag = { x: 0, y: 0 };
    wheel = 0;
    return taken;
  }

  return { direction, take };
}

Object.assign(Isles, { createInput });
})();
