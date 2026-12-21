// Progress lives on the device at launch. Cloud sync can replace this file later.
const KEY = 'crossling:v1';

export function load() {
  try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; }
}

export function save(store) {
  try { localStorage.setItem(KEY, JSON.stringify(store)); } catch { /* storage full or blocked */ }
}
