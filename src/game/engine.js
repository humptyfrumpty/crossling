// Pure game rules for the mixup. No DOM here, so rules can change without touching the look.
import { LANGS, REGIONS, langsOf } from './languages.js';

export const PILE_MIN = 18;
export const PILE_MAX = 30;

// Accented spelling -> the plain capitals typed on tiles (corazón -> CORAZON, cœur -> COEUR).
export function plain(word) {
  return word
    .replace(/œ/g, 'oe').replace(/Œ/g, 'OE')
    .replace(/æ/g, 'ae').replace(/Æ/g, 'AE')
    .replace(/ß/g, 'ss')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toUpperCase();
}

export const answer = (p, l) => p.entries[l].answer;
export const order = (p) => langsOf(p.region);

export function buildTiles(p) {
  const tiles = [];
  for (const l of order(p)) for (const ch of answer(p, l)) tiles.push(ch);
  return tiles;
}

export function shuffle(a, rng = Math.random) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function newState(p, rng) {
  const tiles = buildTiles(p);
  return {
    order: shuffle(tiles.map((_, i) => i), rng),
    rows: Object.fromEntries(order(p).map((l) => [l, []])),
    solved: [], revRows: [], rev: 0, hints: {}, t: 0, done: false, act: 'en'
  };
}

// A saved state is only reused if it still matches the puzzle's tiles.
export function isValidState(p, st) {
  const ok = !!(st && Array.isArray(st.order) && st.order.length === buildTiles(p).length && st.rows);
  if (ok) st.hints ||= {}; // states saved before hint steps existed
  return ok;
}

// The only hint at launch: tap a row's language to hear its word, any time.
// The English row is the mystery word, so it stays silent while HEAR_MYSTERY is false.
export const HEAR_MYSTERY = false;
export const canHear = (l) => l !== 'en' || HEAR_MYSTERY;
export const heard = (st, l) => !!st.hints?.[l];

// Record that a row's word was heard. Counts as a hint once per row, only before it is solved.
export function hear(st, l) {
  if (!canHear(l)) return null;
  const counts = !st.done && !st.solved.includes(l) && !heard(st, l);
  if (counts) st.hints[l] = 1;
  return { type: 'hint', step: 'hear', lang: l, counted: counts };
}

export const hintCount = (st) => Object.values(st.hints || {}).reduce((a, b) => a + b, 0) + st.rev;

export const placed = (st) => new Set(Object.values(st.rows).flat());
export const rowWord = (st, tiles, l) => st.rows[l].map((t) => tiles[t]).join('');

function nextRow(p, st) {
  const n = order(p).find((l) => !st.solved.includes(l));
  if (n) st.act = n;
}

export function check(p, st, tiles, l) {
  if (st.rows[l].length < answer(p, l).length) return null;
  if (rowWord(st, tiles, l) === answer(p, l)) {
    st.solved.push(l);
    if (st.solved.length === order(p).length) st.done = true;
    else nextRow(p, st);
    return { type: 'solved', lang: l, done: st.done };
  }
  return { type: 'wrong', lang: l };
}

export function place(p, st, tiles, t) {
  if (st.done) return null;
  const l = st.act;
  if (st.solved.includes(l) || st.rows[l].length >= answer(p, l).length) return null;
  if (placed(st).has(t)) return null;
  st.rows[l].push(t);
  return check(p, st, tiles, l) || { type: 'placed' };
}

export function unplace(st, l, j) {
  if (st.done || st.solved.includes(l)) return false;
  st.rows[l].splice(j, 1);
  st.act = l;
  return true;
}

export function selectRow(st, l) {
  if (st.done || st.solved.includes(l)) return false;
  st.act = l;
  return true;
}

export function typeKey(p, st, tiles, ch) {
  const used = placed(st);
  const t = st.order.find((x) => !used.has(x) && tiles[x] === ch);
  return t === undefined ? null : place(p, st, tiles, t);
}

// Not offered at launch (Hear it is the only hint); kept for a later hint option.
// Fill the next correct letter of the active row, borrowing it from another open row if needed.
export function reveal(p, st, tiles) {
  if (st.done) return null;
  const l = st.act, ans = answer(p, l);
  if (st.solved.includes(l)) return null;
  let i = 0;
  while (i < st.rows[l].length && tiles[st.rows[l][i]] === ans[i]) i++;
  st.rows[l] = st.rows[l].slice(0, i);
  const used = placed(st);
  let t = st.order.find((x) => !used.has(x) && tiles[x] === ans[i]);
  if (t === undefined) {
    for (const o of order(p)) {
      if (o === l || st.solved.includes(o)) continue;
      const j = st.rows[o].findIndex((x) => tiles[x] === ans[i]);
      if (j >= 0) { t = st.rows[o][j]; st.rows[o].splice(j, 1); break; }
    }
  }
  if (t === undefined) return null;
  st.rev++;
  if (!st.revRows.includes(l)) st.revRows.push(l);
  st.rows[l].push(t);
  return check(p, st, tiles, l) || { type: 'placed' };
}

export const fmtTime = (s) => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');

// Spoiler-free share: squares in solve order, white only for a row that needed a revealed tile.
// Hearing a word counts as a hint but keeps the colour.
export function shareText(p, st) {
  const squares = st.solved.map((l) => (st.revRows.includes(l) ? '⬜' : LANGS[l].square)).join('');
  const n = hintCount(st);
  const hints = n ? `${n} hint${n > 1 ? 's' : ''}` : 'no hints';
  const first = st.solved[0] ? LANGS[st.solved[0]].name : '';
  return `Crossling #${p.number} · ${REGIONS[p.region].name}\n${squares}\nCracked ${first} first · ${fmtTime(st.t)} · ${hints}`;
}

export function clueFor(p, l) {
  return l === 'en' ? 'Solve the riddle above' : p.entries[l].clue;
}

// The sound as text, for players on mute or hard of hearing.
export const soundText = (p, l) => p.entries[l].learn?.say || '';
