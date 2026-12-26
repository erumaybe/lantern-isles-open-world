// Loads the game's rules (no screen) into Node, in the order game/index.html has them.
export async function loadGame() {
  for (const part of ['random', 'world', 'cycle', 'villagers', 'player', 'boat', 'loot', 'creatures', 'trials', 'folk', 'quests', 'route', 'effects', 'discoveries', 'game']) await import(`../game/src/${part}.js`);
  return globalThis.Isles;
}
