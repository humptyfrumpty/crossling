import { LANGS } from '../game/languages.js';

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ESC[c]);

export const tagHTML = (l) =>
  `<span class="tag" style="background:${LANGS[l].col};color:${LANGS[l].dark ? 'var(--tink)' : '#fff'}">${l === 'en' ? 'Mystery · English' : LANGS[l].name}</span>`;
