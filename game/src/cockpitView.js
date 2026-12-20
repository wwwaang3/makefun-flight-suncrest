import * as THREE from '../vendor/three.module.min.js';
import { MS_TO_KTS, M_TO_FT, MPS_TO_FPM, RUNWAY, clamp, wrapDeg } from './config.js';
import { createLeatherTex } from './textures.js';
/**
 * Sculpted 3D cockpit enclosure: stitched-leather glareshield, recessed 3D gauge bezels,
 * toggle switches, rotary knobs, overhead compass pod, offset 3-lever quadrant (zero overlap!),
 * and razor-sharp live CanvasTexture PFD / MFD / Nav stack with magenta ILS diamonds.
 */
export function createCockpitView(aircraftRoot) {
 const group = new THREE.Group();
 group.visible = false;
 const panelW = 1024, panelH = 384;
 const canvas = document.createElement('canvas');
 canvas.width = panelW; canvas.height = panelH;
 const ctx = canvas.getContext('2d');
 const tex = new THREE.CanvasTexture(canvas);
 tex.colorSpace = THREE.SRGBColorSpace; tex.minFilter = THREE.LinearFilter;
 const leatherMat = new THREE.MeshStandardMaterial({ map: createLeatherTex(), color: 0x62554a, roughness: 0.78, metalness: 0.1 });
 const metalMat = new THREE.MeshStandardMaterial({ color: 0x354252, roughness: 0.44, metalness: 0.62 });
 const bezelMat = new THREE.MeshStandardMaterial({ color: 0x6b7c90, roughness: 0.28, metalness: 0.85 });
 const brassMat = new THREE.MeshStandardMaterial({ color: 0xd9a85a, roughness: 0.32, metalness: 0.78 });
 const guardMat = new THREE.MeshStandardMaterial({ color: 0xd93828, roughness: 0.35, metalness: 0.35 });
 const cabLight = new THREE.PointLight(0xffb562, 2.8, 3.8, 1.4);
 cabLight.position.set(0, 0.78, -1.52); group.add(cabLight);
 const shield = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.055, 0.28), leatherMat);
 shield.position.set(0, 0.578, -1.98); shield.rotation.x = 0.03; group.add(shield);
 const lip = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 1.66, 12), leatherMat);
 lip.rotation.z = Math.PI / 2; lip.position.set(0, 0.58, -1.85); group.add(lip);
 const dashGlow = new THREE.Mesh(new THREE.PlaneGeometry(1.42, 0.016), new THREE.MeshBasicMaterial({ color: 0xffc06e, transparent: true, opacity: 0.78 }));
 dashGlow.position.set(0, 0.552, -1.86); group.add(dashGlow);
 const board = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.52, 0.12), metalMat);
 board.position.set(0, 0.31, -1.99); board.rotation.x = -0.09; group.add(board);
 const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.36, 0.34), new THREE.MeshBasicMaterial({ map: tex }));
 screen.position.set(0, 0.392, -1.922); screen.rotation.x = -0.09; group.add(screen);
 const gaugeRingGeo = new THREE.TorusGeometry(0.064, 0.008, 8, 22);
 [[-0.014, 0.464], [0.184, 0.464], [-0.014, 0.348], [0.184, 0.348]].forEach(([gx, gy]) => {
  const r = new THREE.Mesh(gaugeRingGeo, bezelMat);
  r.position.set(gx, gy, -1.916); r.rotation.x = -0.09; group.add(r);
 });
 const deck = new THREE.Mesh(new THREE.BoxGeometry(1.54, 0.065, 0.14), metalMat);
 deck.position.set(0, 0.205, -1.90); deck.rotation.x = -0.18; group.add(deck);
 const mGuard = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.048, 0.036), guardMat);
 mGuard.position.set(-0.62, 0.214, -1.835); mGuard.rotation.x = -0.35; group.add(mGuard);
 const swGeo = new THREE.CylinderGeometry(0.0055, 0.0065, 0.038, 6);
 for (let i = 0; i < 6; i++) {
  const sx = -0.51 + i * 0.062;
  const sw = new THREE.Mesh(swGeo, bezelMat); sw.position.set(sx, 0.214, -1.825); sw.rotation.x = 0.62; group.add(sw);
  const nut = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.009, 6), brassMat);
  nut.rotation.x = Math.PI / 2; nut.position.set(sx, 0.208, -1.838); group.add(nut);
  const led = new THREE.Mesh(new THREE.CircleGeometry(0.0075, 8), new THREE.MeshBasicMaterial({ color: i < 4 ? 0x42f59e : 0xffb84d }));
  led.position.set(sx, 0.232, -1.832); group.add(led);
 }
 for (const kx of [0.22, 0.31]) {
  const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.019, 0.028, 12), bezelMat);
  knob.rotation.x = Math.PI / 2 - 0.18; knob.position.set(kx, 0.21, -1.828); group.add(knob);
 }
 const quadBase = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.18), metalMat);
 quadBase.position.set(0.49, 0.155, -1.80); group.add(quadBase);
 const leverCols = [0x1c2026, 0x2c6db5, 0xc93b2d], pivots = [];
 leverCols.forEach((col, i) => {
  const pv = new THREE.Group(); pv.position.set(0.42 + i * 0.068, 0.172, -1.80);
  const rod = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.072, 0.01), bezelMat); rod.position.y = 0.036;
  const kn = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.048, 10), new THREE.MeshStandardMaterial({ color: col, roughness: 0.3 }));
  kn.rotation.z = Math.PI / 2; kn.position.y = 0.072;
  pv.add(rod, kn); group.add(pv); pivots.push(pv);
 });
 const sheenMat = new THREE.MeshBasicMaterial({ color: 0xaad8ff, transparent: true, opacity: 0.06, depthWrite: false, side: THREE.DoubleSide });
 const sheen = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.22), sheenMat);
 sheen.position.set(-0.62, 0.94, -1.56); sheen.rotation.z = -0.58; group.add(sheen);
 for (const s of [-1, 1]) {
  const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.86, 0.06), metalMat);
  pillar.position.set(s * 0.80, 0.96, -1.64); pillar.rotation.z = s * 0.20; pillar.rotation.x = -0.32; group.add(pillar);
  const sill = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.10, 1.38), leatherMat);
  sill.position.set(s * 0.84, 0.46, -1.26); group.add(sill);
  for (let r = 0; r < 5; r++) {
   const rv = new THREE.Mesh(new THREE.SphereGeometry(0.009, 6, 6), bezelMat);
   rv.position.set(s * 0.78, 0.70 + r * 0.11, -1.56 - r * 0.02); group.add(rv);
  }
 }
 const topArch = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.044, 0.06), metalMat);
 topArch.position.set(0, 1.27, -1.38); group.add(topArch);
 const compPod = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.054, 0.072, 12), metalMat);
 compPod.position.set(0.0, 1.20, -1.44); group.add(compPod);
 const compDial = new THREE.Mesh(new THREE.PlaneGeometry(0.068, 0.03), new THREE.MeshBasicMaterial({ color: 0xffc878 }));
 compDial.position.set(0, 1.196, -1.386); group.add(compDial);
 aircraftRoot.add(group);
 function drawPanel(state, missionInfo, waypoint) {
  ctx.fillStyle = '#09111a'; ctx.fillRect(0, 0, panelW, panelH);
  ctx.strokeStyle = '#243c54'; ctx.lineWidth = 4;
  ctx.strokeRect(10, 10, 396, 364); ctx.strokeRect(418, 10, 316, 364); ctx.strokeRect(746, 10, 268, 364);
  ctx.save(); ctx.beginPath(); ctx.rect(18, 18, 380, 348); ctx.clip();
  const cx = 208, cy = 192;
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(state.roll);
  const pitchPx = clamp(state.pitch * (180 / Math.PI) * 5.2, -160, 160);
  const skyG = ctx.createLinearGradient(0, -320 + pitchPx, 0, pitchPx);
  skyG.addColorStop(0, '#104e8e'); skyG.addColorStop(1, '#3190d8');
  ctx.fillStyle = skyG; ctx.fillRect(-300, -320 + pitchPx, 600, 320);
  const grdG = ctx.createLinearGradient(0, pitchPx, 0, 320 + pitchPx);
  grdG.addColorStop(0, '#965e2a'); grdG.addColorStop(1, '#4d2e14');
  ctx.fillStyle = grdG; ctx.fillRect(-300, pitchPx, 600, 320);
  ctx.strokeStyle = '#f8fbff'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-220, pitchPx); ctx.lineTo(220, pitchPx); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.88)'; ctx.lineWidth = 2; ctx.font = 'bold 12px monospace'; ctx.fillStyle = '#fff';
  for (let deg = -20; deg <= 20; deg += 5) {
   if (deg === 0) continue;
   const py = pitchPx - deg * 5.2, hw = deg % 10 === 0 ? 34 : 18;
   ctx.beginPath(); ctx.moveTo(-hw, py); ctx.lineTo(hw, py); ctx.stroke();
   if (deg % 10 === 0) ctx.fillText(String(Math.abs(deg)), hw + 6, py + 4);
  }
  ctx.restore();
  const locErr = clamp(state.z / 90, -1, 1);
  const gsDist = Math.max(40, RUNWAY.touchdownX09 - state.x);
  const gsIdealY = RUNWAY.y + 4 + Math.tan((RUNWAY.glideSlopeDeg * Math.PI) / 180) * gsDist;
  const gsErr = clamp((state.y - gsIdealY) / 28, -1, 1);
  const drawDiamond = (x, y) => {
   ctx.fillStyle = '#ff6ef0'; ctx.beginPath();
   ctx.moveTo(x, y - 8); ctx.lineTo(x + 8, y); ctx.lineTo(x, y + 8); ctx.lineTo(x - 8, y); ctx.closePath(); ctx.fill();
  };
  ctx.strokeStyle = 'rgba(255,110,240,0.45)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(cx - 72, 326); ctx.lineTo(cx + 72, 326); ctx.moveTo(314, cy - 72); ctx.lineTo(314, cy + 72); ctx.stroke();
  drawDiamond(cx - locErr * 64, 326);
  drawDiamond(314, cy + gsErr * 64);
  ctx.strokeStyle = '#ffd24c'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(cx - 46, cy); ctx.lineTo(cx - 14, cy); ctx.lineTo(cx - 14, cy + 10);
  ctx.moveTo(cx + 46, cy); ctx.lineTo(cx + 14, cy); ctx.lineTo(cx + 14, cy + 10); ctx.stroke();
  ctx.fillStyle = '#ffd24c'; ctx.fillRect(cx - 3, cy - 3, 6, 6);
  const ias = Math.round(state.speed * MS_TO_KTS), altFt = Math.round(state.y * M_TO_FT);
  ctx.fillStyle = 'rgba(5,12,20,0.82)'; ctx.fillRect(18, 42, 68, 288); ctx.fillRect(326, 42, 72, 288);
  ctx.strokeStyle = '#4ad8ff'; ctx.lineWidth = 2; ctx.strokeRect(18, 42, 68, 288);
  ctx.strokeStyle = '#46e8a6'; ctx.strokeRect(326, 42, 72, 288);
  ctx.textAlign = 'center'; ctx.fillStyle = '#eef8ff'; ctx.font = 'bold 24px monospace';
  ctx.fillText(String(ias), 52, 200); ctx.font = 'bold 21px monospace'; ctx.fillText(String(altFt), 362, 200);
  ctx.font = 'bold 12px monospace'; ctx.fillStyle = '#4ad8ff'; ctx.fillText('KTS', 52, 60);
  ctx.fillStyle = '#46e8a6'; ctx.fillText('FT', 362, 60);
  const hdg = Math.round(wrapDeg((state.heading * 180) / Math.PI));
  ctx.fillStyle = 'rgba(8,18,28,0.92)'; ctx.fillRect(cx - 42, 34, 84, 28);
  ctx.strokeStyle = '#ffb84d'; ctx.strokeRect(cx - 42, 34, 84, 28);
  ctx.fillStyle = '#ffb84d'; ctx.font = 'bold 18px monospace'; ctx.fillText(`${String(hdg).padStart(3, '0')}°`, cx, 54);
  if (state.isStalling) {
   ctx.fillStyle = 'rgba(220,40,40,0.94)'; ctx.fillRect(cx - 56, 72, 112, 28);
   ctx.fillStyle = '#fff'; ctx.font = 'bold 16px monospace'; ctx.fillText('STALL', cx, 92);
  }
  const vsi = Math.round(state.vy * MPS_TO_FPM);
  ctx.fillStyle = 'rgba(8,18,28,0.90)'; ctx.fillRect(18, 336, 380, 30);
  ctx.font = 'bold 15px monospace'; ctx.textAlign = 'left'; ctx.fillStyle = vsi < -650 ? '#ff6a5c' : '#8fd8ff';
  ctx.fillText(`VSI ${vsi >= 0 ? '+' : ''}${vsi} FPM`, 28, 356);
  ctx.textAlign = 'right'; ctx.fillStyle = '#ff6ef0'; ctx.fillText(`ILS G/S`, 320, 356);
  ctx.fillStyle = '#ffd278'; ctx.fillText(`G ${state.gLoad.toFixed(1)}`, 388, 356);
  ctx.restore();
  const drawGauge = (gx, gy, r, val01, label, valText, color) => {
   ctx.beginPath(); ctx.arc(gx, gy, r, Math.PI * 0.75, Math.PI * 2.25);
   ctx.strokeStyle = '#1f3245'; ctx.lineWidth = 10; ctx.stroke();
   const ang = Math.PI * 0.75 + Math.PI * 1.5 * clamp(val01, 0, 1);
   ctx.beginPath(); ctx.arc(gx, gy, r, Math.PI * 0.75, ang);
   ctx.strokeStyle = color; ctx.lineWidth = 10; ctx.stroke();
   ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5;
   ctx.beginPath(); ctx.moveTo(gx + Math.cos(ang) * (r - 18), gy + Math.sin(ang) * (r - 18));
   ctx.lineTo(gx + Math.cos(ang) * (r + 4), gy + Math.sin(ang) * (r + 4)); ctx.stroke();
   ctx.fillStyle = '#eef8ff'; ctx.font = 'bold 19px monospace'; ctx.textAlign = 'center'; ctx.fillText(valText, gx, gy + 4);
   ctx.fillStyle = '#8db4cf'; ctx.font = 'bold 12px monospace'; ctx.fillText(label, gx, gy + 26);
  };
  const rpmPct = Math.round(28 + state.throttle * 72), temp = 0.45 + state.throttle * 0.42;
  drawGauge(500, 108, 52, rpmPct / 100, 'RPM', `${rpmPct}%`, '#ffb84d');
  drawGauge(648, 108, 52, state.fuel, 'FUEL', `${Math.round(state.fuel * 100)}%`, state.fuel < 0.2 ? '#ff5555' : '#43e5ff');
  drawGauge(500, 240, 52, state.hull, 'HULL', `${Math.round(state.hull * 100)}%`, state.hull < 0.4 ? '#ff5555' : '#42e8a0');
  drawGauge(648, 240, 52, temp, 'EGT', `${Math.round(420 + temp * 380)}`, '#ff884d');
  ctx.textAlign = 'center';
  for (let i = 0; i < 3; i++) {
   ctx.fillStyle = state.gearDown ? '#42e8a0' : '#3a4b5c';
   ctx.beginPath(); ctx.arc(470 + i * 26, 336, 9, 0, 6.28); ctx.fill();
  }
  ctx.fillStyle = '#d8eaf8'; ctx.font = 'bold 13px monospace'; ctx.fillText(state.gearDown ? 'GEAR DN' : 'GEAR UP', 496, 361);
  ctx.fillStyle = state.flaps > 0 ? '#ffb84d' : '#8db4cf'; ctx.font = 'bold 16px monospace'; ctx.fillText(`FLAP ${state.flaps}`, 644, 344);
  ctx.fillStyle = '#48dcff'; ctx.font = 'bold 12px monospace'; ctx.fillText(`TRIM ${Math.round(state.throttle * 100)}% THR`, 644, 361);
  ctx.textAlign = 'left'; ctx.fillStyle = '#ffb84d'; ctx.font = 'bold 14px monospace';
  ctx.fillText('COM1 118.45  SUNCREST', 766, 72);
  ctx.fillStyle = '#42e8a0'; ctx.fillText('NAV1 109.70  ILS RWY09', 766, 96);
  ctx.strokeStyle = '#22384f'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(762, 110); ctx.lineTo(996, 110); ctx.stroke();
  ctx.fillStyle = '#48dcff'; ctx.font = 'bold 16px monospace'; ctx.fillText(missionInfo.shortName, 766, 136);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 20px monospace'; ctx.fillText(missionInfo.objectiveText, 766, 164);
  const wpDist = waypoint ? Math.round(Math.hypot(waypoint.x - state.x, waypoint.z - state.z)) : 0;
  ctx.fillStyle = '#ffb84d'; ctx.font = 'bold 15px monospace'; ctx.fillText(waypoint ? `WP DIST: ${wpDist} m` : 'WP: RWY 09', 766, 196);
  ctx.fillStyle = '#a6c6de'; ctx.font = 'bold 13px monospace';
  ctx.fillText(`SCORE ${state.score} · x${state.combo}`, 766, 224);
  ctx.fillStyle = '#48dcff'; ctx.fillText(missionInfo.fleetLine || 'KESTREL-9 · AUX+TURBO', 766, 246);
  ctx.fillStyle = '#ffb84d'; ctx.fillText(`DIVERT: ${missionInfo.divert || 'OUTPOST A'}`, 766, 266);
  const ann = [
   { lbl: 'STALL', on: state.isStalling, col: '#ff4848' },
   { lbl: 'GEAR', on: !state.gearDown && state.y < 80, col: '#ffb84d' },
   { lbl: 'FUEL', on: state.fuel < 0.22, col: '#ff7d40' },
   { lbl: 'APPR', on: state.x < -120 && Math.abs(state.z) < 90, col: '#42e8a0' },
  ];
  ann.forEach((a, i) => {
   const ax = 766 + (i % 2) * 114, ay = 280 + Math.floor(i / 2) * 38;
   ctx.fillStyle = a.on ? a.col : '#182534'; ctx.fillRect(ax, ay, 104, 30);
   ctx.fillStyle = a.on ? '#08111a' : '#587188'; ctx.font = 'bold 14px monospace'; ctx.textAlign = 'center';
   ctx.fillText(a.lbl, ax + 52, ay + 20);
  });
  tex.needsUpdate = true;
 }
 let frameAccum = 0;
 function update(state, missionInfo, waypoint, dt, active) {
  group.visible = active;
  if (!active) return;
  pivots[0].rotation.x = 0.45 - state.throttle * 0.92;
  pivots[1].rotation.x = 0.28 - state.throttle * 0.35;
  pivots[2].rotation.x = -0.25;
  frameAccum += dt;
  if (dt === 0 || frameAccum >= 0.032) { frameAccum = 0; drawPanel(state, missionInfo, waypoint); }
 }
 return { group, update };
}
