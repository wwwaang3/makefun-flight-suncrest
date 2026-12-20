import * as THREE from '../vendor/three.module.min.js';
import { PALETTE, RUNWAY, clamp } from './config.js';
import { OUTPOSTS, SEA_ARCH, getTerrainHeight } from './terrainWorld.js';
import { createGlowSpriteTex } from './textures.js';
export const AIRSTRIPS=[
{ id: 'suncrest', name: 'Suncrest Main (RWY 09/27)', short: 'RWY 09', x: 0, z: 0, y: RUNWAY.y, minX: -320, maxX: 320, halfW: 19 },
{ id: 'alpha',name: 'Outpost Alpha Beacon Strip',short: 'OUTPOST A',x: OUTPOSTS[0].x,z: OUTPOSTS[0].z,y: 21,minX: OUTPOSTS[0].x-75,maxX: OUTPOSTS[0].x+75,halfW: 22},
{ id: 'glacier',name: 'Glacier Ridge Short-Field',short: 'GLACIER',x: 520,z: -760,y: 212,minX: 430,maxX: 610,halfW: 20},
];
export const SORTIE_CAMPAIGN=[
{ id: 0,code: 'S1/8',name: 'Alpine Ring Run',shortName: 'S1 ALPINE RINGS',desc: '12 fjord & sea-arch gates',weather: 'clear',creditReward: 550,fuelStart: 1.0,divert: 'OUTPOST A',spawn:{x: -790,y: 102,z: 0,heading: Math.PI / 2,pitch: -0.04,roll: 0,speed: 58,throttle: 0.72,gearDown: true,flaps: 0},targetType: 'rings'},
{ id: 1, code: 'S2/8', name: 'Canyon Ridge Thermals', shortName: 'S2 THERMALS', desc: 'Ride canyon updrafts over caldera', weather: 'thermal', creditReward: 650, fuelStart: 0.72, divert: 'GLACIER', spawn: { x: 180, y: 112, z: -120, heading: 1.02, pitch: 0.02, roll: 0.1, speed: 54, throttle: 0.62, gearDown: false, flaps: 0 }, targetType: 'rings' },
{ id: 2, code: 'S3/8', name: 'Outpost Mail Drop', shortName: 'S3 MAIL DROP', desc: 'Supply drop across 3 islands', weather: 'front', creditReward: 750, fuelStart: 0.88, divert: 'OUTPOST A', spawn: { x: -410, y: 84, z: 180, heading: 2.48, pitch: -0.02, roll: 0.08, speed: 56, throttle: 0.70, gearDown: false, flaps: 0 }, targetType: 'beacons' },
{ id: 3, code: 'S4/8', name: 'Storm Relay Drop', shortName: 'S4 STORM RELAY', desc: '3 lighthouse drops in 21kt squall', weather: 'squall', creditReward: 950, fuelStart: 0.86, divert: 'OUTPOST A', spawn: { x: -460, y: 104, z: 240, heading: 2.38, pitch: -0.02, roll: 0.16, speed: 62, throttle: 0.78, gearDown: false, flaps: 0 }, targetType: 'beacons' },
{ id: 4, code: 'S5/8', name: 'Squall Search Beacon', shortName: 'S5 SAR BEACON', desc: 'Locate sea-arch & headland flares', weather: 'squall', creditReward: 980, fuelStart: 0.78, divert: 'RWY 09', spawn: { x: 340, y: 92, z: 160, heading: 0.58, pitch: 0.0, roll: -0.14, speed: 60, throttle: 0.76, gearDown: false, flaps: 0 }, targetType: 'beacons' },
{ id: 5, code: 'S6/8', name: 'Glacier Short-Field Supply', shortName: 'S6 GLACIER', desc: 'High-altitude ridge strip run', weather: 'glacier', creditReward: 1100, fuelStart: 0.84, divert: 'RWY 09', spawn: { x: 160, y: 246, z: -690, heading: 1.72, pitch: -0.03, roll: 0.04, speed: 50, throttle: 0.64, gearDown: true, flaps: 1 }, targetType: 'rings' },
{ id: 6, code: 'S7/8', name: 'Bingo-Fuel Emergency Divert', shortName: 'S7 BINGO FUEL', desc: 'Glide home on 24% reserve fuel', weather: 'front', creditReward: 1200, fuelStart: 0.24, divert: 'OUTPOST A', spawn: { x: 760, y: 185, z: -200, heading: -1.32, pitch: -0.04, roll: 0, speed: 52, throttle: 0.28, gearDown: false, flaps: 0 }, targetType: 'approach' },
{ id: 7,code: 'S8/8',name: 'ILS Approach & Touchdown',shortName: 'S8 ILS RWY 09',desc: 'Instrumented RWY 09 final',weather: 'duskIfr',creditReward: 1450,fuelStart: 0.88,divert: 'OUTPOST A',spawn:{x: -1380,y: 98,z: -12,heading: Math.PI / 2+0.015,pitch: -0.05,roll: 0,speed: 46,throttle: 0.42,gearDown: true,flaps: 1},targetType: 'approach'},
];
export const MISSION_DEFS=SORTIE_CAMPAIGN;
function buildRings(id) {
if (id === 0) {
const raw=[
{ x: -455,y: 55,z: 0,r: 16.5},{ x: -110,y: 52,z: 0,r: 17},{ x: 250,y: 64,z: -18,r: 18},
{ x: 525,y: 72,z: -95,r: 19},{ x: SEA_ARCH.x,y: 48,z: SEA_ARCH.z,r: 22},{ x: 960,y: 92,z: -310,r: 21},
{ x: 1090,y: 148,z: -480,r: 22},{ x: 890,y: 205,z: -690,r: 22},{ x: 520,y: 240,z: -760,r: 22},
{ x: 90,y: 190,z: -590,r: 21},{ x: -290,y: 128,z: -320,r: 21},{ x: -490,y: 96,z: -195,r: 18},
];
return raw.map((p,i) => ({ ...p,yaw: Math.atan2(raw[(i+1) % raw.length].x-p.x,-(raw[(i+1) % raw.length].z-p.z)),y: Math.max(p.y,getTerrainHeight(p.x,p.z)+28),hit: false,kind: 'ring'}));
}
if (id === 1) {
const raw=[[320,118,-240],[520,148,-390],[740,178,-540],[980,210,-440],[640,232,-720],[260,172,-520]];
return raw.map(([x,y,z],i) => ({ x,y: Math.max(y,getTerrainHeight(x,z)+26),z,r: 20,yaw: Math.atan2(raw[Math.min(i+1,5)][0]-x,-(raw[Math.min(i+1,5)][2]-z)),hit: false,kind: 'ring'}));
}
if (id === 2 || id === 3) {
const raw=OUTPOSTS.map((op) => ({ x: op.x,y: Math.max(54,getTerrainHeight(op.x,op.z)+34),z: op.z,r: 22,kind: 'beacon',label: op.name}));
raw.push({ x: -380,y: 52,z: 0,r: 20,kind: 'ring',label: 'RWY 09 FINAL'});
return raw.map((p,i) => ({ ...p,yaw: Math.atan2(raw[Math.min(i+1,3)].x-p.x,-(raw[Math.min(i+1,3)].z-p.z)),hit: false}));
}
if (id === 4) {
const raw=[
{ x: 495,y: 84,z: -108,r: 22,kind: 'beacon',label: 'HEADLAND'},
{ x: SEA_ARCH.x,y: 54,z: SEA_ARCH.z,r: 24,kind: 'beacon',label: 'SEA ARCH'},
{ x: OUTPOSTS[2].x,y: 68,z: OUTPOSTS[2].z,r: 22,kind: 'beacon',label: 'OUTPOST C'},
{ x: -380,y: 54,z: 0,r: 20,kind: 'ring',label: 'RWY 09'},
];
return raw.map((p,i) => ({ ...p,yaw: Math.atan2(raw[Math.min(i+1,3)].x-p.x,-(raw[Math.min(i+1,3)].z-p.z)),hit: false}));
}
if (id === 5) {
const raw=[[280,236,-710],[420,234,-740],[520,238,-760],[640,232,-730],[280,152,-420],[-200,68,-60]];
return raw.map(([x,y,z],i) => ({ x,y: Math.max(y,getTerrainHeight(x,z)+22),z,r: 20,yaw: Math.atan2(raw[Math.min(i+1,5)][0]-x,-(raw[Math.min(i+1,5)][2]-z)),hit: false,kind: 'ring'}));
}
if (id === 6) {
return [[520,130,-110],[280,88,-35],[40,58,0],[-360,44,0]].map(([x,y,z]) => ({ x,y,z,r: 22,yaw: -Math.PI / 2,hit: false,kind: 'gate'}));
}
return [-1120,-900,-690,-490,-310].map((x) => ({
x,y: RUNWAY.y+4+Math.tan((RUNWAY.glideSlopeDeg*Math.PI) / 180)*(RUNWAY.touchdownX09-x),z: 0,r: 16.5,yaw: Math.PI / 2,hit: false,kind: 'gate',
}));
}
function createGateMesh(item) {
const g=new THREE.Group();g.position.set(item.x,item.y,item.z);g.rotation.y=-item.yaw;
const isB=item.kind === 'beacon',col=isB ? PALETTE.ringCyan : PALETTE.ringGold;
const tMat=new THREE.MeshBasicMaterial({ color: col,transparent: true,opacity: 0.92});
const torus=new THREE.Mesh(new THREE.TorusGeometry(item.r,isB ? 0.62 : 0.48,10,44),tMat);
const iMat=new THREE.MeshBasicMaterial({ color: isB ? 0x9cf7ff : 0xffe49e,transparent: true,opacity: 0.35,depthWrite: false});
g.add(torus,new THREE.Mesh(new THREE.TorusGeometry(item.r+1.4,0.14,6,44),iMat));
const tkMat=new THREE.MeshBasicMaterial({ color: 0xffffff});
for (let i=0;i < 4;i++) {
const a=(i*Math.PI) / 2,tk=new THREE.Mesh(new THREE.BoxGeometry(0.42,3.0,0.42),tkMat);
tk.position.set(Math.cos(a)*(item.r+2.2),Math.sin(a)*(item.r+2.2),0);tk.rotation.z=a+Math.PI / 2;g.add(tk);
}
let column=null;
if (isB) {
column=new THREE.Mesh(new THREE.CylinderGeometry(item.r*0.14,item.r*0.42,160,14,1,true),new THREE.MeshBasicMaterial({ color: 0x3ef0b4,transparent: true,opacity: 0.08,side: THREE.DoubleSide,blending: THREE.AdditiveBlending,depthWrite: false}));
column.position.y=32;g.add(column);
}
return{group: g,torus,tMat,iMat,column};
}
export function createMissionManager(scene) {
const container=new THREE.Group(),dropGroup=new THREE.Group();scene.add(container,dropGroup);
const flareTex=createGlowSpriteTex('72,255,168'),amberTex=createGlowSpriteTex('255,190,82'),drops=[];
let activeMission=SORTIE_CAMPAIGN[0],items=[],meshes=[],nextIdx=0,completedAll=false;
function loadMission(id) {
activeMission=SORTIE_CAMPAIGN[id] ?? SORTIE_CAMPAIGN[0];
container.clear();dropGroup.clear();drops.length=0;
items=buildRings(activeMission.id);
meshes=items.map((it) =>{const m=createGateMesh(it);container.add(m.group);return m;});
nextIdx=0;completedAll=false;
return activeMission;
}
function spawnParachute(x,y,z) {
const pg=new THREE.Group();
const chute=new THREE.Mesh(new THREE.SphereGeometry(5.6,14,8,0,Math.PI*2,0,Math.PI*0.55),new THREE.MeshStandardMaterial({ color: 0xf05d3b,emissive: 0x6b1d0c,emissiveIntensity: 0.35,side: THREE.DoubleSide}));
const cPts=new Float32Array([-4.5,0,0,-1,-7.4,0,4.5,0,0,1,-7.4,0,0,0,-4.5,0,-7.4,-1,0,0,4.5,0,-7.4,1]);
const cords=new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position',new THREE.BufferAttribute(cPts,3)),new THREE.LineBasicMaterial({ color: 0xd8d8d8,transparent: true,opacity: 0.65}));
const crate=new THREE.Mesh(new THREE.BoxGeometry(2.8,2.2,2.8),new THREE.MeshStandardMaterial({ color: 0xe6e0d4,roughness: 0.65}));crate.position.y=-8.4;
const flare=new THREE.Sprite(new THREE.SpriteMaterial({ map: flareTex,transparent: true,blending: THREE.AdditiveBlending,depthWrite: false}));flare.position.y=-9.8;flare.scale.set(16,16,1);
const topGlow=new THREE.Sprite(new THREE.SpriteMaterial({ map: amberTex,transparent: true,blending: THREE.AdditiveBlending,depthWrite: false,opacity: 0.65}));topGlow.position.y=1.6;topGlow.scale.set(14,14,1);
pg.add(chute,cords,crate,flare,topGlow);pg.position.set(x,y,z);dropGroup.add(pg);drops.push({ mesh: pg,groundY: getTerrainHeight(x,z)+9});
}
function update(state,elapsed,dt,events,dropMult=1.0) {
if (!completedAll && nextIdx < items.length) {
const t=items[nextIdx];
if (Math.hypot(state.x-t.x,state.y-t.y,state.z-t.z) <= t.r+6.5) {
t.hit=true;
const base=t.kind === 'beacon' ? Math.round(600*dropMult) : t.kind === 'gate' ? 250 : 300;
const pts=base*state.combo;
state.score += pts;state.combo=Math.min(5,state.combo+1);state.comboTimer=14;
if (t.kind === 'beacon'){spawnParachute(t.x,t.y,t.z);events.ringPass(t.x,t.y,t.z,pts,`RELAY DROP +${pts}`);}
else events.ringPass(t.x,t.y,t.z,pts,`+${pts} GATE`);
if (++nextIdx >= items.length){completedAll=true;events.objectiveClear();}
}
}
meshes.forEach((m,i) => {
if (items[i].hit){m.tMat.color.setHex(PALETTE.ringDone);m.tMat.opacity=0.2;m.iMat.opacity=0.05;if (m.column) m.column.visible=false;}
else if (i === nextIdx){m.group.scale.setScalar(1+Math.sin(elapsed*4.5)*0.04);m.torus.rotation.z=elapsed*0.45;m.tMat.opacity=0.96;m.iMat.opacity=0.42;}
else{m.group.scale.setScalar(1);m.tMat.opacity=i === nextIdx+1 ? 0.56 : 0.22;m.iMat.opacity=0.12;}
});
for (const d of drops) if (d.mesh.position.y > d.groundY){d.mesh.position.y=Math.max(d.groundY,d.mesh.position.y-8.5*dt);d.mesh.rotation.z=Math.sin(elapsed*2.1)*0.14;}
}
return {
loadMission,update,spawnParachute,
getActiveWaypoint: () => (!completedAll && nextIdx < items.length ?{x: items[nextIdx].x,y: items[nextIdx].y,z: items[nextIdx].z,label: items[nextIdx].label ?? `GATE ${nextIdx+1}`} :{x: RUNWAY.thresholdX09+40,y: RUNWAY.y+4,z: 0,label: 'RWY 09'}),
getInfo: () => {
const lbl=activeMission.targetType === 'beacons' ? 'DROPS' : 'GATES';
return { code: activeMission.code, name: activeMission.name, shortName: activeMission.shortName, divert: activeMission.divert, done: nextIdx, total: items.length, completedAll, objectiveText: completedAll ? 'LAND ON RWY 09' : `${lbl} ${nextIdx} / ${items.length}` };
},
getItems: () => items,
getActiveMission: () => activeMission,
setRingProgressForShot: (n) =>{items.forEach((it,i) =>{it.hit=i < n;});nextIdx=clamp(n,0,items.length);completedAll=nextIdx >= items.length;},
};
}
