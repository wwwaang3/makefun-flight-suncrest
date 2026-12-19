import * as THREE from '../vendor/three.module.min.js';
import { MS_TO_KTS, M_TO_FT, MPS_TO_FPM, clamp, wrapDeg } from './config.js';

/**
 * 3D cockpit interior attached to the aircraft frame (visible only in 'cockpit' mode).
 * Features sculpted matte-charcoal glareshield, canopy arch, moving throttle lever,
 * annunciator lamps, and a live 1024x512 CanvasTexture PFD / MFD / Nav avionics panel.
 */
export function createCockpitView(aircraftRoot) {
  const group = new THREE.Group();
  group.visible = false;

  const panelW = 1024;
  const panelH = 384;
  const canvas = document.createElement('canvas');
  canvas.width = panelW;
  canvas.height = panelH;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;

  const dashMat = new THREE.MeshStandardMaterial({ color: 0x161d26, roughness: 0.78, metalness: 0.25 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x2a3542, roughness: 0.52, metalness: 0.45 });
  const coralMat = new THREE.MeshStandardMaterial({ color: 0xf05d3b, roughness: 0.42 });

  // Matte glareshield shelf pulled flush so top avionics rows never clip under overhang
  const shield = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.048, 0.22), dashMat);
  shield.position.set(0, 0.582, -1.98);
  shield.rotation.x = 0.04;
  group.add(shield);

  // Main tilted instrument bezel housing cleanly framed above bottom HUD bar
  const bezel = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.44, 0.12), dashMat);
  bezel.position.set(0, 0.36, -1.97);
  bezel.rotation.x = -0.10;
  group.add(bezel);

  // Illuminated avionics glass screen (PFD / MFD / Nav Stack)
  const screenMat = new THREE.MeshBasicMaterial({ map: tex });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.38, 0.39), screenMat);
  screen.position.set(0, 0.36, -1.905);
  screen.rotation.x = -0.10;
  group.add(screen);

  // Subtle wide-set side canopy struts (unobstructed runway sightline)
  for (const s of [-1, 1]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.82, 0.05), dashMat);
    pillar.position.set(s * 0.78, 0.96, -1.62);
    pillar.rotation.z = s * 0.18;
    pillar.rotation.x = -0.32;
    group.add(pillar);

    const sill = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.10, 1.35), trimMat);
    sill.position.set(s * 0.82, 0.48, -1.24);
    group.add(sill);
  }

  // Thin overhead canopy top arch + offset compass pod (never blocks runway centerline)
  const topArch = new THREE.Mesh(new THREE.BoxGeometry(1.34, 0.04, 0.055), dashMat);
  topArch.position.set(0, 1.29, -1.36);
  group.add(topArch);

  const compassPod = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.07, 0.10), trimMat);
  compassPod.position.set(0.56, 1.22, -1.42);
  group.add(compassPod);

  // Center-right throttle quadrant with animated coral lever handle
  const quadBase = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.28), trimMat);
  quadBase.position.set(0.30, 0.12, -1.66);
  group.add(quadBase);

  const throttlePivot = new THREE.Group();
  throttlePivot.position.set(0.30, 0.15, -1.66);
  const rod = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.18, 0.025), trimMat);
  rod.position.y = 0.09;
  const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.11, 10), coralMat);
  knob.rotation.z = Math.PI / 2;
  knob.position.y = 0.18;
  throttlePivot.add(rod, knob);
  group.add(throttlePivot);

  aircraftRoot.add(group);

  function drawPanel(state, missionInfo, waypoint) {
    ctx.fillStyle = '#09111b';
    ctx.fillRect(0, 0, panelW, panelH);

    // Subtle brushed bezel divider lines
    ctx.strokeStyle = '#22384f';
    ctx.lineWidth = 4;
    ctx.strokeRect(10, 10, 396, 364);
    ctx.strokeRect(418, 10, 316, 364);
    ctx.strokeRect(746, 10, 268, 364);

    // --- LEFT: PRIMARY FLIGHT DISPLAY (PFD) ---
    ctx.save();
    ctx.beginPath();
    ctx.rect(18, 18, 380, 348);
    ctx.clip();

    const cx = 208;
    const cy = 192;

    // Rotating & pitching artificial horizon
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(state.roll);
    const pitchPx = clamp(state.pitch * (180 / Math.PI) * 5.2, -160, 160);
    ctx.fillStyle = '#1e78c8';
    ctx.fillRect(-300, -320 + pitchPx, 600, 320);
    ctx.fillStyle = '#9c5f2c';
    ctx.fillRect(-300, pitchPx, 600, 320);
    ctx.strokeStyle = '#f8fbff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-220, pitchPx);
    ctx.lineTo(220, pitchPx);
    ctx.stroke();

    // Pitch ladder ticks
    ctx.strokeStyle = 'rgba(255,255,255,0.88)';
    ctx.lineWidth = 2;
    ctx.font = 'bold 12px monospace';
    ctx.fillStyle = '#fff';
    for (let deg = -20; deg <= 20; deg += 5) {
      if (deg === 0) continue;
      const py = pitchPx - deg * 5.2;
      const hw = deg % 10 === 0 ? 34 : 18;
      ctx.beginPath();
      ctx.moveTo(-hw, py);
      ctx.lineTo(hw, py);
      ctx.stroke();
      if (deg % 10 === 0) {
        ctx.fillText(String(Math.abs(deg)), hw + 6, py + 4);
      }
    }
    ctx.restore();

    // Aircraft fixed yellow symbol
    ctx.strokeStyle = '#ffd24c';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx - 46, cy);
    ctx.lineTo(cx - 14, cy);
    ctx.lineTo(cx - 14, cy + 10);
    ctx.moveTo(cx + 46, cy);
    ctx.lineTo(cx + 14, cy);
    ctx.lineTo(cx + 14, cy + 10);
    ctx.stroke();
    ctx.fillStyle = '#ffd24c';
    ctx.fillRect(cx - 3, cy - 3, 6, 6);

    // Airspeed vertical tape (left edge)
    const ias = Math.round(state.speed * MS_TO_KTS);
    ctx.fillStyle = 'rgba(5,12,20,0.78)';
    ctx.fillRect(18, 42, 68, 290);
    ctx.strokeStyle = '#4ad8ff';
    ctx.lineWidth = 2;
    ctx.strokeRect(18, 42, 68, 290);
    ctx.fillStyle = '#eef8ff';
    ctx.font = 'bold 24px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(String(ias), 52, 200);
    ctx.font = 'bold 12px monospace';
    ctx.fillStyle = '#4ad8ff';
    ctx.fillText('KTS', 52, 60);

    // Altitude vertical tape (right edge)
    const altFt = Math.round(state.y * M_TO_FT);
    ctx.fillStyle = 'rgba(5,12,20,0.78)';
    ctx.fillRect(326, 42, 72, 290);
    ctx.strokeStyle = '#46e8a6';
    ctx.strokeRect(326, 42, 72, 290);
    ctx.fillStyle = '#eef8ff';
    ctx.font = 'bold 21px monospace';
    ctx.fillText(String(altFt), 362, 200);
    ctx.font = 'bold 12px monospace';
    ctx.fillStyle = '#46e8a6';
    ctx.fillText('FT', 362, 60);

    // Heading badge top-center of PFD
    const hdg = Math.round(wrapDeg((state.heading * 180) / Math.PI));
    ctx.fillStyle = 'rgba(8,18,28,0.88)';
    ctx.fillRect(cx - 42, 24, 84, 28);
    ctx.strokeStyle = '#ffb84d';
    ctx.strokeRect(cx - 42, 24, 84, 28);
    ctx.fillStyle = '#ffb84d';
    ctx.font = 'bold 18px monospace';
    ctx.fillText(`${String(hdg).padStart(3, '0')}°`, cx, 44);

    // Stall banner inside PFD
    if (state.isStalling) {
      ctx.fillStyle = 'rgba(220,40,40,0.92)';
      ctx.fillRect(cx - 56, 72, 112, 28);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 16px monospace';
      ctx.fillText('STALL', cx, 92);
    }

    // VSI readout bottom-right of PFD
    const vsi = Math.round(state.vy * MPS_TO_FPM);
    ctx.fillStyle = 'rgba(8,18,28,0.88)';
    ctx.fillRect(18, 336, 380, 30);
    ctx.fillStyle = vsi < -650 ? '#ff6a5c' : '#8fd8ff';
    ctx.font = 'bold 15px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`VSI ${vsi >= 0 ? '+' : ''}${vsi} FPM`, 28, 356);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffd278';
    ctx.fillText(`G ${state.gLoad.toFixed(1)}`, 388, 356);
    ctx.restore();

    // --- CENTER: ENGINE & SYSTEMS MFD ---
    const drawGauge = (gx, gy, r, val01, label, valText, color) => {
      ctx.beginPath();
      ctx.arc(gx, gy, r, Math.PI * 0.75, Math.PI * 2.25);
      ctx.strokeStyle = '#1f3245';
      ctx.lineWidth = 10;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(gx, gy, r, Math.PI * 0.75, Math.PI * 0.75 + Math.PI * 1.5 * clamp(val01, 0, 1));
      ctx.strokeStyle = color;
      ctx.lineWidth = 10;
      ctx.stroke();

      ctx.fillStyle = '#eef8ff';
      ctx.font = 'bold 20px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(valText, gx, gy + 4);
      ctx.fillStyle = '#8db4cf';
      ctx.font = 'bold 12px monospace';
      ctx.fillText(label, gx, gy + 26);
    };

    const rpmPct = Math.round(28 + state.throttle * 72);
    drawGauge(500, 108, 52, rpmPct / 100, 'RPM', `${rpmPct}%`, '#ffb84d');
    drawGauge(648, 108, 52, state.fuel, 'FUEL', `${Math.round(state.fuel * 100)}%`, state.fuel < 0.2 ? '#ff5555' : '#43e5ff');
    drawGauge(500, 240, 52, state.hull, 'HULL', `${Math.round(state.hull * 100)}%`, state.hull < 0.4 ? '#ff5555' : '#42e8a0');
    const temp = 0.45 + state.throttle * 0.42;
    drawGauge(648, 240, 52, temp, 'EGT', `${Math.round(420 + temp * 380)}`, '#ff884d');

    // Gear & Flaps status annunciators
    ctx.textAlign = 'center';
    const gColor = state.gearDown ? '#42e8a0' : '#3a4b5c';
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = gColor;
      ctx.beginPath();
      ctx.arc(470 + i * 26, 336, 9, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#d8eaf8';
    ctx.font = 'bold 13px monospace';
    ctx.fillText(state.gearDown ? 'GEAR DN' : 'GEAR UP', 496, 361);

    ctx.fillStyle = state.flaps > 0 ? '#ffb84d' : '#8db4cf';
    ctx.font = 'bold 16px monospace';
    ctx.fillText(`FLAP ${state.flaps}`, 644, 344);
    ctx.fillStyle = '#48dcff';
    ctx.font = 'bold 12px monospace';
    ctx.fillText(`TRIM ${Math.round(state.throttle * 100)}% THR`, 644, 361);

    // --- RIGHT: NAV / MISSION STACK ---
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffb84d';
    ctx.font = 'bold 14px monospace';
    ctx.fillText('COM1 118.45  SUNCREST', 766, 76);
    ctx.fillStyle = '#42e8a0';
    ctx.fillText('NAV1 109.70  ILS RWY09', 766, 100);

    ctx.strokeStyle = '#22384f';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(762, 114);
    ctx.lineTo(996, 114);
    ctx.stroke();

    ctx.fillStyle = '#48dcff';
    ctx.font = 'bold 16px monospace';
    ctx.fillText(missionInfo.shortName, 766, 140);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 20px monospace';
    ctx.fillText(missionInfo.objectiveText, 766, 168);

    const wpDist = waypoint ? Math.round(Math.hypot(waypoint.x - state.x, waypoint.z - state.z)) : 0;
    ctx.fillStyle = '#ffb84d';
    ctx.font = 'bold 15px monospace';
    ctx.fillText(waypoint ? `WP DIST: ${wpDist} m` : 'WP: RWY 09', 766, 200);
    ctx.fillStyle = '#a6c6de';
    ctx.fillText(`SCORE: ${state.score}`, 766, 226);
    ctx.fillText(`COMBO: x${state.combo}`, 766, 250);

    // Annunciator tiles
    const ann = [
      { lbl: 'STALL', on: state.isStalling, col: '#ff4848' },
      { lbl: 'GEAR', on: !state.gearDown && state.y < 80, col: '#ffb84d' },
      { lbl: 'FUEL', on: state.fuel < 0.22, col: '#ff7d40' },
      { lbl: 'APPR', on: state.x < -120 && Math.abs(state.z) < 90, col: '#42e8a0' },
    ];
    ann.forEach((a, i) => {
      const ax = 766 + (i % 2) * 114;
      const ay = 274 + Math.floor(i / 2) * 40;
      ctx.fillStyle = a.on ? a.col : '#182534';
      ctx.fillRect(ax, ay, 104, 30);
      ctx.fillStyle = a.on ? '#08111a' : '#587188';
      ctx.font = 'bold 14px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(a.lbl, ax + 52, ay + 20);
    });

    tex.needsUpdate = true;
  }

  let frameAccum = 0;

  function update(state, missionInfo, waypoint, dt, active) {
    group.visible = active;
    if (!active) return;

    // Throttle lever sweeps smoothly back-to-forward
    throttlePivot.rotation.x = 0.45 - state.throttle * 0.95;

    // Redraw avionics canvas at ~30 Hz (or always on forced shot frame when dt === 0)
    frameAccum += dt;
    if (dt === 0 || frameAccum >= 0.032) {
      frameAccum = 0;
      drawPanel(state, missionInfo, waypoint);
    }
  }

  return { group, update };
}
