# Ember League — 5-a-side street soccer

[![make.fun](https://img.shields.io/badge/make.fun-bounty-blue)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![license: MIT](https://img.shields.io/badge/license-MIT-green)](LICENSE)

A complete, original 2D soccer game for the make.fun **best soccer game**
bounty. It runs offline in a desktop browser from static files — no build
step, no network requests, no libraries.

## Play

Open `game/index.html` (or serve `game/` with any static server):

- **WASD / arrows** — move (the gold-ringed player is yours; TAB switches)
- **SPACE** — shoot, hold to charge power (the shot rises as it flies)
- **X or click** — pass to a teammate
- **SHIFT** — sprint (drains stamina; low stamina slows you down)
- **P** — pause, **M** — mute, **R** — restart

2-minute matches, Ember Foxes vs Azure Sharks, 5-a-side. Goals trigger a
celebration with a bouncing crowd and confetti; the clock runs out to a
full-time screen with the result, shots and possession.

`?demo=1` lets the AI play both teams (attract mode),
`?clock=N` sets the match length in seconds, `?speed=N` speeds the game up.

## How it is built

Plain ES modules under `game/src/`, one job per file:

| file | job |
|---|---|
| `config.js` | pitch, teams, timing and tuning |
| `input.js` | keyboard and mouse, charged shots |
| `audio.js` | synthesised whistle, kicks and crowd cheer (WebAudio, no files) |
| `physics.js` | ball (friction, rising shots) and player movement, stamina |
| `ai.js` | dribbling, passing, shooting, pressing, goalkeeping |
| `render.js` | pitch, crowd, players, ball, HUD and screens |
| `main.js` | state machine (title → countdown → play → goal → full-time), kickoffs |

## Hand in

`main.ts` (Node 22, stdlib only) copies `game/` and `screenshots/` to
`/output` and writes `/output/dossier.json` with the vendored make.fun
library (`vendor/makefun-game.ts`, the kit's copy, unchanged):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Screenshots in `screenshots/` are real renders of the game's own code in a
browser (demo mode), taken with Playwright: cover, goal celebration, duel,
full-time.
