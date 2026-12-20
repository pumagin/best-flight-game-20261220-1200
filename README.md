# Manta Relay

[![make.fun](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/c/best-flight-game-20261220-1200?ref=z9221bm1)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/pumagin/best-flight-game-20261220-1200/rank.svg)](https://make.fun/c/best-flight-game-20261220-1200?ref=z9221bm1)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/pumagin/best-flight-game-20261220-1200/reward.svg)](https://make.fun/c/best-flight-game-20261220-1200?ref=z9221bm1)

A complete, original flight game that plays offline in a desktop browser.
You fly the Manta, a pink solar-wing glider working a relay chart of salt
pans, a winding lagoon, crystal spires and one white salt village — strip
36 is home, and every sortie ends with a real landing on it.

## The sorties

1. **Saltflat Circuit** — take off, thread 6 golden sky-gates over the pans
   and the lagoon, then land back on strip 36.
2. **Beacon Rescue** — light 4 dark rescue beacons with low passes, mark a
   raft with a drifting flare (SPACE), and fight a crosswind home.
3. **Stormglass Run** — 8 tight gates through rain cells at dusk on half
   charge. Sun-cells top you up; storm cells shake the hull apart.

Throttle, bank and pitch are a real little flight model: the turn follows
the bank, slow flight stalls with buffet and a dropping nose, flaps lower
the stall speed, gear and brake matter on the roll, and charge burns with
thrust. Survey drones are solid, rough-field landings cost hull, and a
greased centreline touchdown pays a bonus.

## Controls

- **W / S** — throttle up / down (mouse wheel works too)
- **A D** or **← →** — bank · **↑ / ↓** — climb / descend
- **Drag** mouse or touch to steer
- **SPACE** — drop a flare · **F** flaps · **G** gear · **B** brake
- **C** — chase / cockpit camera · **P** pause · **M** mute · **R** restart

The HUD carries a compass tape with an objective bug, speed and altitude
tapes, an attitude ball, thrust/charge/hull bars, vertical speed, an
objective card with range, and a chart minimap. Sound is synthesised
WebAudio — fan hum, slipstream and cues, no audio files.

## Run it

No build step and no network: serve `game/` with any static server, or

```sh
node serve.ts        # then open http://localhost:8080
```

`main.ts` is the hand-in program: it copies `game/` and `screenshots/` to
the output directory and writes `dossier.json` with the vendored
`vendor/makefun-game.ts`. Locally:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Layout

- `game/src/config.js` — the three sorties, themes and tuning numbers
- `game/src/world.js` — flight model, objectives, hazards, landing rules
- `game/src/render.js` — chase/cockpit renderer, terrain, the Manta
- `game/src/hud.js` — instruments, minimap, title and end screens
- `game/src/input.js` — keyboard, mouse-drag and touch stick
- `game/src/audio.js` — synthesised fan, slipstream and cues
- `game/src/shots.js` — deterministic screenshot scenes (`?shot=cover` etc.)
- `game/src/main.js` — boot, screens and the frame loop

All art is drawn in code and all sound is synthesised; nothing is loaded
from the network. MIT licensed.
