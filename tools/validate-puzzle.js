#!/usr/bin/env node
// Checks every puzzle under public/puzzles before it ships. Exits 1 on any problem.
// Usage: node tools/validate-puzzle.js [puzzles-dir]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { REGIONS, langsOf } from '../src/game/languages.js';
import { splitAt } from '../src/game/next.js';
import { plain, buildTiles, PILE_MIN, PILE_MAX } from '../src/game/engine.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const dir = path.resolve(process.argv[2] || path.join(here, '..', 'public', 'puzzles'));
const KEYSTONE_GAP_DAYS = 60;
const LEARN_FIELDS = ['art', 'say', 'ipa', 'tip', 'ex', 'tr'];
const LAZY_CLUE = /\b(spanish|french|german|italian) (word )?for\b/i;

const errors = [];
const err = (file, msg) => errors.push(`${file}: ${msg}`);
const text = (v) => typeof v === 'string' && v.trim().length > 0;

export function validatePuzzle(p, file, { date, region } = {}) {
  const out = [];
  const e = (m) => out.push(m);
  if (date && p.date !== date) e(`date "${p.date}" does not match folder ${date}`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(p.date || '')) e('date must be YYYY-MM-DD');
  if (!REGIONS[p.region]) { e(`unknown region "${p.region}"`); return out; }
  if (region && p.region !== region) e(`region "${p.region}" does not match file name ${region}`);
  if (!Number.isInteger(p.number) || p.number < 1) e('number must be a positive integer');
  if (!text(p.keystone)) e('keystone is missing');
  if (!text(p.roots)) e('roots paragraph is missing');

  const want = langsOf(p.region);
  const have = Object.keys(p.entries || {});
  if (want.join() !== have.join()) e(`entries must be ${want.join(', ')} in that order (found ${have.join(', ')})`);

  for (const l of want) {
    const x = p.entries?.[l];
    if (!x) continue;
    if (!/^[A-Z]+$/.test(x.answer || '')) e(`${l}: answer must be plain capitals A to Z`);
    if (!text(x.display)) e(`${l}: display (accented spelling) is missing`);
    else if (plain(x.display) !== x.answer) e(`${l}: display "${x.display}" does not match answer ${x.answer}`);
    if (l === 'en') {
      if (x.answer !== plain(p.keystone || '')) e(`en: answer ${x.answer} must be the keystone "${p.keystone}"`);
      continue;
    }
    if (!text(x.clue)) e(`${l}: clue is missing`);
    else if (LAZY_CLUE.test(x.clue)) e(`${l}: clue must not just say "the … word for X"`);
    if (x.soundNote !== undefined && !text(x.soundNote)) e(`${l}: soundNote must be a sentence`);
    if (x.audio !== undefined && !/^audio\/[\w./-]+\.(mp3|m4a|ogg|wav)$/.test(x.audio)) e(`${l}: audio must be a path like audio/2026-12-06/fr.mp3`);
    for (const f of LEARN_FIELDS) if (!text(x.learn?.[f])) e(`${l}: learn.${f} is missing`);
    // The Next stop sentence is optional per puzzle, but all four languages need one, with the word in it once.
    if (!x.next) { if (want.some((k) => p.entries?.[k]?.next)) e(`${l}: next is missing`); continue; }
    for (const f of ['ex', 'tr']) if (!text(x.next[f])) e(`${l}: next.${f} is missing`);
    if (text(x.next.ex) && text(x.display)) {
      if (!splitAt(x.next.ex, x.display)) e(`${l}: next.ex must contain "${x.display}" exactly once, spelled the same`);
      if (x.next.ex === x.learn?.ex) e(`${l}: next.ex must differ from learn.ex`);
    }
  }

  const twists = want.filter((l) => p.entries?.[l]?.soundNote);
  if (twists.length > 1) e(`only one tricky-sounding word per puzzle; soundNote is on ${twists.join(', ')}`);
  if (p.entries?.en?.soundNote) e('en: the English word is shown, so it cannot have a soundNote');

  if (!out.length) {
    const n = buildTiles(p).length;
    if (n < PILE_MIN || n > PILE_MAX) e(`pile has ${n} tiles; it must be ${PILE_MIN} to ${PILE_MAX}`);
  }
  return out;
}

function main() {
  const indexFile = path.join(dir, 'index.json');
  let index = {};
  try { index = JSON.parse(fs.readFileSync(indexFile, 'utf8')); } catch (x) { err('index.json', `cannot read: ${x.message}`); }

  const seen = {}; // region -> [{date, keystone}]
  const listed = new Set();
  for (const [region, dates] of Object.entries(index)) {
    if (!REGIONS[region]) err('index.json', `unknown region "${region}"`);
    for (const date of dates) listed.add(`${date}/${region}.json`);
  }

  const days = fs.existsSync(dir) ? fs.readdirSync(dir).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)).sort() : [];
  let count = 0;
  for (const date of days) {
    for (const f of fs.readdirSync(path.join(dir, date)).filter((f) => f.endsWith('.json'))) {
      const rel = `${date}/${f}`;
      const region = f.replace(/\.json$/, '');
      count++;
      let p;
      try { p = JSON.parse(fs.readFileSync(path.join(dir, rel), 'utf8')); } catch (x) { err(rel, `invalid JSON: ${x.message}`); continue; }
      for (const m of validatePuzzle(p, rel, { date, region })) err(rel, m);
      if (!listed.has(rel)) err(rel, 'not listed in index.json');
      listed.delete(rel);
      (seen[region] ||= []).push({ date, keystone: (p.keystone || '').toLowerCase() });
    }
  }
  for (const rel of listed) err('index.json', `lists ${rel}, which does not exist`);

  for (const [region, list] of Object.entries(seen)) {
    for (let i = 0; i < list.length; i++) for (let j = 0; j < i; j++) {
      const gap = (Date.parse(list[i].date) - Date.parse(list[j].date)) / 864e5;
      if (list[i].keystone === list[j].keystone && gap < KEYSTONE_GAP_DAYS)
        err(`${list[i].date}/${region}.json`, `keystone "${list[i].keystone}" repeats ${list[j].date}, less than ${KEYSTONE_GAP_DAYS} days apart`);
    }
  }

  if (errors.length) {
    console.error(`✗ ${errors.length} problem${errors.length > 1 ? 's' : ''} in ${count} puzzle file${count === 1 ? '' : 's'}:`);
    for (const m of errors) console.error('  ' + m);
    process.exit(1);
  }
  console.log(`✓ ${count} puzzle file${count === 1 ? '' : 's'} valid`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
