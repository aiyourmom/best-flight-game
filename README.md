# Kestrel Ridge

[![make.fun](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/competitions/best-flight-game-20261126-0057)
[![rank](https://make.fun/badge/best-flight-game-20261126-0057/aiyourmom/best-flight-game/rank.svg)](https://make.fun/competitions/best-flight-game-20261126-0057)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/aiyourmom/best-flight-game/reward.svg)](https://make.fun/competitions/best-flight-game-20261126-0057)

A bush-plane flight game for the [Make the best flight game](https://make.fun/competitions/best-flight-game-20261126-0057) competition on make.fun.

Fly a low-poly bush plane, the Kestrel, around an island chain: chase view and cockpit view, a working HUD (airspeed, altitude, vertical speed, compass, attitude, throttle, fuel, hull), and three missions — Ring Run (fly eight glowing rings in order), Landing (put her down soft on the runway to refuel), and Free Flight. Throttle, bank-to-turn flight model with lift, stall, fuel and hull damage; keyboard and mouse controls; synthesized engine and wind audio, no audio files. Everything runs from static files, no network.

## Play

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. `W/S` throttle, `A/D` or mouse to bank, `C` camera, `G` gear, `F` flaps, `1/2/3` mission, `P` pause, `R` fly again.

## Hand in

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/` into `/output` and writes `/output/dossier.json` with the vendored make.fun library:

```sh
mkdir -p /output && MAKEFUN_OUTPUT_DIR=/output node main.ts
```

## Layout

- `game/` — the game itself: `index.html` plus `src/` (config, random, terrain, plane, input, camera, missions, audio, hud, world, shots, main) and `vendor/three.module.min.js` (three.js r160, MIT, vendored).
- `screenshots/` — four real renders of the game's own code (cover, rings, cockpit, landing).
- `shots.json` — the four deterministic screenshot scenes.
- `serve.ts` — a tiny static server for local play.
- `vendor/makefun-game.ts` — the kit's dossier library, copied unchanged.
