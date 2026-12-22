import { LANGS } from '../game/languages.js';
import { dateLabel } from '../game/days.js';
import { NAME } from '../game/name.js';

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ESC[c]);

// A language's colours as CSS variables, for any element that belongs to it.
export const langVars = (l) => {
  const x = LANGS[l];
  return `--c:${x.col};--stripe:${x.stripe};--title:${x.title};--on:${x.dark ? 'var(--ink)' : '#fff'}`;
};

export const speaker = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor"/><path d="M15.5 9.2a4 4 0 0 1 0 5.6M18.3 6.6a7.8 7.8 0 0 1 0 10.8"/></svg>';

export const arrow = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h15M13 6l6 6-6 6"/></svg>';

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

// A wide stamp for a whole word: the same paper, sixteen scallops across and six down.
const across = (dx, n) => `a7.6 7.6 0 0 1 ${dx} 0`.repeat(n), down = (dy, n) => `a7.6 7.6 0 0 1 0 ${dy}`.repeat(n);
export const wideStamp = `<svg viewBox="0 0 244 98" aria-hidden="true"><path class="under" d="M6 78H238V92${across(-14.5, 16)}z"/><path d="M6 6${across(14.5, 16)}${down(14.333, 6)}${across(-14.5, 16)}${down(-14.333, 6)}z"/></svg>`;

// Flecks where the ink didn't take. Always the same ones, so the stamp never changes between looks.
const FLECKS = (() => {
  let seed = 7;
  const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  return Array.from({ length: 130 }, () => ({ x: next() * 280 - 140, y: next() * 180 - 90, r: .5 + next() ** 3 * 2.4, turn: next() * 180 }));
})();
const flecks = (scale) => FLECKS.map(({ x, y, r, turn }) =>
  `<ellipse rx="${(r * scale * 1.5).toFixed(1)}" ry="${(r * scale).toFixed(1)}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${turn.toFixed()})"/>`).join('');
const STAR = 'M0-9L2.4-2.4L9 0L2.4 2.4L0 9L-2.4 2.4L-9 0L-2.4-2.4z';
// A frame with cut corners, centred on 0 0.
const frame = (x, y, cut) => `M${cut - x} ${-y}H${x - cut}L${x} ${cut - y}V${y - cut}L${x - cut} ${y}H${cut - x}L${-x} ${y - cut}V${cut - y}z`;
let stamps = 0; // Two stamps can be on the page at once, so each needs its own mask id.

// The passport stamp a finished puzzle earns: the word, the date and one square per language, in worn ink.
export function passportHTML(p, langs, cls = '') {
  const date = dateLabel(p.date), word = p.keystone.toUpperCase(), id = `worn-${++stamps}`;
  const size = Math.min(74, 206 / (word.length * .6));
  const squares = langs.map((l, i) => `<rect x="${124 - (langs.length - i) * 20}" y="47" width="15" height="15" rx="4" fill="${LANGS[l].col}" stroke="currentColor" stroke-width="2"/>`).join('');
  return `<svg class="passport ${cls}" viewBox="-140 -90 280 180" role="img" aria-label="${esc(p.keystone)}, solved. ${esc(date)}." fill="currentColor">
    <mask id="${id}" maskUnits="userSpaceOnUse" x="-140" y="-90" width="280" height="180"><rect x="-140" y="-90" width="280" height="180" fill="#fff"/><g fill="#000">${flecks(Math.min(1, size / 50))}</g></mask>
    <g mask="url(#${id})"><g fill="none" stroke="currentColor"><path d="${frame(134, 84, 18)}" stroke-width="6"/><path d="${frame(125, 75, 15)}" stroke-width="2"/><path d="M-124-39H124M-124 35H124" stroke-width="2.5"/></g>
      <path d="${STAR}" transform="translate(-101 -56)"/><path d="${STAR}" transform="translate(101 -56)"/>
      <g font-family="Outfit, sans-serif" font-weight="800" font-size="20"><text x="2.5" y="-49" text-anchor="middle" letter-spacing="5">${esc(NAME.toUpperCase())}</text><text x="-112" y="62">${esc(date)}</text></g>
      <text y="${(size * .35 - 2).toFixed(1)}" text-anchor="middle" letter-spacing="1" font-family="Lilita One, Arial Black, sans-serif" font-size="${size.toFixed(1)}">${esc(word)}</text></g>${squares}</svg>`;
}

// The Next stop's own stamp: round, in the ribbon's teal ink.
export function roundStampHTML(p, langs, cls = '') {
  const date = dateLabel(p.date), word = p.keystone.toUpperCase(), id = `worn-${++stamps}`;
  const size = Math.min(60, 168 / (word.length * .6));
  const squares = langs.map((l, i) => `<rect x="${i * 20 - langs.length * 10 + 2.5}" y="65" width="15" height="15" rx="4" fill="${LANGS[l].col}" stroke="currentColor" stroke-width="2"/>`).join('');
  return `<svg class="round-stamp ${cls}" viewBox="-110 -110 220 220" role="img" aria-label="${esc(p.keystone)}, Next stop. ${esc(date)}." fill="currentColor">
    <mask id="${id}" maskUnits="userSpaceOnUse" x="-110" y="-110" width="220" height="220"><rect x="-110" y="-110" width="220" height="220" fill="#fff"/><g fill="#000">${flecks(Math.min(1, size / 50))}</g></mask>
    <circle r="105" fill="var(--paper)"/><g mask="url(#${id})"><g fill="none" stroke="currentColor"><circle r="103" stroke-width="6"/><circle r="94" stroke-width="2"/><path d="M-86-38H86M-86 36H86" stroke-width="2.5"/></g>
      <path id="${id}-arc" d="M-69 0A69 69 0 0 1 69 0" fill="none"/>
      <g font-family="Outfit, sans-serif" font-weight="800" text-anchor="middle"><text font-size="19" letter-spacing="3.5"><textPath href="#${id}-arc" startOffset="50%">NEXT STOP</textPath></text><text y="56" font-size="16">${esc(date)}</text></g>
      <text y="${(size * .35 - 1).toFixed(1)}" text-anchor="middle" letter-spacing="1" font-family="Lilita One, Arial Black, sans-serif" font-size="${size.toFixed(1)}">${esc(word)}</text></g>${squares}</svg>`;
}
