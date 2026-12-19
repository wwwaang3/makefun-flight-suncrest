import * as THREE from '../vendor/three.module.min.js';
import { MS_TO_KTS, M_TO_FT, MPS_TO_FPM, RUNWAY, WORLD, clamp, wrapDeg } from './config.js';
import { getTerrainHeight } from './terrainWorld.js';

function fmtTime(sec) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  const d = Math.floor((sec % 1) * 10);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${d}`;
}

export function createHudRenderer() {
  const el = (id) => document.getElementById(id);

  const hud = el('hud');
  const titleOverlay = el('title-overlay');
  const pauseOverlay = el('pause-overlay');
  const debriefOverlay = el('debrief-overlay');

  const hdgCanvas = el('heading-canvas');
  const hdgCtx = hdgCanvas.getContext('2d');
  const mapCanvas = el('minimap-canvas');
  const mapCtx = mapCanvas.getContext('2d');

  // Pre-bake deterministic terrain contour map for fast crisp minimap radar rendering!
  const mapBg = document.createElement('canvas');
  mapBg.width = mapCanvas.width;
  mapBg.height = mapCanvas.height;
  bakeMinimapTerrain(mapBg);

  const projVec = new THREE.Vector3();

  function bakeMinimapTerrain(canvas) {
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    const img = ctx.createImageData(w, h);
    const data = img.data;
    for (let py = 0; py < h; py++) {
      for (let px = 0; px < w; px++) {
        const wx = ((px / w) - 0.5) * 3400;
        const wz = ((py / h) - 0.5) * 3400;
        const y = getTerrainHeight(wx, wz);
        const i = (py * w + px) * 4;
        if (y < 0) {
          data[i] = 10;
          data[i + 1] = 36 + clamp((y + 20) * 1.1, 0, 22);
          data[i + 2] = 56 + clamp((y + 20) * 1.4, 0, 28);
        } else if (y < 14) {
          data[i] = 58; data[i + 1] = 104; data[i + 2] = 74;
        } else if (y < 130) {
          data[i] = 44; data[i + 1] = 102 + Math.floor(y * 0.25); data[i + 2] = 68;
        } else if (y < 210) {
          data[i] = 112; data[i + 1] = 104; data[i + 2] = 96;
        } else {
          data[i] = 216; data[i + 1] = 226; data[i + 2] = 238;
        }
        data[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);

    // Subtle radar cross grid
    ctx.strokeStyle = 'rgba(130,210,255,0.12)';
    ctx.lineWidth = 1;
    for (let k = 1; k < 4; k++) {
      ctx.beginPath();
      ctx.moveTo((w * k) / 4, 0); ctx.lineTo((w * k) / 4, h);
      ctx.moveTo(0, (h * k) / 4); ctx.lineTo(w, (h * k) / 4);
      ctx.stroke();
    }
  }

  function worldToMap(wx, wz, size) {
    return {
      x: ((wx / 3400) + 0.5) * size,
      y: ((wz / 3400) + 0.5) * size,
    };
  }

  function drawHeadingTape(headingDeg, wpBearingDeg) {
    const w = hdgCanvas.width;
    const h = hdgCanvas.height;
    hdgCtx.clearRect(0, 0, w, h);

    const pxPerDeg = 3.2;
    const cx = w / 2;

    hdgCtx.font = 'bold 12px ui-monospace, Menlo, monospace';
    hdgCtx.textAlign = 'center';

    const startDeg = Math.floor((headingDeg - 65) / 5) * 5;
    for (let deg = startDeg; deg <= headingDeg + 65; deg += 5) {
      const off = deg - headingDeg;
      const norm = ((deg % 360) + 360) % 360;
      const x = cx + off * pxPerDeg;
      if (x < 10 || x > w - 10) continue;
      const major = norm % 15 === 0;
      const card = norm === 0 ? 'N' : norm === 90 ? 'E' : norm === 180 ? 'S' : norm === 270 ? 'W' : null;
      hdgCtx.strokeStyle = major ? 'rgba(245,250,255,0.88)' : 'rgba(175,212,240,0.42)';
      hdgCtx.lineWidth = major ? 2.0 : 1.1;
      hdgCtx.beginPath();
      hdgCtx.moveTo(x, major ? 6 : 13);
      hdgCtx.lineTo(x, 22);
      hdgCtx.stroke();
      if ((norm % 30 === 0 || card) && x >= 22 && x <= w - 22) {
        hdgCtx.fillStyle = card ? '#ffd06b' : 'rgba(240,248,255,0.92)';
        hdgCtx.fillText(card ?? String(norm).padStart(3, '0'), x, 37);
      }
    }

    // Active waypoint bearing chevron bug
    if (wpBearingDeg !== null) {
      let diff = ((wpBearingDeg - headingDeg + 540) % 360) - 180;
      diff = clamp(diff, -60, 60);
      const wx = cx + diff * pxPerDeg;
      hdgCtx.fillStyle = '#48dcff';
      hdgCtx.beginPath();
      hdgCtx.moveTo(wx, 2);
      hdgCtx.lineTo(wx - 5, 10);
      hdgCtx.lineTo(wx + 5, 10);
      hdgCtx.closePath();
      hdgCtx.fill();
    }

    // Center lubber needle
    hdgCtx.fillStyle = '#ffb84d';
    hdgCtx.beginPath();
    hdgCtx.moveTo(cx, 0);
    hdgCtx.lineTo(cx - 5, 8);
    hdgCtx.lineTo(cx + 5, 8);
    hdgCtx.closePath();
    hdgCtx.fill();
  }

  function drawMinimap(state, items, waypoint) {
    const s = mapCanvas.width;
    mapCtx.clearRect(0, 0, s, s);
    mapCtx.drawImage(mapBg, 0, 0);

    // Runway 09/27 strip bar
    const r0 = worldToMap(RUNWAY.minX, 0, s);
    const r1 = worldToMap(RUNWAY.maxX, 0, s);
    mapCtx.strokeStyle = '#f8f9fa';
    mapCtx.lineWidth = 4;
    mapCtx.beginPath();
    mapCtx.moveTo(r0.x, r0.y);
    mapCtx.lineTo(r1.x, r1.y);
    mapCtx.stroke();

    // Mission rings/beacons
    for (const it of items) {
      const p = worldToMap(it.x, it.z, s);
      mapCtx.fillStyle = it.hit ? 'rgba(66,232,160,0.55)' : it.kind === 'beacon' ? '#43e5ff' : '#ffc24d';
      mapCtx.beginPath();
      mapCtx.arc(p.x, p.y, it.hit ? 2.5 : 3.6, 0, Math.PI * 2);
      mapCtx.fill();
    }

    // Active waypoint highlight pulse
    if (waypoint) {
      const wp = worldToMap(waypoint.x, waypoint.z, s);
      mapCtx.strokeStyle = '#fff';
      mapCtx.lineWidth = 1.6;
      mapCtx.beginPath();
      mapCtx.arc(wp.x, wp.y, 6.2, 0, Math.PI * 2);
      mapCtx.stroke();
    }

    // Player aircraft icon
    const pl = worldToMap(state.x, state.z, s);
    mapCtx.save();
    mapCtx.translate(pl.x, pl.y);
    mapCtx.rotate(state.heading);
    mapCtx.fillStyle = '#ffffff';
    mapCtx.strokeStyle = '#071420';
    mapCtx.lineWidth = 1.2;
    mapCtx.beginPath();
    mapCtx.moveTo(0, -7);
    mapCtx.lineTo(5.5, 5);
    mapCtx.lineTo(0, 2.2);
    mapCtx.lineTo(-5.5, 5);
    mapCtx.closePath();
    mapCtx.fill();
    mapCtx.stroke();
    mapCtx.restore();
  }

  function updateWaypointMarker(camera, waypoint, state) {
    const marker = el('wp-marker');
    if (!waypoint) {
      marker.classList.add('hidden');
      return;
    }
    camera.updateMatrixWorld(true);
    camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
    projVec.set(waypoint.x, waypoint.y, waypoint.z);
    projVec.project(camera);

    const w = window.innerWidth;
    const h = window.innerHeight;
    let sx = (projVec.x * 0.5 + 0.5) * w;
    let sy = (-projVec.y * 0.5 + 0.5) * h;

    if (projVec.z > 1) {
      sx = w - sx;
      sy = h - 90;
    }
    sx = clamp(sx, 72, w - 72);
    sy = clamp(sy, 76, h - 108);

    const dist = Math.round(Math.hypot(waypoint.x - state.x, waypoint.z - state.z));
    marker.classList.remove('hidden');
    marker.style.left = `${sx}px`;
    marker.style.top = `${sy}px`;
    el('wp-label').textContent = `${waypoint.label} · ${dist}m`;
  }

  function setUiMode(appMode) {
    titleOverlay.classList.toggle('hidden', appMode !== 'title');
    pauseOverlay.classList.toggle('hidden', appMode !== 'paused');
    debriefOverlay.classList.toggle('hidden', appMode !== 'debrief');
    hud.classList.toggle('hidden', appMode !== 'playing');
  }

  function update(state, missionInfo, items, waypoint, camera, camMode, yokeOn, toastText) {
    el('hud-mission-code').textContent = missionInfo.code;
    el('hud-mission-name').textContent = missionInfo.name.toUpperCase();
    el('hud-objective').textContent = missionInfo.objectiveText;
    el('hud-score').textContent = String(state.score).padStart(5, '0');

    const comboEl = el('hud-combo');
    comboEl.classList.toggle('hidden', state.combo <= 1);
    comboEl.textContent = `x${state.combo}`;
    el('hud-timer').textContent = fmtTime(state.flightTime);

    const hdgDeg = wrapDeg((state.heading * 180) / Math.PI);
    el('hud-hdg').textContent = String(Math.round(hdgDeg)).padStart(3, '0');
    const wpBrg = waypoint ? wrapDeg((Math.atan2(waypoint.x - state.x, -(waypoint.z - state.z)) * 180) / Math.PI) : null;
    drawHeadingTape(hdgDeg, wpBrg);
    drawMinimap(state, items, waypoint);

    const windKts = Math.round(state.windSpeedMs * MS_TO_KTS);
    const windDeg = Math.round(wrapDeg((state.windDirRad * 180) / Math.PI));
    el('hud-wind').textContent = `WIND ${String(windKts).padStart(2, '0')}KT/${String(windDeg).padStart(3, '0')}°`;
    const dist = waypoint ? Math.round(Math.hypot(waypoint.x - state.x, waypoint.z - state.z)) : 0;
    el('hud-dist').textContent = `WP ${dist}m`;

    el('hud-spd').textContent = String(Math.round(state.speed * MS_TO_KTS));
    const thrPct = Math.round(state.throttle * 100);
    const fuelPct = Math.round(state.fuel * 100);
    const hullPct = Math.round(state.hull * 100);
    el('hud-thr').textContent = `${thrPct}%`;
    el('bar-thr').style.width = `${thrPct}%`;
    el('hud-fuel').textContent = `${fuelPct}%`;
    el('bar-fuel').style.width = `${fuelPct}%`;
    el('bar-fuel').className = `bar-fill ${fuelPct < 22 ? 'fill-red' : 'fill-cyan'}`;
    el('hud-hull').textContent = `${hullPct}%`;
    el('bar-hull').style.width = `${hullPct}%`;
    el('bar-hull').className = `bar-fill ${hullPct < 45 ? 'fill-red' : 'fill-green'}`;

    el('hud-g').textContent = state.gLoad.toFixed(1);
    el('hud-aoa').textContent = `${state.aoaDeg.toFixed(1)}°`;
    el('hud-ground-badge').classList.toggle('hidden', !state.onRunway);

    el('hud-alt').textContent = String(Math.round(state.y * M_TO_FT));
    el('hud-alt-m').textContent = `${Math.round(state.y)} m MSL`;
    const vsiFpm = Math.round(state.vy * MPS_TO_FPM);
    el('hud-vsi').textContent = `${vsiFpm >= 0 ? '+' : ''}${vsiFpm} FPM`;

    const gearPill = el('pill-gear');
    gearPill.textContent = state.gearDown ? 'GEAR DN' : 'GEAR UP';
    gearPill.className = `pill ${state.gearDown ? 'pill-on' : ''}`;

    const flapPill = el('pill-flap');
    flapPill.textContent = `FLAP ${state.flaps}`;
    flapPill.className = `pill ${state.flaps > 0 ? 'pill-amber' : ''}`;

    const camLabel = camMode.toUpperCase();
    el('pill-cam').textContent = camLabel;
    el('hud-cam-short').textContent = 'Cam';
    el('pill-yoke').textContent = yokeOn ? 'YOKE' : 'KEYS';
    el('pill-yoke').className = `pill ${yokeOn ? 'pill-cyan' : ''}`;

    // Alert & Toast banners
    const alertEl = el('alert-banner');
    let alertMsg = '';
    if (state.isStalling) alertMsg = 'STALL — NOSE DOWN';
    else if (state.lowAltWarn) alertMsg = 'PULL UP — TERRAIN';
    else if (state.fuel < 0.16 && !state.onRunway) alertMsg = 'LOW FUEL';
    alertEl.textContent = alertMsg;
    alertEl.classList.toggle('hidden', alertMsg === '');

    const toastEl = el('toast-banner');
    toastEl.textContent = toastText;
    toastEl.classList.toggle('hidden', !toastText);

    el('boresight').classList.toggle('hidden', camMode === 'cockpit');
    updateWaypointMarker(camera, waypoint, state);
  }

  function showDebrief(report) {
    el('debrief-eyebrow').textContent = report.eyebrow;
    el('debrief-title').textContent = report.title;
    el('debrief-mission').textContent = report.missionLabel;
    const gEl = el('debrief-grade');
    gEl.textContent = report.grade;
    gEl.className = `grade-badge grade-${report.grade.toLowerCase()}`;
    el('d-score').textContent = String(report.score);
    el('d-vsi').textContent = report.vsiText;
    el('d-vsi').className = `d-val ${report.vsiClass}`;
    el('d-obj').textContent = report.objText;
    el('d-fuel').textContent = `${Math.round(report.fuel * 100)}%`;
    el('d-hull').textContent = `${Math.round(report.hull * 100)}%`;
    el('d-hull').className = `d-val ${report.hull < 0.5 ? 'val-red' : 'val-green'}`;
    el('d-time').textContent = fmtTime(report.flightTime);
    el('debrief-note').textContent = report.note;
  }

  return {
    setUiMode,
    update,
    showDebrief,
  };
}
