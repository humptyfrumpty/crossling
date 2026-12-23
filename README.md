# Wordport

Formerly Crossling. The repository and the saved-progress key keep the old name. The name players see is set once, in `src/game/name.js`.

A daily multilingual word mixup: one keystone word, five languages, one shared pile of letters. Today's English word is shown at the top, and players spell its Spanish, French, German and Italian versions, one language at a time.

- Creative direction: the creative direction brief
- Build plan: the production roadmap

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
    languages.js        languages (colours, speech locale) and regions
    engine.js
    next.js             the Next stop round: sentences, choices, checking
    days.js             which day's puzzle is open
    name.js             the game's name
  ui/                   app (boxes, pile), how to play, learn card, the pop-up sheet
  services/             one file per outside concern: puzzles, storage, analytics
  numbers.js            the owner's private numbers page (numbers.html)
  styles/               tokens.css (colours, fonts), app.css
public/puzzles/
  index.json            which dates exist per region
  YYYY-MM-DD/europe.json one file per day per region
tools/validate-puzzle.js
worker/                 the server: keeps the play counts
test/
```

## Live site

The live site is hosted free on Cloudflare Workers, as the Worker named `wordport`, connected to this repository. Every merge to `main` rebuilds and publishes it.

- Settings: `wrangler.jsonc`. Its `name` must match the Worker's name in Cloudflare.
- Build command: `npm run build` (the testing buttons are left out of this build)
- Build output directory: `dist`
- Node version: 22, from `.node-version`
- Caching rules: `public/_headers`. Built files are cached for a year (their names change on every build); puzzles and the page are always checked for a newer copy.

## Counting players

The game counts how many people play, come back, finish, share and tap Next stop. No outside company is involved.

- **What is sent:** a random number made on the device, the puzzle's date, and one of `played`, `finished`, `shared`, `next`, `nextDone`. Each is sent once a day. `src/services/analytics.js` is the only file that sends anything.
- **Where it goes:** `/api/count` in `worker/index.js`, which keeps it in a small database (a Durable Object) that belongs to the Worker. It is created on the first deploy. Pull request previews get their own empty one.
- **What it means:** `worker/counts.js` does the sums. Coming back a week later is playing 7 or 8 days after the first day. Players whose time isn't up yet are left out of a rate.
- **Reading it:** `/numbers`, opened once per device with the owner's private link (`/numbers#key`). That also leaves the device out of the counts.
- **The key:** only its SHA-256 is in `wrangler.jsonc`, twice. To change it, make a long random key, replace both fingerprints and deploy. The old link stops working.

Playtest builds and `npm run dev` count nothing. To try the counting, run `npx wrangler dev`.

## Testing buttons

A playtest build hides its testing buttons from everyone who opens the shared link. Add `#testing` to the end of the address, then tap "?" to find "Solve puzzle" and "Start this puzzle over". The date at the top also becomes a menu of every day, so testers can check puzzles before they open.

## Sound effects

`src/services/sfx.js` makes every effect in code, so there are no audio files to license. The music-note button turns them off, and the choice is saved. Effects stay silent while a word is being spoken, and pressing Hear it cuts off any effect still playing.

## Background art

`tools/make-map.mjs` draws the map and compass in `src/assets`. Its first lines say how to run it. The coastlines are Natural Earth data, which is in the public domain.

## Fitting every screen

Sizes in `app.css` are multiples of `--v`, a unit tied to the screen's height, so the whole puzzle fits without scrolling. There are layouts for phones, short phones, phones held sideways, tablets and computers. After a layout change, check the first screen (most letters) and the last (three solved words) at 320×568, 390×664, 844×390 and 1280×650.

## One word a day

Players only ever see today's word. It opens at midnight on their own clock. Later days stay closed, and earlier days close when the next one opens. `src/game/days.js` holds the rule. If the puzzles run out, the last one stays open until more are added.

Puzzle files are public, so someone who goes looking on the site can still read later days.

## Puzzle files

Each day is one JSON file per region. Answers are plain capitals (what goes on the tiles); `display` is the real spelling, shown once the row is solved.

```json
{
  "date": "2026-12-08", "region": "europe", "number": 3,
  "keystone": "Heart",
  "entries": {
    "en": { "answer": "HEART", "display": "heart" },
    "es": { "answer": "CORAZON", "display": "corazón", "clue": "…",
            "soundNote": "optional: one tricky-sounding word per puzzle",
            "audio": "optional: audio/2026-12-08/es.mp3",
            "learn": { "art": "…", "say": "…", "ipa": "…", "tip": "…", "ex": "…", "tr": "…" },
            "next": { "ex": "Tiene un corazón de oro.", "tr": "…" } }
  },
  "roots": "Why the words look alike, in one paragraph."
}
```

### Playing, skipping and hints

One language is on screen at a time. A solved word shrinks to a slim row and the next language appears. Skip sends the current language to the end; its letters go back to the pile, except any already shown to be right.

A full word checks itself. If it's wrong, letters in the right spot stay and the rest go back to the pile.

Hear it is the only hint: tapping Hear it plays the current word at normal speed, the next tap plays it slower, and so on. Each new word starts at normal speed. Written pronunciation appears only on the "you learned" card, never during the puzzle. Hearing counts as a hint once per language, before it is solved, and keeps the language's colour in the share. English is the word shown at the top, so it has no row and nothing to hear.

`soundNote` marks the one word per puzzle that doesn't sound like it's spelled (eau: "oh"); the note shows on the learn card. `audio` points to a recorded native-speaker file under `public/`; without one the device's own voice reads the word.

### The Next stop

After the puzzle, players can go on to a second round: one new sentence per language with today's word missing, and all the words to pick from. A wrong pick only plays a sound and fades. When the right word goes in, the sentence is read aloud (unless sound is off) and its English appears. All four earn a second stamp.

Each sentence is the language's `next`: `ex` must contain `display` exactly once, spelled the same, and differ from the learn card's example. A puzzle needs all four or none; without them, the Next stop button stays hidden. The rules are in `src/game/next.js`.

## Adding a language or region

Add the language to `LANGS` in `src/game/languages.js` (its colours, speech locale, share square) and its region to `REGIONS`. Puzzles for that region then go in `public/puzzles/YYYY-MM-DD/<region>.json`.
