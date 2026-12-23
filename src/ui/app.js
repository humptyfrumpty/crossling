import { LANGS } from '../game/languages.js';
import * as G from '../game/engine.js';
import { pickToday } from '../game/days.js';
import { loadPuzzle } from '../services/puzzles.js';
import * as storage from '../services/storage.js';
import { track, sendWaiting } from '../services/analytics.js';
import { sayWord, isSpeaking } from '../services/audio.js';
import { playSfx, setSfx, setupSfx, hushSfx } from '../services/sfx.js';
import { hasNext, newNext, isNextDone } from '../game/next.js';
import { openLearn } from './learn.js';
import { startNext, openNextFinish } from './next.js';
import { openHow } from './how.js';
import { closeSheet, isSheetOpen } from './sheet.js';
import { stampFace, esc, langVars, passportHTML, setHear } from './html.js';

const $ = (id) => document.getElementById(id);
const FLOOD_MS = 850; // how long a solved word shows in its box before it shrinks
const MSG_MS = 3500;
// Playtest builds only (npm run build:playtest), and only when the address ends in #testing:
// a menu of every day, and buttons under "?" to solve a puzzle at once and to replay it.
const testing = () => import.meta.env.VITE_PLAYTEST === '1' && location.hash === '#testing';
// Today's English word is shown from the start; players solve the other languages.
const MODE = { given: ['en'] };

let store, region, dates, p, tiles, st, timer = null;
let flood = null; // { lang, id }: a word just solved, still in its box
let msgTimer = null;
let slowNext = null; // the language whose word plays slower on the next tap; every new word starts at normal speed
let stopNext = null; // set while the Next stop round has the page

export async function startApp(opts) {
  ({ region, dates } = opts);
  store = storage.load();
  setupSfx({ enabled: store.sound !== false, isSpeaking });
  renderSound();
  bindEvents();
  await show(pickToday(dates));
  if (!store.seenHow) help();
  sendWaiting();
}

const key = () => `${p.date}:${region}`;
const persist = () => { store[key()] = st; storage.save(store); };

async function show(date) {
  stopClock(); endFlood(); say(''); slowNext = null;
  stopNext?.(); stopNext = null;
  p = await loadPuzzle(date, region);
  tiles = G.buildTiles(p);
  st = G.isValidState(p, store[key()], MODE) ? store[key()] : G.newState(p, undefined, MODE);
  persist();
  renderDays();
  $('word').textContent = p.keystone;
  $('word').closest('.today').classList.toggle('long', p.keystone.length > 7);
  if (!st.done && st.t > 0) startClock();
  render();
  track('puzzle_started', { date: p.date, region });
}

function say(text) {
  clearTimeout(msgTimer);
  $('msg').textContent = text;
  if (text) msgTimer = setTimeout(() => { $('msg').textContent = ''; }, MSG_MS);
}

function renderSound() { $('sound').setAttribute('aria-pressed', store.sound !== false); }

function renderDays() {
  const label = (d) => new Date(d + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
    + (store[`${d}:${region}`]?.done ? ' ✓' : '');
  $('date').textContent = label(p.date);
  $('date').hidden = testing();
  $('days').hidden = !testing();
  if (testing()) $('days').innerHTML = dates.map((d) => `<option value="${d}"${d === p.date ? ' selected' : ''}>${label(d)}</option>`).join('');
}

// A solved word shows its real spelling (CORAZÓN, CŒUR) in its language's colour.
function solvedWordHTML(l) {
  const chars = [...p.entries[l].display.toUpperCase()];
  return `<span class="word${chars.length > 6 ? ' many' : ''}" style="--n:${chars.length}" lang="${l}" aria-label="${esc(p.entries[l].display)}">`
    + chars.map((ch, i) => `<span class="stamp lang" style="--i:${i}" aria-hidden="true">${stampFace(ch)}</span>`).join('') + '</span>';
}

function openWordHTML(l, landed) {
  const row = st.rows[l], next = G.nextSlot(st, l);
  return `<span class="word${row.length > 6 ? ' many' : ''}" style="--n:${row.length}">` + row.map((t, j) => (t === null
    ? `<span class="slot${j === next ? ' next' : ''}"></span>`
    : `<button class="stamp placed${t === landed ? ' land' : ''}" data-j="${j}" aria-label="${tiles[t]}, letter ${j + 1}. Send back.">${stampFace(tiles[t])}</button>`)).join('') + '</span>';
}

const miniHTML = (l, isNew) => `<div class="mini${isNew ? ' new' : ''}" style="${langVars(l)}"><span>${LANGS[l].name}</span>${solvedWordHTML(l)}</div>`;

const boxHTML = (l, { solved, isNew, landed }) => `<section class="box${isNew ? ' new' : ''}${solved ? ' flood' : ''}" style="${langVars(l)}" aria-label="${LANGS[l].name}, ${st.rows[l].length} letters"><div>
  <div class="hd"><h2>${LANGS[l].name}</h2><button class="btn" id="hear" data-lang="${LANGS[l].name}"></button></div>
  ${solved ? solvedWordHTML(l) : openWordHTML(l, landed)}<p class="clue">${esc(G.clueFor(p, l))}</p></div></section>`;

// The sheet after a solved puzzle, with the way on to the Next stop.
function learn() {
  const at = st.next?.at ?? 0, done = isNextDone(p, st.next);
  openLearn(p, st, hasNext(p) && {
    done,
    title: done ? 'See both stamps' : 'Next stop',
    text: done ? 'And today’s four sentences' : at ? `Carry on from sentence ${at + 1}` : 'Use today’s words in four sentences',
    go: goNext
  });
}
const finishNext = () => openNextFinish(p, st, { back: learn });

function goNext() {
  if (isNextDone(p, st.next)) { finishNext(); return; }
  st.next ||= newNext();
  if (isSheetOpen()) closeSheet();
  say('');
  stopNext = startNext(p, st.next, {
    persist,
    quiet: () => store.sound === false,
    leave: (done) => { stopNext = null; render(); if (done) finishNext(); }
  });
  frame();
}

// What the two rounds share a page for: the ribbon's label, and which controls show.
function frame() {
  const next = !!stopNext;
  $('ribbon').textContent = next ? 'Next stop' : 'Today’s word';
  document.body.classList.toggle('on-next', next);
  $('picks').hidden = !next;
  $('clock').hidden = next;
  if (next) { $('pile').hidden = $('learnBtn').hidden = true; return; }
  $('later').hidden = true;
  $('nextBtn').hidden = !st.done || !hasNext(p) || isNextDone(p, st.next);
  $('nextBtn').textContent = 'Next stop';
  $('learnBtn').classList.toggle('main', $('nextBtn').hidden); // one yellow button at a time
  $('nextBtn').onclick = goNext;
}

// fresh: the word that just shrank, if any; arrive: animate the box in; landed: the tile just placed.
function render({ fresh = null, arrive = false, landed = null } = {}) {
  const given = st.given || [], cur = flood?.lang ?? (st.done ? null : st.act);
  $('stage').innerHTML = st.solved.filter((l) => !given.includes(l) && l !== cur).map((l) => miniHTML(l, l === fresh)).join('')
    + (cur ? boxHTML(cur, { solved: !!flood, isNew: arrive, landed }) : passportHTML(p, G.order(p).filter(G.canHear), fresh ? 'thud' : ''));
  if (cur) setHear($('hear'), slowNext === cur);
  renderPile();
  $('learnBtn').hidden = !st.done;
  for (const id of ['shuffle', 'clear', 'skip']) $(id).hidden = st.done;
  $('skip').hidden ||= !G.canSkip(st);
  document.querySelector('.hint').hidden = st.done;
  $('clock').textContent = G.fmtTime(st.t);
  frame();
}

function renderPile() {
  const inSolved = new Set(st.solved.flatMap((l) => st.rows[l]));
  const inOpen = G.placed(st);
  const left = st.order.filter((t) => !inSolved.has(t));
  const n = left.length;
  $('pile').hidden = !n;
  $('pile').style.setProperty('--cols', n > 21 ? 8 : n > 12 ? 7 : n > 10 ? 6 : n > 7 ? 5 : n || 1);
  $('pile').innerHTML = left.map((t, i) => (inOpen.has(t) ? '<span class="gone"></span>'
    : `<button class="stamp" data-t="${t}" style="--r:${[-3, 2, -1.5, 3, -2, 1.5, -2.5][i % 7]}deg" aria-label="Letter ${tiles[t]}">${stampFace(tiles[t])}</button>`)).join('');
}

function startClock() {
  if (timer || st.done) return;
  timer = setInterval(() => { st.t++; $('clock').textContent = G.fmtTime(st.t); if (st.t % 5 === 0) persist(); }, 1000);
}
function stopClock() { clearInterval(timer); timer = null; }

// A solved word stays in its box for a moment, in colour, then shrinks to a row.
function startFlood(lang) {
  flood = { lang, id: setTimeout(finishFlood, FLOOD_MS) };
  render();
}
function endFlood() { if (flood) clearTimeout(flood.id); flood = null; }
function finishFlood() {
  const lang = flood.lang;
  endFlood();
  render({ fresh: lang, arrive: true });
  if (st.done) setTimeout(() => { if (st.done && !stopNext && !isSheetOpen()) learn(); }, 900);
}

// Apply the result of a game action to the screen.
function after(result, landed) {
  if (!result) return;
  say('');
  if (result.type === 'solved') {
    playSfx(result.done ? 'finished' : 'correct');
    track('row_solved', { lang: result.lang, position: st.solved.length });
    if (result.done) {
      stopClock();
      track('puzzle_completed', { date: p.date, region, seconds: st.t, hints: G.hintCount(st) });
    }
    persist(); renderDays(); startFlood(result.lang);
    return;
  }
  if (result.type === 'wrong') {
    playSfx('incorrect');
    persist(); render();
    say(!result.kept.length ? 'Not quite. The letters went back to the pile.'
      : `Not quite. ${result.kept.length === 1 ? 'The letter in the right spot stayed.' : 'Letters in the right spot stayed.'}`);
    document.querySelector('.box .word').classList.add('shake');
    return;
  }
  if (result.type === 'skipped') {
    playSfx('skip');
    track('row_skipped', { lang: result.lang });
    persist(); render({ arrive: true });
    say(`${LANGS[result.lang].name} will be back at the end.`);
    return;
  }
  playSfx('tile', st.rows[st.act].filter((t) => t !== null).length - 1);
  persist(); render({ landed });
}

function act(fn, landed) {
  if (st.done) return;
  if (flood) finishFlood(); // already on to the next word
  startClock();
  track('puzzle_played', { date: p.date }); // the first move is what counts as playing, not opening the page
  after(fn(), landed);
}

function help() {
  const tools = testing();
  const extra = tools ? `<div class="testing"><p>For testing</p>${st.done ? '' : '<button class="btn" id="solveAll">Solve puzzle</button>'}<button class="btn" id="restart">Start this puzzle over</button></div>` : '';
  const el = openHow({ extra, closed: () => { store.seenHow = true; storage.save(store); } });
  if (!tools) return;
  const solve = el.querySelector('#solveAll');
  if (solve) solve.onclick = () => { closeSheet(); act(() => G.solveAll(p, st, tiles)); };
  el.querySelector('#restart').onclick = () => { closeSheet(); stopClock(); delete store[key()]; storage.save(store); show(p.date); };
}

// A page left open overnight moves on to the new day's word when the player comes back to it.
function catchUp() {
  if (document.hidden || !p || testing()) return;
  const today = pickToday(dates);
  if (today === p.date) return;
  if (isSheetOpen()) closeSheet();
  show(today);
}

function bindEvents() {
  document.addEventListener('visibilitychange', catchUp);
  $('stage').addEventListener('click', (ev) => {
    if (ev.target.closest('#hear')) {
      const l = flood?.lang ?? st.act, r = G.hear(st, l);
      if (!r) return;
      hushSfx();
      const slow = slowNext === l;
      sayWord(p.entries[l], l, { slow });
      slowNext = slow ? null : l;
      setHear($('hear'), !slow);
      if (r.counted) { track('hint_used', { lang: l, step: 'hear' }); persist(); }
      return;
    }
    const b = ev.target.closest('[data-j]');
    if (b && !flood && G.unplace(st, st.act, +b.dataset.j)) { playSfx('tile'); say(''); persist(); render(); }
  });
  $('pile').addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-t]'); if (!b) return;
    const i = [...$('pile').children].indexOf(b), byKeyboard = ev.detail === 0;
    act(() => G.place(p, st, tiles, +b.dataset.t), +b.dataset.t);
    // The tapped letter is gone, so keyboard players continue from the next one.
    if (byKeyboard) [...$('pile').children].slice(i).concat([...$('pile').children]).find((x) => x.dataset.t)?.focus();
  });
  $('days').addEventListener('change', () => { if (st) persist(); show($('days').value); });
  $('how').onclick = help;
  $('sound').onclick = () => {
    store.sound = store.sound === false;
    storage.save(store); setSfx(store.sound); renderSound();
    playSfx('tile', 2); // heard only when sound was just switched on
  };
  $('shuffle').onclick = () => { playSfx('shuffle'); G.shuffle(st.order); persist(); renderPile(); };
  $('clear').onclick = () => { if (!flood && G.clearRow(st, st.act)) { playSfx('clear'); say(''); persist(); render(); } };
  $('skip').onclick = () => act(() => G.skip(p, st, tiles));
  $('learnBtn').onclick = learn;
  document.addEventListener('keydown', (ev) => {
    if (!st || stopNext || isSheetOpen() || ev.metaKey || ev.ctrlKey || ev.altKey || ev.target === $('days')) return;
    if (/^[a-zA-Z]$/.test(ev.key)) {
      act(() => G.typeKey(p, st, tiles, ev.key.toUpperCase()));
      ev.preventDefault();
    } else if (ev.key === 'Backspace') {
      if (!flood && G.clearRow(st, st.act, { last: true })) { playSfx('tile'); say(''); persist(); render(); }
      ev.preventDefault();
    }
  });
}
