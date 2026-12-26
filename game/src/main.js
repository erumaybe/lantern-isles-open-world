// Boot and the one loop: reads input, moves the game in fixed 1/60 s steps, and paints: the 3D view on one
// canvas, the HUD on another above it. The game is on one of five screens: title, play, map, paused or over (the ending: ending.js).
//
// ?seed=N fixes the creatures; such a voyage always starts afresh and is never saved, unless &save=1 is there too. ?quality=auto|low|medium|high|ultra chooses the graphics for this visit, in place of the title's buttons.
// ?hero=voyager|assassin|archer with -m or -f after it chooses who sails, in place of the title's cards.
// ?shot=title|aiming|dodge|parry|king|beacon|walk|sail|ember|temple|guard|keeper|won|wonlate|night|dawn|lantern|herald|storm|fishing|shades|finale|ceremony|stats|credits|cave|shard|chain paints one staged moment and then sets
// window.__shotReady, for a screenshot.
(() => {
const Isles = (globalThis.Isles ??= {});
const { announce, createGame, NO_CONTROLS, step, STEP, createGround, createInput, createMaps, createView, createSound, tempo } = Isles;
const { bowPress, headingOf, DEFAULT_HERO, isHero, nextRole, roleOf, takeUp, heroBoxes } = Isles;
const { drawHud, dialogBox, drawLabels, drawEnding, drawPaused, drawQuality, drawTitle, titleButtons, known, qualityBoxes, readQuality, saveQuality, stageShot } = Isles;

const BEST_KEY = 'lantern-isles-fastest'; // seconds, the fewer the better
const SAVE_KEY = 'lantern-isles-voyage';
const KEPT_KEY = 'lantern-isles-voyage-before'; // the save before the last one, should that ever be unreadable
const HERO_KEY = 'lantern-isles-hero'; // who was chosen last
const SAVE_EVERY = 10; // seconds of play
const FIRST_SAVE = 20; // a new voyage this young does not yet take the place of an older save
const MAX_FRAME = 0.1; // a longer stall is dropped, not replayed
const TITLE_VIEW = { yaw: 0.1, pitch: 0.16, zoom: 0.72, shift: 0.17 }; // the title's hero stands right of its words
const HUD_H = 720; // the title, the map and the ending are laid out on a screen this tall, whatever its size
const PLAY_H = 840; // and what lies over the game on a taller one, which makes it smaller

const params = new URLSearchParams(window.location.search);
const seed = Number.parseInt(params.get('seed') ?? '', 10) || 1 + Math.floor(Math.random() * 1e9);
const canvas = document.getElementById('game');
const overlay = document.getElementById('hud');
const status = document.getElementById('status');

const keeps = !params.has('shot') && (!params.has('seed') || params.has('save'));
let ending = null; // the end of the voyage, while it is on the screen
let savedAt = 0; // the voyage's clock when it was last saved
let newBest = false;

let chosen = readHero(); // who sails on the next new voyage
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
let kept = readVoyage(); // {data, game}: the saved voyage the title offers, or null
let quality = params.has('quality') ? known(params.get('quality')) : readQuality();
if (quality !== 'auto') view.setQuality(quality);

function newGame() {
  return createGame(seed, { finale: true, hero: chosen });
}
function readHero() {
  const [role, sex] = (params.get('hero') ?? '').split('-');
  if (isHero({ role, sex: sex ?? 'm' })) return { role, sex: sex ?? 'm' };
  try {
    const last = keeps && JSON.parse(window.localStorage.getItem(HERO_KEY));
    if (isHero(last)) return { role: last.role, sex: last.sex };
  } catch {
    // no storage, or nothing chosen yet
  }
  return DEFAULT_HERO;
}
/** Takes a hero from the title's cards: they stand there at once, and are remembered for the next visit. */
function chooseHero(hero) {
  chosen = { role: chosen.role, sex: chosen.sex, ...hero };
  takeUp(game, chosen);
  game.sounds.push('pickup');
  if (!keeps) return;
  try {
    window.localStorage.setItem(HERO_KEY, JSON.stringify(chosen));
  } catch {
    // storage can be off
  }
}

function readBest() {
  try {
    return Number(window.localStorage.getItem(BEST_KEY)) || 0;
  } catch {
    return 0; // storage can be off; the best then lasts this visit only
  }
}
/** The newest save that can be read, ready to play; null when there is none. */
function readVoyage() {
  if (!keeps) return null;
  for (const key of [SAVE_KEY, KEPT_KEY]) {
    try {
      const data = JSON.parse(window.localStorage.getItem(key));
      const found = Isles.unpackGame(data);
      if (found) return { data, game: found };
    } catch {
      // no storage, or not a save: try the one before
    }
  }
  return null;
}
/** Keeps the voyage as it stands. A save is written whole or not at all, and the one before it is kept as well. */
function saveVoyage() {
  if (!keeps || ending || screen === 'title' || game.quests.clock < FIRST_SAVE) return;
  try {
    const text = JSON.stringify(Isles.packGame(game));
    const before = window.localStorage.getItem(SAVE_KEY);
    if (before) window.localStorage.setItem(KEPT_KEY, before);
    window.localStorage.setItem(SAVE_KEY, text);
    savedAt = game.quests.clock;
  } catch {
    // storage can be off or full; the voyage goes on without
  }
}
function saveBest(took) {
  newBest = false;
  if (best > 0 && took >= best) return;
  newBest = best > 0;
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
function handle({ presses, strike, click, released, holding, turn, wheel }) {
  if (presses.size > 0 || strike || click) sound.wake();
  if (presses.has('mute')) announce(game, sound.toggle() ? 'Sound on' : 'Sound off (N brings it back)');
  if (presses.has('music')) announce(game, sound.toggleMusic() ? 'Music on' : 'Music off (B brings it back)');
  const at = click && !pointer.locked() ? toHud(click) : null; // a locked pointer is nowhere on the screen
  if (screen === 'title') {
    const wanted = at && qualityBoxes(hud).find((box) => inside(box, at));
    const hero = at && heroBoxes(hud).find((box) => inside(box, at));
    if (presses.has('left') || presses.has('right')) chooseHero({ role: nextRole(chosen.role, presses.has('left') ? -1 : 1) });
    if (presses.has('other')) chooseHero({ sex: chosen.sex === 'm' ? 'f' : 'm' });
    if (wanted) chooseQuality(wanted.name);
    else if (hero) chooseHero(hero.pick);
    else if (!kept) {
      if (presses.has('confirm') || click) begin();
    } else {
      const pressed = titleButtons(hud).find((box) => inside(box, at))?.name;
      if (presses.has('confirm') || pressed === 'continue') resume();
      else if (presses.has('pick2') || pressed === 'new') begin();
    }
  } else if (screen === 'over') {
    const last = ending.stage === 'credits';
    if (last && presses.has('confirm')) {
      ending = null;
      chosen = { role: game.player.role, sex: game.player.sex }; // the same hero sets out again
      game = newGame();
      view.aim(TITLE_VIEW);
      begin();
    } else if (presses.has('pause') && ['stats', 'credits'].includes(ending.stage)) explore();
    else skip = presses.has('confirm') || presses.has('pause') || Boolean(click);
  } else if (screen === 'paused') {
    if ((presses.has('pause') && performance.now() - pointer.lostAt > 250) || presses.has('confirm') || click) screen = 'play';
  } else if (screen === 'map') {
    if (presses.has('map') || presses.has('pause')) screen = 'play';
    else if (at && !(inside(mapBox, at) && chooseOnMap(at))) screen = 'play'; // a click on anything else closes it
  } else if (presses.has('help')) hud.help = !(hud.help ?? game.time < Isles.HINTS_FOR);
  else if (presses.has('map') || (at && inside(miniBox, at))) screen = 'map';
  else if (presses.has('pause')) screen = 'paused';
  else {
    if ((turn.x || turn.y) && !game.dialog) view.orbit(turn.x, turn.y);
    if (wheel) view.zoomBy(1.1 ** wheel);
    const pick = picked(presses, at);
    const place = strike && 'x' in strike && !pointer.locked() ? toHud(strike) : null;
    const { bow } = roleOf(game.player);
    let attack = Boolean(strike) && !inside(miniBox, place) && !(game.dialog && inside(dialogBox(game, hud), place));
    let loose = false;
    hud.aiming = false;
    if (bow) {
      // A tap shoots as the button comes up; held a little longer it aims, and shoots when it is let go.
      nocked ||= attack;
      const meant = nocked ? bowPress(released ?? holding, released !== null) : null;
      attack = meant === 'tap';
      loose = meant === 'loose';
      hud.aiming = meant === 'aim';
      if (released !== null || holding === 0) nocked = false;
    }
    const [dodge, parry] = [presses.has('dodge'), presses.has('parry')];
    if (loose) return { loose, dodge, parry, aim: view.sight(game, bow.aimed.range).angle, flare: presses.has('flare'), interact: presses.has('interact'), eat: presses.has('eat'), pick };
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

/** Takes up the saved voyage where it was left. */
function resume() {
  game = kept.game;
  screen = 'play';
  savedAt = game.quests.clock;
  view.aim({ yaw: game.player.facing });
  announce(game, game.over ? 'Welcome back, Dawnkeeper. The isles are yours to explore' : `Welcome back! ${Isles.litCount(game.quests)} of 7 beacons burn. Follow the golden trail`);
}

/** Leaves the ending and lets the hero roam on, the next morning. */
function explore() {
  Isles.leaveEnding(game);
  ending = null;
  screen = 'play';
  view.aim({ yaw: game.player.facing });
  saveVoyage();
}

/** Leaves the title or the ending for play: the camera glides down behind the hero, who is told where to go. */
function begin() {
  if (screen === 'title') game.time = 0; // the title's wait is not part of the voyage
  game.player.facing = 0;
  savedAt = 0;
  screen = 'play';
  view.glide();
  announce(game, 'Welcome to Fernhollow! Follow the golden trail to Harbor Light');
}

/** Whether the bow has been taken in hand by the press that is still held. */
let nocked = false;

/**
 * The mouse belongs to the game while one plays: the pointer is locked, so that it can turn the camera without end. Esc gives it back and
 * pauses. A talk, the map and every other screen set it free, to click with. Where a browser will not lock it, moving it turns the camera all the same.
 */
const pointer = {
  wanted: false, freeing: false, lostAt: -1e9,
  locked: () => document.pointerLockElement === overlay,
  hold() {
    try {
      overlay.requestPointerLock()?.catch?.(() => {}); // refused, for instance just after Esc: the next click asks again
    } catch {
      // no such thing here
    }
  },
  follow(strike) {
    const wanted = screen === 'play' && !game.dialog;
    if (wanted && !pointer.locked() && (!pointer.wanted || strike)) pointer.hold();
    if (!wanted && pointer.locked()) {
      pointer.freeing = true;
      document.exitPointerLock();
    }
    pointer.wanted = wanted;
    const cursor = wanted ? 'crosshair' : 'default';
    if (overlay.style.cursor !== cursor) overlay.style.cursor = cursor;
  },
};
document.addEventListener('pointerlockchange', () => {
  if (pointer.locked()) return;
  if (!pointer.freeing && screen === 'play') {
    screen = 'paused';
    pointer.lostAt = performance.now();
    saveVoyage();
  }
  pointer.freeing = false;
});

/** Where a tap of the bow goes: what the camera looks at, else the nearest foe about there or close by, else straight ahead. */
function bowAim(range) {
  const { player } = game;
  const seen = view.sight(game, range);
  if (seen.foe) return seen.angle;
  const far = (c) => Math.hypot(c.x - player.x, c.y - player.y);
  const off = (c) => Math.cos(Math.atan2(c.y - player.y, c.x - player.x) - view.look.yaw);
  const foe = Isles.foesOf(game).filter((c) => far(c) < 110 || (far(c) < range && off(c) > 0.86)).sort((a, b) => far(a) - far(b))[0];
  return foe ? Math.atan2(foe.y - player.y, foe.x - player.x) : seen.angle;
}

/** A swing goes for the creature nearest the hero; with none in reach, the way the camera looks. */
function swingAim() {
  const { player } = game;
  const { bow } = roleOf(player);
  if (bow) return bowAim(bow.quick.range);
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
  const over = screen === 'play' || screen === 'paused';
  hud.scale = over ? Math.min(h / PLAY_H, w / 1180) : Math.min(h / HUD_H, w / 1080);
  Object.assign(hud, { w: w / hud.scale, h: h / hud.scale, css: hud.scale / ratio });
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, w, h);
  ctx.setTransform(hud.scale, 0, 0, hud.scale, 0, 0);
}

function paint(dt) {
  fitHud();
  view.draw(game, dt, ending && Isles.filmOf(game, ending));
  if (screen === 'over') {
    drawEnding(ctx, hud, game, ending, { best, newBest });
    return;
  }
  const { yaw } = view.look;
  if (screen !== 'map') drawLabels(ctx, game, hud, project, screen === 'title');
  if (screen === 'title') {
    drawTitle(ctx, hud, game.time, best, kept && Isles.describeSave(kept.data), chosen);
    Isles.drawHeroes(ctx, hud, chosen, Boolean(kept));
    drawQuality(ctx, hud, quality);
  } else drawHud(ctx, game, hud, project, yaw);
  if (screen !== 'map' && screen !== 'title') miniBox = maps.drawMini(ctx, game, hud, yaw);
  if (screen === 'map') mapBox = maps.drawFull(ctx, game, hud);
  if (screen === 'paused') drawPaused(ctx, hud);
}

/** Tells screen readers what the picture says. */
function speak() {
  const text = screen === 'play' ? (game.dialog ? `${game.dialog.who}: ${game.dialog.text}` : game.toast.text) : ending ? Isles.endingWords(game, ending) : `Lantern Isles: ${screen}`;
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
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.max(0, Math.min((now - last) / 1000, MAX_FRAME)); // the first frame's stamp can be older than `last`
    watchPace(now - last);
    last = now;
    const taken = input.take();
    let once = handle(taken);
    pointer.follow(taken.strike);
    if (screen === 'play') {
      // Keys mean directions on the screen; the game wants them on the map.
      const move = headingOf(input.direction(), view.look.yaw);
      hud.sight = roleOf(game.player).bow ? view.sight(game, roleOf(game.player).bow.aimed.range) : null;
      const steady = hud.aiming && !once?.loose ? { aiming: true, aim: hud.sight.angle } : {};
      owed += tempo(game.effects, dt);
      // A press waits for the next step when this frame has none.
      if (owed < STEP && once) pending = merge(pending, once);
      while (owed >= STEP) {
        step(game, { ...NO_CONTROLS, ...steady, ...merge(pending, once, steady), moveX: move.x, moveY: move.y });
        pending = null;
        once = null;
        owed -= STEP;
      }
      if (game.over && !game.crowned) finish();
      else if (game.quests.clock - savedAt > SAVE_EVERY || Isles.litCount(game.quests) !== litThen) saveVoyage();
      litThen = Isles.litCount(game.quests);
    } else if (screen === 'over') {
      Isles.stepEnding(game, ending, dt, skip);
      skip = false;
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
  let litThen = 0;
  requestAnimationFrame(frame);
}

/** The last beacon burns: the win is kept first, then the ending begins. A voyage has it once. */
function finish() {
  saveBest(game.quests.wonAt);
  saveVoyage();
  ending = Isles.startEnding(game);
  if (ending) screen = 'over';
}
let skip = false;

function merge(a, b, steady = {}) {
  if (!a || !b) {
    const { aim, ...rest } = a ?? b ?? {};
    return { ...rest, aim: aim ?? steady.aim ?? null };
  }
  return { attack: a.attack || b.attack, loose: a.loose || b.loose, dodge: a.dodge || b.dodge, parry: a.parry || b.parry, flare: a.flare || b.flare, aim: b.aim ?? a.aim ?? steady.aim ?? null, interact: a.interact || b.interact, eat: a.eat || b.eat, pick: b.pick ?? a.pick };
}

document.addEventListener('visibilitychange', () => {
  if (!document.hidden) return;
  if (screen === 'play') screen = 'paused';
  saveVoyage();
});
window.addEventListener('pagehide', saveVoyage);

view.aim(TITLE_VIEW);
game.player.facing = TITLE_VIEW.yaw + Math.PI - 0.5; // on the title the hero looks out at the player
const shot = params.get('shot');
if (shot) {
  if (shot !== 'title') game.player.facing = 0;
  const angle = stageShot(shot, game);
  if (angle) {
    ending = angle.ending ?? null;
    screen = ending ? 'over' : 'play';
    view.aim(angle);
    hud.help = false; // the key list is put away, as H does
    if (angle.sight) hud.sight = angle.sight;
  } else game.time = 2.4;
  paint(0);
  requestAnimationFrame(() => {
    paint(0);
    window.__shotReady = true;
  });
} else run();
Isles.peek = () => ({ game, look: view.look, screen, ending, kept: kept?.data ?? null, sound: sound.state(), quality: view.quality(), hud: { ...hud, miniBox }, chosen, locked: pointer.locked(), setting: quality, draws: view.renderer.info.render }); // for tools/browser-check.mjs
})();
