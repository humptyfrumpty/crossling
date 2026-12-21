// Pronunciation audio. A recorded native-speaker file is used when the puzzle lists one
// (entry.audio, under public/); until then the device's own voice reads the word.
import { LANGS } from '../game/languages.js';

let current = null;

function speak(text, lang) {
  if (!('speechSynthesis' in window)) return false;
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = LANGS[lang].tts;
    u.rate = 0.85;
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
    current.play().catch(fallback);
    return true;
  }
  return fallback();
}
