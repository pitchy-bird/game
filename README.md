# Pitchy Bird

A violin intonation game for young beginners: play or sing a note and the bird flies to that height.

## Features

- Real-time pitch detection (YIN), with room-noise calibration and a cents meter
- Lessons: open strings, first fingers, D and G major scales, two melodies, endless flight
- Easy / medium / hard, game and practice modes, hear-the-note-first
- Stars, lesson unlocking, daily goal, day streak, awards, weak-note statistics
- Azerbaijani and English; Do Re Mi or C D E
- Installable web app that works offline; Android build through Capacitor

Microphone audio is processed on the device only. Nothing is recorded or sent.

## Run

```sh
npm run serve      # http://127.0.0.1:8080 (the microphone needs localhost or HTTPS)
npm test           # unit tests
npm run e2e        # browser test, needs Playwright installed
```

## Layout

| Path | What |
| --- | --- |
| `js/pitch.js`, `js/notes.js` | pitch detection and note maths |
| `js/game.js`, `js/lessons.js` | simulation, levels, lessons |
| `js/render.js`, `js/main.js` | canvas drawing and screens |
| `js/storage.js` | progress and statistics |
| `sw.js` | offline cache (bump `VERSION` when files change) |

See [docs/RELEASE.md](docs/RELEASE.md) for publishing.

## Roadmap

Teacher dashboard, accounts and leaderboards, more instruments.
