// Every language owns one colour and one colour-blind mark everywhere in the game.
// Adding a language is data: a code, a colour, a mark and a speech locale.
export const LANGS = {
  en: { name: 'English', col: '#8b5cf6', tts: 'en-US', mark: null, square: '🟪' },
  es: { name: 'Spanish', col: '#ef4b2f', tts: 'es-ES', mark: 'dot', square: '🟥' },
  fr: { name: 'French', col: '#2f63f5', tts: 'fr-FR', mark: 'bar', square: '🟦' },
  de: { name: 'German', col: '#f5bd1f', tts: 'de-DE', mark: 'tri', square: '🟨', dark: true },
  it: { name: 'Italian', col: '#14a35a', tts: 'it-IT', mark: 'ring', square: '🟩' }
};

// A region is always English plus four languages.
export const REGIONS = {
  europe: { name: 'European', langs: ['es', 'fr', 'de', 'it'] }
};

export const langsOf = (region) => ['en', ...REGIONS[region].langs];
