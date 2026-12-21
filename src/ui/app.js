import { LANGS } from '../game/languages.js';
import * as G from '../game/engine.js';
import { loadPuzzle, pickToday, localDate } from '../services/puzzles.js';
import * as storage from '../services/storage.js';
import { track } from '../services/analytics.js';
import { sayWord } from '../services/audio.js';
import { openLearn, closeLearn, isLearnOpen } from './learn.js';
import { esc, tagHTML } from './html.js';

const $ = (id) => document.getElementById(id);
const DAYS_SHOWN = 3;
const HINT_LABEL = { hear: '🔊 Hear it', first: 'First letter', reveal: 'Reveal letter' };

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
  st = G.isValidState(p, store[key()]) ? store[key()] : (store[key()] = G.newState(p));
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

function riddleHTML() {
  const when = new Date(p.date + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
  const head = `<small>Puzzle ${p.number} · ${when}</small>`;
  // Mystery reveal: once English lands, the riddle line becomes the word.
  if (st.solved.includes('en')) return `${head}<span class="word">${esc(p.keystone)}</span><small class="was">${esc(p.riddle)}</small>`;
  return `${head}${esc(p.riddle)}`;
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
    const t = st.rows[l][j], f = t !== undefined;
    return `<span class="slot${f ? ' f' : ''}${on && j === st.rows[l].length ? ' next' : ''}" data-l="${l}" data-j="${j}">${f ? tiles[t] : ''}</span>`;
  }).join('');
}

// Hints taken on a row: the sound as text (tap to hear again), then the first letter.
function hintsHTML(l) {
  const lines = G.hintLines(p, st, l);
  if (!lines.length) return '';
  return `<span class="hints">${lines.map((h) => h.step === 'hear'
    ? `<button class="hl" data-replay="${l}" aria-label="Hear it again">🔊 ${esc(h.text)}</button>`
    : `<span class="hl">${esc(h.text)}</span>`).join('')}</span>`;
}

function render(pop) {
  const used = G.placed(st);
  const riddle = riddleHTML();
  if ($('riddle').innerHTML !== riddle) $('riddle').innerHTML = riddle; // keeps the reveal animation to once
  $('rows').innerHTML = G.order(p).map((l) => {
    const e = p.entries[l], ok = st.solved.includes(l), on = st.act === l && !st.done;
    const clue = ok ? (l === 'en' ? p.keystone : e.display) : G.clueFor(p, l);
    const cls = `row${on ? ' on' : ''}${ok ? ' solved' : ''}${ok && LANGS[l].dark ? ' dk' : ''}${pop === l ? ' pop' : ''}`;
    return `<div class="${cls}" data-row="${l}" role="button" tabindex="0" aria-label="${LANGS[l].name} row, ${e.answer.length} letters${ok ? ', solved' : ''}">`
      + `${tagHTML(l)}<span class="slots">${slotsHTML(l, ok, on)}</span>`
      + `<span class="clue">${ok ? '✓ ' : ''}${esc(clue)}${ok ? '' : ` <span class="len">(${e.answer.length})</span>`}${ok ? '' : hintsHTML(l)}</span></div>`;
  }).join('');
  const left = st.order.filter((t) => !used.has(t));
  $('pile').innerHTML = left.length
    ? left.map((t) => `<button data-t="${t}" aria-label="Letter ${tiles[t]}">${tiles[t]}</button>`).join('')
    : (st.done ? '' : '<span class="empty">All tiles placed. Tap a letter in a row to move it.</span>');
  $('learnBtn').hidden = !st.done;
  for (const id of ['shuffle', 'clear', 'hint']) $(id).hidden = st.done;
  if (!st.done) $('hint').textContent = HINT_LABEL[G.nextHint(st, st.act)];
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
    const note = p.entries[l].soundNote ? ` ${p.entries[l].soundNote}` : '';
    $('msg').textContent = l === 'en' ? `The mystery word is ${p.keystone}!` : `${LANGS[l].name}: ${p.entries[l].display} ✓${note}`;
    track('row_solved', { lang: l, position: st.solved.length });
    if (result.done) {
      stopClock();
      track('puzzle_completed', { date: p.date, region, seconds: st.t, reveals: st.rev });
      persist(); renderDays(); render(l);
      setTimeout(() => openLearn(p, st), 800);
      return;
    }
    persist(); render(l);
    return;
  }
  if (result.type === 'wrong') {
    $('msg').textContent = 'Not quite. Tap a letter to send it back.';
    persist(); render();
    const r = $('rows').querySelector(`[data-row="${result.lang}"]`);
    if (r) { r.classList.remove('shake'); void r.offsetWidth; r.classList.add('shake'); }
    return;
  }
  if (result.type === 'hint') {
    track('hint_used', { lang: result.lang, step: result.step });
    if (result.step === 'hear') sayWord(p.entries[result.lang], result.lang);
  }
  $('msg').textContent = '';
  persist(); render();
}

function act(fn) { if (st.done) return; startClock(); after(fn()); }

function bindEvents() {
  $('rows').addEventListener('click', (ev) => {
    const replay = ev.target.closest('[data-replay]');
    if (replay) { sayWord(p.entries[replay.dataset.replay], replay.dataset.replay); return; }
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
  $('clear').onclick = () => { if (!st.solved.includes(st.act)) { st.rows[st.act] = []; persist(); render(); } };
  $('hint').onclick = () => act(() => {
    if (G.nextHint(st, st.act) === 'reveal') track('hint_used', { lang: st.act, step: 'reveal' });
    return G.useHint(p, st, tiles);
  });
  $('learnBtn').onclick = () => openLearn(p, st);
  document.addEventListener('learn:closed', () => render());
  document.addEventListener('keydown', (ev) => {
    if (isLearnOpen()) { if (ev.key === 'Escape') closeLearn(); return; }
    if (ev.metaKey || ev.ctrlKey || ev.altKey || ev.target.closest?.('[data-row]') && (ev.key === 'Enter' || ev.key === ' ')) return;
    const k = ev.key;
    if (/^[a-zA-Z]$/.test(k)) { act(() => G.typeKey(p, st, tiles, k.toUpperCase())); ev.preventDefault(); }
    else if (k === 'Backspace') { const l = st.act; if (st.rows[l].length && G.unplace(st, l, st.rows[l].length - 1)) { persist(); render(); } ev.preventDefault(); }
    else if (k === 'ArrowDown' || k === 'ArrowUp') {
      const open = G.order(p).filter((l) => !st.solved.includes(l));
      if (open.length) { const i = open.indexOf(st.act); st.act = open[(i + (k === 'ArrowDown' ? 1 : -1) + open.length) % open.length]; render(); }
      ev.preventDefault();
    }
  });
}
