import { LANGS } from '../game/languages.js';

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ESC[c]);

const tagStyle = (l) => `background:${LANGS[l].col};color:${LANGS[l].dark ? 'var(--tink)' : '#fff'}`;

export const tagHTML = (l, { mystery = true } = {}) =>
  `<span class="tag" style="${tagStyle(l)}">${l === 'en' && mystery ? 'Mystery · English' : LANGS[l].name}</span>`;

// A language tag that plays its word when tapped.
export const hearTagHTML = (l) =>
  `<button class="tag hear-tag" data-hear="${l}" style="${tagStyle(l)}" aria-label="Hear the ${LANGS[l].name} word">🔊 ${LANGS[l].name}</button>`;
