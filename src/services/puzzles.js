// Puzzles are data, fetched as JSON, so a fix goes live without an app store review.
const base = `${import.meta.env.BASE_URL}puzzles/`;

async function getJSON(path) {
  const r = await fetch(base + path, { cache: 'no-cache' });
  if (!r.ok) throw new Error(`${path}: HTTP ${r.status}`);
  return r.json();
}

export const loadIndex = () => getJSON('index.json');
export const loadPuzzle = (date, region) => getJSON(`${date}/${region}.json`);

// Newest puzzle dated today or earlier; falls back to the newest available.
export function pickToday(dates, today = localDate()) {
  const past = dates.filter((d) => d <= today);
  return (past.length ? past : dates).at(-1);
}

export function localDate(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
