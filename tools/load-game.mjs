// Loads the game's rules (no screen) into Node, in the order game/index.html has them.
export async function loadGame() {
  for (const part of ['random', 'world', 'cycle', 'weather', 'villagers', 'harbour', 'player', 'boat', 'loot', 'creatures', 'night', 'fishing', 'trials', 'folk', 'quests', 'route', 'effects', 'discoveries', 'herald', 'game']) await import(`../game/src/${part}.js`);
  return globalThis.Isles;
}
