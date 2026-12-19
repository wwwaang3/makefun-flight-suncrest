import * as THREE from '../vendor/three.module.min.js';
import { AERO, FIXED_DT, MPS_TO_FPM, RUNWAY, clamp } from './config.js';
import { createWorld } from './terrainWorld.js';
import { createAircraftMesh } from './aircraftMesh.js';
import { createCockpitView } from './cockpitView.js';
import { createFlightState, resetStateForSpawn, stepFlightPhysics } from './flightPhysics.js';
import { MISSION_DEFS, createMissionManager } from './missions.js';
import { createCameraRig } from './cameraRig.js';
import { createParticlesFx } from './particlesFx.js';
import { createAudioEngine } from './audioEngine.js';
import { createHudRenderer } from './hudRenderer.js';
import { createInputHandler } from './inputHandler.js';

export function createSuncrestApp() {
  const canvas = document.getElementById('gl-canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.2, 16000);

  const world = createWorld(scene);
  const aircraft = createAircraftMesh();
  scene.add(aircraft.root);
  const cockpit = createCockpitView(aircraft.root);
  const missions = createMissionManager(scene);
  const camRig = createCameraRig(camera);
  const fx = createParticlesFx(scene);
  const audio = createAudioEngine();
  const hud = createHudRenderer();

  const state = createFlightState();
  let appMode = 'title';
  let selectedMission = 0;
  let toastText = '';
  let toastTimer = 0;
  let contrailAccum = 0;
  let manualShotOverride = null;
  let shotFrozen = false;

  const tipLVec = new THREE.Vector3();
  const tipRVec = new THREE.Vector3();

  function setToast(msg, dur = 2.0) {
    toastText = msg;
    toastTimer = dur;
  }

  function finishSortie(crashed, reason = 'SAFE TOUCHDOWN') {
    appMode = 'debrief';
    hud.setUiMode('debrief');
    const info = missions.getInfo();
    const vsi = state.landedVsi ?? state.vy;
    const vsiFpm = Math.round(vsi * MPS_TO_FPM);

    let grade = 'S';
    let note = 'Greased the centerline inside the touchdown zone. Aircraft refueled and cleared.';
    let title = 'SMOOTH TOUCHDOWN';

    if (crashed) {
      grade = 'C';
      title = reason;
      note = 'Emergency crews dispatched to Suncrest Strip. Check airspeed, gear, and glide slope on retry.';
    } else if (!info.completedAll && selectedMission !== 2) {
      grade = 'B';
      title = 'EARLY RETURN';
      note = `Safe landing with ${info.done}/${info.total} objectives logged. Hit every gate for an S-rank sortie.`;
    } else {
      const bonus = (state.hull > 0.9 ? 500 : 200) + Math.round(state.fuel * 300) + (Math.abs(vsiFpm) < 350 ? 450 : 150);
      state.score += bonus;
      if (Math.abs(vsiFpm) > 780 || state.hull < 0.72) {
        grade = 'B';
        title = 'FIRM TOUCHDOWN';
        note = 'Aircraft safely stopped on Suncrest Strip 09. Flare slightly earlier to soften the sink rate.';
      } else if (Math.abs(vsiFpm) > 420 || state.touchdownCenterErr > 9) {
        grade = 'A';
        title = 'CLEAN LANDING';
        note = 'Controlled approach along the PAPI slope and clean braking roll on Runway 09.';
      }
    }

    hud.showDebrief({
      eyebrow: crashed ? 'MAYDAY · INCIDENT REPORT' : 'SORTIE COMPLETE · RWY 09',
      title,
      missionLabel: `Mission 0${selectedMission + 1} — ${info.name}`,
      grade,
      score: state.score,
      vsiText: crashed ? `${vsiFpm} FPM` : `${vsiFpm} FPM`,
      vsiClass: crashed || Math.abs(vsiFpm) > 800 ? 'val-red' : Math.abs(vsiFpm) < 400 ? 'val-green' : 'val-amber',
      objText: `${info.done} / ${info.total}`,
      fuel: state.fuel,
      hull: state.hull,
      flightTime: state.flightTime,
      note,
    });
  }

  const events = {
    ringPass(x, y, z, _pts, label) {
      fx.emitRingBurst(x, y, z);
      audio.playRing(state.combo);
      setToast(label, 1.9);
      camRig.addShake(0.22);
    },
    objectiveClear() {
      setToast('OBJECTIVE CLEAR — LAND RWY 09', 3.4);
    },
    touchdown(x, y, z, vsi, onRwy) {
      fx.emitTireSmoke(x, y, z, onRwy ? 24 : 12);
      audio.playTouchdown();
      camRig.addShake(clamp(Math.abs(vsi) * 0.08, 0.12, 0.65));
      if (onRwy) setToast('TOUCHDOWN RWY 09', 2.4);
    },
    waterSplash(x, y, z, speed) {
      fx.emitWaterSpray(x, y, z, speed);
    },
    crash(x, y, z, reason) {
      fx.emitExplosion(x, y, z);
      audio.playCrash();
      camRig.addShake(1.3);
      finishSortie(true, reason);
    },
  };

  function launchMission(id) {
    manualShotOverride = null;
    shotFrozen = false;
    selectedMission = clamp(id, 0, MISSION_DEFS.length - 1);
    const mDef = missions.loadMission(selectedMission);
    resetStateForSpawn(state, mDef.spawn);
    camRig.setMode('chase');
    toastText = '';
    toastTimer = 0;
    appMode = 'playing';
    hud.setUiMode('playing');
    audio.resume();
    document.querySelectorAll('.mission-btn').forEach((btn) => {
      btn.classList.toggle('active', Number(btn.dataset.mission) === selectedMission);
    });
  }

  const input = createInputHandler((action) => {
    if (action === 'cycleCamera' && appMode === 'playing') {
      camRig.cycleMode();
    } else if (action === 'toggleGear' && appMode === 'playing') {
      state.gearDown = !state.gearDown;
      audio.playGear();
      setToast(state.gearDown ? 'GEAR DOWN' : 'GEAR UP', 1.2);
    } else if (action === 'cycleFlaps' && appMode === 'playing') {
      state.flaps = (state.flaps + 1) % 3;
      setToast(`FLAPS ${state.flaps}`, 1.2);
    } else if (action === 'togglePause') {
      if (appMode === 'playing') {
        appMode = 'paused';
        hud.setUiMode('paused');
      } else if (appMode === 'paused') {
        appMode = 'playing';
        hud.setUiMode('playing');
      }
    } else if (action === 'toggleAudio') {
      const on = audio.toggle();
      document.getElementById('btn-audio').textContent = `AUDIO: ${on ? 'ON' : 'OFF'}`;
    } else if (action === 'toggleYoke') {
      const on = input.toggleYoke();
      document.getElementById('btn-yoke').textContent = `MOUSE YOKE: ${on ? 'ON' : 'OFF'}`;
    } else if (action === 'mission0') {
      launchMission(0);
    } else if (action === 'mission1') {
      launchMission(1);
    } else if (action === 'mission2') {
      launchMission(2);
    } else if (action === 'restart' && (appMode === 'playing' || appMode === 'debrief')) {
      launchMission(selectedMission);
    }
  });

  // Wire title / pause / debrief buttons
  document.querySelectorAll('.mission-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectedMission = Number(btn.dataset.mission);
      document.querySelectorAll('.mission-btn').forEach((b) => b.classList.toggle('active', b === btn));
    });
  });
  document.querySelectorAll('[data-quick-mission]').forEach((btn) => {
    btn.addEventListener('click', () => launchMission(Number(btn.dataset.quickMission)));
  });
  document.getElementById('btn-launch').addEventListener('click', () => launchMission(selectedMission));
  document.getElementById('btn-audio').addEventListener('click', () => {
    const on = audio.toggle();
    document.getElementById('btn-audio').textContent = `AUDIO: ${on ? 'ON' : 'OFF'}`;
  });
  document.getElementById('btn-yoke').addEventListener('click', () => {
    const on = input.toggleYoke();
    document.getElementById('btn-yoke').textContent = `MOUSE YOKE: ${on ? 'ON' : 'OFF'}`;
  });
  document.getElementById('btn-resume').addEventListener('click', () => {
    appMode = 'playing';
    hud.setUiMode('playing');
  });
  document.getElementById('btn-pause-restart').addEventListener('click', () => launchMission(selectedMission));
  document.getElementById('btn-pause-menu').addEventListener('click', () => {
    appMode = 'title';
    hud.setUiMode('title');
  });
  document.getElementById('btn-retry').addEventListener('click', () => launchMission(selectedMission));
  document.getElementById('btn-next').addEventListener('click', () => launchMission((selectedMission + 1) % MISSION_DEFS.length));

  function onResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  }
  window.addEventListener('resize', onResize);

  // Load initial scenic attract scene behind Title Screen
  missions.loadMission(0);
  resetStateForSpawn(state, MISSION_DEFS[0].spawn);
  hud.setUiMode('title');

  function renderFrame(dt, sampleInput) {
    world.update(state.elapsed, state, state.windDirRad, state.windSpeedMs);
    aircraft.update(state, sampleInput, state.elapsed, dt, camRig.getMode());
    const info = missions.getInfo();
    const wp = missions.getActiveWaypoint();
    cockpit.update(state, info, wp, dt, camRig.getMode() === 'cockpit' && appMode === 'playing');
    camRig.update(state, aircraft.root, state.elapsed, dt, manualShotOverride);
    fx.update(dt);
    if (appMode === 'playing') {
      hud.update(state, info, missions.getItems(), wp, camera, camRig.getMode(), input.isYokeEnabled(), toastText);
    }
    renderer.render(scene, camera);
  }

  let accum = 0;
  let lastTs = performance.now();

  function tick(ts) {
    requestAnimationFrame(tick);
    const frameDt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
    lastTs = ts;

    if (shotFrozen || manualShotOverride !== null) {
      // Static deterministic pose while capturing verification screenshot
      return;
    }

    state.elapsed += frameDt;
    if (toastTimer > 0) {
      toastTimer -= frameDt;
      if (toastTimer <= 0) toastText = '';
    }

    const inp = appMode === 'playing' ? input.sample() : { pitch: 0, roll: 0, yaw: 0, throttleDelta: 0, space: false };

    if (appMode === 'title') {
      // Gentle scenic circling flyover over Suncrest Strip & alpine fjord
      const a = state.elapsed * 0.14;
      state.x = -540 + Math.cos(a) * 140;
      state.z = -30 + Math.sin(a) * 110;
      state.y = 86 + Math.sin(a * 1.4) * 10;
      state.heading = Math.PI / 2 - Math.sin(a) * 0.25;
      state.roll = -Math.sin(a) * 0.18;
      state.pitch = -0.02;
      state.throttle = 0.65;
      renderFrame(frameDt, inp);
      return;
    }

    if (appMode === 'playing') {
      accum += frameDt;
      const mWind = missions.getActiveMission().wind;
      while (accum >= FIXED_DT) {
        stepFlightPhysics(state, inp, mWind, FIXED_DT, events);
        missions.update(state, state.elapsed, FIXED_DT, events);
        accum -= FIXED_DT;
      }

      // Contrails during high-speed turns / flight
      contrailAccum += frameDt;
      if (contrailAccum >= 0.045 && !state.onGround && state.speed > 44 && !state.exploded) {
        contrailAccum = 0;
        aircraft.root.updateMatrixWorld(true);
        aircraft.tipL.getWorldPosition(tipLVec);
        aircraft.tipR.getWorldPosition(tipRVec);
        fx.emitContrailPair(tipLVec, tipRVec, clamp(Math.abs(state.roll) * 1.4 + 0.35, 0.35, 1.0));
      }

      // Complete sortie automatically once cleanly stopped on runway after clearing objective (or Mission 3!)
      if (state.stoppedOnRunway && (missions.getInfo().completedAll || selectedMission === 2)) {
        finishSortie(false);
      }
      audio.update(state, true, frameDt);
    } else {
      audio.update(state, false, frameDt);
    }

    renderFrame(frameDt, inp);
  }

  requestAnimationFrame(tick);

  // Deterministic preview/QA harness for automated headless browser verification
  window.__SUNCREST__ = {
    setShot(preset) {
      shotFrozen = true;
      manualShotOverride = preset.orbit ?? null;
      selectedMission = clamp(preset.missionId ?? 0, 0, MISSION_DEFS.length - 1);
      missions.loadMission(selectedMission);
      resetStateForSpawn(state, MISSION_DEFS[selectedMission].spawn);
      Object.assign(state, preset.state ?? {});
      if (typeof preset.ringsDone === 'number') {
        missions.setRingProgressForShot(preset.ringsDone);
      }
      state.elapsed = preset.elapsed ?? 12.5;
      toastText = preset.toast ?? '';
      toastTimer = toastText ? 5 : 0;
      camRig.setMode(preset.cameraMode ?? 'chase');
      appMode = preset.appMode ?? 'playing';
      hud.setUiMode(appMode);

      if (preset.debrief) {
        state.landedVsi = preset.state?.landedVsi ?? -1.05;
        state.touchdownCenterErr = 1.6;
        finishSortie(false);
      }

      // Clear/seed real WebGL particles cleanly for shot
      if (preset.seedParticles) {
        aircraft.update(state, preset.input ?? { roll: 0, pitch: 0, yaw: 0 }, state.elapsed, 0, camRig.getMode());
        aircraft.root.updateMatrixWorld(true);
        if (preset.seedParticles === 'contrails') {
          aircraft.tipL.getWorldPosition(tipLVec);
          aircraft.tipR.getWorldPosition(tipRVec);
          const bx = Math.sin(state.heading);
          const bz = -Math.cos(state.heading);
          for (let i = 0; i < 36; i++) {
            const pL = { x: tipLVec.x - bx * i * 1.15, y: tipLVec.y + Math.sin(state.pitch) * -i * 0.7, z: tipLVec.z - bz * i * 1.15 };
            const pR = { x: tipRVec.x - bx * i * 1.15, y: tipRVec.y + Math.sin(state.pitch) * -i * 0.7, z: tipRVec.z - bz * i * 1.15 };
            fx.emitContrailPair(pL, pR, 0.92 - i * 0.018);
          }
        } else if (preset.seedParticles === 'ringBurst') {
          aircraft.tipL.getWorldPosition(tipLVec);
          aircraft.tipR.getWorldPosition(tipRVec);
          const bx = Math.sin(state.heading);
          const bz = -Math.cos(state.heading);
          for (let i = 0; i < 38; i++) {
            fx.emitContrailPair(
              { x: tipLVec.x - bx * i * 1.1, y: tipLVec.y - i * 0.08, z: tipLVec.z - bz * i * 1.1 },
              { x: tipRVec.x - bx * i * 1.1, y: tipRVec.y + i * 0.08, z: tipRVec.z - bz * i * 1.1 },
              0.95 - i * 0.018
            );
          }
          fx.emitRingBurst(preset.burstPos[0], preset.burstPos[1], preset.burstPos[2]);
        } else if (preset.seedParticles === 'tireSmoke') {
          // Grounded soft smoke trailing just behind the two main landing gear tires
          for (let i = 0; i < 8; i++) {
            fx.emitTireSmoke(state.x - 1.2 - i * 3.4, RUNWAY.y + 0.4, state.z + 1.85, 8);
            fx.emitTireSmoke(state.x - 1.2 - i * 3.4, RUNWAY.y + 0.4, state.z - 1.85, 8);
          }
        }
        fx.update(0.16);
      }

      if (preset.snapCamera) {
        camRig.snapTo(preset.snapCamera.pos, preset.snapCamera.look, preset.snapCamera.fov ?? 56);
        world.update(state.elapsed, state, state.windDirRad, state.windSpeedMs);
        aircraft.update(state, preset.input ?? { roll: 0, pitch: 0, yaw: 0 }, state.elapsed, 0, camRig.getMode());
        const info = missions.getInfo();
        const wp = missions.getActiveWaypoint();
        cockpit.update(state, info, wp, 0, camRig.getMode() === 'cockpit');
        if (appMode === 'playing') {
          hud.update(state, info, missions.getItems(), wp, camera, camRig.getMode(), false, toastText);
        }
        renderer.render(scene, camera);
      } else {
        renderFrame(0, preset.input ?? { roll: 0, pitch: 0, yaw: 0 });
      }
      return { ok: true, mode: appMode, x: state.x, y: state.y, z: state.z };
    },
    getState: () => ({ ...state, appMode, cameraMode: camRig.getMode() }),
  };

  return { launchMission };
}
