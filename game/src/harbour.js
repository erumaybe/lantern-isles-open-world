// The boat's people: Marlow the Shipwright, who builds better hulls and lanterns out of coins, driftwood and glimmers, and the three
// friends on three islands who send cargo to one another by whoever has a boat.
(() => {
const Isles = (globalThis.Isles ??= {});
const { goodbye, TOWNSFOLK } = Isles;

/** What Marlow builds: each entry a list of steps, bought one after the other. */
const CRAFTS = {
  hull: { name: 'Swift Hull', gain: 'the boat sails faster', steps: [{ coins: 25, wood: 1 }, { coins: 45, wood: 2 }] },
  lamp: { name: 'Great Lantern', gain: 'its light reaches further', steps: [{ coins: 20, glimmer: 1 }, { coins: 35, glimmer: 2 }, { coins: 50, glimmer: 3 }] },
  lens: { name: 'Storm Lens', gain: 'flares cost less and burn twice as hard', steps: [{ coins: 30, glimmer: 3 }] },
};
const PARTS = { coins: 'coins', wood: 'driftwood', glimmer: 'glimmer' };
const ROMAN = ['I', 'II', 'III'];

/** Cargo between the islands; the three make a round trip. */
const CARGO = [
  { id: 'frames', what: 'lens frames', from: 'marlow', to: 'suli', coins: 20, glimmer: 1 },
  { id: 'glass', what: 'beacon glass', from: 'suli', to: 'ondra', coins: 25, glimmer: 1 },
  { id: 'iron', what: 'iron fittings', from: 'ondra', to: 'marlow', coins: 30, wood: 1 },
];

const TRADERS = [
  { id: 'marlow', who: 'Marlow the Shipwright', x: 2596, y: 1562, facing: 0.4, reach: 62, z: 78, lines: marlowTalk },
  { id: 'suli', who: 'Suli the Glassblower', x: 3600, y: 1262, facing: 2.9, reach: 62, z: 78, lines: suliTalk },
  { id: 'ondra', who: 'Ondra the Smith', x: 2410, y: 3050, facing: 2.6, reach: 62, z: 78, lines: ondraTalk },
];
TOWNSFOLK.push(...TRADERS);
const trader = (id) => TRADERS.find((t) => t.id === id);

const costText = (cost) => Object.entries(cost).map(([part, n]) => `${n} ${PARTS[part]}`).join(', ');

/** Builds the next step of a craft, when the bag has what it takes. Returns what to say. */
function craft(game, id) {
  const { bag } = game.player;
  const { name, gain, steps } = CRAFTS[id];
  const cost = steps[bag[id]];
  if (!cost) return `The ${name} cannot be made any better`;
  const short = Object.entries(cost).find(([part, n]) => bag[part] < n);
  if (short) return `Not enough ${PARTS[short[0]]}: ${bag[short[0]]}/${short[1]}`;
  for (const [part, n] of Object.entries(cost)) bag[part] -= n;
  bag[id] += 1;
  game.sounds.push('craft');
  return `Built: ${name}${steps.length > 1 ? ` ${ROMAN[bag[id] - 1]}` : ''}, ${gain}`;
}

/** The options about cargo a person has: to hand over what is for them, or to take what they send. */
function cargoOptions(game, id) {
  const { tasks, player: { bag } } = game;
  const options = [];
  const due = CARGO.find((c) => c.to === id && tasks[c.id] === 'active');
  if (due) options.push({
    label: `Hand over the ${due.what}  (${costText({ coins: due.coins, ...(due.glimmer && { glimmer: due.glimmer }), ...(due.wood && { wood: due.wood }) })})`,
    act() {
      tasks[due.id] = 'done';
      bag.cargo -= 1;
      bag.coins += due.coins;
      bag.glimmer += due.glimmer ?? 0;
      bag.wood += due.wood ?? 0;
      game.sounds.push('quest');
      return `Delivered!  +${due.coins} coins${due.glimmer ? '  +1 glimmer' : ''}${due.wood ? '  +1 driftwood' : ''}`;
    },
  });
  const sends = CARGO.find((c) => c.from === id && tasks[c.id] === 'new');
  if (sends) options.push({
    label: `Carry ${sends.what} to ${trader(sends.to).who.split(' ')[0]}  (${sends.coins} coins)`,
    act() {
      tasks[sends.id] = 'active';
      bag.cargo += 1;
      game.sounds.push('quest');
      return `New delivery: ${sends.what} for ${trader(sends.to).who}`;
    },
  });
  return options;
}

function marlowTalk(game) {
  const { bag } = game.player;
  const crafts = Object.entries(CRAFTS).filter(([id, c]) => bag[id] < c.steps.length).map(([id, c]) => ({ label: `${c.name}${c.steps.length > 1 ? ` ${ROMAN[bag[id]]}` : ''}  (${costText(c.steps[bag[id]])})`, act: () => craft(game, id) }));
  const cargo = cargoOptions(game, 'marlow');
  const have = `You have ${bag.coins} coins, ${bag.wood} driftwood, ${bag.glimmer} glimmer.`;
  if (crafts.length + cargo.length === 0) return { text: 'She is the finest boat on the Lantern Sea. There is nothing left to add!', options: [goodbye('Thank you')] };
  return { text: `Hull, lantern, lens: I build them all. Crates at sea hold driftwood, and shades leave glimmers. ${have}`, options: [...crafts, ...cargo] };
}

function suliTalk(game) {
  const options = cargoOptions(game, 'suli');
  const text = options.length > 0 ? 'I blow the glass for every beacon. But glass wants frames, and a boat to carry it!' : game.tasks.glass === 'active' ? 'Mind the waves with my glass! Ondra waits by the west dock of Cinderpeak.' : 'Keep near the beacons after dark. My glass holds their light in, and the shades out.';
  return { text, options: [...Isles.pearsOption(game), ...options, goodbye('Farewell')] };
}

function ondraTalk(game) {
  const options = cargoOptions(game, 'ondra');
  const text = options.length > 0 ? 'Welcome to the forge! The mountain gives me fire, and boats bring me the rest.' : game.tasks.iron === 'active' ? 'Those fittings are for Marlow, at the harbour of Fernhollow.' : 'They say a Herald rides the last storm. When it hides in the dark, flare your lantern at it.';
  return { text, options: [...options, goodbye('Farewell')] };
}

const cargoNews = ({ tasks }, id) => CARGO.some((c) => (c.from === id && tasks[c.id] === 'new') || (c.to === id && tasks[c.id] === 'active'));
/** The tracker's lines for cargo on its way. */
const cargoLines = ({ tasks }) => CARGO.filter((c) => tasks[c.id] === 'active').map((c) => ({ text: `Deliver ${c.what} to ${trader(c.to).who.split(' ')[0]}`, done: false, at: trader(c.to) }));

Object.assign(Isles, { CRAFTS, CARGO, TRADERS, craft, cargoNews, cargoLines });
})();
