// The Next stop: a second round after the puzzle. Four new sentences, one per language, each missing
// today's word. No DOM here.
import { order, canHear, shuffle } from './engine.js';

const langs = (p) => order(p).filter(canHear);

// Split a sentence around its word: "Der Schnee schmilzt." -> ["Der ", " schmilzt."].
// Null unless the word appears exactly once, whole and spelled as shown.
export function splitAt(sentence, word) {
  const letter = /\p{L}/u, found = [];
  for (let i = sentence.indexOf(word); i >= 0; i = sentence.indexOf(word, i + 1)) {
    if (!letter.test(sentence[i - 1] ?? '') && !letter.test(sentence[i + word.length] ?? '')) found.push(i);
  }
  return found.length === 1 ? [sentence.slice(0, found[0]), sentence.slice(found[0] + word.length)] : null;
}

export const hasNext = (p) => langs(p).every((l) => p.entries[l].next);

// The same mixed order for every player on a given day.
function mixed(p, salt) {
  let s = p.number * 7919 + salt;
  const rng = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 5; i++) rng(); // nearby seeds start out alike
  return shuffle(langs(p), rng);
}

export function sentences(p) {
  return mixed(p, 1).map((l) => {
    const { display: word, next } = p.entries[l], [before, after] = splitAt(next.ex, word);
    return { lang: l, word, before, after, text: next.ex, tr: next.tr };
  });
}

// Words two languages share (casa, luna) appear once, and fit both sentences.
export const choices = (p) => [...new Set(mixed(p, 2).map((l) => p.entries[l].display))];

// at: how many sentences are solved; tried: wrong words picked for the current one.
export const newNext = () => ({ at: 0, tried: [] });
export const isNextDone = (p, nx) => !!nx && nx.at >= langs(p).length;

export function pick(p, nx, word) {
  if (isNextDone(p, nx) || nx.tried.includes(word)) return null;
  const s = sentences(p)[nx.at];
  if (word !== s.word) {
    nx.tried.push(word);
    return { type: 'wrong' };
  }
  nx.at++;
  nx.tried = [];
  return { type: 'right', sentence: s, done: isNextDone(p, nx) };
}
