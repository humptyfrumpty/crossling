import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readMarks, isId, summarise } from '../worker/counts.js';

const row = (player, day, ...whats) => whats.map((what) => ({ player, day, what }));
const now = new Date('2026-12-23T12:00:00Z');

test('only known marks with a sensible date are counted', () => {
  assert.equal(readMarks([{ day: '2026-12-23', what: 'email' }], now), null);
  assert.equal(readMarks([{ day: 'today', what: 'played' }], now), null);
  assert.equal(readMarks('played', now), null);
  assert.equal(readMarks([], now), null);
  const days = ['2026-12-24', '2026-12-23', '2026-11-23', '2026-12-25', '2026-11-22'];
  assert.deepEqual(readMarks(days.map((day) => ({ day, what: 'played' })), now).map((m) => m.day), days.slice(0, 3));
});

test('a device number is a random UUID and nothing else', () => {
  assert.ok(isId(crypto.randomUUID()));
  assert.ok(!isId('joe@example.com'));
  assert.ok(!isId(null));
});

test('coming back a week later means day 7 or 8, and new players are not held against it', () => {
  const rows = [
    ...row('a', '2027-01-01', 'played'), ...row('a', '2027-01-08', 'played'), // day 7
    ...row('b', '2027-01-01', 'played'), ...row('b', '2027-01-09', 'played'), // day 8
    ...row('c', '2027-01-01', 'played'), ...row('c', '2027-01-07', 'played'), // day 6 only
    ...row('d', '2027-01-01', 'played'),
    ...row('e', '2027-01-05', 'played') // still has time
  ];
  assert.deepEqual(summarise(rows, '2027-01-10').week, { n: 2, of: 4, from: null });
  assert.deepEqual(summarise(rows, '2027-01-09').week, { n: 0, of: 0, from: '2027-01-10' }); // day 8 isn't over
});

test('the share rate looks at each player’s first seven days', () => {
  const rows = [
    ...row('a', '2027-01-01', 'played'), ...row('a', '2027-01-07', 'played', 'finished', 'shared'),
    ...row('b', '2027-01-01', 'played'), ...row('b', '2027-01-08', 'shared')
  ];
  assert.deepEqual(summarise(rows, '2027-01-08').share, { n: 1, of: 2, from: null });
});

test('next day, finishing and Next stop', () => {
  const rows = [
    ...row('a', '2027-01-01', 'played', 'finished', 'next', 'nextDone'), ...row('a', '2027-01-02', 'played', 'finished', 'next'),
    ...row('b', '2027-01-01', 'played'), ...row('b', '2027-01-03', 'played')
  ];
  const d = summarise(rows, '2027-01-03');
  assert.deepEqual(d.nextDay, { n: 1, of: 2, from: null });
  assert.deepEqual(d.finish, { n: 2, of: 3, from: null }); // today's unfinished puzzle is left out
  assert.deepEqual(d.next, { n: 1, of: 2, from: null });
  assert.equal(d.nextDone, 1);
  assert.deepEqual(d.daily.map((x) => [x.day, x.played, x.fresh]), [['2027-01-03', 1, 0], ['2027-01-02', 1, 0], ['2027-01-01', 2, 2]]);
});

test('since keeps only players who joined from that day', () => {
  const rows = [...row('a', '2026-12-23', 'played'), ...row('a', '2027-01-04', 'played'), ...row('b', '2027-01-04', 'played')];
  const d = summarise(rows, '2027-01-04', '2027-01-04');
  assert.equal(d.players, 1);
  assert.equal(d.daily.length, 1);
});

test('no players yet', () => {
  const d = summarise([], '2027-01-04');
  assert.equal(d.players, 0);
  assert.deepEqual(d.week, { n: 0, of: 0, from: null });
  assert.deepEqual(d.daily, []);
});
