// Plays the running page with real key and mouse events in headless Chrome and checks what happens.
// Pictures go to out/check/. Run: node tools/browser-check.mjs [play | combat | folk | quests | sail | quality | ends | light | voyage | heroes | bow | look] [port]
import { mkdirSync, writeFileSync } from 'node:fs';
import { openBrowser } from './browser.mjs';

const out = new URL('../out/check/', import.meta.url);
mkdirSync(out, { recursive: true });
const only = process.argv[2];
const page = await openBrowser(Number(process.argv[3]) || 8081);
const down = (code, key) => page.send('Input.dispatchKeyEvent', { type: 'keyDown', code, key });
const up = (code, key) => page.send('Input.dispatchKeyEvent', { type: 'keyUp', code, key });
/** Waits until the game has seen the input: two frames, however long this computer takes to draw them. */
const seen = () => page.evaluate('new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done(1))))');
const key = async (code, text, ms = 60) => {
  await down(code, text);
  await page.wait(ms);
  await up(code, text);
  await page.wait(100);
  await seen();
};
const mouse = (type, x, y) => page.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1 });
const click = async (x, y) => {
  await mouse('mousePressed', x, y);
  await page.wait(30);
  await mouse('mouseReleased', x, y);
  await seen();
};
/** Moves the mouse, with no button held, as a hand does: in small steps. */
const move = (x, y) => page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'none', buttons: 0 });
const sweep = async (x, y, dx, dy) => {
  for (let i = 1; i <= 8; i++) await move(x + (dx * i) / 8, y + (dy * i) / 8);
  await page.wait(350); // the view eases after it
  await seen();
};
const keep = async (name) => writeFileSync(new URL(`${name}.jpg`, out), await page.picture(85));
const peek = (what) => page.evaluate(`(({ game, look, screen, draws, quality, setting, ending, kept, hud, chosen, locked }) => (${what}))(Isles.peek())`);
let failed = 0;
let running = ''; // the part under way
const check = (what, ok, got) => {
  if (!ok) failed += 1;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}: ${JSON.stringify(got)}`);
};
/** CHECK_QUALITY=low draws less while behaviour is checked, so that several parts can run side by side; the part about quality never uses it. */
const start = async (query, part = running) => {
  const eased = process.env.CHECK_QUALITY && part !== 'quality' && part !== 'sail' && !/quality=/.test(query);
  await page.open(eased ? `${query}&quality=${process.env.CHECK_QUALITY}` : query);
  for (let i = 0; i < 80 && (await page.evaluate('Boolean(globalThis.Isles?.peek)')) !== true; i++) await page.wait(100);
  await page.wait(400);
};
const rate = () => page.evaluate('new Promise((done) => { let n = 0; const t = performance.now(); (function f() { n++; if (performance.now() - t > 2000) done(n / 2); else requestAnimationFrame(f); })(); })');

const PARTS = {
  async play() {
    // Straight from the disk, as a double click opens it.
    await start(`${new URL('../game/index.html', import.meta.url)}?seed=1`);
    check('opens from disk on the title', (await peek('screen')) === 'title', await peek('screen'));
    await key('Enter', 'Enter');
    check('Enter starts', (await peek('screen')) === 'play', await peek('screen'));
    const a = await peek('[game.player.x, game.player.y, look.yaw]');
    await key('KeyW', 'w', 500);
    const b = await peek('[game.player.x, game.player.y]');
    const went = Math.atan2(b[1] - a[1], b[0] - a[0]);
    check('W walks the way the camera looks', Math.hypot(b[0] - a[0], b[1] - a[1]) > 40 && Math.abs(went - a[2]) < 0.35, [went, a[2], Math.hypot(b[0] - a[0], b[1] - a[1])]);
    await move(400, 300);
    await page.wait(350);
    const facing = await peek('look.yaw');
    await sweep(400, 300, 480, 0);
    const yaw = await peek('look.yaw');
    check('moving the mouse turns the camera, with no button held', yaw - facing > 0.8 && yaw - facing < 1.5, yaw - facing);
    check('and is not a swing', (await peek('game.player.swing')) === 0, await peek('game.player.swing'));
    const c = await peek('[game.player.x, game.player.y]');
    await key('KeyD', 'd', 350);
    const d = await peek('[game.player.x, game.player.y]');
    const side = Math.atan2(d[1] - c[1], d[0] - c[0]);
    check('D walks to the right of the turned camera', Math.cos(side - yaw - Math.PI / 2) > 0.8, [side, yaw]);
    await page.evaluate("(({ game }) => { const p = game.player; game.creatures.push(Isles.createCreature('slime', p.x + 50, p.y, Math.random)); p.health = 50; })(Isles.peek())");
    const foes = await peek('game.creatures.length');
    await click(700, 380);
    await keep('swing');
    await page.wait(350);
    await click(700, 380);
    await page.wait(350);
    await click(700, 380);
    await page.wait(200);
    check('clicks swing the sword and beat a slime', (await peek('game.creatures.length')) === foes - 1, [foes, await peek('game.creatures.length')]);
    const health = await peek('game.player.health');
    await key('KeyQ', 'q');
    check('Q eats bread', (await peek('game.player.health')) > health && (await peek('game.player.bag.bread')) === 0, [health, await peek('game.player.health')]);
    await key('KeyM', 'm');
    check('M opens the map', (await peek('screen')) === 'map', await peek('screen'));
    await keep('map');
    const dune = await page.evaluate('[...Array(1)].map(() => { const h = 590, w = (h * 6000) / 4300; return [(1280 - w) / 2 + (5180 * w) / 6000, 66 + (1250 * h) / 4300]; })[0]');
    await click(...dune);
    check('a click on the map picks a beacon', (await peek('game.quests.chosen')) === 'dune', await peek('game.quests.chosen'));
    await key('KeyM', 'm');
    await key('Escape', 'Escape');
    check('Esc pauses', (await peek('screen')) === 'paused', await peek('screen'));
  },
  async combat() {
    await start('?seed=1');
    await page.evaluate("HTMLElement.prototype.requestPointerLock = () => Promise.reject(new Error('refused'))"); // a browser that will not lock the pointer
    await key('Enter', 'Enter');
    const right = async (x, y) => {
      await page.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'right', buttons: 2, clickCount: 1 });
      await page.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'right', buttons: 0, clickCount: 1 });
    };
    /** Resolves in the page as soon as `what` holds, looked at once a frame. */
    const until = (what) => page.evaluate(`new Promise((done) => { const t = performance.now(); (function look() { const { game } = Isles.peek(); if (${what}) done(true); else if (performance.now() - t > 9000) done(false); else requestAnimationFrame(look); })(); })`);
    const face = (kind, more = '') => page.evaluate(`(({ game }) => { const p = game.player; Object.assign(p, { x: 4950, y: 1330, health: 100, stamina: 100 }); game.boat.x = 3395; const c = Isles.createCreature('${kind}', p.x + 58, p.y, Math.random); ${more} game.creatures = [c]; window.foe = c; })(Isles.peek())`);
    const from = await peek('game.player.x');
    await key('Space', ' ');
    check('Space rolls and costs stamina', (await peek('game.player.stamina')) < 100 && (await peek('game.player.swing')) === 0 && (await peek('game.player.x')) !== from, await peek('game.player.stamina'));
    // The press goes out when the glint shows, by way of Chrome's own input: as a quick player would.
    for (const [kind, more] of [['crab', ''], ['king', '']]) {
      let won = false;
      for (let i = 0; i < 4 && !won; i++) {
        await face(kind, more);
        await until("window.foe.state === 'strike' || (window.foe.state === 'windup' && Isles.blowIn(window.foe) < 0.22)");
        await right(640, 360);
        won = await until("window.foe.state === 'dazed' || window.foe.state === 'rest'") && (await peek("window.foe.state")) === 'dazed';
      }
      await keep(`parry-${kind}`);
      check(`right-click parries the ${kind}`, won && (await peek('game.player.health')) === 100, await peek('game.effects.words.map((w) => w.text)'));
      await click(640, 360);
      await seen();
      check('and the sword answers with a critical hit', await peek("game.effects.words.some((w) => w.text.includes('CRITICAL'))"), await peek('game.effects.words.map((w) => w.text)'));
      await keep(`critical-${kind}`);
    }
    await face('king', 'c.x = p.x + 170; c.turn = 1;');
    await until("window.foe.state === 'windup' && Isles.glinting(window.foe)");
    await keep('charge');
    await page.evaluate('(({ game }) => { game.creatures = []; })(Isles.peek())');
    const box = await peek('game.time');
    const mini = await peek('[(hud.miniBox.x + hud.miniBox.w / 2) * hud.css, (hud.miniBox.y + hud.miniBox.h / 2) * hud.css]');
    await click(...mini);
    check('a click on the minimap opens the full map', (await peek('screen')) === 'map', await peek('screen'));
    await keep('map-full');
    await click(1120, 120);
    check('another click closes it, and play goes on', (await peek('screen')) === 'play' && (await peek('game.time')) > box, await peek('screen'));
    await key('KeyM', 'm');
    await key('Escape', 'Escape');
    check('Esc closes the map too', (await peek('screen')) === 'play', await peek('screen'));
  },
  async folk() {
    await start('?seed=1');
    await key('Enter', 'Enter');
    check('the voyage opens with where to go', (await peek('game.toast.text')).includes('golden trail'), await peek('game.toast.text'));
    await page.wait(2500);
    check('the camera settles behind the hero', (await peek('Math.abs(look.shift)')) < 0.01 && (await peek('look.zoom')) === 1, await peek('[look.shift, look.zoom]'));
    await key('KeyH', 'h');
    await keep('keys-hidden');
    await key('KeyH', 'h');
    await page.evaluate('(({ game }) => { game.creatures.length = 0; Object.assign(game.player, { x: 2428, y: 1500 }); })(Isles.peek())');
    await seen();
    await key('KeyE', 'e');
    check('E talks to Wren', (await peek('game.dialog?.id')) === 'wren', await peek('game.dialog?.who'));
    await keep('wren');
    await key('KeyE', 'e');
    check('and takes the shell hunt', (await peek('game.tasks.shells')) === 'active', await peek('game.toast.text'));
    await page.evaluate('(({ game }) => { Object.assign(game.player, { x: 1450, y: 1320 }); game.player.bag.shells = 5; })(Isles.peek())');
    await page.wait(500);
    check('the falls are discovered', (await peek("game.found.has('falls')")) === true, await peek('game.toast.text'));
    await keep('falls');
    await page.evaluate("(({ game, look }) => { game.tasks.shells = 'done'; Object.assign(game.player, { x: game.boat.x, y: game.boat.y, aboard: true }); game.quests.clock = 690; look.set = false; })(Isles.peek())");
    await page.wait(900);
    await keep('lanterns');
  },
  async quests() {
    await start('?seed=3');
    await key('Enter', 'Enter');
    await page.evaluate("(({ game }) => { game.creatures.length = 0; Object.assign(game.player, { x: 1845, y: 1590 }); game.player.bag.coins = 20; })(Isles.peek())");
    await seen();
    await key('KeyE', 'e');
    check('E talks to the Keeper', (await peek('game.dialog?.id')) === 'keeper', await peek('game.dialog?.who'));
    await keep('talk');
    await key('KeyE', 'e');
    check('E takes the quest', (await peek('game.tasks.key')) === 'active' && !(await peek('Boolean(game.dialog)')), await peek('game.toast.text'));
    await page.evaluate('(({ game }) => { Object.assign(game.player, { x: 2010, y: 1550 }); })(Isles.peek())');
    await seen();
    await key('KeyE', 'e');
    await keep('shop');
    const box = await page.evaluate('(({ game, hud }) => { const b = Isles.dialogBox(game, hud).options[1]; return { x: b.x * hud.css, y: b.y * hud.css }; })(Isles.peek())');
    check('a talk sets the mouse free', (await peek('locked')) === false, await peek('locked'));
    await click(box.x + 60, box.y + 12);
    check('a click on the second line buys bread, without a swing', (await peek('game.player.bag.bread')) === 2 && (await peek('game.player.swing')) === 0, await peek('game.toast.text'));
    await key('Digit1', '1');
    check('1 buys oil', (await peek('game.player.bag.oil')) === 1 && (await peek('game.player.bag.coins')) === 7, await peek('game.toast.text'));
    const toBrazier = (n) => page.evaluate(`(({ game }) => { const b = game.trials.braziers.find((q) => q.sign === game.trials.order[${n}]); Object.assign(game.player, { x: b.x, y: b.y + 34 }); game.quests.chosen = 'fern'; })(Isles.peek())`);
    for (const n of [0, 1, 2]) {
      await toBrazier(n);
      await seen();
      await key('KeyE', 'e');
    }
    check('the right order of braziers lights Fern Light', await peek('game.quests.beacons.find((b) => b.id === "fern").lit'), await peek('game.toast.text'));
    await page.wait(500);
    await keep('sunbeam');
    await page.evaluate("(({ game }) => { Object.assign(game.player, { x: 4000, y: 3124 }); game.quests.chosen = 'ember'; })(Isles.peek())");
    await seen();
    await key('KeyE', 'e');
    await keep('pair');
    check('the first of the pair burns and counts down', await peek('game.trials.pairLeft > 0'), await peek('game.target.need'));
    await key('KeyM', 'm');
    await keep('map-quests');
  },
  async sail() {
    await start('?seed=1');
    await key('Enter', 'Enter');
    await page.wait(6000); // time to settle on what this computer can draw
    console.log(`quality ${await peek('quality')}  frames per second by the harbour: ${await rate()}  draws ${JSON.stringify(await peek('[draws.calls, draws.triangles]'))}`);
    // Walk to the dock's edge, then do the rest with keys alone.
    await page.evaluate('(({ game }) => { const d = game.world.dockById["green-dock"]; Object.assign(game.player, { x: d.tip.x - 40, y: d.tip.y }); })(Isles.peek())');
    await page.wait(500);
    await keep('dock');
    await key('KeyE', 'e');
    check('E boards the boat', await peek('game.player.aboard'), await peek('game.toast.text'));
    await down('KeyW', 'w');
    await page.wait(2200);
    await keep('sailing');
    await page.wait(1200);
    for (let i = 0; i < 12 && !(await peek('game.interaction?.kind === "land"')); i++) await page.wait(400);
    await up('KeyW', 'w');
    await page.wait(900);
    await key('KeyE', 'e');
    check('sails to the next island and E goes ashore', !(await peek('game.player.aboard')) && (await peek('game.world.nearestIsland(game.player.x, game.player.y).id')) === 'sand', await peek('game.toast.text'));
    await page.wait(700);
    await keep('ashore');
    await page.evaluate("(({ game }) => { Object.assign(game.player, { x: 3590, y: 1470, bag: { ...game.player.bag, oil: 2 } }); })(Isles.peek())");
    await page.wait(200);
    await key('KeyE', 'e');
    check('E lights Shell Light', await peek('game.quests.beacons.find((b) => b.id === "shell").lit'), await peek('game.toast.text'));
    await page.wait(500);
    await keep('lit');
    await page.evaluate("(({ game }) => { Object.assign(game.player, { x: 2720, y: 3130 }); game.quests.clock = 600; })(Isles.peek())");
    await page.wait(600);
    await keep('dusk');
    console.log(`quality ${await peek('quality')}  frames per second by the volcano at dusk: ${await rate()}  draws ${JSON.stringify(await peek('[draws.calls, draws.triangles]'))}`);
  },
  async quality() {
    await start('?seed=1');
    const box = (name) => page.evaluate(`(() => { const css = innerWidth / 1280; const b = Isles.qualityBoxes({ w: 1280, h: 720 }).find((q) => q.name === '${name}'); return [(b.x + b.w / 2) * css, (b.y + b.h / 2) * css]; })()`);
    check('the game opens on Auto', (await peek('setting')) === 'auto' && (await peek('quality')) !== 'ultra', await peek('[setting, quality]'));
    await click(...(await box('low')));
    check('a click on Low draws at the lowest level and stays on the title', (await peek('quality')) === 4 && (await peek('screen')) === 'title', await peek('[quality, screen]'));
    await click(...(await box('medium')));
    check('Medium starts in the middle', (await peek('quality')) >= 2, await peek('quality'));
    await click(...(await box('ultra')));
    check('Ultra draws Ultra', (await peek('quality')) === 'ultra' && (await peek('screen')) === 'title', await peek('quality'));
    await keep('title-ultra');
    await start('?seed=1');
    check('the choice is kept for the session', (await peek('setting')) === 'ultra' && (await peek('quality')) === 'ultra', await peek('setting'));
    await key('Enter', 'Enter');
    const points = (what) => page.evaluate(`new Promise((done) => { const t = performance.now(); let most = 0; (function look() { const { game, draws } = Isles.peek(); most = Math.max(most, draws.points - game.effects.particles.length); if (performance.now() - t > ${what}) done(most); else requestAnimationFrame(look); })(); })`);
    await key('Space', ' ');
    const dust = await points(2500);
    check('a roll lands in dust', dust >= 20, dust);
    await page.evaluate('(({ game }) => { const d = game.world.dockById["green-dock"]; Object.assign(game.player, { x: d.tip.x - 40, y: d.tip.y }); })(Isles.peek())');
    await seen();
    await key('KeyE', 'e');
    await down('KeyW', 'w');
    await page.wait(3000);
    check('time has run forwards since the first frame', (await peek('game.time >= game.quests.clock')), await peek('[game.time, game.quests.clock]'));
    const spray = await points(1500);
    await keep('spray-ultra');
    await up('KeyW', 'w');
    check('the bow throws up spray', spray >= 15, spray);
    check('Ultra stays Ultra, however slow', (await peek('quality')) === 'ultra', await peek('quality'));
    await start('?seed=1');
    await click(...(await box('auto')));
    await page.wait(5000);
    check('back on Auto, and never Ultra', (await peek('setting')) === 'auto' && typeof (await peek('quality')) === 'number', await peek('[setting, quality]'));
  },
  /** The lantern, the hunters, the Storm Herald, fishing, the workshop, the weather and the sound, with real keys. */
  async light() {
    await start('?seed=1');
    await key('Enter', 'Enter');
    const set = (what) => page.evaluate(`(({ game }) => { ${what} })(Isles.peek())`);
    check('the sound wakes with the first key', (await peek('1')) === 1 && (await page.evaluate('Isles.peek().sound.awake && Isles.peek().sound.music')) === true, await page.evaluate('Isles.peek().sound'));
    await key('KeyB', 'b');
    check('B turns the music off', (await page.evaluate('Isles.peek().sound.music')) === false, await peek('game.toast.text'));
    await key('KeyB', 'b');
    await key('KeyN', 'n');
    check('N turns all sound off', (await page.evaluate('Isles.peek().sound.muted')) === true, await peek('game.toast.text'));
    await key('KeyN', 'n');
    await set("game.creatures = []; game.quests.clock = 700; Object.assign(game.player, { x: 1420, y: 1795 }); for (const a of [2.6, -2.6]) Isles.raise(game, 200, a);");
    await page.wait(700);
    await keep('shades');
    const charge = await peek('game.light.charge');
    await key('KeyR', 'r');
    check('R flares the lantern', (await peek('game.light.charge')) < charge - 20 && (await peek('game.light.radius')) > 0, [charge, await peek('game.light.charge')]);
    await keep('flare');
    await set("Object.assign(game.player, { x: 3010, y: 2250, aboard: true }); Object.assign(game.boat, { x: 3010, y: 2250 }); game.weather.held = 'storm'; game.weather.storm = game.weather.rain = 1; game.weather.nextFlash = 0;");
    await page.wait(900);
    check('a storm at sea by night', (await peek('game.weather.storm')) > 0.9 && (await peek('game.light.state')) === 'lantern', await peek('game.light.state'));
    await keep('storm');
    await set("game.weather.held = null; Isles.setWeather(game, 'clear', false); game.weather.storm = game.weather.rain = 0; game.quests.clock = 100; game.boat.x = 2728; game.boat.y = 1566; Object.assign(game.player, { aboard: false, x: 2520, y: 1681 });");
    await seen();
    await key('KeyE', 'e');
    check('E casts a line', (await peek('game.fishing?.state')) === 'wait', await peek('game.toast.text'));
    await set('game.fishing.clock = 0.01;');
    await seen();
    await key('KeyE', 'e');
    check('and hooks the bite', (await peek('game.fishing?.state')) === 'reel', await peek('game.fishing?.fish'));
    await keep('fishing');
    for (let i = 0; i < 4 && (await peek('Boolean(game.fishing)')); i++) {
      await set('game.fishing.mark = game.fishing.zone + 0.1; game.fishing.way = 0.01;');
      await key('KeyE', 'e', 30);
    }
    check('and lands the fish', (await peek('game.player.bag.fish')) === 1, await peek('game.toast.text'));
    await set("Object.assign(game.player, { x: 2596, y: 1588 }); Object.assign(game.player.bag, { coins: 90, wood: 2, glimmer: 3 });");
    await seen();
    await key('KeyE', 'e');
    check('Marlow opens the workshop', (await peek('game.dialog?.id')) === 'marlow', await peek('game.dialog?.options.map((o) => o.label)'));
    await keep('workshop');
    await key('Digit2', '2');
    check('2 builds the greater lantern', (await peek('game.player.bag.lamp')) === 1, await peek('game.toast.text'));
    await set("game.dialog = null; for (const b of game.quests.beacons) b.lit = b.id !== 'dune'; game.creatures = []; Object.assign(game.player, { x: 5180, y: 1400 }); game.quests.clock = 620;");
    await page.wait(600);
    check('the Storm Herald comes for the seventh beacon', (await peek('game.herald?.beacon')) === 'dune', await peek('game.toast.text'));
    await page.wait(2600);
    await keep('herald');
    await set("Object.assign(game.herald, { shroud: true, phase: 2, health: 32, x: game.player.x + 80, y: game.player.y, state: 'cast', clock: 5 }); game.light.charge = 100; game.player.health = 100;");
    await seen();
    await keep('shroud');
    await key('KeyR', 'r');
    check('R tears its shroud', (await peek('game.herald.shroud')) === false, await peek('game.toast.text'));
    await set("Object.assign(game.herald, { shroud: false, phase: 3, health: 1, state: 'dazed', clock: 6, open: true }); Object.assign(game.player, { x: game.herald.x - 55, y: game.herald.y, health: 100 });");
    await seen();
    await click(700, 380);
    await page.wait(200);
    check('and the sword ends it', (await peek('game.heraldBeaten')) === true, await peek('game.toast.text'));
    await set('Object.assign(game.player, { x: 5180, y: 1284 });');
    await seen();
    await key('KeyE', 'e');
    check('then the last beacon wins the voyage', (await peek('game.over')) === 'won' && (await peek('screen')) === 'over', await peek('screen'));
  },
  async ends() {
    for (const [name, bonus] of [['won', true], ['wonlate', false]]) {
      await start(`?shot=${name}&seed=1`);
      check(`${name} screen`, (await peek('screen')) === 'over' && (await peek('game.over')) === 'won' && (await peek('game.quests.firstNight')) === bonus, await peek('[game.over, game.quests.firstNight]'));
      await keep(name);
    }
    // Night falls and passes on the running page, and play goes on.
    await start('?seed=1');
    await key('Enter', 'Enter');
    for (const [name, before, phase, day] of [['night', 647.5, 'Night', 1], ['old-deadline', 719.5, 'Night', 1], ['dawn', 899.5, 'Dawn', 2], ['next-day', 1019.5, 'Day', 2]]) {
      await page.evaluate(`(({ game }) => { game.quests.clock = ${before}; game.toast.age = 9; })(Isles.peek())`);
      // Until a second of the voyage has passed, however slowly this computer draws while it changes level.
      for (let i = 0; i < 60 && (await peek('game.quests.clock')) < before + 1; i++) await page.wait(100);
      const now = await peek('[screen, game.over, Isles.timeOfDay(game.quests.clock).phase, Isles.timeOfDay(game.quests.clock).day]');
      check(`${name}: play goes on`, JSON.stringify(now) === JSON.stringify(['play', null, phase, day]), now);
      await keep(name);
    }
    await page.send('Emulation.setDeviceMetricsOverride', { width: 900, height: 900, deviceScaleFactor: 1, mobile: false });
    await start('?shot=keeper&seed=1');
    await keep('narrow');
  },
  /** Saving, Continue, and the ending from the last light to the free roaming after it. */
  async voyage() {
    await start('?seed=1');
    await page.evaluate('localStorage.clear()');
    await start('?seed=1&save=1');
    check('with no save the title offers none', (await peek('kept')) === null, await peek('kept'));
    await key('Enter', 'Enter');
    await page.evaluate("(({ game }) => { game.creatures = []; game.quests.clock = 100; for (const id of ['harbor', 'moss']) Object.assign(game.quests.beacons.find((b) => b.id === id), { lit: true, litAt: 90 }); Object.assign(game.player.bag, { coins: 77, lamp: 1, shells: 2, shards: 1 }); Object.assign(game.tasks.chain.bram, { step: 1, active: true, from: 0 }); })(Isles.peek())");
    await page.wait(600);
    check('a lit beacon saves the voyage', (await page.evaluate("Boolean(localStorage.getItem('lantern-isles-voyage'))")) === true, await page.evaluate("(localStorage.getItem('lantern-isles-voyage') ?? '').length"));

    await start('?seed=1&save=1');
    check('the title now offers to continue', (await peek('screen')) === 'title' && (await peek('kept?.bag.coins')) === 77, await peek('[screen, kept?.bag.coins]'));
    await keep('continue');
    await key('Enter', 'Enter');
    const back = await peek('[screen, Isles.litCount(game.quests), game.player.bag.coins, game.player.bag.lamp, game.player.bag.shells, game.player.bag.shards, game.tasks.chain.bram.step]');
    check('Continue takes the voyage up where it was left', JSON.stringify(back) === JSON.stringify(['play', 2, 77, 1, 2, 1, 1]), back);
    await start('?seed=1');
    check('a voyage with a set seed starts afresh all the same', (await peek('kept')) === null && (await peek('game.player.bag.coins')) === 0, await peek('game.player.bag.coins'));
    await start('?seed=1&save=1');
    await key('Digit2', '2');
    check('New voyage starts afresh, and the save stays for now', (await peek('screen')) === 'play' && (await peek('Isles.litCount(game.quests)')) === 0 && (await page.evaluate("JSON.parse(localStorage.getItem('lantern-isles-voyage')).bag.coins")) === 77, await peek('Isles.litCount(game.quests)'));
    await page.evaluate("localStorage.setItem('lantern-isles-voyage-before', localStorage.getItem('lantern-isles-voyage')); localStorage.setItem('lantern-isles-voyage', '{\"v\":1,\"bag\"')");
    await start('?seed=1&save=1');
    check('a spoiled save gives way to the one before it', (await peek('kept?.bag.coins')) === 77, await peek('kept?.bag.coins'));
    await page.evaluate("localStorage.setItem('lantern-isles-voyage', 'x'); localStorage.setItem('lantern-isles-voyage-before', '[]')");
    await start('?seed=1&save=1');
    check('with both spoiled the title is as new', (await peek('kept')) === null && (await peek('screen')) === 'title', await peek('screen'));

    // The last light, on the running page.
    await key('Enter', 'Enter');
    await page.evaluate("(({ game }) => { game.creatures = []; game.quests.clock = 900; game.heraldBeaten = true; for (const b of game.quests.beacons) if (b.id !== 'harbor') Object.assign(b, { lit: true, litAt: 800 }); game.quests.chosen = 'harbor'; game.player.bag.oil = 3; const b = game.quests.beacons.find((q) => q.id === 'harbor'); Object.assign(game.player, { x: b.x, y: b.y + 62 }); })(Isles.peek())");
    await page.wait(500);
    await key('KeyE', 'e');
    for (let i = 0; i < 40 && (await peek('screen')) !== 'over'; i++) await page.wait(100);
    check('the last light begins the film', (await peek('screen')) === 'over' && (await peek('ending?.stage')) === 'film', await peek('[screen, ending?.stage, game.over]'));
    await page.wait(1500);
    await keep('film');
    for (const stage of ['ceremony', 'stats', 'credits']) {
      await key('Enter', 'Enter');
      check(`Enter goes on to the ${stage}`, (await peek('ending?.stage')) === stage, await peek('ending?.stage'));
      await page.wait(1200);
      await keep(stage);
    }
    await key('Escape', 'Escape');
    await page.wait(1500);
    check('Esc goes on exploring, with no second ending', (await peek('screen')) === 'play' && (await peek('ending')) === null && (await peek('game.over')) === 'won', await peek('[screen, ending, game.over]'));
    const x = await peek('[game.player.x, game.player.y]');
    await key('KeyW', 'w', 700);
    const y = await peek('[game.player.x, game.player.y]');
    check('and the hero still walks', Math.hypot(y[0] - x[0], y[1] - x[1]) > 10, Math.hypot(y[0] - x[0], y[1] - x[1]));
    await start('?seed=1&save=1');
    await key('Enter', 'Enter');
    await page.wait(700);
    check('nor does the ending come again after Continue', (await peek('screen')) === 'play' && (await peek('game.over')) === 'won' && (await peek('game.crowned')) === true, await peek('[screen, game.over, game.crowned]'));
    await page.evaluate('localStorage.clear()');
  },
  /** Choosing who sails, and that the choice is worn, kept and saved. */
  async heroes() {
    await start('?seed=1');
    await page.evaluate('localStorage.clear()');
    await start('?seed=1&save=1');
    const card = (what) => page.evaluate(`(({ hud }) => { const b = Isles.heroBoxes(hud).find((q) => q.pick.role === '${what}' || q.pick.sex === '${what}'); return [(b.x + b.w / 2) * hud.css, (b.y + b.h / 2) * hud.css]; })(Isles.peek())`);
    check('the title offers the Voyager first', (await peek('chosen.role + chosen.sex')) === 'voyagerm' && (await peek('screen')) === 'title', await peek('chosen'));
    for (const role of ['voyager', 'assassin', 'archer']) for (const sex of ['m', 'f']) {
      await click(...(await card(role)));
      await click(...(await card(sex)));
      check(`a click chooses the ${role} (${sex}) and stays on the title`, (await peek('game.player.role + game.player.sex')) === role + sex && (await peek('screen')) === 'title', await peek('[game.player.role, game.player.sex, screen]'));
      await page.wait(250);
      await keep(`hero-${role}-${sex}`);
    }
    await key('ArrowRight', 'ArrowRight');
    check('the arrow keys choose too', (await peek('chosen.role + chosen.sex')) === 'voyagerf', await peek('chosen'));
    await key('ArrowUp', 'ArrowUp');
    await key('ArrowRight', 'ArrowRight');
    check('and up or down is the other sex', (await peek('chosen.role + chosen.sex')) === 'assassinm', await peek('chosen'));
    await start('?seed=1&save=1');
    check('the choice is remembered on the next visit', (await peek('chosen.role + chosen.sex')) === 'assassinm', await peek('chosen'));
    await click(...(await card('archer')));
    await click(...(await card('f')));
    await key('Enter', 'Enter');
    check('the voyage begins with them', (await peek('screen')) === 'play' && (await peek('game.player.role + game.player.sex')) === 'archerf' && (await peek('game.player.maxHealth')) === 90, await peek('[screen, game.player.role]'));
    await page.evaluate("(({ game }) => { game.creatures = []; game.quests.clock = 100; Object.assign(game.quests.beacons[0], { lit: true, litAt: 90 }); })(Isles.peek())");
    await page.wait(500);
    check('the save holds them', (await page.evaluate("JSON.stringify(JSON.parse(localStorage.getItem('lantern-isles-voyage')).hero)")) === '{"role":"archer","sex":"f"}', await page.evaluate("localStorage.getItem('lantern-isles-voyage')?.slice(0, 40)"));
    await start('?seed=1&save=1');
    await click(...(await card('voyager')));
    await keep('continue-hero');
    await key('Enter', 'Enter');
    check('Continue sails on as the archer, whoever stands on the title', (await peek('game.player.role + game.player.sex')) === 'archerf' && (await peek('Isles.litCount(game.quests)')) === 1, await peek('[game.player.role, game.player.sex]'));
    await page.evaluate('localStorage.clear()');
  },
  /** The bow: a tap, a hold, letting go, and what breaks an aim. */
  async bow() {
    await start('?seed=1&hero=archer-m');
    await key('Enter', 'Enter');
    await page.wait(400);
    const field = (gap) => page.evaluate(`(({ game, look }) => { Object.assign(game.player, { x: 4950, y: 1330, health: 90, stamina: 100 }); game.boat.x = 3395; const c = Isles.createCreature('ember', 4950 + ${gap}, 1330, Math.random); c.age = 0; c.wanderFor = 99; game.creatures = [c]; window.foe = c; look.yaw = 0; look.owedYaw = 0; look.pitch = 0.2; look.owedPitch = 0; look.set = false; })(Isles.peek())`);
    await field(230);
    await page.wait(300);
    const wide = await peek('look.distance');
    await mouse('mousePressed', 640, 360);
    await page.wait(40);
    await mouse('mouseReleased', 640, 360);
    await page.evaluate("new Promise((done) => { const t = performance.now(); (function wait() { if (window.foe.health < 3 || performance.now() - t > 2500) done(1); else requestAnimationFrame(wait); })(); })");
    check('a tap shoots at once, without aiming', (await peek('window.foe.health')) === 2 && !(await peek('game.player.aiming')) && (await peek('look.aim')) < 0.1, await peek('[window.foe.health, look.aim]'));
    await field(230);
    await page.wait(700);
    const from = await peek('game.player.y');
    await mouse('mousePressed', 640, 360);
    // until full drawn, however slow the machine: up to 4 s
    await page.evaluate("new Promise((done) => { const t = performance.now(); (function wait() { const g = Isles.peek(); if ((g.game.player.draw === 1 && g.look.aim > 0.95) || performance.now() - t > 4000) done(1); else requestAnimationFrame(wait); })(); })");
    check('holding the button aims: the bow is drawn and the view comes in', (await peek('game.player.aiming')) && (await peek('game.player.draw')) === 1 && (await peek('look.distance')) < wide * 0.85, await peek('[game.player.draw, look.distance]'));
    await keep('aiming');
    const yaw = await peek('look.yaw');
    await move(500, 360);
    await page.wait(300);
    const at = await peek('look.yaw');
    await sweep(500, 360, 80, 0);
    const turned = (await peek('look.yaw')) - at;
    check('the mouse still turns the view while aiming, more finely', turned > 0.05 && turned < 0.14, turned);
    await down('KeyD', 'd');
    await page.wait(500);
    await up('KeyD', 'd');
    const slow = Math.abs((await peek('game.player.y')) - from);
    check('and one may step aside, slowly', slow > 8 && slow < 75 && (await peek('game.player.aiming')), slow);
    await page.evaluate('(({ look, game }) => { look.pitch = 0.3; look.owedPitch = 0; })(Isles.peek())');
    await page.wait(300);
    // An ember steps to where the ring in the middle of the picture lies.
    await page.evaluate('(({ hud, game }) => { const a = hud.sight.angle; Object.assign(window.foe, { x: game.player.x + Math.cos(a) * 230, y: game.player.y + Math.sin(a) * 230, state: "rest", move: "flare", clock: 9 }); })(Isles.peek())');
    await page.wait(300);
    check('the ring turns red over a foe', (await peek('hud.sight.foe?.kind')) === 'ember', await peek('hud.sight.foe?.kind'));
    await keep('aiming-foe');
    await mouse('mouseReleased', 640, 360);
    await seen();
    const flew = await peek('game.arrows.length + game.stats.foes');
    await page.wait(500);
    check('letting go looses a full-drawn arrow, which fells an ember', flew > 0 && (await peek('window.foe.health')) === 0, await peek('[window.foe.health, game.stats.foes]'));
    await page.wait(500);
    check('and the view goes back', !(await peek('game.player.aiming')) && (await peek('look.aim')) < 0.15, await peek('look.aim'));
    await down('KeyJ', 'j');
    await page.wait(900);
    check('J held aims as the mouse does', await peek('game.player.aiming'), await peek('game.player.draw'));
    await key('Space', ' ');
    check('Space rolls out of an aim', (await peek('game.player.stamina')) < 90, await peek('game.player.stamina'));
    await up('KeyJ', 'j');
  },
  /** The mouse-look: free movement turns the camera, Esc and the other screens give the pointer back. */
  async look() {
    await start('?seed=1');
    check('on the title the mouse is free', (await peek('locked')) === false, await peek('locked'));
    const before = await peek('look.pitch');
    await sweep(500, 300, 200, 60);
    check('and does not move the view', (await peek('look.pitch')) === before, await peek('look.pitch'));
    await click(260, 620);
    await page.wait(500);
    check('a click begins the voyage and locks the pointer', (await peek('screen')) === 'play' && (await peek('locked')) === true, await peek('[screen, locked]'));
    await move(400, 300);
    await page.wait(400);
    const [yaw, pitch] = await peek('[look.yaw, look.pitch]');
    await sweep(400, 300, 200, 0);
    const right = await peek('look.yaw');
    check('mouse to the right: the view turns right', right - yaw > 0.4 && right - yaw < 0.56, right - yaw);
    await sweep(600, 300, -200, 0);
    check('mouse to the left: it turns back', Math.abs((await peek('look.yaw')) - yaw) < 0.03, (await peek('look.yaw')) - yaw);
    await sweep(400, 300, 0, 120);
    check('mouse down: it looks down', (await peek('look.pitch')) - pitch > 0.12, (await peek('look.pitch')) - pitch);
    check('and no blow was struck', (await peek('game.player.swing')) === 0 && (await peek('game.stats.foes')) === 0, await peek('game.player.swing'));
    // Frame by frame, the turn eases in and dies away: no jump holds more than its share.
    const watching = page.evaluate('new Promise((done) => { const seen = []; const t = performance.now(); (function f() { seen.push([performance.now(), Isles.peek().look.yaw]); if (performance.now() - t > 2200) done(seen); else requestAnimationFrame(f); })(); })');
    for (let i = 1; i <= 40; i++) {
      await move(400 + i * 6, 420);
      await page.wait(8);
    }
    const seenYaw = await watching;
    const steps = seenYaw.slice(1).map(([t, y], i) => (y - seenYaw[i][1]));
    const total = seenYaw.at(-1)[1] - seenYaw[0][1];
    check('a sweep turns it in many small steps, never back', steps.every((s) => s > -1e-3) && Math.max(...steps) < total * 0.4 && steps.filter((s) => s > 0.002).length >= 6, [total, Math.max(...steps), steps.filter((s) => s > 0.002).length]);
    const facing = await peek('[look.yaw, game.player.x, game.player.y]');
    await key('KeyW', 'w', 500);
    const went = await peek('[game.player.x, game.player.y]');
    check('W walks where the view now looks', Math.cos(Math.atan2(went[1] - facing[2], went[0] - facing[1]) - facing[0]) > 0.9, facing[0]);
    await key('KeyM', 'm');
    check('the map sets the mouse free', (await peek('screen')) === 'map' && (await peek('locked')) === false, await peek('[screen, locked]'));
    await key('KeyM', 'm');
    await page.wait(300);
    check('and takes it again when it closes, with no pause between', (await peek('screen')) === 'play' && (await peek('locked')) === true, await peek('[screen, locked]'));
    await page.evaluate('(() => { document.exitPointerLock(); })()'); // what the browser does on Esc
    await page.wait(300);
    check('Esc gives the mouse back and pauses', (await peek('screen')) === 'paused' && (await peek('locked')) === false, await peek('[screen, locked]'));
    await keep('paused');
    await click(640, 360);
    await page.wait(300);
    check('a click goes on, with the mouse', (await peek('screen')) === 'play' && (await peek('locked')) === true, await peek('[screen, locked]'));
    // The clock on the screen is the game's own.
    await page.evaluate('(({ game }) => { game.quests.clock = 456; })(Isles.peek())');
    await seen();
    await keep('clock');
    // At the helm the mouse looks round, and the boat goes where W is told to.
    await page.evaluate('(({ game }) => { Object.assign(game.player, { x: 2900, y: 2000, aboard: true }); Object.assign(game.boat, { x: 2900, y: 2000, heading: 0, speed: 0 }); })(Isles.peek())');
    await sweep(400, 420, -240, 0);
    await key('KeyW', 'w', 1800);
    const [course, view] = await peek('[game.boat.heading, look.yaw]');
    check('the boat steers by the view', Math.cos(course - view) > 0.85, [course, view]);
  },
};

try {
  for (const [name, part] of Object.entries(PARTS)) {
    if (only && only !== name) continue;
    running = name;
    await part();
  }
  const outside = page.requests.filter((u) => !/^(http:\/\/localhost:|data:|blob:|about:|file:)/.test(u));
  check('no request leaves the game', outside.length === 0, outside);
  check('no page errors', page.problems.length === 0, [...new Set(page.problems)]);
} finally {
  await page.close();
}
process.exitCode = failed > 0 ? 1 : 0;
