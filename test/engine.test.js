import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as E from '../src/game/engine.js';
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

test('a wrong full row stays put and is reported', () => {
  const tiles = E.buildTiles(heart), st = E.newState(heart, seeded());
  E.selectRow(st, 'de'); // HERZ
  let r;
  for (const ch of 'HERA') r = E.typeKey(heart, st, tiles, ch);
  assert.equal(r.type, 'wrong');
  assert.equal(st.rows.de.length, 4);
  assert.ok(!st.solved.includes('de'));
});

test('reveal fills the next correct letter and marks the row', () => {
  const tiles = E.buildTiles(heart), st = E.newState(heart, seeded());
  E.selectRow(st, 'es');
  E.typeKey(heart, st, tiles, 'C');
  E.typeKey(heart, st, tiles, 'X'); // no X tile: ignored
  E.typeKey(heart, st, tiles, 'A'); // wrong second letter
  E.reveal(heart, st, tiles);
  assert.equal(E.rowWord(st, tiles, 'es'), 'CO');
  assert.equal(st.rev, 1);
  assert.deepEqual(st.revRows, ['es']);
});

test('share text hides the word and lists solve order', () => {
  const tiles = E.buildTiles(heart), st = E.newState(heart, seeded());
  for (const l of ['de', 'en', 'es', 'fr', 'it']) solveRow(heart, st, tiles, l);
  const s = E.shareText(heart, st);
  assert.match(s, /^Crossling #3 · European\n🟨🟪🟥🟦🟩\nCracked German first/);
  assert.ok(!/heart/i.test(s));
});

test('low-cognate clues get a first-letter hint', () => {
  const water = load('2026-12-06');
  assert.match(E.clueFor(water, 'fr'), /Starts with E$/);
  assert.doesNotMatch(E.clueFor(water, 'es'), /Starts with/);
});

test('validator accepts the sample days and catches mistakes', () => {
  for (const d of ['2026-12-06', '2026-12-07', '2026-12-08']) assert.deepEqual(validatePuzzle(load(d)), []);
  const bad = structuredClone(heart);
  bad.entries.es.display = 'corazon';
  bad.entries.es.answer = 'CORAZN';
  bad.entries.fr.clue = 'The French word for heart';
  const msgs = validatePuzzle(bad).join('\n');
  assert.match(msgs, /es: display/);
  assert.match(msgs, /fr: clue must not/);
});
