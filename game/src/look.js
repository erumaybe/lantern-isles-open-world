// Looking about with the mouse: moving it turns the camera round the hero, with no button held. The page (main.js, scene.js) and the bot
// (tools/play-check.mjs) both turn their view and work out their steps with what is here.
(() => {
const Isles = (globalThis.Isles ??= {});
/** Radians for each pixel the mouse moves, how fast the view catches up with it (smooth, yet at once), and how much finer it goes while aiming. */
const LOOK = { yaw: 0.0024, pitch: 0.0018, follow: 26, aiming: 0.5, least: -0.12, most: 1.25, jump: 240 };
const HOLD = 0.22; // seconds the button is down before a tap becomes an aim

/** `yaw` along the map (0 is east), `pitch` down; `owedYaw` and `owedPitch` are still on their way. */
const createLook = (yaw = 0, pitch = 0.3) => ({ yaw, pitch, owedYaw: 0, owedPitch: 0 });

/** Takes in a movement of the mouse, in CSS pixels. A single wild leap, as some browsers report, is cut short. */
function turnLook(look, dx, dy, aiming = false) {
  const fine = aiming ? LOOK.aiming : 1;
  const cut = (v) => Math.max(-LOOK.jump, Math.min(LOOK.jump, v));
  look.owedYaw += cut(dx) * LOOK.yaw * fine;
  const pitch = Math.max(LOOK.least, Math.min(LOOK.most, look.pitch + look.owedPitch + cut(dy) * LOOK.pitch * fine));
  look.owedPitch = pitch - look.pitch;
}
/** Lets the view catch up: most of the way within a few frames, however long a frame is. */
function easeLook(look, dt) {
  const k = 1 - Math.exp(-LOOK.follow * dt);
  look.yaw += look.owedYaw * k;
  look.pitch += look.owedPitch * k;
  look.owedYaw *= 1 - k;
  look.owedPitch *= 1 - k;
}
/** A direction on the screen as one on the map, for a camera that looks along `yaw`. */
const headingOf = ({ right, ahead }, yaw) => ({ x: Math.cos(yaw) * ahead - Math.sin(yaw) * right, y: Math.sin(yaw) * ahead + Math.cos(yaw) * right });

/** What a press of the attack button means for a bow: nothing yet, a hold to aim, or on letting go a quick shot or an aimed one. */
const bowPress = (heldFor, released) => (released ? (heldFor < HOLD ? 'tap' : 'loose') : heldFor >= HOLD ? 'aim' : null);

Object.assign(Isles, { LOOK, HOLD, createLook, turnLook, easeLook, headingOf, bowPress });
})();
