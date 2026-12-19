# SUNCREST

[![make.fun](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/wwwaang3/makefun-flight-suncrest/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/wwwaang3/makefun-flight-suncrest/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)

An original golden-hour & storm-dusk 3D alpine coastal flight simulator built cleanly with Three.js (`game/vendor/three.module.min.js`, zero network requests, zero build step) for the [make.fun Best Flight Game competition](https://make.fun/bounty/best-flight-game-20261219-1200).

## Play Locally

```bash
node serve.ts
```

Open `http://localhost:8080` in desktop Chrome.

## Features

- **Kestrel-9 Twin-Tail Turboprop Aircraft**: Brushed-aluminum riveted panel-line canvas livery (crimson, ivory, and navy trim), articulated control surfaces, retractable tricycle gear, smooth radial motion-blur prop disc, feathered landing light cone, additive nav/strobe halos, wingtip contrails, and soft alpha-blended touchdown tire smoke.
- **Sculpted 3D Illuminated Glass Cockpit (`C` Camera Toggle)**: Curved stitched-leather glareshield, recessed 3D physical gauge bezels, brass-nut toggle switches, rotary knobs, riveted canopy pillars, overhead magnetic compass pod, low-offset 3-lever quadrant, and live 1024×384 CanvasTexture PFD/MFD/Nav suite with shaded horizon, **magenta ILS localizer & glideslope diamonds**, analog-needle dials, 3-green gear lamps, and `COM1`/`NAV1` mission stack.
- **PBR Alpine Fjord, Suncrest Strip `09/27` & Dynamic Storm Weather**: Rayleigh/Mie golden-hour sunset dome with horizontal cirrus wisps, ocean wave & sun-glitter reflection shader, procedural rocky/moss terrain & stratified basalt sea-stack textures, wet-sunset Runway `09` tarmac with skid marks/REIL/PAPI/rabbit strobes, corrugated hangars with warm spilled interior light, fuel depot, multi-tiered instanced pines, layered cloud deck, and sweeping volumetric lighthouse beams.
- **3 Distinct Missions (`1`–`3`)**:
  1. *Alpine Ring Run* — 12 fjord & sea-arch precision gates with combo scoring.
  2. *Storm Relay Drop* — Dynamic storm-squall atmosphere with slanted rain streaks, horizon lightning rim glow, choppy swells, crimson-and-white Outpost Alpha lighthouse, crosswind gusts, and glowing emerald relay drop flare parachutes.
  3. *ILS Approach & Touchdown* — Instrumented Runway `09` glideslope landing & debrief grading (`M3 LANDED • RWY 09`, `TOUCHDOWN VSI`, fuel remaining, hull integrity).
- **Controls**: `W/S` Pitch · `A/D` Bank · `Q/E` Yaw · `Shift/Ctrl` Throttle · `C` Chase/Cockpit/Orbit Camera · `G` Gear · `B` Flaps · `Space` Brake/Boost · `P` Pause.

## Dossier Build

```bash
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Built for [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200).
