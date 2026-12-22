// Puzzles are data, fetched as JSON, so a fix goes live without an app store review.
const base = `${import.meta.env.BASE_URL}puzzles/`;

async function getJSON(path) {
  const r = await fetch(base + path, { cache: 'no-cache' });
  if (!r.ok) throw new Error(`${path}: HTTP ${r.status}`);
  return r.json();
}

export const loadIndex = () => getJSON('index.json');
export const loadPuzzle = (date, region) => getJSON(`${date}/${region}.json`);
