// Boot and the one loop: reads input, moves the game in fixed 1/60 s steps, and paints: the 3D view on one
// canvas, the HUD on another above it. The game is on one of five screens: title, play, map, paused or over.
//
// ?seed=N fixes the creatures. ?quality=auto|low|medium|high|ultra chooses the graphics for this visit, in place of the title's buttons.
// ?shot=title|dodge|parry|king|beacon|walk|sail|ember|temple|guard|keeper|won|wonlate|night|dawn|lantern|herald|storm|fishing|shades paints one staged moment and then sets
// window.__shotReady, for a screenshot.
(() => {
const Isles = (globalThis.Isles ??= {});
const { announce, createGame, NO_CONTROLS, step, STEP, createGround, createInput, createMaps, createView, createSound, tempo } = Isles;
const { drawHud, dialogBox, drawLabels, drawEnding, drawPaused, drawQuality, drawTitle, known, qualityBoxes, readQuality, saveQuality, stageShot } = Isles;

const BEST_KEY = 'lantern-isles-fastest'; // seconds, the fewer the better
const MAX_FRAME = 0.1; // a longer stall is dropped, not replayed
const TITLE_VIEW = { yaw: 0.1, pitch: 0.27, zoom: 1.18, shift: 0.2 }; // the title's hero stands right of its words
const HUD_H = 720; // the HUD is laid out on a screen this tall, whatever its size

const params = new URLSearchParams(window.location.search);
const seed = Number.parseInt(params.get('seed') ?? '', 10) || 1 + Math.floor(Math.random() * 1e9);
const canvas = document.getElementById('game');
const overlay = document.getElementById('hud');
const status = document.getElementById('status');

let game = newGame();
let view;
try {
  view = createView(canvas, game.world);
} catch (error) {
  document.getElementById('sorry').hidden = false; // no WebGL: say so rather than show an empty sea
  throw error;
}
const ctx = overlay.getContext('2d');
const hud = { w: 1280, h: HUD_H, scale: 1 };
const maps = createMaps(createGround(game.world), game.world);
const input = createInput(overlay);
const sound = createSound();
let screen = 'title';
let miniBox = null;
let mapBox = null;
let spoken = '';
let best = readBest();
let quality = params.has('quality') ? known(params.get('quality')) : readQuality();
if (quality !== 'auto') view.setQuality(quality);

function newGame() {
  return createGame(seed, { finale: true });
}

function readBest() {
  try {
    return Number(window.localStorage.getItem(BEST_KEY)) || 0;
  } catch {
    return 0; // storage can be off; the best then lasts this visit only
  }
}
function saveBest(took) {
  if (best > 0 && took >= best) return;
  best = took;
  try {
    window.localStorage.setItem(BEST_KEY, String(Math.round(took)));
  } catch {
    // see readBest
  }
}

function inside(box, p) {
  return box && p && p.x >= box.x && p.y >= box.y && p.x <= box.x + box.w && p.y <= box.y + box.h;
}

/** Sends the trail to the unlit beacon under a click on the full map; false when there is none. */
function chooseOnMap(p) {
  const x = (p.x - mapBox.x) / mapBox.scale;
  const y = (p.y - mapBox.y) / mapBox.scale;
  const beacon = game.quests.beacons.find((b) => !b.lit && Math.hypot(b.x - x, b.y - y) < 260);
  if (!beacon) return false;
  game.quests.chosen = beacon.id;
  game.routeAge = 99;
  step(game, NO_CONTROLS, 0);
  return true;
}

/** The option of the open talk that was clicked or whose number was pressed, or null. */
function picked(presses, at) {
  for (let i = 0; i < 5; i++) if (presses.has(`pick${i + 1}`)) return i;
  const hit = at && game.dialog ? dialogBox(game, hud).options.findIndex((o) => inside(o, at)) : -1;
  return hit < 0 ? null : hit;
}

/** Changes screens for this frame's presses; returns the swing and presses left for play. */
function handle({ presses, click, drag, wheel }) {
  if (presses.size > 0 || click) sound.wake();
  if (presses.has('mute')) announce(game, sound.toggle() ? 'Sound on' : 'Sound off (N brings it back)');
  if (presses.has('music')) announce(game, sound.toggleMusic() ? 'Music on' : 'Music off (B brings it back)');
  const at = click && toHud(click);
  if (screen === 'title') {
    const wanted = at && qualityBoxes(hud).find((box) => inside(box, at));
    if (wanted) chooseQuality(wanted.name);
    else if (presses.has('confirm') || click) begin();
  } else if (screen === 'over') {
    if (presses.has('confirm')) {
      game = newGame();
      view.aim(TITLE_VIEW);
      begin();
    } else if (presses.has('pause')) screen = 'play';
  } else if (screen === 'paused') {
    if (presses.has('pause') || presses.has('confirm') || click) screen = 'play';
  } else if (screen === 'map') {
    if (presses.has('map') || presses.has('pause')) screen = 'play';
    else if (at && !(inside(mapBox, at) && chooseOnMap(at))) screen = 'play'; // a click on anything else closes it
  } else if (presses.has('help')) hud.help = !(hud.help ?? game.time < Isles.HINTS_FOR);
  else if (presses.has('map') || (at && inside(miniBox, at))) screen = 'map';
  else if (presses.has('pause')) screen = 'paused';
  else {
    if (drag.x || drag.y) view.orbit(drag.x, drag.y);
    if (wheel) view.zoomBy(1.1 ** wheel);
    const pick = picked(presses, at);
    const onTalk = game.dialog && inside(dialogBox(game, hud), at);
    const attack = (Boolean(click) && !onTalk) || presses.has('attack');
    const [dodge, parry] = [presses.has('dodge'), presses.has('parry')];
    return { attack, dodge, parry, flare: presses.has('flare'), aim: attack || parry ? swingAim() : null, interact: presses.has('interact'), eat: presses.has('eat'), pick };
  }
  return null;
}

/** Takes a graphics setting from the title and keeps it for the session. */
function chooseQuality(name) {
  quality = name;
  saveQuality(name);
  view.setQuality(name);
  Object.assign(pace, { ms: 0, frames: 0, calm: 20 });
}

/** Leaves the title or the ending for play: the camera glides down behind the hero, who is told where to go. */
function begin() {
  if (screen === 'title') game.time = 0; // the title's wait is not part of the voyage
  screen = 'play';
  view.glide();
  announce(game, 'Welcome to Fernhollow! Follow the golden trail to Harbor Light');
}

/** A swing goes for the creature nearest the hero; with none in reach, the way the camera looks. */
function swingAim() {
  const { player } = game;
  const far = (c) => Math.hypot(c.x - player.x, c.y - player.y);
  const foe = Isles.foesOf(game).filter((c) => far(c) < 118).sort((a, b) => far(a) - far(b))[0];
  return foe ? Math.atan2(foe.y - player.y, foe.x - player.x) : view.look.yaw;
}

/** A point of the page (CSS pixels) in HUD units. */
const toHud = (p) => ({ x: p.x / hud.css, y: p.y / hud.css });
/** Where the camera sees a place in the world, in HUD units. */
function project(x, y, height) {
  const p = view.project(x, y, height);
  return { ...p, x: p.x / hud.css, y: p.y / hud.css };
}

function fitHud() {
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  const [w, h] = [Math.max(1, Math.round(window.innerWidth * ratio)), Math.max(1, Math.round(window.innerHeight * ratio))];
  if (overlay.width !== w || overlay.height !== h) Object.assign(overlay, { width: w, height: h });
  // A narrow window shrinks the HUD rather than squeezing its panels together.
  hud.scale = Math.min(h / HUD_H, w / 1080);
  Object.assign(hud, { w: w / hud.scale, h: h / hud.scale, css: hud.scale / ratio });
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, w, h);
  ctx.setTransform(hud.scale, 0, 0, hud.scale, 0, 0);
}

function paint(dt) {
  fitHud();
  view.draw(game, dt);
  const { yaw } = view.look;
  if (screen !== 'map') drawLabels(ctx, game, hud, project, screen === 'title');
  if (screen === 'title') {
    drawTitle(ctx, hud, game.time, best);
    drawQuality(ctx, hud, quality);
  } else drawHud(ctx, game, hud, project, yaw);
  if (screen !== 'map') miniBox = maps.drawMini(ctx, game, hud, yaw);
  if (screen === 'map') mapBox = maps.drawFull(ctx, game, hud);
  if (screen === 'paused') drawPaused(ctx, hud);
  if (screen === 'over') drawEnding(ctx, hud, game);
}

/** Tells screen readers what the picture says. */
function speak() {
  const text = screen === 'play' ? (game.dialog ? `${game.dialog.who}: ${game.dialog.text}` : game.toast.text) : `Lantern Isles: ${screen}`;
  if (text !== spoken) status.textContent = spoken = text;
}

/** Has the view draw less while frames come slower than about 40 a second. */
const pace = { ms: 0, frames: 0, calm: 20 };
function watchPace(ms) {
  if (ms > 400) return; // a hidden tab or a hitch says nothing about the pace
  if (pace.calm > 0) {
    pace.calm -= 1; // the first frames after a change also pay for the change
    return;
  }
  pace.ms += ms;
  pace.frames += 1;
  if (pace.ms < 900) return;
  if (pace.ms / pace.frames > 25) view.drawLess();
  Object.assign(pace, { ms: 0, frames: 0, calm: 8 });
}

function run() {
  let last = performance.now();
  let owed = 0;
  let ended = false;
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.max(0, Math.min((now - last) / 1000, MAX_FRAME)); // the first frame's stamp can be older than `last`
    watchPace(now - last);
    last = now;
    let once = handle(input.take());
    if (screen === 'play') {
      // Keys mean directions on the screen; the game wants them on the map.
      const { right, ahead } = input.direction();
      const [sin, cos] = [Math.sin(view.look.yaw), Math.cos(view.look.yaw)];
      const move = { x: cos * ahead - sin * right, y: sin * ahead + cos * right };
      owed += tempo(game.effects, dt);
      // A press waits for the next step when this frame has none.
      if (owed < STEP && once) pending = merge(pending, once);
      while (owed >= STEP) {
        step(game, { ...NO_CONTROLS, ...merge(pending, once), moveX: move.x, moveY: move.y });
        pending = null;
        once = null;
        owed -= STEP;
      }
      if (game.over && !ended) {
        screen = 'over';
        saveBest(game.quests.wonAt);
      }
      ended = game.over !== null;
    } else if (screen === 'title') {
      game.time += dt;
      view.look.yaw = TITLE_VIEW.yaw + 0.05 * Math.sin(game.time * 0.16); // a slow look round the bay
    }
    for (const name of game.sounds.splice(0)) sound.play(name);
    sound.follow(game, screen === 'play' || screen === 'map');
    paint(dt);
    speak();
  }
  let pending = null;
  requestAnimationFrame(frame);
}

function merge(a, b) {
  if (!a || !b) return a ?? b ?? {};
  return { attack: a.attack || b.attack, dodge: a.dodge || b.dodge, parry: a.parry || b.parry, flare: a.flare || b.flare, aim: b.aim ?? a.aim, interact: a.interact || b.interact, eat: a.eat || b.eat, pick: b.pick ?? a.pick };
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden && screen === 'play') screen = 'paused';
});

view.aim(TITLE_VIEW);
const shot = params.get('shot');
if (shot) {
  const angle = stageShot(shot, game);
  if (angle) {
    screen = game.over ? 'over' : 'play';
    view.aim(angle);
    hud.help = false; // the key list is put away, as H does
  } else game.time = 2.4;
  paint(0);
  requestAnimationFrame(() => {
    paint(0);
    window.__shotReady = true;
  });
} else run();
Isles.peek = () => ({ game, look: view.look, screen, sound: sound.state(), quality: view.quality(), setting: quality, draws: view.renderer.info.render }); // for tools/browser-check.mjs
})();
