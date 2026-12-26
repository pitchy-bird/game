# Pitchy Bird

A violin intonation game for young beginners: play or sing a note and the bird flies to that height.

![Pitchy Bird](store/feature.png)

## Features

- Real-time pitch detection (YIN) that forgives a bow touching the next string, with room-noise calibration, a cents meter and a tolerance per level
- 38 lessons: open strings, finger exercises, scales, songs and short classical pieces that keep their rhythm; and an endless flight
- Practice mode in which the gate waits for the note, heard short, long or non-stop until the gate is passed; every note is shown on the fingerboard or the staff, with its string and finger
- Every string has its colour: on the gates, on the fingerboard and in the note picker; the right note in the wrong octave is told which string to play
- Long bows: a ring on the gate fills while the note is held in tune
- Advice after each round: which notes are flat or sharp, and a hint when the whole violin is out of tune
- Tools: violin tuner, long-note balloon, ear and note-reading quizzes, playing notes from the staff, metronome, a lesson built from tricky notes
- A composer for the child's own songs, playable like any lesson
- Player profiles for siblings or pupils, and a code that moves progress to another device
- Stars, a medal per difficulty level, daily goal, day streak, awards, bird outfits, weekly report for parents to copy for the teacher; three daily practice steps and a reminder to rest
- Azerbaijani and English; Do Re Mi or C D E; A = 440, 441 or 442 Hz
- Installable web app that works offline; Android build through Capacitor (Android 7+; browsers and WebViews from 2020)

Microphone audio is processed on the device only. Nothing is recorded or sent.

## Run

```sh
npm run serve      # http://127.0.0.1:8080 (the microphone needs localhost or HTTPS)
npm test           # unit tests
npm run e2e        # browser tests with a synthetic violin, needs Playwright
```

CI also installs the APK on an Android emulator and plays it (`tests/android.mjs`).

## Layout

| Path | What |
| --- | --- |
| `js/pitch.js`, `js/notes.js`, `js/audio.js` | pitch detection, note maths, microphone and sounds |
| `js/game.js`, `js/lessons.js` | simulation, levels, lessons |
| `js/storage.js`, `js/profiles.js`, `js/rewards.js` | progress, statistics, player profiles, awards, outfits |
| `js/home.js`, `js/play.js`, `js/panels.js` | home, a round of the game, dialogs |
| `js/tools.js`, `js/quiz.js`, `js/metronome.js`, `js/composer.js` | practice tools, own songs |
| `js/render.js`, `js/bird.js`, `js/staff.js` | drawing |
| `js/app.js`, `js/ui.js`, `js/mic.js`, `js/main.js` | shared state, screens and dialogs, microphone flow, entry point |
| `js/echo.js` | keeps the app's own notes apart from the child's playing |
| `js/trace.js` | the test report: what was asked for and heard, to copy from the settings |
| `js/away.js`, `js/compat.js`, `js/old.js` | leaving and returning to the app, older browsers |
| `sw.js` | offline cache (bump `VERSION` when files change) |
| `resources/`, `scripts/` | Android resources, build and store-image scripts |

See [docs/RELEASE.md](docs/RELEASE.md) for publishing.
