# Lantern Cartographer — 6 flooded depths, 66 ink-stars, 11 moth-warden hunts, 1 brass key per vault

[![make.fun competition](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/c/best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/indra260/lantern-cartographer/rank.svg)](https://make.fun/c/best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/indra260/lantern-cartographer/reward.svg)](https://make.fun/c/best-maze-game-20261212-1200)

Six flooded vaults. One brass lantern. Chart every corridor on your
parchment atlas, find the brass key, slip past the moth-wardens, and reach
the golden EXIT door — every run timed and counted.

An entry for the [make.fun best maze game bounty](https://make.fun/c/best-maze-game-20261212-1200):
static files under `game/`, no build step, no network requests, played with
keyboard and mouse in a desktop browser.

## The six depths

| Depth | Vault | Twist |
| --- | --- | --- |
| I | The Flooded Index | Learn the atlas |
| II | The Stacks of Salt | Gold-dashed cracked walls, hammer shortcuts |
| III | The Moth Gallery | Two moth-wardens hunt by scent |
| IV | The Ink Below | Ink pools slow your boots and drink oil |
| V | The Drowned Meridian | A tide surge floods the low corridors |
| VI | Heart of the Atlas | The Atlas Moth guards the door and steals keys |

Each depth has its own palette, its own rule and a bigger vault
(15×11 up to 25×16), generated deterministically from the run seed and
proven solvable before it is shown.

## How it plays

- **WASD / arrow keys** walk; **mouse click** pathfinds a golden route
  ribbon to any corridor.
- The **atlas panel** inks in as you walk: charted percent, objective
  checklist, depth pips with stars per depth, compass to the key or EXIT.
- **Ink-stars** hide in dead ends (66 across the atlas); charting new
  corridors in a flowing line builds an **ink streak** worth up to ×5 score.
- **Moth-wardens** patrol, then hunt along the true shortest path — their
  dotted scent trail shows the chase, so escapes are skill, not luck.
  A touch costs lantern oil, clock time and your streak. Red dots on the
  atlas track every warden and the panel counts the nearest one's distance
  in cells, red while it hunts; a gold chevron on your lantern ring points
  at the key, then at the EXIT.
- **Shift** sprints and burns oil; **X** drops chalk marks that show on the
  atlas; **B** hammers cracked walls open (loudly). Oil flasks refill the
  lantern; a dark lantern is a slow lantern.
- HUD counts **time, steps, stars, depth and score** at all times; the
  victory ledger grades the whole atlas **S to D** with a per-depth table.
- Procedural WebAudio sound: stone steps, streak-climbing star chimes, the
  brass key, the golden lock, warden wings, a drone that sinks per depth.

## Run it

```sh
node serve.ts            # serves game/ at http://localhost:8080
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # writes the dossier
```

Screenshots in `screenshots/` are real renders staged through the game's
own `?shot=` modes (cover chase, title, depth V tide, victory ledger).

## Layout

- `game/src/config.js` — the six depths, palettes and tuning
- `game/src/maze-gen.js` — seeded generation with a solvability proof
- `game/src/pathfind.js` — BFS for routes, scent trails and the compass
- `game/src/player.js` — movement, sprint/oil, chalk, hammer, ink streak
- `game/src/wardens.js` — patrol, hunt, scent trails, the Atlas Moth
- `game/src/render.js` — vault, walls, parchment atlas panel, HUD
- `game/src/sprites.js` — hand-drawn cartographer, moths, door, key
- `game/src/screens.js` — title, depth-clear stamp, victory ledger, pause
- `game/src/audio.js` — procedural WebAudio, no sound files
- `game/src/particles.js` — bursts, floating score, shake and flash
- `game/src/shots.js` — deterministic screenshot staging
- `main.ts` — hands `game/` and `screenshots/` in with a dossier

MIT licensed. Original idea, art, names and sounds; no libraries.
