// Pronunciation audio. A recorded native-speaker file is used when the puzzle lists one
// (entry.audio, under public/); until then the device's own voice reads the word.
import { LANGS } from '../game/languages.js';

let current = null;

// Whether a word is being spoken, so other sounds can keep out of its way. Some browsers never
// report the end of speech, so it also times out.
const MAX_MS = 9000;
let spokenUntil = 0, turn = 0;
export const isSpeaking = () => performance.now() < spokenUntil;
function begin() {
  const mine = ++turn;
  spokenUntil = performance.now() + MAX_MS;
  return () => { if (mine === turn) spokenUntil = 0; };
}

function speak(text, lang) {
  if (!('speechSynthesis' in window)) return false;
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = LANGS[lang].tts;
    u.rate = 0.85;
    u.onend = u.onerror = begin();
    speechSynthesis.speak(u);
    return true;
  } catch { return false; }
}

export const canPlay = (entry) => !!entry.audio || 'speechSynthesis' in window;

// Say one word. withExample also reads the example sentence (used on the learn card).
export function sayWord(entry, lang, { withExample = false } = {}) {
  if (current) { current.pause(); current = null; }
  const fallback = () => speak(withExample ? `${entry.display}. ${entry.learn.ex}` : entry.display, lang);
  if (entry.audio && !withExample) {
    current = new Audio(`${import.meta.env.BASE_URL}${entry.audio}`);
    current.onended = begin();
    current.play().catch(fallback);
    return true;
  }
  return fallback();
}
