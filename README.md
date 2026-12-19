# Lantern Coast Flight

[![make.fun competition](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/c/best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/imusic-487/lantern-coast-flight/rank.svg)](https://make.fun/c/best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/imusic-487/lantern-coast-flight/reward.svg)](https://make.fun/c/best-flight-game-20261219-1200)

An island mail run in one sortie, built for the make.fun
[Make the best flight game](https://make.fun/c/best-flight-game-20261219-1200) bounty.
You fly a little cream-and-vermilion mail plane over the Lantern Coast archipelago —
harbour towns, palm cays, a striped lighthouse, and lamps that come on as dusk falls.

## The sortie

Seven jobs in one flight, each asking something different of the pilot:

1. **Take off** from the Harbour Isle runway.
2. **Thread three lantern rings** — over the harbour, Palm Cay, and Lantern Isle.
3. **Drop the mail parcel** on Lantern Village: low, slow, and judged by where it lands.
4. **Beat the Gullmarket deadline** — full throttle burns fuel fast, so pick your line.
5. **Land back home**, scored on sink rate, touchdown speed, and centreline.

Fuel and airframe damage turn the route into decisions: climbs bleed speed, dives buy it
back, below 54 kt she stalls, and hard turns or heavy arrivals bend the plane. A gentle
arrival on water is survivable; a hillside is not.

## Controls

| Input | Action |
| --- | --- |
| Shift / Ctrl (or + / −, mouse wheel) | throttle up / down |
| ← → or A / D | bank and turn |
| ↑ ↓ or W / S | climb / descend |
| Mouse drag | steer |
| Space | drop the mail parcel |
| B | wheel brake on the ground |
| V | cockpit / chase view |
| P | pause |
| R | restart the run |

The HUD carries a heading compass, speed and altitude tapes, an artificial horizon with
G load, and throttle / fuel / damage gauges. Engine, wind, and chimes are synthesised
with WebAudio — there are no audio files.

## Running it

The game is plain static files under `game/` with no build step and no network requests.
Serve that folder with any static server and open `index.html` in desktop Chrome:

```sh
python3 -m http.server --directory game 8080
# then open http://localhost:8080
```

`main.ts` (Node 22, standard library only) hands the entry in: it copies `game/` and
`screenshots/` to the output directory and writes `dossier.json` with the kit's
`buildDossier` from `vendor/makefun-game.ts`.

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Source layout

- `game/js/main.js` — game loop, input, sortie state, screenshot scenes (`?shot=1..4`)
- `game/js/world.js` — the archipelago: islands, towns, runway, lighthouse
- `game/js/terrain.js` — software-3D renderer: sky, sea, terrain mesh, rings
- `game/js/aircraft.js` — flight model: throttle, stall, banked turns, fuel, damage
- `game/js/missions.js` — the seven-job mail run and landing grading
- `game/js/plane.js` — the mail plane drawn in chase view
- `game/js/hud.js` — lit instruments: tapes, compass, horizon, gauges
- `game/js/audio.js` — synthesised engine, wind, and chimes

MIT licensed; see `LICENSE`.
