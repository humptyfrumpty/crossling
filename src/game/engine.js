// Pure game rules for the mixup. No DOM here, so rules can change without touching the look.
import { LANGS, REGIONS, langsOf } from './languages.js';
import { dateLabel } from './days.js';
import { NAME, LINK } from './name.js';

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

// given: languages shown already solved at the start (the game passes ['en']: today's English word is shown).
// Their tiles sit in their row, so they never appear in the pile.
export function newState(p, rng, { given = [] } = {}) {
  const tiles = buildTiles(p);
  const st = {
    order: shuffle(tiles.map((_, i) => i), rng),
    // one slot per letter; null is an empty slot, a number is a tile from the pile
    rows: Object.fromEntries(order(p).map((l) => [l, Array(answer(p, l).length).fill(null)])),
    solved: [], given: [], hints: {}, kept: {}, t: 0, done: false, act: 'en'
  };
  let start = 0;
  for (const l of order(p)) {
    const n = answer(p, l).length;
    if (given.includes(l)) {
      st.rows[l] = Array.from({ length: n }, (_, j) => start + j);
      st.solved.push(l);
      st.given.push(l);
    }
    start += n;
  }
  // Languages still to solve, in the order they appear. Skipping sends one to the end.
  st.queue = order(p).filter((l) => !st.solved.includes(l));
  st.act = st.queue[0];
  return st;
}

// A saved state is only reused if it still matches the puzzle's tiles.
export function isValidState(p, st, { given = [] } = {}) {
  const ok = !!(st && Array.isArray(st.order) && st.order.length === buildTiles(p).length && st.rows
    && (st.given || []).join() === given.join());
  if (!ok) return false;
  st.hints ||= {}; // states saved before hints existed
  st.kept ||= {};
  for (const l of order(p)) { // states saved before rows had fixed slots: pad with empty slots
    const n = answer(p, l).length, r = (st.rows[l] || []).slice(0, n);
    st.rows[l] = [...r, ...Array(n - r.length).fill(null)].map((t) => (t === undefined ? null : t));
  }
  if (!Array.isArray(st.queue)) { // states saved when every row was on screen: keep only the open row's letters
    const open = order(p).filter((l) => !st.solved.includes(l));
    st.queue = open.includes(st.act) ? [st.act, ...open.filter((l) => l !== st.act)] : open;
    for (const l of st.queue.slice(1)) st.rows[l] = st.rows[l].map(() => null);
  }
  return true;
}

// The only hint at launch: tap a row's language to hear its word, any time.
// English is the word shown at the top, so there is nothing to hear for it.
export const canHear = (l) => l !== 'en';
export const heard = (st, l) => !!st.hints?.[l];

// Record that a row's word was heard. Counts as a hint once per row, only before it is solved.
export function hear(st, l) {
  if (!canHear(l)) return null;
  const counts = !st.done && !st.solved.includes(l) && !heard(st, l);
  if (counts) st.hints[l] = 1;
  return { type: 'hint', step: 'hear', lang: l, counted: counts };
}

export const hintCount = (st) => Object.values(st.hints || {}).reduce((a, b) => a + b, 0);

export const placed = (st) => new Set(Object.values(st.rows).flat().filter((t) => t !== null));
export const rowWord = (st, tiles, l) => st.rows[l].map((t) => (t === null ? '' : tiles[t])).join('');
export const nextSlot = (st, l) => st.rows[l].indexOf(null); // -1 when the row is full
export const rowFull = (st, l) => nextSlot(st, l) === -1;

function nextRow(st) {
  st.queue = st.queue.filter((l) => !st.solved.includes(l));
  if (st.queue.length) st.act = st.queue[0];
}

// Only one language is on screen, so letters left in a skipped word would be out of reach.
// They go back to the pile, except the ones a check already showed to be right.
export const canSkip = (st) => !st.done && st.queue.length > 1;

export function skip(p, st, tiles) {
  if (!canSkip(st)) return null;
  const l = st.act, ans = answer(p, l), kept = st.kept[l] || [];
  st.rows[l] = st.rows[l].map((t, j) => (t !== null && kept.includes(j) && tiles[t] === ans[j] ? t : null));
  st.queue = [...st.queue.filter((x) => x !== l), l];
  st.act = st.queue[0];
  return { type: 'skipped', lang: l, next: st.act };
}

// A full row checks itself. If it is wrong, letters in the right spot stay put and
// the rest go back to the pile.
export function check(p, st, tiles, l) {
  if (!rowFull(st, l)) return null;
  const ans = answer(p, l);
  if (rowWord(st, tiles, l) === ans) {
    st.solved.push(l);
    if (st.solved.length === order(p).length) st.done = true;
    nextRow(st);
    return { type: 'solved', lang: l, done: st.done };
  }
  const kept = [];
  st.rows[l] = st.rows[l].map((t, j) => (tiles[t] === ans[j] ? (kept.push(j), t) : null));
  st.kept[l] = kept;
  return { type: 'wrong', lang: l, kept };
}

export function place(p, st, tiles, t) {
  if (st.done) return null;
  const l = st.act, j = nextSlot(st, l);
  if (st.solved.includes(l) || j === -1) return null;
  if (placed(st).has(t)) return null;
  st.rows[l][j] = t;
  return check(p, st, tiles, l) || { type: 'placed' };
}

export function unplace(st, l, j) {
  if (st.done || st.solved.includes(l) || st.rows[l][j] === null) return false;
  st.rows[l][j] = null;
  st.act = l;
  return true;
}

// Empty a row (or, with last, only its last filled slot).
export function clearRow(st, l, { last = false } = {}) {
  if (st.done || st.solved.includes(l)) return false;
  if (!last) { st.rows[l] = st.rows[l].map(() => null); return true; }
  const j = st.rows[l].findLastIndex((t) => t !== null);
  return j >= 0 && unplace(st, l, j);
}

// Bring a language to the front. The game itself moves on by solving or skipping.
export function selectRow(st, l) {
  if (st.done || st.solved.includes(l)) return false;
  st.queue = [l, ...st.queue.filter((x) => x !== l)];
  st.act = l;
  return true;
}

export function typeKey(p, st, tiles, ch) {
  const used = placed(st);
  const t = st.order.find((x) => !used.has(x) && tiles[x] === ch);
  return t === undefined ? null : place(p, st, tiles, t);
}

// Playtest helper: fill every open row with its answer and finish the puzzle.
export function solveAll(p, st, tiles) {
  if (st.done) return null;
  const open = order(p).filter((l) => !st.solved.includes(l));
  for (const l of open) st.rows[l] = st.rows[l].map(() => null);
  for (const l of open) {
    const used = placed(st);
    st.rows[l] = [...answer(p, l)].map((ch) => {
      const t = st.order.find((x) => !used.has(x) && tiles[x] === ch);
      used.add(t);
      return t;
    });
    st.solved.push(l);
  }
  st.done = true;
  st.queue = [];
  return { type: 'solved', lang: open.at(-1), done: true };
}

export const fmtTime = (s) => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');

const solvedByPlayer = (st) => st.solved.filter((l) => !(st.given || []).includes(l));

// How it went, in one line: the first language solved, the time and the hints.
export function resultLine(st) {
  const first = LANGS[solvedByPlayer(st)[0]]?.name ?? '';
  const n = hintCount(st);
  const hints = n ? `${n} hint${n > 1 ? 's' : ''}` : 'no hints';
  return `Cracked ${first} first · ${fmtTime(st.t)} · ${hints}`;
}

// Spoiler-free share: squares in the order each language was solved, then the link to play.
// Hearing a word counts as a hint but keeps the colour.
export function shareText(p, st) {
  const squares = solvedByPlayer(st).map((l) => LANGS[l].square).join('');
  return `${NAME} · ${dateLabel(p.date)} · ${REGIONS[p.region].name}\n${squares}\n${resultLine(st)}\n${LINK}`;
}

export function clueFor(p, l) {
  return p.entries[l].clue ?? '';
}


