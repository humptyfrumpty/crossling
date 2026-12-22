import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as E from '../src/game/engine.js';
import * as N from '../src/game/next.js';
import { pickToday, localDate } from '../src/game/days.js';
import { NAME, LINK } from '../src/game/name.js';
import { validatePuzzle } from '../tools/validate-puzzle.js';

const load = (d) => JSON.parse(fs.readFileSync(new URL(`../public/puzzles/${d}/europe.json`, import.meta.url), 'utf8'));
const heart = load('2026-12-08');
const seeded = () => { let s = 1; return () => ((s = (s * 16807) % 2147483647) / 2147483647); };

function solveRow(p, st, tiles, l) {
  E.selectRow(st, l);
  let r;
  for (const ch of E.answer(p, l)) r = E.typeKey(p, st, tiles, ch);
  return r;
}

test('plain() strips accents and ligatures to the typed tiles', () => {
  assert.equal(E.plain('corazón'), 'CORAZON');
  assert.equal(E.plain('cœur'), 'COEUR');
  assert.equal(E.plain('Straße'), 'STRASSE');
});

test('pile holds every letter of all five answers', () => {
  assert.equal(E.buildTiles(heart).length, 26);
});

test('solving all five rows finishes the puzzle', () => {
  const tiles = E.buildTiles(heart), st = E.newState(heart, seeded());
  const results = E.order(heart).map((l) => solveRow(heart, st, tiles, l));
  assert.ok(results.every((r) => r.type === 'solved'));
  assert.equal(st.done, true);
  assert.equal(E.placed(st).size, tiles.length);
});

test('a wrong row keeps letters in the right spot and returns the rest', () => {
  const tiles = E.buildTiles(heart), st = E.newState(heart, seeded());
  E.selectRow(st, 'de'); // HERZ
  let r;
  for (const ch of 'HREZ') r = E.typeKey(heart, st, tiles, ch);
  assert.equal(r.type, 'wrong');
  assert.deepEqual(r.kept, [0, 3]);
  assert.deepEqual(st.rows.de.map((t) => (t === null ? '_' : tiles[t])).join(''), 'H__Z');
  assert.equal(E.placed(st).size, 2);
  assert.equal(E.nextSlot(st, 'de'), 1);
  E.typeKey(heart, st, tiles, 'E');
  r = E.typeKey(heart, st, tiles, 'R');
  assert.equal(r.type, 'solved');
});

test('unplacing leaves a gap that the next tile fills', () => {
  const tiles = E.buildTiles(heart), st = E.newState(heart, seeded());
  E.selectRow(st, 'fr');
  for (const ch of 'COE') E.typeKey(heart, st, tiles, ch);
  E.unplace(st, 'fr', 1);
  assert.equal(E.nextSlot(st, 'fr'), 1);
  E.typeKey(heart, st, tiles, 'O');
  assert.equal(E.rowWord(st, tiles, 'fr'), 'COE');
  E.clearRow(st, 'fr', { last: true });
  assert.equal(E.rowWord(st, tiles, 'fr'), 'CO');
  E.clearRow(st, 'fr');
  assert.equal(E.placed(st).size, 0);
});

test('states saved before fixed slots still load', () => {
  const tiles = E.buildTiles(heart), st = E.newState(heart, seeded());
  st.rows.de = [st.order.find((t) => tiles[t] === 'H')]; // old format: a short list
  assert.ok(E.isValidState(heart, st));
  assert.equal(st.rows.de.length, 4);
  assert.equal(E.nextSlot(st, 'de'), 1);
});

test('share text hides the word and lists solve order', () => {
  const tiles = E.buildTiles(heart), st = E.newState(heart, seeded());
  for (const l of ['de', 'en', 'es', 'fr', 'it']) solveRow(heart, st, tiles, l);
  const s = E.shareText(heart, st);
  assert.ok(s.startsWith(`${NAME} · Dec 8, 2026 · European\n🟨🟪🟥🟦🟩\nCracked German first`));
  assert.ok(s.endsWith(`\n${LINK}`));
  assert.ok(!/heart/i.test(s));
});

test('tapping a language to hear it is the only hint, counted once per row', () => {
  const water = load('2026-12-06'), st = E.newState(water, seeded());
  assert.equal(E.heard(st, 'fr'), false);
  assert.equal(E.hear(st, 'fr').counted, true);
  assert.equal(E.hear(st, 'fr').counted, false); // replaying is free
  assert.equal(E.heard(st, 'fr'), true);
  assert.equal(E.hintCount(st), 1);
});

test('English, the word shown at the top, has nothing to hear', () => {
  const st = E.newState(heart, seeded(), { given: ['en'] });
  assert.equal(E.canHear('en'), false);
  assert.equal(E.hear(st, 'en'), null);
});

test('hearing a solved word is free', () => {
  const tiles = E.buildTiles(heart), st = E.newState(heart, seeded());
  solveRow(heart, st, tiles, 'de');
  assert.equal(E.hear(st, 'de').counted, false);
  assert.equal(E.hintCount(st), 0);
});

test('hearing a word keeps its colour in the share', () => {
  const tiles = E.buildTiles(heart), st = E.newState(heart, seeded());
  E.hear(st, 'de');
  for (const l of ['de', 'en', 'es', 'fr', 'it']) solveRow(heart, st, tiles, l);
  assert.match(E.shareText(heart, st), / · Dec 8, 2026 · European\n🟨🟪🟥🟦🟩\n.*· 1 hint\n/);
});

test('states saved before hints existed still load', () => {
  const st = E.newState(heart, seeded());
  delete st.hints;
  assert.ok(E.isValidState(heart, st));
  assert.deepEqual(st.hints, {});
});

test('validator accepts the sample days and catches mistakes', () => {
  for (const d of ['2026-12-06', '2026-12-07', '2026-12-08']) assert.deepEqual(validatePuzzle(load(d)), []);
  const bad = structuredClone(heart);
  bad.entries.es.display = 'corazon';
  bad.entries.es.answer = 'CORAZN';
  bad.entries.fr.clue = 'The French word for heart';
  bad.entries.de.soundNote = 'Z says ts.';
  bad.entries.it.soundNote = 'Two vowels together.';
  const msgs = validatePuzzle(bad).join('\n');
  assert.match(msgs, /es: display/);
  assert.match(msgs, /fr: clue must not/);
  assert.match(msgs, /only one tricky-sounding word/);
});

test('solveAll finishes a half-done puzzle using every tile once', () => {
  const tiles = E.buildTiles(heart), st = E.newState(heart, seeded());
  solveRow(heart, st, tiles, 'de');
  E.selectRow(st, 'fr'); E.typeKey(heart, st, tiles, 'C');
  E.solveAll(heart, st, tiles);
  assert.equal(st.done, true);
  assert.equal(E.placed(st).size, tiles.length);
  for (const l of E.order(heart)) assert.equal(E.rowWord(st, tiles, l), E.answer(heart, l));
});

test('English-shown mode: English starts solved and its letters are out of the pile', () => {
  const tiles = E.buildTiles(heart), mode = { given: ['en'] }, st = E.newState(heart, seeded(), mode);
  assert.deepEqual(st.solved, ['en']);
  assert.equal(E.rowWord(st, tiles, 'en'), 'HEART');
  assert.equal(tiles.length - E.placed(st).size, 21);
  assert.notEqual(st.act, 'en');
  for (const l of ['fr', 'es', 'de', 'it']) solveRow(heart, st, tiles, l);
  assert.equal(st.done, true);
  assert.match(E.shareText(heart, st), / · Dec 8, 2026 · European\n🟦🟥🟨🟩\nCracked French first/);
  assert.ok(E.isValidState(heart, st, mode));
  assert.ok(!E.isValidState(heart, st)); // a save from the other mode starts fresh
});

const shown = () => {
  const tiles = E.buildTiles(heart);
  return { tiles, st: E.newState(heart, seeded(), { given: ['en'] }) };
};

test('solving moves on to the next language in order', () => {
  const { tiles, st } = shown();
  assert.equal(st.act, 'es');
  for (const ch of 'CORAZON') E.typeKey(heart, st, tiles, ch);
  assert.equal(st.act, 'fr');
  assert.deepEqual(st.queue, ['fr', 'de', 'it']);
});

test('a skipped language gives its letters back and returns at the end', () => {
  const { tiles, st } = shown();
  for (const ch of 'COR') E.typeKey(heart, st, tiles, ch);
  assert.deepEqual(E.skip(heart, st, tiles), { type: 'skipped', lang: 'es', next: 'fr' });
  assert.equal(E.rowWord(st, tiles, 'es'), '');
  for (const w of ['COEUR', 'HERZ', 'CUORE']) for (const ch of w) E.typeKey(heart, st, tiles, ch);
  assert.equal(st.act, 'es');
  assert.equal(E.canSkip(st), false); // nothing left to skip to
  assert.equal(E.skip(heart, st, tiles), null);
  for (const ch of 'CORAZON') E.typeKey(heart, st, tiles, ch);
  assert.equal(st.done, true);
});

test('skipping keeps only letters already shown to be right', () => {
  const { tiles, st } = shown();
  E.skip(heart, st, tiles); E.skip(heart, st, tiles); // now German: HERZ
  for (const ch of 'HREZ') E.typeKey(heart, st, tiles, ch); // H and Z stay
  E.typeKey(heart, st, tiles, 'E');
  E.skip(heart, st, tiles);
  assert.deepEqual(st.rows.de.map((t) => (t === null ? '_' : tiles[t])).join(''), 'H__Z');
});

test('states saved when every row was on screen keep only the open row', () => {
  const { tiles, st } = shown();
  E.selectRow(st, 'fr'); E.typeKey(heart, st, tiles, 'C');
  E.selectRow(st, 'de'); E.typeKey(heart, st, tiles, 'H');
  delete st.queue; delete st.kept;
  assert.ok(E.isValidState(heart, st, { given: ['en'] }));
  assert.deepEqual(st.queue, ['de', 'es', 'fr', 'it']);
  assert.equal(E.rowWord(st, tiles, 'fr'), '');
  assert.equal(E.rowWord(st, tiles, 'de'), 'H');
});

test('one word a day: today opens, later days stay closed', () => {
  const days = ['2026-12-22', '2026-12-23', '2026-12-24'];
  assert.equal(pickToday(days, '2026-12-22'), '2026-12-22');
  assert.equal(pickToday(days, '2026-12-23'), '2026-12-23');
  assert.equal(pickToday(days, '2027-02-01'), '2026-12-24'); // out of puzzles: the last one stays
  assert.equal(pickToday(days, '2026-12-01'), '2026-12-22');
  assert.equal(localDate(new Date(2027, 0, 5, 23, 59)), '2027-01-05'); // the player's own clock
});

test('30 days in a row are written, with a pile that fits a phone', () => {
  const dates = JSON.parse(fs.readFileSync(new URL('../public/puzzles/index.json', import.meta.url), 'utf8')).europe.filter((d) => d >= '2026-12-22');
  assert.ok(dates.length >= 30);
  dates.forEach((d, i) => {
    if (i) assert.equal(Date.parse(d) - Date.parse(dates[i - 1]), 864e5, `gap before ${d}`);
    const p = load(d), n = E.buildTiles(p).length - E.answer(p, 'en').length;
    assert.ok(n >= 14 && n <= 26, `${d} has ${n} letters in the pile`);
  });
});

test('a Next stop sentence splits around its word, only when it is there once and whole', () => {
  assert.deepEqual(N.splitAt('L’eau est froide.', 'eau'), ['L’', ' est froide.']);
  assert.equal(N.splitAt('Le bateau est grand.', 'eau'), null);
  assert.equal(N.splitAt('nieve y nieve', 'nieve'), null);
});

test('Next stop: a wrong word is only tried once, the right one moves on, four finish it', () => {
  const nx = N.newNext(), list = N.sentences(heart), wrong = N.choices(heart).find((w) => w !== list[0].word);
  assert.equal(N.pick(heart, nx, wrong).type, 'wrong');
  assert.equal(N.pick(heart, nx, wrong), null);
  assert.equal(nx.at, 0);
  const results = list.map((s) => N.pick(heart, nx, s.word));
  assert.deepEqual(results.map((r) => r.done), [false, false, false, true]);
  assert.equal(N.isNextDone(heart, nx), true);
  assert.equal(N.pick(heart, nx, wrong), null);
});

test('Next stop: a word two languages share is offered once and fits both', () => {
  const house = load('2027-01-19');
  assert.equal(N.choices(house).length, 3);
  assert.equal(N.sentences(house).filter((s) => s.word === 'casa').length, 2);
});

test('the validator catches a Next stop sentence without its word', () => {
  const bad = structuredClone(heart);
  bad.entries.fr.next.ex = 'Il pleut.';
  assert.ok(validatePuzzle(bad, 'x').some((m) => m.includes('next.ex')));
  delete bad.entries.fr.next;
  assert.ok(validatePuzzle(bad, 'x').some((m) => m.includes('next is missing')));
});
