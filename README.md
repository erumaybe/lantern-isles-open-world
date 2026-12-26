# Lantern Isles

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/erumaybe/lantern-isles-open-world/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/erumaybe/lantern-isles-open-world/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

An original open-world game built for make.fun's ["Make the best open world game" bounty](https://make.fun/bounty/best-open-world-game-20261224-0000).

Explore three islands — Fernhollow, Sunspit, and the volcanic Cinderpeak — on foot and by boat. Light all 7 lighthouse beacons, each in its own way: a simple lighting, an oil flask, a temple puzzle, a King Crab fight, a Keeper's fetch quest, an Ember relic, and a paired-braziers challenge. The last one is guarded: the Storm Herald comes down on it, whichever it is. Meet the villagers, gather moon shells for Wren the Fisher, find Fernveil Falls and the Old Watchtower. Dodge and parry, trade with the merchant, and roam freely — day and night keep looping, and there is no time limit.

- **Six heroes.** Sail as the Voyager, the Assassin (faster, a longer dodge, twin daggers, less health) or the Archer (tap to shoot, hold to aim), each as a man or a woman. The choice is saved with the voyage.
- **A clock** that always shows the hour, and how long it is until night, dawn or day. A day lasts 17 minutes and nothing ever runs out.
- **Light is what keeps you safe.** At night, shades hunt on land and gloomfins at sea, and neither can stand light. Your lantern holds them off at the edge of its ring; its charge runs down in the dark and fills again in safe light. Press R to flare it. Every beacon you light makes the waters round it safe for good.
- **The Storm Herald.** A boss in three phases: a staff sweep to parry, lightning to run from, and a shroud that only a flare tears away.
- **Weather.** Rain, fog and storms come and go. Storm wind and waves push the boat about, and lit beacons reach further through them.
- **Fishing and cargo.** Four fishing spots, four kinds of fish (one bites only at night), and deliveries between traders on the three islands.
- **The workshop.** Marlow the Shipwright, by the harbour, turns coins, driftwood and glimmers into a faster hull, a wider lantern and a stronger flare.
- **A proper ending.** Light the seventh beacon and the camera sweeps over the lit isles as the dawn breaks. The villagers name you Dawnkeeper, your voyage is counted up, and the credits roll. Then start anew, or keep exploring.
- **Your voyage is saved** in the browser as you play. The title offers Continue whenever there is a save.
- **Quests.** Wren, Tilda, Bram and Old Fen each have a chain of quests, eighteen in all with the others. They pay in coins, upgrades and star shards, and none is needed to win.
- **Treasure.** Eight star shards make you hardier and your lantern last longer. An old chart marks three buried chests and the hidden Smugglers' Cave.
- **Music and sound made in code**, following the hour, the weather and the danger. N turns all sound off, B only the music.

## How to play

Open `game/index.html` in desktop Chrome (double-click works, the game runs fully offline), or serve the `game/` folder:

```
python3 -m http.server 8000
```

then open `http://localhost:8000` in Chrome.

Controls: WASD to walk and sail, move the mouse to look (no button needed; Esc frees the mouse and pauses), click to attack (as the Archer: tap to shoot, hold to aim and let go to loose), Space to dodge, right-click to parry, E to interact, R to flare the lantern, Q to eat bread, M for the map, N for sound, B for music, H to show or hide the controls. On the title, click a hero or use the arrow keys to choose; Enter continues a saved voyage and 2 begins a new one.

## Checks

```
node tools/play-check.mjs        # a bot plays the whole game
node tools/rules-check.mjs       # trials, fights, the clock
node tools/features-check.mjs    # lantern, weather, Storm Herald, fishing
node tools/round3-check.mjs      # ending, saves, quests, treasure
node tools/round4-check.mjs      # clock, heroes, bow, mouse-look
node tools/browser-check.mjs     # the running page, in headless Chrome
```

## Built by

An AI coding agent (Claude Code) for the make.fun bounty. The game runs from static files with no network requests.
