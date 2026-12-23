// The owner's private numbers page. The key arrives after the # in the private link, which browsers never
// send to a server or pass on, and is remembered here so /numbers works on its own next time.
import './styles/tokens.css';
import './styles/numbers.css';
import { loadNumbers, skipThisDevice } from './services/analytics.js';
import { localDate } from './game/days.js';

const $ = (id) => document.getElementById(id);
const KEY = 'wordport:owner';
const own = JSON.parse(localStorage.getItem(KEY) || '{}'); // { key, since, counted }
const save = () => localStorage.setItem(KEY, JSON.stringify(own));

const label = (day) => new Date(day + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
const people = (n) => `${n} ${n === 1 ? 'player' : 'players'}`;

// goal: the "Good" column of the early-player test in the go-to-market plan.
const GOALS = [
  { id: 'week', title: 'Came back a week later', goal: 25, say: (r) => `${r.n} of ${people(r.of)} played 7 or 8 days after their first day` },
  { id: 'share', title: 'Shared in their first week', goal: 20, say: (r) => `${r.n} of ${people(r.of)} tapped Share my result` },
  { id: 'nextDay', title: 'Came back the next day', goal: 40, say: (r) => `${r.n} of ${people(r.of)}` },
  { id: 'finish', title: 'Finished what they started', goal: 70, say: (r) => `${r.n} of ${r.of} ${r.of === 1 ? 'puzzle' : 'puzzles'}, not counting today` },
  { id: 'next', title: 'Tapped Next stop', say: (r, d) => `${r.n} of ${people(r.of)} so far. ${d.nextDone} finished it.` }
];
const percent = (r) => Math.round((r.n / r.of) * 100);
const met = (r, goal) => r.of > 0 && r.n / r.of >= goal / 100;

// Every value below is a number or a date the page formats itself, so none of it needs escaping.
function goalHTML({ id, title, goal, say }, d) {
  const r = d[id], ready = r.of > 0;
  return `<article class="${!goal ? 'free' : met(r, goal) ? 'met' : ''}"><h3>${title}</h3>
    <p class="big">${ready ? `${percent(r)}%` : 'Too early'}</p>
    <div class="bar" aria-hidden="true"><i style="width:${ready ? percent(r) : 0}%"></i>${goal ? `<b style="left:${goal}%"></b>` : ''}</div>
    <p>${ready ? say(r, d) : r.from ? `First answer on ${label(r.from)}` : 'Waiting for the first player'}</p>
    ${goal ? `<p class="goal">Goal: ${goal}%${met(r, goal) ? ', reached' : ''}</p>` : ''}</article>`;
}

function verdict(d) {
  const { week, share } = d;
  if (!d.players) return ['No players yet', 'Numbers show up here as soon as someone makes a move.'];
  if (!week.of) return [`${people(d.players)} so far`, `The first week-later answer comes on ${label(week.from)}.`];
  const back = met(week, 25), shared = met(share, 20);
  const title = back && shared ? 'Both goals are met' : back ? 'People are coming back' : shared ? 'People share, but few return' : 'Not at the goals yet';
  const few = week.of < 30 ? ` That’s from ${people(week.of)}. Wait for 30 before you decide.` : '';
  return [title, `${percent(week)}% came back a week later and ${percent(share)}% shared.${few}`];
}

function render(d) {
  [$('title').textContent, $('lead').textContent] = verdict(d);
  $('goals').innerHTML = GOALS.map((g) => goalHTML(g, d)).join('');
  $('days').innerHTML = d.daily.map((r) => `<tr><th scope="row">${label(r.day)}</th>${[r.played, r.fresh, r.finished, r.shared, r.next].map((n) => `<td>${n}</td>`).join('')}</tr>`).join('')
    || '<tr><td colspan="6">Nothing yet</td></tr>';
  $('own').textContent = own.counted ? 'This device is counted as a player.' : 'This device is left out, so your own plays don’t skew the numbers. Open this page on each device you play on.';
  $('ownBtn').textContent = own.counted ? 'Leave this device out' : 'Count this device';
  $('main').hidden = false;
}

async function refresh() {
  try {
    const d = own.key && await loadNumbers(own.key, { today: localDate(), since: own.since || '' });
    if (d) { render(d); return true; }
    $('title').textContent = 'This page is private';
    $('lead').textContent = 'Open it with your full private link.';
  } catch (x) {
    console.error(x);
    $('title').textContent = 'The numbers couldn’t load';
    $('lead').textContent = 'Check your connection and try again.';
  }
  $('main').hidden = true;
  return false;
}

async function start() {
  if (location.hash.length > 1) { own.key = location.hash.slice(1); save(); }
  $('since').value = own.since || '';
  // The first visit leaves this device out, before the numbers are read.
  if (own.key && !own.counted) await skipThisDevice(own.key, true).catch(console.error);
  await refresh();
}

$('since').onchange = () => { own.since = $('since').value; save(); refresh(); };
$('ownBtn').onclick = async () => {
  try {
    await skipThisDevice(own.key, !!own.counted);
    own.counted = !own.counted; save();
  } catch (x) { console.error(x); }
  refresh();
};
addEventListener('hashchange', start);
document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
start();
