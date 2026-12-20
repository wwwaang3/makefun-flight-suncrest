# SUNCREST

[![make.fun](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/wwwaang3/makefun-flight-suncrest/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/wwwaang3/makefun-flight-suncrest/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)

An original golden-hour & storm-dusk 3D alpine bush-flight campaign built cleanly with Three.js (`game/vendor/three.module.min.js`, zero network requests, zero build step) for the [make.fun Best Flight Game competition](https://make.fun/bounty/best-flight-game-20261219-1200).

## Play Locally

```bash
node serve.ts
```

Open `http://localhost:8080` in desktop Chrome.

## Features

- **3-Aircraft Fleet & 9 Hangar Refits (`game/src/fleetRefits.js`)**: Switch between **Kestrel-9** (Twin-Boom Bush STOL), **Albatross-4** (Heavy Cargo / Long-Range), and **Swift-X** (Canyon Aerobatic Racer) — each with real aerodynamic & visual changes — plus **9 persistent `localStorage` refits** (`AUX TANK`, `TURBO PROP`, `STOL SLATS`, `TUNDRA GEAR`, `KEVLAR SKIN`, `STORM RADAR`, `CARGO WINCH`, `FADEC ECU`, `VORTEX TIPS`) bought with sortie credits.
- **8-Sortie Archipelago Campaign across 3 Airstrips (`game/src/missions.js`)**: `Suncrest Main (RWY 09/27)`, `Outpost Alpha Beacon Strip`, and `Glacier Ridge Short-Field` — spanning *S1 Alpine Ring Run*, *S2 Canyon Ridge Thermals*, *S3 Outpost Mail Drop*, *S4 Storm Relay Drop*, *S5 Squall Search Beacon*, *S6 Glacier Short-Field Supply*, *S7 Bingo-Fuel Emergency Divert*, and *S8 ILS Approach & Touchdown*.
- **Dynamic Weather, Thermals & Wind-Shear (`game/src/weatherSystem.js`)**: Real ridge updraft cores, shifting crosswind shear gusts, storm squall turbulence, slanted 3D rain streaks, forked lightning & cloud-break glow, plus live HUD `SHEAR` / `THERMAL` / `SQUALL` pills.
- **Sculpted 3D Illuminated Glass Cockpit (`C` Camera Toggle)**: Warmly lit stitched-leather glareshield, riveted steel pillars, recessed 3D metallic gauge bezels, crimson `MASTER` guard, 6 brass-nut toggle switches with green/amber LEDs, rotary knobs, offset 3-lever quadrant, overhead magnetic compass pod, smooth radial motion-blur prop disc, and live 1024×384 CanvasTexture PFD/MFD/Nav suite with magenta **ILS `G/S` diamonds**, analog-needle dials, fleet/refit line, and divert target.
- **PBR Golden-Hour & Storm World**: Moiré-free alpine slopes, glowing low sunset solar disc & foreground ocean sun-glitter reflection path, shoreline foam, **4-light PAPI glideslope (`2 white / 2 red`)**, windsock, wet-sunset Runway `09` tarmac, corrugated hangars with warm apron light spill, multi-tiered instanced pines, and Gaussian-feathered volumetric lighthouse beams.
- **Controls**: `W/S` Pitch · `A/D` Bank · `Q/E` Yaw · `Shift/Ctrl` Throttle · `C` Chase/Cockpit/Orbit Camera · `G` Gear · `B` Flaps · `Space` Brake/Boost · `P` Pause.

## Dossier Build

```bash
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Built for [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200).
