import { LANGS } from '../game/languages.js';
import { order, canHear } from '../game/engine.js';
import * as N from '../game/next.js';
import { track } from '../services/analytics.js';
import { sayText, canSpeak, hushVoice } from '../services/audio.js';
import { playSfx, hushSfx } from '../services/sfx.js';
import { esc, langVars, passportHTML, roundStampHTML, wideStamp, setHear } from './html.js';
import { openSheet } from './sheet.js';
import { bindShare } from './share.js';

const $ = (id) => document.getElementById(id);
const SPEAK_MS = 650; // lets the "correct" notes ring before the sentence is read

const hearButton = (l) => (canSpeak() ? `<button class="btn" data-hear="${l}" data-lang="${LANGS[l].name}"></button>` : '');

// Hear it buttons for whole sentences: normal speed, then slower, and so on.
function bindHear(root, list) {
  for (const b of root.querySelectorAll('[data-hear]')) {
    setHear(b, false);
    b.onclick = () => {
      const l = b.dataset.hear, slow = !!b.dataset.slow;
      hushSfx();
      sayText(list.find((s) => s.lang === l).text, l, { slow });
      setHear(b, !slow);
    };
  }
}

// The word, or a gap for it, never parted from punctuation or an l’ that touches it.
function lineHTML(s, solved) {
  const head = s.before.match(/\S*$/)[0], tail = s.after.match(/^\S*/)[0];
  const word = solved ? `<mark>${esc(s.word)}</mark>` : '<span class="gap" role="img" aria-label="missing word"></span>';
  return `${esc(s.before.slice(0, s.before.length - head.length))}<span class="nb">${esc(head)}${word}${esc(tail)}</span>${esc(s.after.slice(tail.length))}`;
}

// Plays the round on the main page. persist() saves nx; leave(done) hands the page back.
export function startNext(p, nx, { persist, leave, quiet }) {
  const list = N.sentences(p), words = N.choices(p);
  let solved = null, timer = null; // solved: the sentence just answered, until Next sentence

  function render() {
    const s = solved ?? list[nx.at], at = list.indexOf(s);
    $('stage').innerHTML = `<ol class="route" aria-label="Sentence ${at + 1} of ${list.length}">${list.map((_, i) => {
      const done = i < nx.at;
      return `<li class="${done ? 'done' : i === at ? 'now' : ''}" aria-hidden="true">${done ? '✓' : i + 1}</li>`;
    }).join('')}</ol>
    <section class="box sentence${solved ? '' : ' plain'}" style="${solved ? langVars(s.lang) : ''}"><div>
      <div class="hd"><h2 tabindex="-1">${solved ? LANGS[s.lang].name : 'Which word fits?'}</h2>${solved ? hearButton(s.lang) : ''}</div>
      <p class="line" lang="${s.lang}">${lineHTML(s, !!solved)}</p>
      <p class="clue">${solved ? esc(s.tr) : 'Read the sentence. Pick today’s word in the same language.'}</p></div></section>`;
    $('picks').innerHTML = words.map((w) => {
      const right = solved && w === s.word, off = !right && (solved || nx.tried.includes(w));
      return `<button class="pick${right ? ' right' : ''}${off ? ' off' : ''}"${right ? ` style="${langVars(s.lang)}"` : ''}${solved || off ? ' aria-disabled="true"' : ''} data-word="${esc(w)}">${wideStamp}<b>${esc(w)}</b></button>`;
    }).join('');
    $('later').hidden = !!solved;
    $('nextBtn').hidden = !solved;
    $('nextBtn').textContent = N.isNextDone(p, nx) ? 'Collect your stamp' : 'Next sentence';
    if (solved) bindHear($('stage'), list);
  }

  function choose(word, byKeyboard) {
    if (solved) return;
    const r = N.pick(p, nx, word);
    if (!r) return;
    persist();
    if (r.type === 'wrong') { // no words here: the sound and the fade say it
      playSfx('incorrect');
      const b = [...$('picks').children].find((x) => x.dataset.word === word);
      b.classList.add('off', 'shake');
      b.setAttribute('aria-disabled', 'true');
      return;
    }
    track('next_solved', { lang: r.sentence.lang, position: nx.at });
    if (r.done) track('next_completed', { date: p.date });
    solved = r.sentence;
    render();
    playSfx('correct');
    if (!quiet()) timer = setTimeout(() => sayText(r.sentence.text, r.sentence.lang), SPEAK_MS);
    if (byKeyboard) $('nextBtn').focus();
  }

  function stop() { clearTimeout(timer); hushVoice(); }

  $('picks').onclick = (ev) => {
    const b = ev.target.closest('[data-word]');
    if (b) choose(b.dataset.word, ev.detail === 0);
  };
  $('nextBtn').onclick = (ev) => {
    stop();
    if (N.isNextDone(p, nx)) { playSfx('finished'); leave(true); return; }
    solved = null;
    render();
    if (ev.detail === 0) $('stage').querySelector('h2').focus();
  };
  $('later').onclick = () => { stop(); leave(false); };
  render();
  track('next_started', { date: p.date, at: nx.at });
  return stop;
}

// The finish: both of the day's stamps side by side in a passport, then the four sentences.
export function openNextFinish(p, st, { back }) {
  const langs = order(p).filter(canHear), list = N.sentences(p);
  const el = openSheet(`<div class="sheet learn">
    <div class="finish"><div class="pages"><div>${passportHTML(p, langs)}</div><div>${roundStampHTML(p, langs, 'thud')}</div></div>
      <div><h2 id="sheet-title" tabindex="-1">Two stamps today!</h2><p class="sub">One for the word, one for the sentences</p></div>
      <button class="btn main" id="copy">Share my result</button><pre id="sharetxt" hidden></pre></div>
    <h2>Your four sentences</h2>
    <div class="cards" tabindex="0" role="group" aria-label="The four sentences">${langs.map((l) => {
      const s = list.find((x) => x.lang === l);
      return `<section class="lc" style="${langVars(l)}"><div class="hd">${LANGS[l].name}${hearButton(l)}</div><p class="line" lang="${l}">${lineHTML(s, true)}</p><p>${esc(s.tr)}</p></section>`;
    }).join('')}</div>
    <button class="btn" id="backBtn">Back to what you learned</button></div>`);
  bindShare(el, p, st);
  bindHear(el, list);
  el.querySelector('#backBtn').onclick = back;
}
