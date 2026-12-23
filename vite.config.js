import { defineConfig } from 'vite';
import { NAME } from './src/game/name.js';

export default defineConfig({
  base: './',
  // numbers.html is the owner's private page; it shares nothing with the game's download.
  build: { target: 'es2022', rolldownOptions: { input: ['index.html', 'numbers.html'] } },
  // index.html writes the game's name as %NAME%.
  plugins: [{ name: 'game-name', transformIndexHtml: { order: 'pre', handler: (html) => html.replaceAll('%NAME%', NAME) } }]
});
