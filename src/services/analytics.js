// One place for analytics. Plays are counted on the game's own server (worker/), with no outside company.
// Each device gets a random number, so someone who comes back is counted once. It holds nothing about the
// person. The server only ever hears that number, the puzzle's date, and one of the words in COUNTED.
const KEY = 'wordport:counts';
const COUNTED = { puzzle_played: 'played', puzzle_completed: 'finished', share_tapped: 'shared', next_started: 'next', next_completed: 'nextDone' };
const MAX_WAITING = 50;
const api = `${import.meta.env.BASE_URL}api/`;
const quiet = import.meta.env.DEV || import.meta.env.VITE_PLAYTEST === '1'; // our own testing is never counted

let sending = false;

// { id, seen: { day, whats }, waiting: [{ day, what }] }. Null when the browser blocks storage: without a
// lasting number every visit would look like a new player, so those devices aren't counted.
function read() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY)) || { id: crypto.randomUUID(), waiting: [] };
    localStorage.setItem(KEY, JSON.stringify(s));
    return s;
  } catch { return null; }
}
const write = (s) => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage full */ } };

export function track(event, props = {}) {
  if (import.meta.env.DEV) console.debug('[track]', event, props);
  const what = COUNTED[event];
  if (quiet || !what) return;
  const s = read();
  if (!s) return;
  if (s.seen?.day !== props.date) s.seen = { day: props.date, whats: [] };
  if (s.seen.whats.includes(what)) return;
  s.seen.whats.push(what);
  s.waiting = [...s.waiting, { day: props.date, what }].slice(-MAX_WAITING);
  write(s);
  send();
}

// Sends what is waiting. Anything that fails stays for the next try, so a train tunnel loses nothing.
async function send() {
  if (sending) return;
  const s = read();
  if (!s?.waiting.length) return;
  sending = true;
  let ok = false;
  try {
    const r = await fetch(`${api}count`, { method: 'POST', body: JSON.stringify({ id: s.id, marks: s.waiting }), keepalive: true });
    ok = r.ok || r.status === 400; // the server will never take a 400, so don't keep it
  } catch { /* offline: try again later */ }
  sending = false;
  if (!ok) return;
  const now = read();
  if (!now) return;
  now.waiting = now.waiting.filter((m) => !s.waiting.some((x) => x.day === m.day && x.what === m.what));
  write(now);
  if (now.waiting.length) send();
}

// Called when the game opens, for anything left over from last time.
export function sendWaiting() { if (!quiet) send(); }

/* For the numbers page only. Both need the owner's key. */
const auth = (key) => ({ Authorization: `Bearer ${key}` });

export async function loadNumbers(key, { today, since }) {
  const r = await fetch(`${api}numbers?${new URLSearchParams({ today, since })}`, { headers: auth(key) });
  if (r.status === 401) return null;
  if (!r.ok) throw new Error(`numbers: HTTP ${r.status}`);
  return r.json();
}

// Leave this device out of the numbers, or put it back.
export async function skipThisDevice(key, on) {
  const s = read();
  if (!s) return;
  const r = await fetch(`${api}skip`, { method: 'POST', headers: auth(key), body: JSON.stringify({ id: s.id, on }) });
  if (!r.ok) throw new Error(`skip: HTTP ${r.status}`);
}
