import { LANGS } from '../game/languages.js';
import { order, canHear, resultLine } from '../game/engine.js';
import { track } from '../services/analytics.js';
import { sayWord, canPlay } from '../services/audio.js';
import { hushSfx } from '../services/sfx.js';
import { esc, langVars, passportHTML, setHear, arrow } from './html.js';
import { openSheet } from './sheet.js';
import { bindShare } from './share.js';

function cardHTML(p, l) {
  const e = p.entries[l], w = e.learn;
  return `<section class="lc" style="${langVars(l)}"><div class="hd">${LANGS[l].name}${canPlay(e) ? `<button class="btn" data-say="${l}" data-lang="${LANGS[l].name}"></button>` : ''}</div>
    <h3 lang="${l}">${esc(e.display)}</h3><p class="art">${esc(w.art)}</p><p class="say">${esc(w.say)} <span>/${esc(w.ipa)}/</span></p>
    ${e.soundNote ? `<p><b>${esc(e.soundNote)}</b></p>` : ''}<p>${esc(w.tip)}</p><p class="ex" lang="${l}">${esc(w.ex)}</p><p>${esc(w.tr)}</p></section>`;
}

// next: { title, text, done, go } for the Next stop button, on days that have one.
export function openLearn(p, st, next) {
  const langs = order(p).filter(canHear);
  const el = openSheet(`<div class="sheet learn">
    <div class="finish">${passportHTML(p, langs, 'thud')}
      <div><h2 id="sheet-title" tabindex="-1">You solved it!</h2><p class="sub">${esc(resultLine(st))}</p></div>
      ${next ? `<button class="btn go${next.done ? '' : ' main'}" id="goNext"><span><b>${next.title}</b>${next.text}</span>${arrow}</button>` : ''}
      <button class="btn${next && !next.done ? '' : ' main'}" id="copy">Share my result</button><pre id="sharetxt" hidden></pre></div>
    <h2>What you learned</h2>
    <div class="cards" tabindex="0" role="group" aria-label="The four words">${langs.map((l) => cardHTML(p, l)).join('')}</div>
    <p class="roots"><b>Why they look alike</b>${esc(p.roots)}</p>
    <button class="btn" data-close>Close</button></div>`);
  bindShare(el, p, st);
  if (next) el.querySelector('#goNext').onclick = next.go;
  for (const b of el.querySelectorAll('[data-say]')) {
    setHear(b, false);
    b.onclick = () => {
      const l = b.dataset.say, slow = !!b.dataset.slow;
      hushSfx();
      if (sayWord(p.entries[l], l, { withExample: true, slow })) track('audio_played', { lang: l, slow });
      setHear(b, !slow);
    };
  }
  track('learn_card_opened', { date: p.date });
}
