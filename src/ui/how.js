import { NAME } from '../game/name.js';
import { openSheet } from './sheet.js';

// extra: the testing buttons, when they are switched on.
export function openHow({ extra = '', closed } = {}) {
  return openSheet(`<div class="sheet"><h2 id="sheet-title" tabindex="-1">How to play ${NAME}</h2>
  <ul class="steps">
    <li><b>Spell today’s word in four languages.</b> They come one at a time.</li>
    <li><b>Tap letters to fill the box.</b> Tap a letter in the box to send it back.</li>
    <li><b>Tap Hear it to listen.</b> That’s your hint, as often as you like. Tap again to hear it slower.</li>
    <li><b>Not quite?</b> Letters in the right spot stay. The rest go back.</li>
    <li><b>Stuck? Tap Skip.</b> That language comes back at the end.</li>
    <li><b>Want more? Go to the Next stop.</b> Put today’s words into four new sentences.</li>
  </ul>
  <p class="sub">We count plays with a random number for each device. We never see your name or who you are.</p>
  <button class="btn main" data-close>Let’s play</button>${extra}</div>`, closed);
}
