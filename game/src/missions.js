import * as THREE from '../vendor/three.module.min.js';
import { PALETTE, RUNWAY, clamp } from './config.js';
import { OUTPOSTS, SEA_ARCH, getTerrainHeight } from './terrainWorld.js';
import { createGlowSpriteTex } from './textures.js';

export const MISSION_DEFS = [
 {
  id: 0, code: 'M1', name: 'Alpine Ring Run', shortName: 'M1 ALPINE RINGS',
  desc: '12 fjord & sea-arch precision gates',
  wind: { base: 2.6, gust: 1.2, dir: 5.4, shift: 0.25 },
  spawn: { x: -790, y: 102, z: 0, heading: Math.PI / 2, pitch: -0.04, roll: 0, speed: 58, throttle: 0.72, gearDown: true, flaps: 0 },
  targetType: 'rings',
 },
 {
  id: 1, code: 'M2', name: 'Storm Relay Drop', shortName: 'M2 STORM RELAY',
  desc: '3 lighthouse drops in gale & rain',
  wind: { base: 8.6, gust: 5.2, dir: 4.5, shift: 0.6 },
  spawn: { x: -460, y: 104, z: 240, heading: 2.38, pitch: -0.02, roll: 0.16, speed: 62, throttle: 0.78, gearDown: false, flaps: 0 },
  targetType: 'beacons',
 },
 {
  id: 2, code: 'M3', name: 'ILS Approach & Touchdown', shortName: 'M3 ILS RWY 09',
  desc: 'Instrumented RWY 09 glide-slope landing',
  wind: { base: 4.2, gust: 1.8, dir: 3.6, shift: 0.18 },
  spawn: { x: -1380, y: 98, z: -12, heading: Math.PI / 2 + 0.015, pitch: -0.05, roll: 0, speed: 46, throttle: 0.42, gearDown: true, flaps: 1 },
  targetType: 'approach',
 },
];

function buildRingsForMission(missionId) {
 if (missionId === 0) {
  const raw = [
   { x: -455, y: 55, z: 0, r: 16.5 },
   { x: -110, y: 52, z: 0, r: 17 },
   { x: 250, y: 64, z: -18, r: 18 },
   { x: 525, y: 72, z: -95, r: 19 },
   { x: SEA_ARCH.x, y: 48, z: SEA_ARCH.z, r: 22 },
   { x: 960, y: 92, z: -310, r: 21 },
   { x: 1090, y: 148, z: -480, r: 22 },
   { x: 890, y: 205, z: -690, r: 22 },
   { x: 520, y: 240, z: -760, r: 22 },
   { x: 90, y: 190, z: -590, r: 21 },
   { x: -290, y: 128, z: -320, r: 21 },
   { x: -490, y: 96, z: -195, r: 18 },
  ];
  return raw.map((p, idx) => {
   const next = raw[(idx + 1) % raw.length];
   return { ...p, yaw: Math.atan2(next.x - p.x, -(next.z - p.z)), y: Math.max(p.y, getTerrainHeight(p.x, p.z) + 28), hit: false, kind: 'ring' };
  });
 }
 if (missionId === 1) {
  const raw = OUTPOSTS.map((op) => ({
   x: op.x, y: Math.max(54, getTerrainHeight(op.x, op.z) + 34), z: op.z, r: 22, kind: 'beacon', label: op.name,
  }));
  raw.push({ x: -380, y: 52, z: 0, r: 20, kind: 'ring', label: 'RWY 09 FINAL' });
  return raw.map((p, idx) => {
   const next = raw[Math.min(idx + 1, raw.length - 1)];
   return { ...p, yaw: Math.atan2(next.x - p.x, -(next.z - p.z)), hit: false };
  });
 }
 return [-1120, -900, -690, -490, -310].map((x) => ({
  x, y: RUNWAY.y + 4 + Math.tan((RUNWAY.glideSlopeDeg * Math.PI) / 180) * (RUNWAY.touchdownX09 - x),
  z: 0, r: 16.5, yaw: Math.PI / 2, hit: false, kind: 'gate',
 }));
}

function createGateMesh(item) {
 const g = new THREE.Group();
 g.position.set(item.x, item.y, item.z);
 g.rotation.y = -item.yaw;
 const isBeacon = item.kind === 'beacon';
 const mainCol = isBeacon ? PALETTE.ringCyan : PALETTE.ringGold;
 const torusMat = new THREE.MeshBasicMaterial({ color: mainCol, transparent: true, opacity: 0.92 });
 // Sleek precision thin aviation ring — never blocks runway or landmarks!
 const torus = new THREE.Mesh(new THREE.TorusGeometry(item.r, isBeacon ? 0.62 : 0.48, 10, 44), torusMat);
 g.add(torus);
 const innerMat = new THREE.MeshBasicMaterial({ color: isBeacon ? 0x9cf7ff : 0xffe49e, transparent: true, opacity: 0.35, depthWrite: false });
 const outer = new THREE.Mesh(new THREE.TorusGeometry(item.r + 1.4, 0.14, 6, 44), innerMat);
 g.add(outer);

 // Crisp subtle directional corner ticks (instead of huge white triangles)
 const tickMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
 for (let i = 0; i < 4; i++) {
  const a = (i * Math.PI) / 2;
  const tick = new THREE.Mesh(new THREE.BoxGeometry(0.42, 3.0, 0.42), tickMat);
  tick.position.set(Math.cos(a) * (item.r + 2.2), Math.sin(a) * (item.r + 2.2), 0);
  tick.rotation.z = a + Math.PI / 2;
  g.add(tick);
 }
 let column = null;
 if (isBeacon) {
  column = new THREE.Mesh(
   new THREE.CylinderGeometry(item.r * 0.14, item.r * 0.42, 160, 14, 1, true),
   new THREE.MeshBasicMaterial({ color: 0x3ef0b4, transparent: true, opacity: 0.08, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  column.position.y = 32;
  g.add(column);
 }
 return { group: g, torus, torusMat, innerMat, column };
}

export function createMissionManager(scene) {
 const container = new THREE.Group(); scene.add(container);
 const dropGroup = new THREE.Group(); scene.add(dropGroup);
 const flareTex = createGlowSpriteTex('72,255,168');
 const amberTex = createGlowSpriteTex('255,190,82');

 const drops = [];
 let activeMission = MISSION_DEFS[0], items = [], meshes = [], nextIdx = 0, completedAll = false;

 function loadMission(missionId) {
  activeMission = MISSION_DEFS[missionId] ?? MISSION_DEFS[0];
  while (container.children.length) container.remove(container.children[0]);
  while (dropGroup.children.length) dropGroup.remove(dropGroup.children[0]);
  drops.length = 0;
  items = buildRingsForMission(activeMission.id);
  meshes = items.map((it) => { const m = createGateMesh(it); container.add(m.group); return m; });
  nextIdx = 0; completedAll = false;
  return activeMission;
 }

 function spawnParachute(x, y, z) {
  const pg = new THREE.Group();
  const chute = new THREE.Mesh(
   new THREE.SphereGeometry(5.6, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
   new THREE.MeshStandardMaterial({ color: 0xf05d3b, emissive: 0x6b1d0c, emissiveIntensity: 0.35, side: THREE.DoubleSide })
  );
  // Suspension cords
  const cordMat = new THREE.LineBasicMaterial({ color: 0xd8d8d8, transparent: true, opacity: 0.65 });
  const cPts = new Float32Array([-4.5, 0, 0, -1, -7.4, 0, 4.5, 0, 0, 1, -7.4, 0, 0, 0, -4.5, 0, -7.4, -1, 0, 0, 4.5, 0, -7.4, 1]);
  const cords = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(cPts, 3)), cordMat);
  const crate = new THREE.Mesh(new THREE.BoxGeometry(2.8, 2.2, 2.8), new THREE.MeshStandardMaterial({ color: 0xe6e0d4, roughness: 0.65 }));
  crate.position.y = -8.4;
  const flare = new THREE.Sprite(new THREE.SpriteMaterial({ map: flareTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  flare.position.y = -9.8; flare.scale.set(16, 16, 1);
  const topGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: amberTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.65 }));
  topGlow.position.y = 1.6; topGlow.scale.set(14, 14, 1);
  pg.add(chute, cords, crate, flare, topGlow);
  pg.position.set(x, y, z);
  dropGroup.add(pg);
  drops.push({ mesh: pg, groundY: getTerrainHeight(x, z) + 9 });
 }

 function update(state, elapsed, dt, events) {
  if (!completedAll && nextIdx < items.length) {
   const t = items[nextIdx];
   if (Math.hypot(state.x - t.x, state.y - t.y, state.z - t.z) <= t.r + 6.5) {
    t.hit = true;
    const pts = (t.kind === 'beacon' ? 600 : t.kind === 'gate' ? 250 : 300) * state.combo;
    state.score += pts; state.combo = Math.min(5, state.combo + 1); state.comboTimer = 14;
    if (t.kind === 'beacon') { spawnParachute(t.x, t.y, t.z); events.ringPass(t.x, t.y, t.z, pts, `RELAY DROP +${pts}`); }
    else events.ringPass(t.x, t.y, t.z, pts, `+${pts} GATE`);
    nextIdx++;
    if (nextIdx >= items.length) { completedAll = true; events.objectiveClear(); }
   }
  }
  for (let i = 0; i < meshes.length; i++) {
   const m = meshes[i], it = items[i];
   if (it.hit) {
    m.torusMat.color.setHex(PALETTE.ringDone); m.torusMat.opacity = 0.20; m.innerMat.opacity = 0.05;
    if (m.column) m.column.visible = false;
   } else if (i === nextIdx) {
    m.group.scale.setScalar(1 + Math.sin(elapsed * 4.5) * 0.04);
    m.torus.rotation.z = elapsed * 0.45;
    m.torusMat.opacity = 0.96; m.innerMat.opacity = 0.42;
   } else {
    m.group.scale.setScalar(1);
    m.torusMat.opacity = i === nextIdx + 1 ? 0.56 : 0.22;
    m.innerMat.opacity = 0.12;
   }
  }
  for (const d of drops) {
   if (d.mesh.position.y > d.groundY) {
    d.mesh.position.y = Math.max(d.groundY, d.mesh.position.y - 8.5 * dt);
    d.mesh.rotation.z = Math.sin(elapsed * 2.1) * 0.14;
   }
  }
 }

 return {
  loadMission, update, spawnParachute,
  getActiveWaypoint: () => (!completedAll && nextIdx < items.length ? { x: items[nextIdx].x, y: items[nextIdx].y, z: items[nextIdx].z, label: items[nextIdx].label ?? `GATE ${nextIdx + 1}` } : { x: RUNWAY.thresholdX09 + 40, y: RUNWAY.y + 4, z: 0, label: 'RWY 09' }),
  getInfo: () => {
   const lbl = activeMission.targetType === 'beacons' ? 'DROPS' : activeMission.targetType === 'approach' ? 'GATES' : 'GATES';
   return { code: activeMission.code, name: activeMission.name, shortName: activeMission.shortName, done: nextIdx, total: items.length, completedAll, objectiveText: completedAll ? 'LAND ON RWY 09' : `${lbl} ${nextIdx} / ${items.length}` };
  },
  getItems: () => items,
  getActiveMission: () => activeMission,
  setRingProgressForShot: (n) => { items.forEach((it, i) => { it.hit = i < n; }); nextIdx = clamp(n, 0, items.length); completedAll = nextIdx >= items.length; },
 };
}
