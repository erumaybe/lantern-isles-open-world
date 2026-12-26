// Loads the game's rules (no screen) into Node, in the order game/index.html has them.
export async function loadGame() {
  for (const part of ['random', 'world', 'cycle', 'heroes', 'look', 'weather', 'villagers', 'harbour', 'treasure', 'player', 'boat', 'loot', 'creatures', 'night', 'fishing', 'trials', 'chains', 'folk', 'quests', 'route', 'effects', 'discoveries', 'herald', 'arrows', 'game', 'save', 'ending']) await import(`../game/src/${part}.js`);
  return globalThis.Isles;
}
