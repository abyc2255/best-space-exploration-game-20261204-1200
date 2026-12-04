# Starlight Salvage

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/abyc2255/best-space-exploration-game-20261204-1200/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/abyc2255/best-space-exploration-game-20261204-1200/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

A 2D space exploration game built for the [Make the best space exploration game](https://make.fun/bounty/best-space-exploration-game-20261204-1200) bounty. Pilot a salvage tug across a seeded star map, survey five charted sites — a reef planet, a dead moon, a derelict freighter, an ancient relay, an ember world — and bring the salvage home. Fuel is finite, asteroids dent the hull, and the ship's log remembers every find.

## How to play

Open `game/index.html` in a desktop browser (or serve `game/` with any static HTTP server). No network, no install, no account.

- **Fly:** **W / ↑** thrust, **A D / ← →** steer, **S / ↓** brake. The ship has inertia — plan your burns and brake early.
- **Survey:** fly inside a site's dashed scan ring and hold still; the scan completes in about 2.5 seconds and the find goes into your log with its salvage value.
- **Fuel:** thrust burns fuel. Refuel at Meridian Home or a blue fuel cache. At 0 fuel you are adrift and the mission is lost.
- **Hazards:** asteroids drift across the map and damage your hull on impact. Hull at 0 ends the run.
- **Win:** survey all five sites, then return to Meridian Home. **Lose:** hull 0 or fuel 0.
- **Restart:** **R**. **Pause:** **P**. **Mute:** **M**. Click or press **Enter** to launch from the title screen.

## The mission

- A seeded star map (3400×2200) with a three-layer parallax starfield and nebulae: every `?seed=N` builds the same map, so a run is reproducible.
- Five sites with their own names, colours and stories, plus a compass that always points at the next objective with its distance.
- A resource figure always on screen (fuel, hull, salvage, sites surveyed) and a ship log of what was found.
- Synthesized WebAudio sounds (survey chime, impact thud, refuel blip, thrust hum, win fanfare) — no audio files.

## Staged shots

The game supports deterministic staged states for screenshots, no input needed:

- `?shot=start&seed=1` — the title screen over the live map.
- `?shot=play&seed=1` — mid-mission, the autopilot 30 seconds in, sites surveyed, the log filling up.
- `?shot=end&seed=1` — the mission-complete screen after all five sites and the return home.

## Structure

- `game/src/world.js` — the simulation: ship physics, survey, fuel, hull, asteroids, the log, and the autopilot. Pure, seeded, deterministic.
- `game/src/render.js` — canvas renderer: starfield, nebulae, planets, ship, HUD, compass, log, screens.
- `game/src/shots.js` — the screenshot staging: fast-forwards the autopilot to a scene and freezes it.
- `game/src/input.js` — keyboard and mouse input.
- `game/src/audio.js` — synthesized WebAudio sounds.
- `game/src/config.js` — all tuning in one place. `game/src/random.js` — the seeded generator.
- `main.ts` — copies `game/` and `screenshots/` to the output directory and writes `dossier.json`.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.

Everything in `game/` is original work made for this bounty: original map generation, original site names and art drawn in code, synthesized sounds. No third-party assets, no network requests.
