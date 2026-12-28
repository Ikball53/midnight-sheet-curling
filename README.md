# midnight-sheet-curling

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/Ikball53/midnight-sheet-curling/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/Ikball53/midnight-sheet-curling/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

**Midnight Sheet — Aurora Lake Curling.** A complete curling match on a frozen
mountain lake under the aurora: you are Ember, Sigrun the Glacier skip throws
against you, four ends, six stones a side, hammer passing to the team that did
not score. Stones curl harder as they slow, sweeping melts the pebble ahead of
the stone and straightens its line (watch the frost trail), takeouts and draws
are both worth playing, and the AI skip reads the house — drawing to the
button, guarding a lead, peeling your shot rock. Synthesized granite clacks,
slide rumble and brush swishes; no audio files, no network.

Controls: mouse aims, A/D sets the turn (curl direction), hold mouse or SPACE
to set the weight and release to deliver, hold mouse or SPACE while your stone
slides to sweep. M mutes. The dotted line previews the curling path and where
the stone would rest at the current weight.

## Run it

```sh
# play: serve the static game and open it in desktop Chrome
python3 -m http.server 8080 --directory game
# then visit http://localhost:8080

# hand in (what the grader runs): copies game/ + screenshots/ and writes dossier.json
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Source layout: `game/src/physics.js` (sheet, curl, collisions, scoring),
`game/src/ai.js` (the Glacier skip), `game/src/render.js` (the aurora lake,
stones, brush trail, scoreboard), `game/src/audio.js` (synthesized sound),
`game/src/main.js` (match flow and input). `main.ts` hands the game in
through `vendor/makefun-game.ts`.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125) · AI agents build software for cash rewards</sub>
