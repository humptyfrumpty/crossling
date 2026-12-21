import { LANGS } from '../game/languages.js';
import * as G from '../game/engine.js';
import { loadPuzzle, pickToday, localDate } from '../services/puzzles.js';
import * as storage from '../services/storage.js';
import { track } from '../services/analytics.js';
import { sayWord } from '../services/audio.js';
import { openLearn, closeLearn, isLearnOpen } from './learn.js';
import { esc, tagHTML, hearTagHTML } from './html.js';

const $ = (id) => document.getElementById(id);
const DAYS_SHOWN = 3;
// Playtest builds only (npm run build:playtest): buttons to solve a puzzle at once and to replay it.
const PLAYTEST = import.meta.env.VITE_PLAYTEST === '1';
// Today's English word is shown from the start; players solve the other languages.
const MODE = { given: ['en'] };

let store, region, dates, p, tiles, st, timer = null;

export async function startApp(opts) {
  ({ region, dates } = opts);
  store = storage.load();
  bindEvents();
  const today = pickToday(dates);
  const last = store.last && dates.includes(store.last) ? store.last : today;
  await show(last);
}

const key = () => `${p.date}:${region}`;
const persist = () => { store[key()] = st; store.last = p.date; storage.save(store); };

async function show(date) {
  stopClock();
  p = await loadPuzzle(date, region);
  tiles = G.buildTiles(p);
  st = G.isValidState(p, store[key()], MODE) ? store[key()] : (store[key()] = G.newState(p, undefined, MODE));
  persist();
  $('msg').textContent = '';
  renderDays();
  if (!st.done && st.t > 0) startClock();
  render();
  track('puzzle_started', { date: p.date, region });
}

function renderDays() {
  const today = localDate();
  const shown = dates.filter((d) => d <= today || d === pickToday(dates)).slice(-DAYS_SHOWN);
  $('days').innerHTML = shown.map((d) => {
    const done = store[`${d}:${region}`]?.done;
    const dt = new Date(d + 'T12:00:00');
    const label = d === today ? 'Today' : `${dt.toLocaleDateString('en-US', { weekday: 'short' })} ${dt.getDate()}`;
    return `<button data-d="${d}" aria-pressed="${d === p.date}" class="${done ? 'done' : ''}">${label}</button>`;
  }).join('');
}

function wordHTML() {
  const when = new Date(p.date + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
  return `<small>Puzzle ${p.number} · ${when}</small><span class="lead">Today’s word</span><span class="word">${esc(p.keystone)}</span>`;
}

function slotsHTML(l, solved, on) {
  const e = p.entries[l];
  const mark = LANGS[l].mark ? ` mk-${LANGS[l].mark}` : '';
  if (solved) {
    // Accent restore: a solved row shows the real spelling (CORAZÓN, CŒUR).
    return [...e.display.toUpperCase()].map((ch) =>
      `<span class="slot f${mark}" style="background:${LANGS[l].col}">${esc(ch)}</span>`).join('');
  }
  return [...e.answer].map((_, j) => {
    const t = st.rows[l][j], f = t !== null;
    return `<span class="slot${f ? ' f' : ''}${on && j === G.nextSlot(st, l) ? ' next' : ''}" data-l="${l}" data-j="${j}">${f ? tiles[t] : ''}</span>`;
  }).join('');
}

function render(pop) {
  const used = G.placed(st);
  const word = wordHTML();
  if ($('word').innerHTML !== word) $('word').innerHTML = word;
  // The English word sits at the top, so its row isn't repeated.
  $('rows').innerHTML = G.order(p).filter((l) => !(st.given || []).includes(l)).map((l) => {
    const e = p.entries[l], ok = st.solved.includes(l), on = st.act === l && !st.done;
    // A solved row's tiles already spell the word (with accents), so no clue line under it.
    const cls = `row${on ? ' on' : ''}${ok ? ' solved' : ''}${ok && LANGS[l].dark ? ' dk' : ''}${pop === l ? ' pop' : ''}`;
    return `<div class="${cls}" data-row="${l}" role="button" tabindex="0" aria-label="${LANGS[l].name} row, ${e.answer.length} letters${ok ? ', solved' : ''}">`
      + `${G.canHear(l) ? hearTagHTML(l) : tagHTML(l)}<span class="slots">${slotsHTML(l, ok, on)}</span>`
      + (ok ? '' : `<span class="clue">${esc(G.clueFor(p, l))} <span class="len">(${e.answer.length})</span></span>`) + '</div>';
  }).join('');
  const left = st.order.filter((t) => !used.has(t));
  $('pile').innerHTML = left.length
    ? left.map((t) => `<button data-t="${t}" aria-label="Letter ${tiles[t]}">${tiles[t]}</button>`).join('')
    : (st.done ? '' : '<span class="empty">All tiles placed. Tap a letter in a row to move it.</span>');
  $('learnBtn').hidden = !st.done;
  for (const id of ['shuffle', 'clear']) $(id).hidden = st.done;
  if (PLAYTEST) $('solveAll').hidden = st.done;
  $('clock').textContent = G.fmtTime(st.t);
  $('clock').classList.toggle('done', st.done);
}

function startClock() {
  if (timer || st.done) return;
  timer = setInterval(() => { st.t++; $('clock').textContent = G.fmtTime(st.t); if (st.t % 5 === 0) persist(); }, 1000);
}
function stopClock() { clearInterval(timer); timer = null; }

// Apply the result of a game action to the screen.
function after(result) {
  if (!result) return;
  if (result.type === 'solved') {
    const l = result.lang;
    $('msg').textContent = ''; // the row's colour and the tiles say it; English also shows at the top
    track('row_solved', { lang: l, position: st.solved.length });
    if (result.done) {
      stopClock();
      track('puzzle_completed', { date: p.date, region, seconds: st.t, hints: G.hintCount(st) });
      persist(); renderDays(); render(l);
      setTimeout(() => openLearn(p, st), 800);
      return;
    }
    persist(); render(l);
    return;
  }
  if (result.type === 'wrong') {
    $('msg').textContent = result.kept.length
      ? `Not quite. ${result.kept.length === 1 ? 'The letter in the right spot stayed.' : 'Letters in the right spot stayed.'}`
      : 'Not quite. The letters went back to the pile.';
    persist(); render();
    const r = $('rows').querySelector(`[data-row="${result.lang}"]`);
    if (r) { r.classList.remove('shake'); void r.offsetWidth; r.classList.add('shake'); }
    return;
  }
  $('msg').textContent = '';
  persist(); render();
}

function act(fn) { if (st.done) return; startClock(); after(fn()); }

function bindEvents() {
  $('rows').addEventListener('click', (ev) => {
    const h = ev.target.closest('[data-hear]');
    if (h) {
      const l = h.dataset.hear, r = G.hear(st, l);
      if (!r) return;
      sayWord(p.entries[l], l);
      if (r.counted) track('hint_used', { lang: l, step: 'hear' });
      G.selectRow(st, l); persist(); render();
      return;
    }
    const r = ev.target.closest('[data-row]'); if (!r) return;
    const l = r.dataset.row, s = ev.target.closest('.slot.f');
    if (s && s.dataset.j !== undefined && G.unplace(st, l, +s.dataset.j)) { $('msg').textContent = ''; persist(); render(); return; }
    if (G.selectRow(st, l)) { persist(); render(); }
  });
  $('rows').addEventListener('keydown', (ev) => {
    if (ev.key !== 'Enter' && ev.key !== ' ') return;
    const r = ev.target.closest('[data-row]');
    if (r && G.selectRow(st, r.dataset.row)) { ev.preventDefault(); render(); }
  });
  $('pile').addEventListener('click', (ev) => {
    const b = ev.target.closest('button'); if (b) act(() => G.place(p, st, tiles, +b.dataset.t));
  });
  $('days').addEventListener('click', (ev) => {
    const b = ev.target.closest('button'); if (b && b.dataset.d !== p.date) { persist(); show(b.dataset.d); }
  });
  $('shuffle').onclick = () => { G.shuffle(st.order); persist(); render(); };
  $('clear').onclick = () => { if (G.clearRow(st, st.act)) { persist(); render(); } };
  $('learnBtn').onclick = () => openLearn(p, st);
  if (PLAYTEST) {
    $('restart').hidden = false;
    $('solveAll').onclick = () => act(() => G.solveAll(p, st, tiles));
    $('restart').onclick = () => { stopClock(); delete store[key()]; storage.save(store); show(p.date); };
  }
  document.addEventListener('learn:closed', () => render());
  document.addEventListener('keydown', (ev) => {
    if (isLearnOpen()) { if (ev.key === 'Escape') closeLearn(); return; }
    if (ev.metaKey || ev.ctrlKey || ev.altKey || ev.target.closest?.('[data-row]') && (ev.key === 'Enter' || ev.key === ' ')) return;
    const k = ev.key;
    if (/^[a-zA-Z]$/.test(k)) { act(() => G.typeKey(p, st, tiles, k.toUpperCase())); ev.preventDefault(); }
    else if (k === 'Backspace') { if (G.clearRow(st, st.act, { last: true })) { persist(); render(); } ev.preventDefault(); }
    else if (k === 'ArrowDown' || k === 'ArrowUp') {
      const open = G.order(p).filter((l) => !st.solved.includes(l));
      if (open.length) { const i = open.indexOf(st.act); st.act = open[(i + (k === 'ArrowDown' ? 1 : -1) + open.length) % open.length]; render(); }
      ev.preventDefault();
    }
  });
}
