# Lantern Cartographer — The Sunken Atlas

[![best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/c/best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/indra260/lantern-cartographer/rank.svg)](https://make.fun/c/best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/indra260/lantern-cartographer/reward.svg)](https://make.fun/c/best-maze-game-20261212-1200)

A complete maze game built for the [make.fun best maze game
competition](https://make.fun/c/best-maze-game-20261212-1200): you are a
cartographer with a brass lantern, charting six flooded vaults of a sunken
atlas library. Every corridor you walk is inked onto the parchment **atlas
map** beside the maze. Find the **brass key**, open the **golden lock**,
slip past **moth-wardens** and ink pools, hammer **cracked-wall shortcuts**,
chalk your route, mind the lantern oil — and reach the glowing **EXIT**
door on a run that is **timed and counted** (time, steps, stars, score).

## How to play

- **WASD / arrow keys** — walk the corridors (smooth movement, wall sliding)
- **Mouse click** — click any corridor and pathfind there (dashed route shown)
- **Shift** — sprint (burns lantern oil faster)
- **X** — drop a chalk marker; a warden hit knocks you back to your last mark
- **B** — hammer a gold-dashed cracked wall open into a shortcut
- **P** pause · **R** restart depth · **M** mute · **Enter** confirm

## What is in the game

- **Six depths that grow for a reason** — the Flooded Index teaches the
  atlas; Stacks of Salt adds the key, locked door and cracked walls; the
  Moth Gallery adds a patrolling warden; Ink Below floods corridors with
  oil-drinking ink pools; the Drowned Meridian and the Heart of the Atlas
  combine everything at 27×19 and 31×21 with two and three wardens.
- **A map that fills as you go** — the parchment atlas inks only explored
  corridors, with your position, chalk marks, the brass key and the golden
  exit, plus a charted-percentage. The compass always points to the exit.
- **Tools that change the route** — brass key and golden lock on the
  solution path (key placed on the farthest reachable detour), hammer
  shortcuts through the longest detours, chalk refuges, sprint-versus-oil.
- **Wrong turns cost something** — steps and seconds are counted and scored,
  ink pools slow you and drain oil, warden touches spill oil, add time and
  knock you back to your chalk mark. Ink-stars reward dead-end detours.
- **Fog and lantern light** — lit corridors near the lantern, remembered
  corridors at half-light, unexplored stone as silhouette; the golden EXIT
  door glows with a beacon so the way out is always findable.
- Title screen, pause, depth-clear cards with par times and shortest-route
  comparison, and a final graded atlas (S–D) with a per-depth table.
- Original canvas-drawn art and procedural WebAudio (watery pluck melody,
  key chime, door, hammer, warden wings) — no copied assets, no network
  requests, no build step, no libraries.

## Source layout

One clear job per file under `game/src/`:

- `config.js` — palette, the six depths, scoring, formatting
- `random.js` — seeded RNG so vaults and screenshots are reproducible
- `maze-gen.js` — recursive-backtracker generation with distance-aware
  placement of exit, door, key, stars, traps, cracked walls and wardens
- `pathfind.js` — BFS routes shared by click-to-walk, wardens and placement
- `player.js` — movement, wall collision, compass, tools' reach checks
- `wardens.js` — moth-warden patrol and hunt AI
- `render.js` — the flooded vault, lantern light, doors, characters
- `hud.js` — timed/counted HUD, parchment atlas, screens
- `audio.js` — procedural WebAudio sounds and music
- `input.js` — keyboard and mouse
- `shots.js` — screenshot scenes played forward through the real rules
- `main.js` — state, the loop, pickups, scoring

## Run it

```sh
node serve.ts        # then open http://localhost:8080
```

Or serve `game/` with any static file server. `main.ts` is the make.fun
entrypoint: it copies `game/` and `screenshots/` to `/output` and writes
the dossier with the vendored kit library. MIT licensed.
