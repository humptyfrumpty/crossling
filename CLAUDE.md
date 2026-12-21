# Crossling

Daily multilingual word mixup. Plain HTML/CSS/JS built with Vite; no UI framework. Capacitor will wrap it for iOS and Android.

- Keep game rules in `src/game/` free of DOM code; UI goes in `src/ui/`.
- Each outside service (analytics, purchases, storage) lives behind one file in `src/services/`.
- Puzzles are data in `public/puzzles/`; run `npm run validate` after changing any.
- Run `npm test` before committing.
- Copy follows the creative brief: short sentences, second person, warm, no guilt or fail states.
