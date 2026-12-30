/**
 * Dev mock stores live on globalThis so they survive hot reloads. Call this before reading a
 * store: when its seed data has changed since the store was built, the store is dropped so it
 * is rebuilt from the new seed (edits made in the browser are lost, as on a server restart).
 */
export function dropStoreIfSeedChanged(name: string, seed: unknown) {
  const g = globalThis as Record<string, unknown>;
  const key = JSON.stringify(seed);
  if (g[`${name}Seed`] === key) return;
  delete g[name];
  g[`${name}Seed`] = key;
}
