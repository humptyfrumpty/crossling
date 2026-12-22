import { defineConfig } from 'vite';
import { NAME } from './src/game/name.js';

export default defineConfig({
  base: './',
  build: { target: 'es2022' },
  // index.html writes the game's name as %NAME%.
  plugins: [{ name: 'game-name', transformIndexHtml: { order: 'pre', handler: (html) => html.replaceAll('%NAME%', NAME) } }]
});
