// Progress lives on the device at launch. Cloud sync can replace this file later.
// The English-shown experiment keeps its own progress so the two playtests don't mix.
const KEY = import.meta.env.VITE_ENGLISH_SHOWN === '1' ? 'crossling:v1:english-shown' : 'crossling:v1';

export function load() {
  try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; }
}

export function save(store) {
  try { localStorage.setItem(KEY, JSON.stringify(store)); } catch { /* storage full or blocked */ }
}
