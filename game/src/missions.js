import*as THREE from'../vendor/three.module.min.js';
import{PALETTE,RUNWAY,clamp}from'./config.js';
import{OUTPOSTS,SEA_ARCH,getTerrainHeight}from'./terrainWorld.js';
import{createGlowSpriteTex}from'./textures.js';
export const AIRSTRIPS=[
{id:'suncrest',name:'Suncrest Main (RWY 09/27)',short:'RWY 09',x:0,z:0,y:RUNWAY.y,minX:-320,maxX:320,halfW:19},
{id:'alpha',name:'Outpost Alpha Beacon Strip',short:'OUTPOST A',x:OUTPOSTS[0].x,z:OUTPOSTS[0].z,y:21,minX:OUTPOSTS[0].x-75,maxX:OUTPOSTS[0].x+75,halfW:22},
{id:'glacier',name:'Glacier Ridge Short-Field',short:'GLACIER',x:520,z:-760,y:212,minX:430,maxX:610,halfW:20},
];
const sp=(x,y,z,h,p,r,s,t,g,f)=>({x,y,z,heading:h,pitch:p,roll:r,speed:s,throttle:t,gearDown:g,flaps:f});
export const SORTIE_CAMPAIGN=[
{id:0,code:'S1/8',name:'Alpine Ring Run',shortName:'S1 ALPINE RINGS',desc:'12 fjord & sea-arch gates',weather:'clear',creditReward:550,fuelStart:1,divert:'OUTPOST A',spawn:sp(-790,102,0,Math.PI/2,-.04,0,58,.72,true,0),targetType:'rings'},
{id:1,code:'S2/8',name:'Canyon Ridge Thermals',shortName:'S2 THERMALS',desc:'Ride canyon updrafts over caldera',weather:'thermal',creditReward:650,fuelStart:.72,divert:'GLACIER',spawn:sp(180,112,-120,1.02,.02,.1,54,.62,false,0),targetType:'rings'},
{id:2,code:'S3/8',name:'Outpost Mail Drop',shortName:'S3 MAIL DROP',desc:'Supply drop across 3 islands',weather:'front',creditReward:750,fuelStart:.88,divert:'OUTPOST A',spawn:sp(-410,84,180,2.48,-.02,.08,56,.7,false,0),targetType:'beacons'},
{id:3,code:'S4/8',name:'Storm Relay Drop',shortName:'S4 STORM RELAY',desc:'3 lighthouse drops in 21kt squall',weather:'squall',creditReward:950,fuelStart:.86,divert:'OUTPOST A',spawn:sp(-460,104,240,2.38,-.02,.16,62,.78,false,0),targetType:'beacons'},
{id:4,code:'S5/8',name:'Squall Search Beacon',shortName:'S5 SAR BEACON',desc:'Locate sea-arch & headland flares',weather:'squall',creditReward:980,fuelStart:.78,divert:'RWY 09',spawn:sp(340,92,160,.58,0,-.14,60,.76,false,0),targetType:'beacons'},
{id:5,code:'S6/8',name:'Glacier Short-Field Supply',shortName:'S6 GLACIER',desc:'High-altitude ridge strip run',weather:'glacier',creditReward:1100,fuelStart:.84,divert:'RWY 09',spawn:sp(160,246,-690,1.72,-.03,.04,50,.64,true,1),targetType:'rings'},
{id:6,code:'S7/8',name:'Bingo-Fuel Emergency Divert',shortName:'S7 BINGO FUEL',desc:'Glide home on 24% reserve fuel',weather:'front',creditReward:1200,fuelStart:.24,divert:'OUTPOST A',spawn:sp(760,185,-200,-1.32,-.04,0,52,.28,false,0),targetType:'approach'},
{id:7,code:'S8/8',name:'ILS Approach & Touchdown',shortName:'S8 ILS RWY 09',desc:'Instrumented RWY 09 final',weather:'duskIfr',creditReward:1450,fuelStart:.88,divert:'OUTPOST A',spawn:sp(-1380,98,-12,Math.PI/2+.015,-.05,0,46,.42,true,1),targetType:'approach'},
];
export const MISSION_DEFS=SORTIE_CAMPAIGN;
const chain=(pts,k,r=20,lift=26)=>pts.map((p,i)=>{const n=pts[Math.min(i+1,pts.length-1)];return{x:p[0],y:Math.max(p[1],getTerrainHeight(p[0],p[2])+lift),z:p[2],r:p[3]||r,yaw:Math.atan2(n[0]-p[0],-(n[2]-p[2])),hit:false,kind:p[4]||k,label:p[5]}});
function buildRings(id){
if(id===0){const r=[[-455,55,0,16.5],[-110,52,0,17],[250,64,-18,18],[525,72,-95,19],[SEA_ARCH.x,48,SEA_ARCH.z,22],[960,92,-310,21],[1090,148,-480,22],[890,205,-690,22],[520,240,-760,22],[90,190,-590,21],[-290,128,-320,21],[-490,96,-195,18]];return r.map((p,i)=>{const n=r[(i+1)%r.length];return{x:p[0],y:Math.max(p[1],getTerrainHeight(p[0],p[2])+28),z:p[2],r:p[3],yaw:Math.atan2(n[0]-p[0],-(n[2]-p[2])),hit:false,kind:'ring'}})}
if(id===1)return chain([[320,118,-240],[520,148,-390],[740,178,-540],[980,210,-440],[640,232,-720],[260,172,-520]],'ring');
if(id===2||id===3)return chain([...OUTPOSTS.map((o)=>[o.x,Math.max(54,getTerrainHeight(o.x,o.z)+34),o.z,22,'beacon',o.name]),[-380,52,0,20,'ring','RWY 09 FINAL']],'beacon',22,0);
if(id===4)return chain([[495,84,-108,22,'beacon','HEADLAND'],[SEA_ARCH.x,54,SEA_ARCH.z,24,'beacon','SEA ARCH'],[OUTPOSTS[2].x,68,OUTPOSTS[2].z,22,'beacon','OUTPOST C'],[-380,54,0,20,'ring','RWY 09']],'beacon',22,0);
if(id===5)return chain([[280,236,-710],[420,234,-740],[520,238,-760],[640,232,-730],[280,152,-420],[-200,68,-60]],'ring',20,22);
if(id===6)return[[520,130,-110],[280,88,-35],[40,58,0],[-360,44,0]].map(([x,y,z])=>({x,y,z,r:22,yaw:-Math.PI/2,hit:false,kind:'gate'}));
return[-1120,-900,-690,-490,-310].map((x)=>({x,y:RUNWAY.y+4+Math.tan(RUNWAY.glideSlopeDeg*Math.PI/180)*(RUNWAY.touchdownX09-x),z:0,r:16.5,yaw:Math.PI/2,hit:false,kind:'gate'}));
}
function createGateMesh(it){
const g=new THREE.Group(),isB=it.kind==='beacon';g.position.set(it.x,it.y,it.z);g.rotation.y=-it.yaw;
const tMat=new THREE.MeshBasicMaterial({color:isB?PALETTE.ringCyan:PALETTE.ringGold,transparent:true,opacity:.92});
const torus=new THREE.Mesh(new THREE.TorusGeometry(it.r,isB?.62:.48,10,44),tMat);
const iMat=new THREE.MeshBasicMaterial({color:isB?0x9cf7ff:0xffe49e,transparent:true,opacity:.35,depthWrite:false});
g.add(torus,new THREE.Mesh(new THREE.TorusGeometry(it.r+1.4,.14,6,44),iMat));
const tkMat=new THREE.MeshBasicMaterial({color:0xffffff});
for(let i=0;i<4;i++){const a=i*Math.PI/2,tk=new THREE.Mesh(new THREE.BoxGeometry(.42,3,.42),tkMat);tk.position.set(Math.cos(a)*(it.r+2.2),Math.sin(a)*(it.r+2.2),0);tk.rotation.z=a+Math.PI/2;g.add(tk)}
let column=null;if(isB){column=new THREE.Mesh(new THREE.CylinderGeometry(it.r*.14,it.r*.42,160,14,1,true),new THREE.MeshBasicMaterial({color:0x3ef0b4,transparent:true,opacity:.08,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,depthWrite:false}));column.position.y=32;g.add(column)}
return{group:g,torus,tMat,iMat,column};
}
export function createMissionManager(scene){
const container=new THREE.Group(),dropGroup=new THREE.Group();scene.add(container,dropGroup);
const fTex=createGlowSpriteTex('72,255,168'),aTex=createGlowSpriteTex('255,190,82'),drops=[];
let active=SORTIE_CAMPAIGN[0],items=[],meshes=[],nextIdx=0,doneAll=false;
function loadMission(id){active=SORTIE_CAMPAIGN[id]??SORTIE_CAMPAIGN[0];container.clear();dropGroup.clear();drops.length=0;items=buildRings(active.id);meshes=items.map((it)=>{const m=createGateMesh(it);container.add(m.group);return m});nextIdx=0;doneAll=false;return active}
function spawnParachute(x,y,z){
const pg=new THREE.Group();
const chute=new THREE.Mesh(new THREE.SphereGeometry(5.6,14,8,0,Math.PI*2,0,Math.PI*.55),new THREE.MeshStandardMaterial({color:0xf05d3b,emissive:0x6b1d0c,emissiveIntensity:.35,side:THREE.DoubleSide}));
const cords=new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position',new THREE.BufferAttribute(new Float32Array([-4.5,0,0,-1,-7.4,0,4.5,0,0,1,-7.4,0,0,0,-4.5,0,-7.4,-1,0,0,4.5,0,-7.4,1]),3)),new THREE.LineBasicMaterial({color:0xd8d8d8,transparent:true,opacity:.65}));
const crate=new THREE.Mesh(new THREE.BoxGeometry(2.8,2.2,2.8),new THREE.MeshStandardMaterial({color:0xe6e0d4,roughness:.65}));crate.position.y=-8.4;
const flare=new THREE.Sprite(new THREE.SpriteMaterial({map:fTex,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false}));flare.position.y=-9.8;flare.scale.set(16,16,1);
const glow=new THREE.Sprite(new THREE.SpriteMaterial({map:aTex,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,opacity:.65}));glow.position.y=1.6;glow.scale.set(14,14,1);
pg.add(chute,cords,crate,flare,glow);pg.position.set(x,y,z);dropGroup.add(pg);drops.push({mesh:pg,gy:getTerrainHeight(x,z)+9});
}
function update(st,el,dt,ev,dm=1){
if(!doneAll&&nextIdx<items.length){const t=items[nextIdx];if(Math.hypot(st.x-t.x,st.y-t.y,st.z-t.z)<=t.r+6.5){t.hit=true;const pts=(t.kind==='beacon'?Math.round(600*dm):t.kind==='gate'?250:300)*st.combo;st.score+=pts;st.combo=Math.min(5,st.combo+1);st.comboTimer=14;if(t.kind==='beacon'){spawnParachute(t.x,t.y,t.z);ev.ringPass(t.x,t.y,t.z,pts,`RELAY DROP +${pts}`)}else ev.ringPass(t.x,t.y,t.z,pts,`+${pts} GATE`);if(++nextIdx>=items.length){doneAll=true;ev.objectiveClear()}}}
meshes.forEach((m,i)=>{if(items[i].hit){m.tMat.color.setHex(PALETTE.ringDone);m.tMat.opacity=.2;m.iMat.opacity=.05;if(m.column)m.column.visible=false}else if(i===nextIdx){m.group.scale.setScalar(1+Math.sin(el*4.5)*.04);m.torus.rotation.z=el*.45;m.tMat.opacity=.96;m.iMat.opacity=.42}else{m.group.scale.setScalar(1);m.tMat.opacity=i===nextIdx+1?.56:.22;m.iMat.opacity=.12}});
for(const d of drops)if(d.mesh.position.y>d.gy){d.mesh.position.y=Math.max(d.gy,d.mesh.position.y-8.5*dt);d.mesh.rotation.z=Math.sin(el*2.1)*.14}
}
return{loadMission,update,spawnParachute,getActiveWaypoint:()=>!doneAll&&nextIdx<items.length?{x:items[nextIdx].x,y:items[nextIdx].y,z:items[nextIdx].z,label:items[nextIdx].label??`GATE ${nextIdx+1}`}:{x:RUNWAY.thresholdX09+40,y:RUNWAY.y+4,z:0,label:'RWY 09'},getInfo:()=>({code:active.code,name:active.name,shortName:active.shortName,divert:active.divert,done:nextIdx,total:items.length,completedAll:doneAll,objectiveText:doneAll?'LAND ON RWY 09':`${active.targetType==='beacons'?'DROPS':'GATES'} ${nextIdx} / ${items.length}`}),getItems:()=>items,getActiveMission:()=>active,setRingProgressForShot:(n)=>{items.forEach((it,i)=>{it.hit=i<n});nextIdx=clamp(n,0,items.length);doneAll=nextIdx>=items.length}};
}
