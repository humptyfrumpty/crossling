import { shareText } from '../game/engine.js';
import { track } from '../services/analytics.js';

// The Share my result button (#copy) and the text it falls back to (#sharetxt), on either finish sheet.
export function bindShare(el, p, st) {
  const pre = el.querySelector('#sharetxt'), copy = el.querySelector('#copy');
  pre.textContent = shareText(p, st);
  copy.onclick = async () => {
    track('share_tapped', { date: p.date }); // counts even when the browser blocks copying
    try {
      await navigator.clipboard.writeText(pre.textContent);
      copy.textContent = 'Copied!';
    } catch {
      // The browser won't let us copy, so show the text, already selected.
      pre.hidden = false;
      copy.textContent = 'Copy the text below';
      getSelection().selectAllChildren(pre);
    }
  };
}
