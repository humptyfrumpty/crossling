import { LANGS } from '../game/languages.js';
import { NAME } from '../game/name.js';

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ESC[c]);

// A language's colours as CSS variables, for any element that belongs to it.
export const langVars = (l) => {
  const x = LANGS[l];
  return `--c:${x.col};--stripe:${x.stripe};--title:${x.title};--on:${x.dark ? 'var(--ink)' : '#fff'}`;
};

export const speaker = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor"/><path d="M15.5 9.2a4 4 0 0 1 0 5.6M18.3 6.6a7.8 7.8 0 0 1 0 10.8"/></svg>';

// A Hear it button plays the word at normal speed, then slower, and so on. It names the speed that comes next.
export function setHear(button, slow) {
  button.innerHTML = speaker + (slow ? 'Slower' : 'Hear it');
  button.dataset.slow = slow ? '1' : '';
  button.setAttribute('aria-label', `Hear ${button.dataset.lang}${slow ? ' slower' : ''}`);
}

// A letter on a postage stamp. The edge is one drawn shape, six scallops across and seven down,
// because small repeated CSS masks come out ragged in Safari on an iPhone.
const EDGE = 'M6 6' + 'a7.6 7.6 0 0 1 14.667 0'.repeat(6) + 'a7.6 7.6 0 0 1 0 14.571'.repeat(7)
  + 'a7.6 7.6 0 0 1 -14.667 0'.repeat(6) + 'a7.6 7.6 0 0 1 0 -14.571'.repeat(7) + 'z';
// The shadow shows only along the bottom, so no slivers of it peek out between the side scallops.
const UNDER = 'M6 90H94V108' + 'a7.6 7.6 0 0 1 -14.667 0'.repeat(6) + 'z';
export const stampFace = (letter) =>
  `<svg viewBox="0 0 100 114" aria-hidden="true"><path class="under" d="${UNDER}"/><path d="${EDGE}"/></svg><i>${esc(letter)}</i>`;

// The passport stamp a finished puzzle earns: the word, the date and one square per language.
export function passportHTML(p, langs, cls = '') {
  const date = new Date(p.date + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  const word = p.keystone, size = Math.min(46, 250 / word.length);
  const squares = langs.map((l, i) => `<rect x="${120 - langs.length * 11 + i * 22 + 3}" y="146" width="16" height="16" rx="4" fill="${LANGS[l].col}" stroke="currentColor" stroke-width="2"/>`).join('');
  return `<svg class="passport ${cls}" viewBox="0 0 240 240" role="img" aria-label="${esc(word)}, solved. ${esc(date)}." fill="currentColor">
    <defs><path id="arc-t" d="M30 120a90 90 0 0 1 180 0"/><path id="arc-b" d="M16 120a104 104 0 0 0 208 0"/></defs>
    <g fill="none" stroke="currentColor"><circle cx="120" cy="120" r="115" stroke-width="5"/><circle cx="120" cy="120" r="80" stroke-width="3"/><circle cx="120" cy="120" r="108" stroke-width="2" stroke-dasharray="3 5"/></g>
    <g font-family="Outfit, sans-serif" font-weight="800" font-size="19" text-anchor="middle"><text><textPath href="#arc-t" startOffset="50%">${esc(NAME)} · Puzzle ${esc(p.number)}</textPath></text><text><textPath href="#arc-b" startOffset="50%">${esc(date)}</textPath></text></g>
    <text x="120" y="${120 + size * .32}" text-anchor="middle" font-family="Lilita One, Arial Black, sans-serif" font-size="${size}">${esc(word)}</text>${squares}</svg>`;
}
