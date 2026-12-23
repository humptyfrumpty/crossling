// What gets counted, and the sums behind the numbers page. No storage or network here, so tests can run it.

export const WHATS = ['played', 'finished', 'shared', 'next', 'nextDone'];
const DAY_MS = 864e5;
const MAX_MARKS = 60;
const LATE_DAYS = 30; // a device that was offline can report this far back

export const isId = (x) => typeof x === 'string' && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(x);
export const isDay = (x) => typeof x === 'string' && /^\d{4}-\d\d-\d\d$/.test(x) && !Number.isNaN(Date.parse(x));

export const addDays = (day, n) => new Date(Date.parse(day) + n * DAY_MS).toISOString().slice(0, 10);
const daysBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / DAY_MS);

// Checks what a device sent. Null when it isn't a list of marks; marks with an odd date are dropped.
export function readMarks(list, now = new Date()) {
  if (!Array.isArray(list) || !list.length || list.length > MAX_MARKS) return null;
  if (!list.every((m) => isDay(m?.day) && WHATS.includes(m.what))) return null;
  const today = now.toISOString().slice(0, 10);
  // A day ahead is fine: midnight comes earlier in some time zones.
  return list.filter((m) => { const ago = daysBetween(m.day, today); return ago >= -1 && ago <= LATE_DAYS; });
}

// rows: { player, day, what }. today: the owner's date. since: only players who first played on or after it.
// Rates are { n, of }: "of" holds only players whose time to do the thing is over, so new players never
// drag a rate down. from: when the first player gets there, while "of" is still 0.
export function summarise(rows, today, since = '') {
  const players = new Map();
  for (const { player, day, what } of rows) {
    if (!players.has(player)) players.set(player, new Map());
    const days = players.get(player);
    if (!days.has(day)) days.set(day, new Set());
    days.get(day).add(what);
  }
  const all = [...players.values()]
    .map((days) => ({ days, first: [...days.keys()].sort()[0] }))
    .filter((p) => p.first >= since);
  const firsts = all.map((p) => p.first).sort();

  // over: how many days after the first one the wait is over.
  const rate = (over, did) => {
    const ready = all.filter((p) => daysBetween(p.first, today) >= over);
    return { n: ready.filter(did).length, of: ready.length, from: ready.length || !all.length ? null : addDays(firsts[0], over) };
  };
  const cameBack = (...after) => (p) => after.some((n) => p.days.has(addDays(p.first, n)));
  const sharedInWeek1 = (p) => [...p.days].some(([day, whats]) => whats.has('shared') && daysBetween(p.first, day) < 7);

  const past = all.flatMap((p) => [...p.days]).filter(([day]) => day < today).map(([, whats]) => whats);
  const ever = (what) => all.filter((p) => [...p.days.values()].some((whats) => whats.has(what))).length;

  const daily = [];
  for (let day = today; firsts.length && day >= firsts[0] && daily.length < 30; day = addDays(day, -1)) {
    const on = all.filter((p) => p.days.has(day)), count = (what) => on.filter((p) => p.days.get(day).has(what)).length;
    daily.push({ day, played: on.length, fresh: on.filter((p) => p.first === day).length,
      finished: count('finished'), shared: count('shared'), next: count('next') });
  }

  return {
    players: all.length,
    week: rate(9, cameBack(7, 8)),
    share: rate(7, sharedInWeek1),
    nextDay: rate(2, cameBack(1)),
    finish: { n: past.filter((w) => w.has('finished')).length, of: past.length, from: past.length || !all.length ? null : addDays(today, 1) },
    next: { n: ever('next'), of: all.length, from: null },
    nextDone: ever('nextDone'),
    daily
  };
}
