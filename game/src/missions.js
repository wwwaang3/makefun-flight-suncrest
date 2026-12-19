import * as THREE from '../vendor/three.module.min.js';
import { PALETTE, RUNWAY, clamp } from './config.js';
import { OUTPOSTS, SEA_ARCH, getTerrainHeight } from './terrainWorld.js';

export const MISSION_DEFS = [
  {
    id: 0,
    code: 'M1',
    name: 'Alpine Ring Run',
    shortName: 'M1 ALPINE RINGS',
    desc: '12 canyon & sea-arch rings',
    wind: { base: 2.6, gust: 1.2, dir: 5.4, shift: 0.25 },
    spawn: { x: -790, y: 108, z: 0, heading: Math.PI / 2, pitch: -0.04, roll: 0, speed: 58, throttle: 0.72, gearDown: true, flaps: 0 },
    targetType: 'rings',
  },
  {
    id: 1,
    code: 'M2',
    name: 'Storm Relay Drop',
    shortName: 'M2 STORM RELAY',
    desc: '3 island beacons in crosswind',
    wind: { base: 7.4, gust: 4.5, dir: 4.6, shift: 0.55 },
    spawn: { x: -560, y: 112, z: 120, heading: 2.15, pitch: -0.01, roll: 0.14, speed: 60, throttle: 0.76, gearDown: false, flaps: 0 },
    targetType: 'beacons',
  },
  {
    id: 2,
    code: 'M3',
    name: 'Approach & Touchdown',
    shortName: 'M3 RWY 09 APPR',
    desc: 'Instrumented RWY 09 landing',
    wind: { base: 4.2, gust: 1.8, dir: 3.6, shift: 0.18 },
    spawn: { x: -1380, y: 98, z: -12, heading: Math.PI / 2 + 0.015, pitch: -0.05, roll: 0, speed: 46, throttle: 0.42, gearDown: true, flaps: 1 },
    targetType: 'approach',
  },
];

function buildRingsForMission(missionId) {
  if (missionId === 0) {
    // Scenic course: Bay Approach -> Runway Flyover -> Fjord Canyon -> Sea Arch -> Caldera -> Home!
    const raw = [
      { x: -520, y: 66, z: 0, r: 21 },
      { x: -140, y: 54, z: 0, r: 21 },
      { x: 240, y: 66, z: -18, r: 21 },
      { x: 525, y: 72, z: -95, r: 22 },
      { x: SEA_ARCH.x, y: 48, z: SEA_ARCH.z, r: 25 },
      { x: 960, y: 92, z: -310, r: 23 },
      { x: 1090, y: 148, z: -480, r: 24 }, // over caldera lake
      { x: 890, y: 205, z: -690, r: 24 },
      { x: 520, y: 240, z: -760, r: 24 },
      { x: 90, y: 190, z: -590, r: 23 },
      { x: -290, y: 128, z: -320, r: 23 },
      { x: -490, y: 68, z: -110, r: 22 },
    ];
    return raw.map((p, idx) => {
      const next = raw[(idx + 1) % raw.length];
      const yaw = Math.atan2(next.x - p.x, -(next.z - p.z));
      const safeY = Math.max(p.y, getTerrainHeight(p.x, p.z) + 28);
      return { x: p.x, y: safeY, z: p.z, r: p.r, yaw, hit: false, kind: 'ring' };
    });
  }

  if (missionId === 1) {
    // 3 island outpost supply beacon fly-through columns + final RWY 09 return ring
    const raw = OUTPOSTS.map((op) => ({
      x: op.x,
      y: Math.max(46, getTerrainHeight(op.x, op.z) + 32),
      z: op.z,
      r: 28,
      kind: 'beacon',
      label: op.name,
    }));
    raw.push({ x: -380, y: 52, z: 0, r: 24, kind: 'ring', label: 'RWY 09 FINAL' });
    return raw.map((p, idx) => {
      const next = raw[Math.min(idx + 1, raw.length - 1)];
      const yaw = Math.atan2(next.x - p.x, -(next.z - p.z));
      return { ...p, yaw, hit: false };
    });
  }

  // Mission 2: Precision 3.6° glide-slope gates into Suncrest Strip 09!
  const xs = [-1120, -900, -690, -490, -310];
  return xs.map((x) => {
    const dist = RUNWAY.touchdownX09 - x;
    const slopeY = RUNWAY.y + 4 + Math.tan((RUNWAY.glideSlopeDeg * Math.PI) / 180) * dist;
    return { x, y: slopeY, z: 0, r: 21, yaw: Math.PI / 2, hit: false, kind: 'gate' };
  });
}

function createRingMesh(item) {
  const g = new THREE.Group();
  g.position.set(item.x, item.y, item.z);
  g.rotation.y = -item.yaw;

  const isBeacon = item.kind === 'beacon';
  const mainCol = isBeacon ? PALETTE.ringCyan : PALETTE.ringGold;
  const torusMat = new THREE.MeshStandardMaterial({
    color: mainCol,
    emissive: mainCol,
    emissiveIntensity: 0.72,
    roughness: 0.25,
    metalness: 0.4,
    transparent: true,
    opacity: 0.92,
  });
  const torus = new THREE.Mesh(new THREE.TorusGeometry(item.r, isBeacon ? 1.5 : 1.15, 12, 38), torusMat);
  g.add(torus);

  // Inner translucent holographic rim for crisp high-contrast visibility against bright sky/snow
  const innerMat = new THREE.MeshBasicMaterial({
    color: isBeacon ? 0x7ef2ff : 0xffe49e,
    transparent: true,
    opacity: 0.24,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const inner = new THREE.Mesh(new THREE.RingGeometry(item.r - 3.0, item.r - 0.6, 36), innerMat);
  g.add(inner);

  // 4 sleek glowing directional chevron fins around the ring
  const finMat = new THREE.MeshBasicMaterial({ color: 0xfff5d6 });
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const fin = new THREE.Mesh(new THREE.ConeGeometry(1.15, 3.2, 4), finMat);
    fin.position.set(Math.cos(a) * (item.r + 2.4), Math.sin(a) * (item.r + 2.4), 0);
    fin.rotation.z = a + Math.PI / 2;
    g.add(fin);
  }

  // Tall glowing sky column for island outpost beacons
  let column = null;
  if (isBeacon) {
    column = new THREE.Mesh(
      new THREE.CylinderGeometry(item.r * 0.42, item.r * 0.72, 260, 14, 1, true),
      new THREE.MeshBasicMaterial({
        color: PALETTE.ringCyan,
        transparent: true,
        opacity: 0.14,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    column.position.y = 40;
    g.add(column);
  }

  return { group: g, torus, torusMat, innerMat, column };
}

export function createMissionManager(scene) {
  const container = new THREE.Group();
  scene.add(container);

  // Animated supply drop parachutes for Mission 2
  const drops = [];
  const dropGroup = new THREE.Group();
  scene.add(dropGroup);

  let activeMission = MISSION_DEFS[0];
  let items = [];
  let meshes = [];
  let nextIdx = 0;
  let completedAll = false;

  function loadMission(missionId) {
    activeMission = MISSION_DEFS[missionId] ?? MISSION_DEFS[0];
    while (container.children.length > 0) container.remove(container.children[0]);
    while (dropGroup.children.length > 0) dropGroup.remove(dropGroup.children[0]);
    drops.length = 0;

    items = buildRingsForMission(activeMission.id);
    meshes = items.map((it) => {
      const m = createRingMesh(it);
      container.add(m.group);
      return m;
    });
    nextIdx = 0;
    completedAll = false;
    return activeMission;
  }

  function spawnParachute(x, y, z) {
    const pg = new THREE.Group();
    const chute = new THREE.Mesh(
      new THREE.SphereGeometry(5.8, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
      new THREE.MeshStandardMaterial({ color: 0xff6b3d, side: THREE.DoubleSide })
    );
    const crate = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 2.0, 2.6),
      new THREE.MeshStandardMaterial({ color: 0xf4f0e4 })
    );
    crate.position.y = -7.5;
    pg.add(chute, crate);
    pg.position.set(x, y - 4, z);
    dropGroup.add(pg);
    drops.push({ mesh: pg, groundY: getTerrainHeight(x, z) + 2 });
  }

  function update(state, elapsed, dt, events) {
    // Check ring/beacon pass-through
    if (!completedAll && nextIdx < items.length) {
      const target = items[nextIdx];
      const dist = Math.hypot(state.x - target.x, state.y - target.y, state.z - target.z);
      if (dist <= target.r + 5.5) {
        target.hit = true;
        const pts = (target.kind === 'beacon' ? 600 : target.kind === 'gate' ? 250 : 300) * state.combo;
        state.score += pts;
        state.combo = Math.min(5, state.combo + 1);
        state.comboTimer = 14.0;
        if (target.kind === 'beacon') {
          spawnParachute(target.x, target.y, target.z);
          events.ringPass(target.x, target.y, target.z, pts, `DROP +${pts}`);
        } else {
          events.ringPass(target.x, target.y, target.z, pts, `+${pts} RING`);
        }
        nextIdx++;
        if (nextIdx >= items.length) {
          completedAll = true;
          events.objectiveClear();
        }
      }
    }

    // Visual emphasis: active ring bright & pulsing, next ring medium, done emerald faded
    for (let i = 0; i < meshes.length; i++) {
      const m = meshes[i];
      const it = items[i];
      if (it.hit) {
        m.torusMat.color.setHex(PALETTE.ringDone);
        m.torusMat.emissive.setHex(PALETTE.ringDone);
        m.torusMat.opacity = 0.25;
        m.innerMat.opacity = 0.05;
        if (m.column) m.column.visible = false;
      } else if (i === nextIdx) {
        const pulse = 1 + Math.sin(elapsed * 4.5) * 0.055;
        m.group.scale.setScalar(pulse);
        m.torus.rotation.z = elapsed * 0.45;
        m.torusMat.emissiveIntensity = 0.95 + Math.sin(elapsed * 6.0) * 0.28;
        m.torusMat.opacity = 0.96;
        m.innerMat.opacity = 0.30;
      } else {
        m.group.scale.setScalar(1.0);
        m.torusMat.emissiveIntensity = 0.35;
        m.torusMat.opacity = i === nextIdx + 1 ? 0.65 : 0.32;
        m.innerMat.opacity = 0.12;
      }
    }

    // Animate descending supply parachutes
    for (const d of drops) {
      if (d.mesh.position.y > d.groundY) {
        d.mesh.position.y = Math.max(d.groundY, d.mesh.position.y - 8.5 * dt);
        d.mesh.rotation.z = Math.sin(elapsed * 2.1) * 0.14;
      }
    }
  }

  function getActiveWaypoint() {
    if (!completedAll && nextIdx < items.length) {
      const t = items[nextIdx];
      return { x: t.x, y: t.y, z: t.z, label: t.label ?? `RING ${nextIdx + 1}` };
    }
    return { x: RUNWAY.thresholdX09 + 40, y: RUNWAY.y + 4, z: 0, label: 'RWY 09' };
  }

  function getInfo() {
    const done = nextIdx;
    const total = items.length;
    const lbl = activeMission.targetType === 'beacons' ? 'DROPS' : activeMission.targetType === 'approach' ? 'GATES' : 'RINGS';
    return {
      code: activeMission.code,
      name: activeMission.name,
      shortName: activeMission.shortName,
      done,
      total,
      completedAll,
      objectiveText: completedAll ? 'LAND ON RWY 09' : `${lbl} ${done} / ${total}`,
    };
  }

  function setRingProgressForShot(hitCount) {
    for (let i = 0; i < items.length; i++) items[i].hit = i < hitCount;
    nextIdx = clamp(hitCount, 0, items.length);
    completedAll = nextIdx >= items.length;
  }

  return {
    loadMission,
    update,
    getActiveWaypoint,
    getInfo,
    getItems: () => items,
    getActiveMission: () => activeMission,
    setRingProgressForShot,
  };
}
