import * as THREE from '../vendor/three.module.min.js';
import { FIXED_DT, MPS_TO_FPM, RUNWAY, clamp } from './config.js';
import { createWorld } from './terrainWorld.js';
import { createAircraftMesh } from './aircraftMesh.js';
import { createCockpitView } from './cockpitView.js';
import { createFlightState, resetStateForSpawn, stepFlightPhysics } from './flightPhysics.js';
import { SORTIE_CAMPAIGN, createMissionManager } from './missions.js';
import { createCameraRig } from './cameraRig.js';
import { createParticlesFx } from './particlesFx.js';
import { createAudioEngine } from './audioEngine.js';
import { createHudRenderer } from './hudRenderer.js';
import { createInputHandler } from './inputHandler.js';
import { AIRCRAFT_FLEET, REFIT_CATALOG, activeRefitTag, computeEffectiveAero, loadCareerState, purchaseRefit, recordSortieResult, selectAircraft } from './fleetRefits.js';
import { WEATHER_PRESETS } from './weatherSystem.js';
const $ = (id) => document.getElementById(id);
const mkBtn = (cls, html, fn) => { const b = document.createElement('button'); b.type = 'button'; b.className = cls; b.innerHTML = html; b.onclick = fn; return b; };
export function createSuncrestApp() {
  const renderer = new THREE.WebGLRenderer({ canvas: $('gl-canvas'), antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.06; renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.2, 16000);
  const world = createWorld(scene), aircraft = createAircraftMesh(); scene.add(aircraft.root);
  const cockpit = createCockpitView(aircraft.root), missions = createMissionManager(scene);
  const camRig = createCameraRig(camera), fx = createParticlesFx(scene), audio = createAudioEngine(), hud = createHudRenderer();
  const career = loadCareerState(); let effAero = computeEffectiveAero(career); aircraft.setVariant(effAero.aircraft);
  const state = createFlightState(), tipLVec = new THREE.Vector3(), tipRVec = new THREE.Vector3();
  let appMode = 'title', selectedSortie = 0, toastText = '', toastTimer = 0, contrailAccum = 0;
  let manualShotOverride = null, shotFrozen = false, shotStorm = null, shotFlash = null, lastReport = null;
  const setToast = (m, d = 2) => { toastText = m; toastTimer = d; };
  const getInfo = () => ({ ...missions.getInfo(), fleetLine: `${effAero.aircraft.name.toUpperCase()} · ${activeRefitTag(career)}` });
  function applyAc(id) { const r = selectAircraft(career, id); effAero = computeEffectiveAero(career); aircraft.setVariant(effAero.aircraft); renderMenus(); return r; }
  function renderMenus() {
    $('title-credits').textContent = `${career.credits.toLocaleString('en-US')} CR`;
    const fp = $('fleet-picker'), mp = $('mission-picker'), hd = $('hangar-drawer'); fp.innerHTML = mp.innerHTML = hd.innerHTML = '';
    AIRCRAFT_FLEET.forEach((a) => fp.appendChild(mkBtn(`fleet-btn${career.selectedId === a.id ? ' active' : ''}`, `<span class="f-n">${a.name}</span><span class="f-s">${career.ownedAircraft.includes(a.id) ? a.role : a.cost + ' CR'}</span>`, () => { const r = applyAc(a.id); if (!r.ok) setToast(r.msg, 1.5); })));
    SORTIE_CAMPAIGN.forEach((s) => mp.appendChild(mkBtn(`sortie-btn${selectedSortie === s.id ? ' active' : ''}`, `<span class="m-t">${s.code} · ${s.creditReward} CR${career.completedSorties.includes(s.id) ? ' ✓' : ''}</span><span class="m-n">${s.name}</span><span class="m-d">${s.desc}</span>`, () => { selectedSortie = s.id; renderMenus(); })));
    REFIT_CATALOG.forEach((r) => { const own = career.refits.includes(r.id); hd.appendChild(mkBtn(`refit-btn${own ? ' owned' : ''}`, `<span class="r-n">${r.label}${own ? ' ✓' : ' · ' + r.cost}</span><span class="r-e">${r.effect}</span>`, () => { purchaseRefit(career, r.id); effAero = computeEffectiveAero(career); renderMenus(); })); });
  }
  const debriefCb = { onSelectAircraft(id) { applyAc(id); if (lastReport) hud.showDebrief(lastReport, career, debriefCb); }, onLaunch: (id) => launchMission(id) };
  function finishSortie(crashed, reason = 'SAFE TOUCHDOWN', skipRecord = false) {
    appMode = 'debrief'; hud.setUiMode('debrief');
    const m = missions.getActiveMission(), info = getInfo(), vsiFpm = Math.round((state.landedVsi ?? state.vy) * MPS_TO_FPM);
    let grade = 'S', title = 'SMOOTH TOUCHDOWN', cr = m.creditReward, note = 'Greased the centerline inside the touchdown zone. Aircraft refueled and cleared.';
    if (crashed) { grade = 'C'; title = reason; cr = 120; note = 'Emergency crews dispatched to Suncrest Strip. Check airspeed, gear, and glide slope.'; }
    else if (!info.completedAll && m.targetType !== 'approach') { grade = 'B'; title = 'EARLY RETURN'; cr = Math.round(cr * 0.55); note = `Safe landing with ${info.done}/${info.total} logged. Complete all gates for full reward.`; }
    else {
      state.score += (state.hull > 0.9 ? 500 : 200) + Math.round(state.fuel * 300) + (Math.abs(vsiFpm) < 350 ? 450 : 150);
      if (Math.abs(vsiFpm) > 780 || state.hull < 0.72) { grade = 'B'; title = 'FIRM TOUCHDOWN'; cr = Math.round(cr * 0.78); note = 'Safely stopped on Suncrest Strip 09. Flare slightly earlier to soften sink rate.'; }
      else if (Math.abs(vsiFpm) > 420 || state.touchdownCenterErr > 9) { grade = 'A'; title = 'CLEAN LANDING'; cr = Math.round(cr * 0.9); note = 'Controlled approach along PAPI slope and clean braking roll on Runway 09.'; }
    }
    if (!skipRecord) recordSortieResult(career, m.id, state.score, cr, !crashed);
    lastReport = { sortieId: m.id, sorties: SORTIE_CAMPAIGN, eyebrow: crashed ? 'MAYDAY · INCIDENT' : `${m.code} · RWY 09 · ${effAero.aircraft.name.toUpperCase()}`, title, missionLabel: `${m.name} (${WEATHER_PRESETS[m.weather]?.label || 'CLEAR'})`, grade, score: state.score, creditsEarned: cr, vsiText: `${vsiFpm} FPM`, vsiClass: crashed || Math.abs(vsiFpm) > 800 ? 'val-red' : Math.abs(vsiFpm) < 400 ? 'val-green' : 'val-amber', fuel: state.fuel, hull: state.hull, note };
    hud.showDebrief(lastReport, career, debriefCb);
  }
  const events = {
    ringPass(x, y, z, _p, lbl) { fx.emitRingBurst(x, y, z); audio.playRing(state.combo); setToast(lbl, 1.9); camRig.addShake(0.22); },
    objectiveClear: () => setToast('OBJECTIVE CLEAR — LAND RWY 09', 3.4),
    touchdown(x, y, z, vsi, rwy) { fx.emitTireSmoke(x, y, z, rwy ? 24 : 12); audio.playTouchdown(); camRig.addShake(clamp(Math.abs(vsi) * 0.08, 0.12, 0.65)); if (rwy) setToast('TOUCHDOWN RWY 09', 2.4); },
    waterSplash: (x, y, z, s) => fx.emitWaterSpray(x, y, z, s),
    crash(x, y, z, r) { fx.emitExplosion(x, y, z); audio.playCrash(); camRig.addShake(1.3); finishSortie(true, r); },
  };
  function launchMission(id) {
    manualShotOverride = null; shotFrozen = false; shotStorm = shotFlash = null;
    selectedSortie = clamp(id, 0, SORTIE_CAMPAIGN.length - 1); effAero = computeEffectiveAero(career); aircraft.setVariant(effAero.aircraft);
    const m = missions.loadMission(selectedSortie); resetStateForSpawn(state, m.spawn, m.fuelStart ?? 1);
    state.weatherLabel = WEATHER_PRESETS[m.weather]?.label || 'CLEAR';
    camRig.setMode('chase'); toastText = ''; toastTimer = 0; appMode = 'playing'; hud.setUiMode('playing'); audio.resume(); renderMenus();
  }
  const input = createInputHandler((a) => {
    if (a === 'cycleCamera' && appMode === 'playing') camRig.cycleMode();
    else if (a === 'toggleGear' && appMode === 'playing') { state.gearDown = !state.gearDown; audio.playGear(); setToast(state.gearDown ? 'GEAR DOWN' : 'GEAR UP', 1.2); }
    else if (a === 'cycleFlaps' && appMode === 'playing') { state.flaps = (state.flaps + 1) % 3; setToast(`FLAPS ${state.flaps}`, 1.2); }
    else if (a === 'togglePause') { appMode = appMode === 'playing' ? 'paused' : appMode === 'paused' ? 'playing' : appMode; hud.setUiMode(appMode); }
    else if (a === 'toggleAudio') $('btn-audio').textContent = `AUDIO: ${audio.toggle() ? 'ON' : 'OFF'}`;
    else if (a === 'toggleYoke') $('btn-yoke').textContent = `YOKE: ${input.toggleYoke() ? 'ON' : 'OFF'}`;
    else if (a === 'mission0') launchMission(0); else if (a === 'mission1') launchMission(3); else if (a === 'mission2') launchMission(7);
    else if (a === 'restart' && (appMode === 'playing' || appMode === 'debrief')) launchMission(selectedSortie);
  });
  $('btn-launch').onclick = $('btn-pause-restart').onclick = $('btn-retry').onclick = () => launchMission(selectedSortie);
  $('btn-hangar').onclick = () => $('hangar-drawer').classList.toggle('hidden');
  $('btn-audio').onclick = () => { $('btn-audio').textContent = `AUDIO: ${audio.toggle() ? 'ON' : 'OFF'}`; };
  $('btn-yoke').onclick = () => { $('btn-yoke').textContent = `YOKE: ${input.toggleYoke() ? 'ON' : 'OFF'}`; };
  $('btn-resume').onclick = () => { appMode = 'playing'; hud.setUiMode('playing'); };
  $('btn-pause-menu').onclick = () => { appMode = 'title'; hud.setUiMode('title'); renderMenus(); };
  $('btn-next').onclick = () => launchMission((selectedSortie + 1) % SORTIE_CAMPAIGN.length);
  window.addEventListener('resize', () => { camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix(); renderer.setSize(window.innerWidth, window.innerHeight); });
  missions.loadMission(0); resetStateForSpawn(state, SORTIE_CAMPAIGN[0].spawn); renderMenus(); hud.setUiMode('title');
  function renderFrame(dt, inp, instant = false) {
    const w = WEATHER_PRESETS[missions.getActiveMission().weather] || WEATHER_PRESETS.clear;
    const storm = shotStorm !== null ? shotStorm : (appMode === 'playing' ? w.storm : 0);
    const flash = shotFlash !== null ? shotFlash : (storm > 0.45 && (state.elapsed % 7.5) < 0.24 ? Math.sin(((state.elapsed % 7.5) / 0.24) * Math.PI) : 0);
    aircraft.update(state, inp, state.elapsed, dt, camRig.getMode());
    const info = getInfo(), wp = missions.getActiveWaypoint();
    cockpit.update(state, info, wp, dt, camRig.getMode() === 'cockpit' && appMode === 'playing');
    camRig.update(state, aircraft.root, state.elapsed, dt, manualShotOverride);
    world.update(state.elapsed, state, camera.position, state.windDirRad, state.windSpeedMs, storm, flash, instant);
    fx.update(dt);
    if (appMode === 'playing') hud.update(state, info, missions.getItems(), wp, camera, camRig.getMode(), input.isYokeEnabled(), toastText, effAero.aircraft.name);
    renderer.render(scene, camera);
  }
  let accum = 0, lastTs = performance.now();
  function tick(ts) {
    requestAnimationFrame(tick);
    const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000)); lastTs = ts;
    if (shotFrozen || manualShotOverride !== null) return;
    state.elapsed += dt; if (toastTimer > 0 && (toastTimer -= dt) <= 0) toastText = '';
    const inp = appMode === 'playing' ? input.sample() : { pitch: 0, roll: 0, yaw: 0, throttleDelta: 0, space: false };
    if (appMode === 'title') {
      const a = state.elapsed * 0.14; state.x = -540 + Math.cos(a) * 140; state.z = -30 + Math.sin(a) * 110; state.y = 86 + Math.sin(a * 1.4) * 10;
      state.heading = Math.PI / 2 - Math.sin(a) * 0.25; state.roll = -Math.sin(a) * 0.18; state.pitch = -0.02; state.throttle = 0.65;
      renderFrame(dt, inp); return;
    }
    if (appMode === 'playing') {
      accum += dt; const wKey = missions.getActiveMission().weather;
      while (accum >= FIXED_DT) { stepFlightPhysics(state, inp, wKey, FIXED_DT, events, effAero); missions.update(state, state.elapsed, FIXED_DT, events, effAero.dropMult); accum -= FIXED_DT; }
      if ((contrailAccum += dt) >= 0.045 && !state.onGround && state.speed > 44 && !state.exploded) {
        contrailAccum = 0; aircraft.root.updateMatrixWorld(true); aircraft.tipL.getWorldPosition(tipLVec); aircraft.tipR.getWorldPosition(tipRVec);
        fx.emitContrailPair(tipLVec, tipRVec, clamp(Math.abs(state.roll) * 1.4 + 0.35, 0.35, 1));
      }
      if (state.stoppedOnRunway && (missions.getInfo().completedAll || missions.getActiveMission().targetType === 'approach')) finishSortie(false);
      audio.update(state, true, dt);
    } else audio.update(state, false, dt);
    renderFrame(dt, inp);
  }
  requestAnimationFrame(tick);
  window.__SUNCREST__ = {
    setShot(p) {
      shotFrozen = true; manualShotOverride = p.orbit ?? null; shotStorm = typeof p.storm === 'number' ? p.storm : null; shotFlash = typeof p.flash === 'number' ? p.flash : null;
      selectedSortie = clamp(p.missionId ?? 0, 0, SORTIE_CAMPAIGN.length - 1);
      if (p.aircraftId) { career.selectedId = p.aircraftId; if (!career.ownedAircraft.includes(p.aircraftId)) career.ownedAircraft.push(p.aircraftId); }
      effAero = computeEffectiveAero(career); aircraft.setVariant(effAero.aircraft); missions.loadMission(selectedSortie);
      resetStateForSpawn(state, SORTIE_CAMPAIGN[selectedSortie].spawn, SORTIE_CAMPAIGN[selectedSortie].fuelStart ?? 1);
      Object.assign(state, p.state ?? {}); if (typeof p.ringsDone === 'number') missions.setRingProgressForShot(p.ringsDone);
      if (p.spawnFlare) missions.spawnParachute(p.spawnFlare[0], p.spawnFlare[1], p.spawnFlare[2]);
      state.elapsed = p.elapsed ?? 12.5; toastText = p.toast ?? ''; toastTimer = toastText ? 5 : 0; camRig.setMode(p.cameraMode ?? 'chase'); appMode = p.appMode ?? 'playing'; hud.setUiMode(appMode);
      if (p.debrief) { state.landedVsi = p.state?.landedVsi ?? -0.96; state.touchdownCenterErr = 1.6; finishSortie(false, 'SMOOTH TOUCHDOWN', true); }
      if (p.seedParticles) {
        aircraft.update(state, p.input ?? { roll: 0, pitch: 0, yaw: 0 }, state.elapsed, 0, camRig.getMode()); aircraft.root.updateMatrixWorld(true);
        const tint = (shotStorm ?? 0) > 0.4 ? [0.78, 0.94, 1] : [0.98, 0.94, 0.88];
        if (p.seedParticles === 'contrails' || p.seedParticles === 'stormFlare') {
          aircraft.tipL.getWorldPosition(tipLVec); aircraft.tipR.getWorldPosition(tipRVec);
          const bx = Math.sin(state.heading), bz = -Math.cos(state.heading);
          for (let i = 0; i < 40; i++) fx.emitContrailPair({ x: tipLVec.x - bx * i * 0.95, y: tipLVec.y, z: tipLVec.z - bz * i * 0.95 }, { x: tipRVec.x - bx * i * 0.95, y: tipRVec.y, z: tipRVec.z - bz * i * 0.95 }, 0.92 - i * 0.015, tint);
          if (p.spawnFlare) fx.emitFlareSmoke(p.spawnFlare[0], p.spawnFlare[1] - 6, p.spawnFlare[2], 22);
        } else if (p.seedParticles === 'tireSmoke') {
          for (let i = 0; i < 10; i++) { fx.emitTireSmoke(state.x - 1.2 - i * 2.8, RUNWAY.y + 0.35, state.z + 1.85, 6); fx.emitTireSmoke(state.x - 1.2 - i * 2.8, RUNWAY.y + 0.35, state.z - 1.85, 6); }
        }
        fx.update(0.16);
      }
      if (p.snapCamera) {
        camRig.snapTo(p.snapCamera.pos, p.snapCamera.look, p.snapCamera.fov ?? 56);
        aircraft.update(state, p.input ?? { roll: 0, pitch: 0, yaw: 0 }, state.elapsed, 0, camRig.getMode());
        world.update(state.elapsed, state, camera.position, state.windDirRad, state.windSpeedMs, shotStorm ?? 0, shotFlash ?? 0, true);
        const info = getInfo(), wp = missions.getActiveWaypoint(); cockpit.update(state, info, wp, 0, camRig.getMode() === 'cockpit');
        if (appMode === 'playing') hud.update(state, info, missions.getItems(), wp, camera, camRig.getMode(), false, toastText, effAero.aircraft.name);
        renderer.render(scene, camera);
      } else renderFrame(0, p.input ?? { roll: 0, pitch: 0, yaw: 0 }, true);
      return { ok: true, mode: appMode, sortie: selectedSortie, aircraft: effAero.aircraft.id };
    },
    selectAircraft: (id) => applyAc(id),
    purchaseRefit: (id) => { const r = purchaseRefit(career, id); effAero = computeEffectiveAero(career); renderMenus(); return r; },
    launchSortie: (id) => { launchMission(id); return { ok: true, sortie: selectedSortie }; },
    getState: () => ({ ...state, appMode, cameraMode: camRig.getMode(), sortie: selectedSortie, aircraftId: effAero.aircraft.id, credits: career.credits, refits: [...career.refits], sortiesCount: SORTIE_CAMPAIGN.length }),
  };
  return { launchMission };
}
