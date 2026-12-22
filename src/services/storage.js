// Progress lives on the device at launch. Cloud sync can replace this file later.
// The key keeps the game's first name on purpose: changing it would erase players' progress.
const KEY = 'crossling:v1';

export function load() {
  try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; }
}

export function save(store) {
  try { localStorage.setItem(KEY, JSON.stringify(store)); } catch { /* storage full or blocked */ }
}
