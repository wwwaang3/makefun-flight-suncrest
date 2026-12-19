# SUNCREST

[![make.fun](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/wwwaang3/makefun-flight-suncrest/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/wwwaang3/makefun-flight-suncrest/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)

An original golden-hour 3D alpine coastal flight simulator built cleanly with Three.js (`game/vendor/three.module.min.js`, zero network requests, zero build step) for the [make.fun Best Flight Game competition](https://make.fun/bounty/best-flight-game-20261219-1200).

## Play Locally

```bash
node serve.ts
```

Open `http://localhost:8080` in desktop Chrome.

## Features

- **Kestrel-9 Twin-Boom Turboprop Aircraft**: Articulated wings, control surfaces, landing gear struts/wheels, spinning prop blur, red/green navigation lights, wingtip contrails, and grounded tire smoke on touchdown.
- **Full 3D Illuminated Glass Cockpit (`C` Camera Toggle)**: Real 3D glareshield, canopy pillars, moving throttle lever, and live 1024×384 CanvasTexture PFD/MFD/Nav suite (`COM1 118.45 SUNCREST`, `NAV1 109.70 ILS RWY09`, artificial horizon, IAS/ALT tapes, RPM/FUEL/HULL/EGT dials, 3-green gear lamps, and `APPR` annunciator).
- **Alpine Fjord & Suncrest Strip `09/27`**: Layered snow-capped peaks, instanced pine forests, shimmering bay, monumental sea arch, flashing approach strobes, painted Runway `09` threshold markings, control tower, hangars, and fuel depot.
- **3 Selectable Missions (`1`–`3`)**:
  1. *Alpine Ring Run* — 12 canyon/fjord speed gates with combo scoring.
  2. *Storm Relay Drop* — Island outpost supply relays under crosswind gusts.
  3. *Approach & Touchdown* — Instrumented Runway `09` glide-slope landing & debrief grading (`TOUCHDOWN VSI`, fuel remaining, hull integrity).
- **Controls**: `W/S` Pitch · `A/D` Bank · `Q/E` Yaw · `Shift/Ctrl` Throttle · `C` Chase/Cockpit/Orbit Camera · `G` Gear · `B` Flaps · `Space` Brake/Boost · `P` Pause.

## Dossier Build

```bash
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Built for [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200).
