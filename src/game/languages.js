// Every language owns one colour everywhere in the game, and its name always sits beside it.
// Adding a language is data: a colour, a second colour for its airmail border, a darker
// shade for its name on paper, and a speech locale. `dark` puts dark letters on its tiles.
export const LANGS = {
  en: { name: 'English', col: '#7c3aed', tts: 'en-US', square: '🟪' },
  es: { name: 'Spanish', col: '#d93a1e', stripe: '#2f63f5', title: '#c5321a', tts: 'es-ES', square: '🟥' },
  fr: { name: 'French', col: '#2f63f5', stripe: '#ff5a4e', title: '#2352d8', tts: 'fr-FR', square: '🟦' },
  de: { name: 'German', col: '#f5bd1f', stripe: '#7c3aed', title: '#8a5a00', tts: 'de-DE', square: '🟨', dark: true },
  it: { name: 'Italian', col: '#0b8547', stripe: '#ffd23d', title: '#0b7a41', tts: 'it-IT', square: '🟩' }
};

// A region is always English plus four languages.
export const REGIONS = {
  europe: { name: 'European', langs: ['es', 'fr', 'de', 'it'] }
};

export const langsOf = (region) => ['en', ...REGIONS[region].langs];
