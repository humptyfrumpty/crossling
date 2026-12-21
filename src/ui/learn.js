import { LANGS } from '../game/languages.js';
import { order, shareText, fmtTime } from '../game/engine.js';
import { track } from '../services/analytics.js';
import { esc, tagHTML } from './html.js';

const $ = (id) => document.getElementById(id);
let current = null;

export const isLearnOpen = () => $('sheet').classList.contains('open');

export function openLearn(p, st) {
  current = { p, st };
  const say = 'speechSynthesis' in window;
  const langs = order(p).filter((l) => l !== 'en');
  $('card').innerHTML = `<div class="hd"><div><p class="sub">Puzzle ${p.number} · you learned</p><h2 id="lw">${esc(p.keystone)}</h2><p class="sub">in four more languages, solved in ${fmtTime(st.t)}</p></div><button class="x" id="close" aria-label="Close">×</button></div>
  <div class="stamps">${langs.map((l) => {
    const e = p.entries[l], w = e.learn;
    return `<div class="stamp" style="--c:${LANGS[l].col}"><div class="rw">${tagHTML(l)}${say ? `<button class="hear" data-say="${l}">▶ Hear it</button>` : ''}</div>
      <div class="w">${esc(e.display)}</div><div class="art">${esc(w.art)}</div><div class="say">${esc(w.say)} <span>/${esc(w.ipa)}/</span></div>
      <p>${esc(w.tip)}</p><p class="ex">${esc(w.ex)}</p><p>${esc(w.tr)}</p></div>`;
  }).join('')}</div>
  <div class="roots"><b>Why they look alike</b>${esc(p.roots)}</div>
  <div class="share"><pre id="sharetxt"></pre><button class="btn main" id="copy">Copy result</button></div>`;
  $('sharetxt').textContent = shareText(p, st);
  $('sheet').classList.add('open');
  $('close').focus();
  track('learn_card_opened', { date: p.date });
}

export function closeLearn() {
  $('sheet').classList.remove('open');
  document.dispatchEvent(new Event('learn:closed'));
}

$('sheet').addEventListener('click', (ev) => {
  const t = ev.target;
  if (t === $('sheet') || t.id === 'close') return closeLearn();
  if (!current) return;
  const { p, st } = current;
  if (t.dataset.say) {
    try {
      speechSynthesis.cancel();
      const e = p.entries[t.dataset.say];
      const u = new SpeechSynthesisUtterance(`${e.display}. ${e.learn.ex}`);
      u.lang = LANGS[t.dataset.say].tts; u.rate = 0.85;
      speechSynthesis.speak(u);
      track('audio_played', { lang: t.dataset.say });
    } catch { /* speech unavailable */ }
  } else if (t.id === 'copy') {
    const txt = shareText(p, st);
    Promise.resolve().then(() => navigator.clipboard.writeText(txt)).then(
      () => { t.textContent = 'Copied!'; track('result_shared', { date: p.date }); },
      () => {
        t.textContent = 'Select the text to copy';
        const r = document.createRange(); r.selectNodeContents($('sharetxt'));
        const s = getSelection(); s.removeAllRanges(); s.addRange(r);
      });
  }
});
