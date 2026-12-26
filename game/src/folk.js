// The people with something to say: the Keeper, the merchant, the pilgrim and the townsfolk (villagers.js), their short quests, and the talk box.
// A talk is {id, who, text, options}; E takes the first option, 1 to 5 any of them, and walking away ends it.
(() => {
const Isles = (globalThis.Isles ??= {});
const { cargoLines, cargoNews, goodbye: leave, shellQuestLine, TOWNSFOLK, villagerNews } = Isles;
const { OIL_PRICE, BREAD_PRICE, BLADE_PRICE, ELDER, MARKET, PILGRIM } = Isles;

const SLIMES_WANTED = 3;
const TALK_REACH = 130; // further away than this, the talk is over

const FOLK = [
  { id: 'keeper', who: 'The Keeper', x: ELDER.x, y: ELDER.y, reach: 72, z: 78, lines: keeperTalk },
  { id: 'merchant', who: 'The Merchant', x: MARKET.x, y: MARKET.y + 10, reach: 84, z: 104, lines: merchantTalk },
  { id: 'pilgrim', who: 'The Pilgrim', x: PILGRIM.x, y: PILGRIM.y, reach: 66, z: 78, lines: pilgrimTalk },
  ...TOWNSFOLK,
];

/** Each quest is 'new', 'active' or 'done'. */
const createTasks = () => ({ key: 'new', slimes: 'new', parcel: 'new', shells: 'new', frames: 'new', glass: 'new', iron: 'new', slimesBeaten: 0, chain: Isles.createChains() });

function finish(game, text) {
  game.sounds.push('quest');
  return text;
}

function keeperTalk(game) {
  const { tasks, player: { bag } } = game;
  if (tasks.key !== 'done') {
    if (bag.key > 0) {
      return {
        text: 'My Lantern Key! You found it. As I promised: here is my Flint. It will wake Moss Light, south-west of here.',
        options: [{
          label: 'Give the key  (get Flint, 2 bread)',
          act() {
            tasks.key = 'done';
            bag.key = 0;
            bag.flint = 1;
            bag.bread += 2;
            return finish(game, 'Quest done!  Flint  +2 bread');
          },
        }],
      };
    }
    if (tasks.key === 'active') return { text: 'No key yet? I dropped it on the north-west road, past the pond. Mind the slimes.', options: [leave('I will find it')] };
    return {
      text: 'Moss Light burns only with my Flint, and that is locked away. I lost my Lantern Key on the north-west road. Will you fetch it?',
      options: [
        {
          label: 'Fetch the key  (reward: Flint, bread)',
          act() {
            tasks.key = 'active';
            return finish(game, "New quest: find the Keeper's Lantern Key");
          },
          leaves: true,
        },
        leave('Not now'),
      ],
    };
  }
  if (tasks.slimes === 'done') return { text: 'The woods are quiet, thanks to you. Now go and light the isles!', options: [leave('Farewell')] };
  if (tasks.slimesBeaten >= SLIMES_WANTED) {
    return {
      text: `${SLIMES_WANTED} slimes gone! The woods can breathe. These Swift Boots were mine when I was young.`,
      options: [{
        label: 'Take the Swift Boots  (relic)',
        act() {
          tasks.slimes = 'done';
          bag.boots = 1;
          return finish(game, 'Quest done!  Swift Boots: you walk faster');
        },
      }],
    };
  }
  if (tasks.slimes === 'active') return { text: `Slimes beaten: ${tasks.slimesBeaten} of ${SLIMES_WANTED}. Look along the forest roads.`, options: [leave('Back to it')] };
  return {
    text: `One more thing. Slimes are choking the woods. Clear ${SLIMES_WANTED} of them and my Swift Boots are yours.`,
    options: [
      {
        label: 'Clear the slimes  (reward: a relic)',
        act() {
          tasks.slimes = 'active';
          return finish(game, `New quest: beat ${SLIMES_WANTED} slimes for the Keeper`);
        },
        leaves: true,
      },
      leave('Not now'),
    ],
  };
}

function merchantTalk(game) {
  const { tasks, player: { bag } } = game;
  const sell = (item, name, price, most = Infinity) => ({
    label: `Buy ${name}  (${price} coins)`,
    act() {
      if (bag[item] >= most) return `You already have the ${name}`;
      if (bag.coins < price) return `Not enough coins: ${bag.coins}/${price}`;
      bag.coins -= price;
      bag[item] += 1;
      game.sounds.push('pickup');
      return `Bought: ${name}`;
    },
  });
  const options = [sell('oil', 'Oil', OIL_PRICE), sell('bread', 'Bread', BREAD_PRICE)];
  if (bag.blade < 1) options.push(sell('blade', 'Keen Blade', BLADE_PRICE, 1));
  let text = `Oil, bread, and a blade that bites twice as deep! You have ${bag.coins} coins.`;
  if (tasks.parcel === 'new') {
    text += ' And would you deliver a parcel to the pilgrim at the Sun Temple?';
    options.push({
      label: 'Take the parcel  (reward: coins, oil)',
      act() {
        tasks.parcel = 'active';
        bag.parcel = 1;
        return finish(game, 'New quest: deliver the parcel to the Sun Temple');
      },
    });
  }
  if (bag.fish > 0) options.push({ label: `Sell ${bag.fish} fish  (${game.catchWorth} coins)`, act: () => Isles.sellFish(game) });
  return { text, options };
}

function pilgrimTalk(game) {
  const { tasks, player: { bag } } = game;
  if (bag.parcel > 0) {
    return {
      text: 'A parcel from the market? Bless you, I have waited for days!',
      options: [{
        label: 'Hand over the parcel  (get 15 coins, oil)',
        act() {
          tasks.parcel = 'done';
          bag.parcel = 0;
          bag.coins += 15;
          bag.oil += 1;
          return finish(game, 'Quest done!  +15 coins  +1 oil');
        },
      }],
    };
  }
  return { text: 'Three signs glow over the temple door. Read them left to right, and light the braziers in that order.', options: [leave('Thank you')] };
}

/** Whether someone has a new quest to give, or a reward waiting: marks them on the map and over their head. */
function hasNews(game, id) {
  const { tasks, player: { bag } } = game;
  if (id === 'keeper') return tasks.key === 'new' || bag.key > 0 || (tasks.key === 'done' && (tasks.slimes === 'new' || (tasks.slimes === 'active' && tasks.slimesBeaten >= SLIMES_WANTED)));
  if (id === 'merchant') return tasks.parcel === 'new';
  if (id === 'pilgrim') return bag.parcel > 0;
  return villagerNews(game, id) || cargoNews(game, id);
}

/** Opens, or brings up to date, the talk with a person. */
function talkTo(game, id) {
  const person = FOLK.find((f) => f.id === id);
  game.dialog = { id, who: person.who, ...person.lines(game) };
}

/** Takes one of the talk's options; returns what to say about it. */
function pickOption(game, index) {
  const { dialog } = game;
  const option = dialog?.options[index];
  if (!option) return null;
  const said = option.act();
  if (option.leaves) game.dialog = null;
  else talkTo(game, dialog.id);
  return said;
}

function stepTalk(game) {
  const { dialog, player } = game;
  if (!dialog) return;
  const person = FOLK.find((f) => f.id === dialog.id);
  if (player.aboard || Math.hypot(player.x - person.x, player.y - person.y) > TALK_REACH) game.dialog = null;
}

/** The side quests under way, for the tracker: {who, text, done, at}; `at` is where the map marks it. */
function questLines(game) {
  const { tasks, loot, player: { bag } } = game;
  const lines = [];
  if (tasks.key === 'active') {
    const lost = loot.pickups.find((p) => p.kind === 'key');
    lines.push(bag.key > 0 ? { text: 'Keeper: bring the key 1/1', done: true, at: ELDER } : { text: 'Keeper: Lantern Key 0/1', done: false, at: lost ?? ELDER });
  }
  if (tasks.slimes === 'active') {
    const done = tasks.slimesBeaten >= SLIMES_WANTED;
    lines.push({ text: done ? 'Keeper: claim your boots 3/3' : `Keeper: clear slimes ${tasks.slimesBeaten}/${SLIMES_WANTED}`, done, at: done ? ELDER : null });
  }
  if (tasks.parcel === 'active') lines.push({ text: 'Merchant: deliver parcel 0/1', done: false, at: PILGRIM });
  const shells = shellQuestLine(game);
  if (shells) lines.push(shells);
  lines.push(...cargoLines(game), ...Isles.chainLines(game));
  const chart = Isles.chartLine(game);
  if (chart) lines.push(chart);
  return lines;
}

Object.assign(Isles, { FOLK, SLIMES_WANTED, createTasks, hasNews, talkTo, pickOption, stepTalk, questLines });
})();
