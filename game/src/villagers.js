// The townsfolk of the isles: who they are, where they stand, what they say as the voyage goes on, and Wren's
// moon shell hunt along the beaches. The talk box itself, and the Keeper's and the merchant's quests, are folk.js.
(() => {
const Isles = (globalThis.Isles ??= {});
const { isNight } = Isles;

const SHELLS_WANTED = 5;
const SHELL_COINS = 25;
/** Where moon shells wash up: three on each of the first two islands and two on Cinderpeak, all on the beach. */
const SHELL_SPOTS = [[2632, 1345], [2550, 1622], [2437, 1752], [3566, 1100], [3588, 1512], [4292, 1716], [2368, 2776], [3690, 2504]];

const goodbye = (label) => ({ label, act: () => '', leaves: true });
const litBeacons = (game) => game.quests.beacons.filter((b) => b.lit).length;

const TOWNSFOLK = [
  { id: 'wren', who: 'Wren the Fisher', x: 2428, y: 1530, facing: -2.5, reach: 66, z: 78, lines: wrenTalk },
  { id: 'tilda', who: 'Tilda the Grower', x: 1922, y: 1604, facing: -1.6, reach: 62, z: 78, lines: tildaTalk },
  { id: 'bram', who: 'Bram the Lamplighter', x: 1940, y: 1430, facing: 1.2, reach: 62, z: 78, lines: bramTalk },
  { id: 'fen', who: 'Old Fen', x: 1775, y: 1405, facing: 0.6, reach: 62, z: 78, lines: fenTalk },
];

/** Wren trades moon shells for a string of lanterns that hangs on the boat from then on. */
function wrenTalk(game) {
  const { tasks, player: { bag } } = game;
  if (tasks.shells === 'done') return Isles.chainTalk(game, 'wren') ?? { text: 'Your lanterns look grand on the water! Follow the golden trail, and mind the reefs.', options: [goodbye('Fair winds')] };
  if (bag.shells >= SHELLS_WANTED) {
    return {
      text: 'Five moon shells, and not a chip on them! These lanterns are for your boat. They will shine all night.',
      options: [{
        label: `Trade the shells  (${SHELL_COINS} coins, boat lanterns)`,
        act() {
          tasks.shells = 'done';
          bag.shells -= SHELLS_WANTED;
          bag.coins += SHELL_COINS;
          game.sounds.push('quest');
          return `Quest done!  +${SHELL_COINS} coins  Lanterns hang on your boat`;
        },
      }],
    };
  }
  if (tasks.shells === 'active') return { text: `${bag.shells} of ${SHELLS_WANTED} moon shells so far. Look for the glow on the beaches, on every isle.`, options: [goodbye('Back to the beach')] };
  return {
    text: 'Welcome to the harbour! Moon shells wash up on our beaches. Bring me five and I will string lanterns on your boat.',
    options: [
      {
        label: 'Gather moon shells  (coins, boat lanterns)',
        act() {
          tasks.shells = 'active';
          game.sounds.push('quest');
          return `New quest: find ${SHELLS_WANTED} moon shells on the beaches`;
        },
        leaves: true,
      },
      goodbye('Not now'),
    ],
  };
}

function tildaTalk(game) {
  const asked = Isles.chainTalk(game, 'tilda');
  if (asked) return asked;
  if (isNight(game.quests.clock)) return { text: 'Out so late? Stay near the lamps. Slimes see further in the dark.', options: [goodbye('I will')] };
  if (litBeacons(game) >= 4) return { text: 'I can see your lights from my garden now. The whole isle sleeps better for it.', options: [goodbye('Thank you')] };
  return { text: 'The garden has never looked better. Come back when the pears are ripe!', options: [goodbye('I will')] };
}

function bramTalk(game) {
  const asked = Isles.chainTalk(game, 'bram');
  if (asked) return asked;
  const lit = litBeacons(game);
  if (lit === 7) return { text: 'Seven beacons, all burning! I never thought I would see it. You are the finest lamplighter of us all.', options: [goodbye('Thank you')] };
  return { text: `${lit} of 7 beacons burning! Whoever wakes all seven is called Dawnkeeper, and there is a prize for doing it before the first night.`, options: [goodbye('I will try')] };
}

function fenTalk(game) {
  return Isles.chainTalk(game, 'fen') ?? { text: 'You have seen more of these isles than I did in seventy years. Sit a while, and tell me again about the cave.', options: [goodbye('Another time')] };
}

/** Whether a villager has a quest to give or a reward waiting. */
const villagerNews = (game, id) => {
  const { tasks, player: { bag } } = game;
  return (id === 'wren' && (tasks.shells === 'new' || (tasks.shells === 'active' && bag.shells >= SHELLS_WANTED))) || Isles.chainNews(game, id);
};

/** The shell hunt's line for the tracker, while it is on; the map marks the shell nearest the player. */
function shellQuestLine({ tasks, loot, player }) {
  if (tasks.shells !== 'active') return null;
  const done = player.bag.shells >= SHELLS_WANTED;
  const far = (p) => Math.hypot(p.x - player.x, p.y - player.y);
  const next = loot.pickups.filter((p) => p.kind === 'shells').sort((a, b) => far(a) - far(b))[0];
  return { text: `Wren: ${done ? 'bring the shells' : 'moon shells'} ${Math.min(player.bag.shells, SHELLS_WANTED)}/${SHELLS_WANTED}`, done, at: done ? TOWNSFOLK[0] : next ?? null };
}

Object.assign(Isles, { TOWNSFOLK, SHELL_SPOTS, SHELLS_WANTED, goodbye, villagerNews, shellQuestLine });
})();
