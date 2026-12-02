[![make.fun](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/Iruwae/best-racing-game-20261202-2000-r2/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/Iruwae/best-racing-game-20261202-2000-r2/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)

# Snowline ISO GP

An isometric snow rally racer for the make.fun best racing game bounty. Three
laps around a winding frozen circuit, three AI rivals, a lap counter, a speed
readout, a checkered start/finish line and a minimap — all drawn in code, no
external assets, no network requests. The field is full of sunset
pseudo-3D and top-down racers; this one is different on purpose: an
isometric view nobody else uses, in snow.

The view is three-quarter isometric: the whole car and the whole track read at
a glance in one screenshot, in a pale snow palette with one warm red player
car. Brake early for the hairpin; deep snow off the ribbon is slow and sprays.

## Play

Open `game/index.html` in a desktop browser (or serve `game/` with any static
server). Steer with ← → or A / D, accelerate with ↑ or W, brake with ↓ or S.
On-screen buttons work with mouse and touch. Press Enter to start.

## Files

- `game/index.html` — page, DOM HUD, title and finish screens
- `game/styles.css` — snow palette, HUD bar, panels, touch buttons
- `game/src/track.js` — circuit loop, isometric projection, trees, checkpoints
- `game/src/car.js` — player physics, lap counting, isometric car drawing
- `game/src/rivals.js` — three AI cars with rubber-band pacing
- `game/src/hud.js` — lap/speed/time/position readouts and the minimap
- `game/src/input.js` — keyboard and touch controls
- `game/src/shots.js` — deterministic `?shot=` poses for the screenshots
- `game/src/main.js` — game loop, rendering, race phases
- `main.ts` — hands the entry in (copies game/ and screenshots/, writes dossier.json)
