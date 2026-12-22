// Pronunciation audio. A recorded native-speaker file is used when the puzzle lists one
// (entry.audio, under public/); until then the device's own voice reads the word.
import { LANGS } from '../game/languages.js';

// How fast a word is read: at the voice's own speed, or slowly enough to catch each sound.
const NORMAL = 1, SLOW = 0.54;

let current = null;

// Whether a word is being spoken, so other sounds can keep out of its way. Some browsers never
// report the end of speech, so it also times out.
const MAX_MS = 9000;
let spokenUntil = 0, turn = 0;
export const isSpeaking = () => performance.now() < spokenUntil;
function begin(rate) {
  const mine = ++turn;
  spokenUntil = performance.now() + MAX_MS / rate;
  return () => { if (mine === turn) spokenUntil = 0; };
}

function speak(text, lang, rate) {
  if (!('speechSynthesis' in window)) return false;
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = LANGS[lang].tts;
    u.rate = rate;
    u.onend = u.onerror = begin(rate);
    speechSynthesis.speak(u);
    return true;
  } catch { return false; }
}

export const canSpeak = () => 'speechSynthesis' in window;
export const canPlay = (entry) => !!entry.audio || canSpeak();

// Stop whatever is being said.
export function hushVoice() {
  if (current) { current.pause(); current = null; }
  if (canSpeak()) speechSynthesis.cancel();
  spokenUntil = 0;
}

// Read a whole sentence in the device's own voice.
export function sayText(text, lang, { slow = false } = {}) {
  if (current) { current.pause(); current = null; }
  return speak(text, lang, slow ? SLOW : NORMAL);
}

// Say one word. withExample also reads the example sentence (used on the learn card).
export function sayWord(entry, lang, { withExample = false, slow = false } = {}) {
  const rate = slow ? SLOW : NORMAL;
  if (current) { current.pause(); current = null; }
  const fallback = () => speak(withExample ? `${entry.display}. ${entry.learn.ex}` : entry.display, lang, rate);
  if (entry.audio && !withExample) {
    current = new Audio(`${import.meta.env.BASE_URL}${entry.audio}`);
    current.playbackRate = rate;
    current.onended = begin(rate);
    current.play().catch(fallback);
    return true;
  }
  return fallback();
}
