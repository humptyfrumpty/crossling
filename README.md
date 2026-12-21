# Crossling

A daily multilingual word mixup: one keystone word, five languages, one shared pile of letters. Players sort the tiles into a row per language; English is the mystery row, clued only by the riddle.

- Creative direction: the Crossling creative direction brief
- Build plan: the Crossling production roadmap

## Run it

```sh
npm install
npm run dev        # local dev server
npm test           # game-rule and validator tests
npm run validate   # check every puzzle file
npm run build      # validates puzzles, then builds the site into dist/
npm run build:playtest  # same, plus "Solve puzzle" and "Start this puzzle over" buttons for testers
```

## Layout

```
index.html              page shell
src/
  game/                 rules only, no DOM: pile, rows, checking, reveal, share text
    languages.js        languages (colour, colour-blind mark, speech locale) and regions
    engine.js
  ui/                   rows, pile, learn card
  services/             one file per outside concern: puzzles, storage, analytics
  styles/               tokens.css (colours, fonts), app.css
public/puzzles/
  index.json            which dates exist per region
  YYYY-MM-DD/europe.json one file per day per region
tools/validate-puzzle.js
test/
```

## Puzzle files

Each day is one JSON file per region. Answers are plain capitals (what goes on the tiles); `display` is the real spelling, shown once the row is solved.

```json
{
  "date": "2026-12-08", "region": "europe", "number": 3,
  "keystone": "Heart", "riddle": "It skips a beat when you’re in love.",
  "entries": {
    "en": { "answer": "HEART", "display": "heart" },
    "es": { "answer": "CORAZON", "display": "corazón", "clue": "…",
            "soundNote": "optional: one tricky-sounding word per puzzle",
            "audio": "optional: audio/2026-12-08/es.mp3",
            "learn": { "art": "…", "say": "…", "ipa": "…", "tip": "…", "ex": "…", "tr": "…" } }
  },
  "roots": "Why the words look alike, in one paragraph."
}
```

### Rows and hints

A full row checks itself. If it's wrong, letters in the right spot stay and the rest go back to the pile.

Hear it is the only hint: tapping a row's language plays that word. Written pronunciation appears only on the "you learned" card, never during the puzzle. Hearing counts as a hint once per row, before the row is solved, and keeps the row's colour in the share. The English row is the mystery word, so it stays silent; `HEAR_MYSTERY` in `src/game/engine.js` changes that.

`soundNote` marks the one word per puzzle that doesn't sound like it's spelled (eau: "oh"); the note shows on the learn card. `audio` points to a recorded native-speaker file under `public/`; without one the device's own voice reads the word.

## Adding a language or region

Add the language to `LANGS` in `src/game/languages.js` (colour, colour-blind mark, speech locale, share square) and its region to `REGIONS`. Puzzles for that region then go in `public/puzzles/YYYY-MM-DD/<region>.json`.
