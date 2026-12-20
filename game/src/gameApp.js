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
export function createSuncrestApp() {
const canvas=document.getElementById('gl-canvas');
const renderer=new THREE.WebGLRenderer({ canvas,antialias: true,powerPreference: 'high-performance'});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1,2));
renderer.setSize(window.innerWidth,window.innerHeight);
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.06;
renderer.outputColorSpace=THREE.SRGBColorSpace;
const scene=new THREE.Scene();
const camera=new THREE.PerspectiveCamera(58,window.innerWidth / window.innerHeight,0.2,16000);
const world=createWorld(scene);
const aircraft=createAircraftMesh();scene.add(aircraft.root);
const cockpit=createCockpitView(aircraft.root);
const missions=createMissionManager(scene);
const camRig=createCameraRig(camera);
const fx=createParticlesFx(scene);
const audio=createAudioEngine();
const hud=createHudRenderer();
const career=loadCareerState();
let effAero=computeEffectiveAero(career);
aircraft.setVariant(effAero.aircraft);
const state=createFlightState();
let appMode='title',selectedSortie=0,toastText='',toastTimer=0,contrailAccum=0;
let manualShotOverride=null,shotFrozen=false,shotStorm=null,shotFlash=null,lastReport=null;
const tipLVec=new THREE.Vector3(),tipRVec=new THREE.Vector3();
const setToast=(msg,dur=2.0) =>{toastText=msg;toastTimer=dur;};
const getInfo=() => {
const inf=missions.getInfo();
inf.fleetLine=`${effAero.aircraft.name.toUpperCase()} · ${activeRefitTag(career)}`;
return inf;
};
function renderTitleMenus() {
document.getElementById('title-credits').textContent=`${career.credits.toLocaleString('en-US')} CR`;
const fp=document.getElementById('fleet-picker');fp.innerHTML='';
AIRCRAFT_FLEET.forEach((a) => {
const b=document.createElement('button');b.type='button';
b.className=`fleet-btn${career.selectedId === a.id ? ' active' : ''}`;
b.innerHTML = `<span class="f-n">${a.name}</span><span class="f-s">${career.ownedAircraft.includes(a.id) ? a.role : a.cost + ' CR'}</span>`;
b.onclick=() =>{const r=selectAircraft(career,a.id);effAero=computeEffectiveAero(career);aircraft.setVariant(effAero.aircraft);renderTitleMenus();if (!r.ok) setToast(r.msg,1.5);};
fp.appendChild(b);
});
const mp=document.getElementById('mission-picker');mp.innerHTML='';
SORTIE_CAMPAIGN.forEach((s) => {
const b=document.createElement('button');b.type='button';
b.className=`sortie-btn${selectedSortie === s.id ? ' active' : ''}`;
b.innerHTML = `<span class="m-t">${s.code} · ${s.creditReward} CR${career.completedSorties.includes(s.id) ? ' ✓' : ''}</span><span class="m-n">${s.name}</span><span class="m-d">${s.desc}</span>`;
b.onclick=() =>{selectedSortie=s.id;renderTitleMenus();};
mp.appendChild(b);
});
const hd=document.getElementById('hangar-drawer');hd.innerHTML='';
REFIT_CATALOG.forEach((r) => {
const owned=career.refits.includes(r.id),b=document.createElement('button');b.type='button';
b.className=`refit-btn${owned ? ' owned' : ''}`;
b.innerHTML = `<span class="r-n">${r.label}${owned ? ' ✓' : ' · ' + r.cost}</span><span class="r-e">${r.effect}</span>`;
b.onclick=() =>{purchaseRefit(career,r.id);effAero=computeEffectiveAero(career);renderTitleMenus();};
hd.appendChild(b);
});
}
const debriefCb={
onSelectAircraft(id) {
selectAircraft(career,id);effAero=computeEffectiveAero(career);aircraft.setVariant(effAero.aircraft);
if (lastReport) hud.showDebrief(lastReport,career,debriefCb);
renderTitleMenus();
},
onLaunch: (id) => launchMission(id),
};
function finishSortie(crashed,reason='SAFE TOUCHDOWN',skipRecord=false) {
appMode='debrief';hud.setUiMode('debrief');
const mDef=missions.getActiveMission(),info=getInfo();
const vsiFpm=Math.round((state.landedVsi ?? state.vy)*MPS_TO_FPM);
let grade='S',title='SMOOTH TOUCHDOWN',note='Greased the centerline inside the touchdown zone. Aircraft refueled and cleared.';
let creditsEarned=mDef.creditReward;
if (crashed){grade='C';title=reason;creditsEarned=120;note='Emergency crews dispatched to Suncrest Strip. Check airspeed,gear,and glide slope.';}
else if (!info.completedAll && mDef.targetType !== 'approach'){grade='B';title='EARLY RETURN';creditsEarned=Math.round(mDef.creditReward*0.55);note=`Safe landing with ${info.done}/${info.total} logged. Complete all gates for full reward.`;}
else {
state.score += (state.hull > 0.9 ? 500 : 200)+Math.round(state.fuel*300)+(Math.abs(vsiFpm) < 350 ? 450 : 150);
if (Math.abs(vsiFpm) > 780 || state.hull < 0.72){grade='B';title='FIRM TOUCHDOWN';creditsEarned=Math.round(mDef.creditReward*0.78);note='Safely stopped on Suncrest Strip 09. Flare slightly earlier to soften sink rate.';}
else if (Math.abs(vsiFpm) > 420 || state.touchdownCenterErr > 9){grade='A';title='CLEAN LANDING';creditsEarned=Math.round(mDef.creditReward*0.9);note='Controlled approach along PAPI slope and clean braking roll on Runway 09.';}
}
if (!skipRecord) recordSortieResult(career,mDef.id,state.score,creditsEarned,!crashed);
lastReport={
sortieId: mDef.id,sorties: SORTIE_CAMPAIGN,
eyebrow: crashed ? 'MAYDAY · INCIDENT REPORT' : `${mDef.code} · RWY 09 · ${effAero.aircraft.name.toUpperCase()}`,
title,missionLabel: `${mDef.name} (${WEATHER_PRESETS[mDef.weather]?.label || 'CLEAR'})`,
grade,score: state.score,creditsEarned,vsiText: `${vsiFpm} FPM`,
vsiClass: crashed || Math.abs(vsiFpm) > 800 ? 'val-red' : Math.abs(vsiFpm) < 400 ? 'val-green' : 'val-amber',
fuel: state.fuel,hull: state.hull,note,
};
hud.showDebrief(lastReport,career,debriefCb);
}
const events={
ringPass(x,y,z,_pts,label){fx.emitRingBurst(x,y,z);audio.playRing(state.combo);setToast(label,1.9);camRig.addShake(0.22);},
objectiveClear(){setToast('OBJECTIVE CLEAR — LAND RWY 09',3.4);},
touchdown(x,y,z,vsi,onRwy){fx.emitTireSmoke(x,y,z,onRwy ? 24 : 12);audio.playTouchdown();camRig.addShake(clamp(Math.abs(vsi)*0.08,0.12,0.65));if (onRwy) setToast('TOUCHDOWN RWY 09',2.4);},
waterSplash(x,y,z,speed){fx.emitWaterSpray(x,y,z,speed);},
crash(x,y,z,reason){fx.emitExplosion(x,y,z);audio.playCrash();camRig.addShake(1.3);finishSortie(true,reason);},
};
function launchMission(id) {
manualShotOverride=null;shotFrozen=false;shotStorm=null;shotFlash=null;
selectedSortie=clamp(id,0,SORTIE_CAMPAIGN.length-1);
effAero=computeEffectiveAero(career);aircraft.setVariant(effAero.aircraft);
const mDef=missions.loadMission(selectedSortie);
resetStateForSpawn(state,mDef.spawn,mDef.fuelStart ?? 1.0);
state.weatherLabel=WEATHER_PRESETS[mDef.weather]?.label || 'CLEAR';
camRig.setMode('chase');toastText='';toastTimer=0;appMode='playing';hud.setUiMode('playing');audio.resume();
renderTitleMenus();
}
const input=createInputHandler((action) => {
if (action === 'cycleCamera' && appMode === 'playing') camRig.cycleMode();
else if (action === 'toggleGear' && appMode === 'playing'){state.gearDown=!state.gearDown;audio.playGear();setToast(state.gearDown ? 'GEAR DOWN' : 'GEAR UP',1.2);}
else if (action === 'cycleFlaps' && appMode === 'playing'){state.flaps=(state.flaps+1) % 3;setToast(`FLAPS ${state.flaps}`,1.2);}
else if (action === 'togglePause') {
if (appMode === 'playing'){appMode='paused';hud.setUiMode('paused');}
else if (appMode === 'paused'){appMode='playing';hud.setUiMode('playing');}
} else if (action === 'toggleAudio'){document.getElementById('btn-audio').textContent=`AUDIO: ${audio.toggle() ? 'ON' : 'OFF'}`;}
else if (action === 'toggleYoke'){document.getElementById('btn-yoke').textContent=`YOKE: ${input.toggleYoke() ? 'ON' : 'OFF'}`;}
else if (action === 'mission0') launchMission(0);
else if (action === 'mission1') launchMission(3);
else if (action === 'mission2') launchMission(7);
else if (action === 'restart' && (appMode === 'playing' || appMode === 'debrief')) launchMission(selectedSortie);
});
document.getElementById('btn-launch').onclick=() => launchMission(selectedSortie);
document.getElementById('btn-hangar').onclick=() => document.getElementById('hangar-drawer').classList.toggle('hidden');
document.getElementById('btn-audio').onclick=() =>{document.getElementById('btn-audio').textContent=`AUDIO: ${audio.toggle() ? 'ON' : 'OFF'}`;};
document.getElementById('btn-yoke').onclick=() =>{document.getElementById('btn-yoke').textContent=`YOKE: ${input.toggleYoke() ? 'ON' : 'OFF'}`;};
document.getElementById('btn-resume').onclick=() =>{appMode='playing';hud.setUiMode('playing');};
document.getElementById('btn-pause-restart').onclick=() => launchMission(selectedSortie);
document.getElementById('btn-pause-menu').onclick=() =>{appMode='title';hud.setUiMode('title');renderTitleMenus();};
document.getElementById('btn-retry').onclick=() => launchMission(selectedSortie);
document.getElementById('btn-next').onclick=() => launchMission((selectedSortie+1) % SORTIE_CAMPAIGN.length);
window.addEventListener('resize', () => { camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix(); renderer.setSize(window.innerWidth, window.innerHeight); });
missions.loadMission(0);resetStateForSpawn(state,SORTIE_CAMPAIGN[0].spawn);renderTitleMenus();hud.setUiMode('title');
function renderFrame(dt,sampleInput,instantWeather=false) {
const wPreset=WEATHER_PRESETS[missions.getActiveMission().weather] || WEATHER_PRESETS.clear;
const stormTarget=shotStorm !== null ? shotStorm : (appMode === 'playing' ? wPreset.storm : 0.0);
const flashAuto=stormTarget > 0.45 && (state.elapsed % 7.5) < 0.24 ? Math.sin(((state.elapsed % 7.5) / 0.24)*Math.PI) : 0;
const flash01=shotFlash !== null ? shotFlash : flashAuto;
aircraft.update(state,sampleInput,state.elapsed,dt,camRig.getMode());
const info=getInfo(),wp=missions.getActiveWaypoint();
cockpit.update(state,info,wp,dt,camRig.getMode() === 'cockpit' && appMode === 'playing');
camRig.update(state,aircraft.root,state.elapsed,dt,manualShotOverride);
world.update(state.elapsed,state,camera.position,state.windDirRad,state.windSpeedMs,stormTarget,flash01,instantWeather);
fx.update(dt);
if (appMode === 'playing') hud.update(state,info,missions.getItems(),wp,camera,camRig.getMode(),input.isYokeEnabled(),toastText,effAero.aircraft.name);
renderer.render(scene,camera);
}
let accum=0,lastTs=performance.now();
function tick(ts) {
requestAnimationFrame(tick);
const frameDt=Math.min(0.05,Math.max(0.001,(ts-lastTs) / 1000));lastTs=ts;
if (shotFrozen || manualShotOverride !== null) return;
state.elapsed += frameDt;
if (toastTimer > 0){toastTimer -= frameDt;if (toastTimer <= 0) toastText='';}
const inp=appMode === 'playing' ? input.sample() :{pitch: 0,roll: 0,yaw: 0,throttleDelta: 0,space: false};
if (appMode === 'title') {
const a=state.elapsed*0.14;
state.x=-540+Math.cos(a)*140;state.z=-30+Math.sin(a)*110;state.y=86+Math.sin(a*1.4)*10;
state.heading=Math.PI / 2-Math.sin(a)*0.25;state.roll=-Math.sin(a)*0.18;state.pitch=-0.02;state.throttle=0.65;
renderFrame(frameDt,inp);return;
}
if (appMode === 'playing') {
accum += frameDt;
const wKey=missions.getActiveMission().weather;
while (accum >= FIXED_DT) {
stepFlightPhysics(state,inp,wKey,FIXED_DT,events,effAero);
missions.update(state,state.elapsed,FIXED_DT,events,effAero.dropMult);
accum -= FIXED_DT;
}
contrailAccum += frameDt;
if (contrailAccum >= 0.045 && !state.onGround && state.speed > 44 && !state.exploded) {
contrailAccum=0;aircraft.root.updateMatrixWorld(true);
aircraft.tipL.getWorldPosition(tipLVec);aircraft.tipR.getWorldPosition(tipRVec);
fx.emitContrailPair(tipLVec,tipRVec,clamp(Math.abs(state.roll)*1.4+0.35,0.35,1.0));
}
if (state.stoppedOnRunway && (missions.getInfo().completedAll || missions.getActiveMission().targetType === 'approach')) finishSortie(false);
audio.update(state,true,frameDt);
} else audio.update(state,false,frameDt);
renderFrame(frameDt,inp);
}
requestAnimationFrame(tick);
window.__SUNCREST__={
setShot(preset) {
shotFrozen=true;manualShotOverride=preset.orbit ?? null;
shotStorm=typeof preset.storm === 'number' ? preset.storm : null;
shotFlash=typeof preset.flash === 'number' ? preset.flash : null;
selectedSortie=clamp(preset.missionId ?? 0,0,SORTIE_CAMPAIGN.length-1);
if (preset.aircraftId){career.selectedId=preset.aircraftId;if (!career.ownedAircraft.includes(preset.aircraftId)) career.ownedAircraft.push(preset.aircraftId);}
effAero=computeEffectiveAero(career);aircraft.setVariant(effAero.aircraft);
missions.loadMission(selectedSortie);
resetStateForSpawn(state,SORTIE_CAMPAIGN[selectedSortie].spawn,SORTIE_CAMPAIGN[selectedSortie].fuelStart ?? 1.0);
Object.assign(state,preset.state ?? {});
if (typeof preset.ringsDone === 'number') missions.setRingProgressForShot(preset.ringsDone);
if (preset.spawnFlare) missions.spawnParachute(preset.spawnFlare[0],preset.spawnFlare[1],preset.spawnFlare[2]);
state.elapsed=preset.elapsed ?? 12.5;toastText=preset.toast ?? '';toastTimer=toastText ? 5 : 0;
camRig.setMode(preset.cameraMode ?? 'chase');appMode=preset.appMode ?? 'playing';hud.setUiMode(appMode);
if (preset.debrief){state.landedVsi=preset.state?.landedVsi ?? -0.96;state.touchdownCenterErr=1.6;finishSortie(false,'SMOOTH TOUCHDOWN',true);}
if (preset.seedParticles) {
aircraft.update(state,preset.input ??{roll: 0,pitch: 0,yaw: 0},state.elapsed,0,camRig.getMode());
aircraft.root.updateMatrixWorld(true);
const tint=(shotStorm ?? 0) > 0.4 ? [0.78,0.94,1.0] : [0.98,0.94,0.88];
if (preset.seedParticles === 'contrails' || preset.seedParticles === 'stormFlare') {
aircraft.tipL.getWorldPosition(tipLVec);aircraft.tipR.getWorldPosition(tipRVec);
const bx=Math.sin(state.heading),bz=-Math.cos(state.heading);
for (let i=0;i < 40;i++) fx.emitContrailPair({ x: tipLVec.x-bx*i*0.95,y: tipLVec.y,z: tipLVec.z-bz*i*0.95},{ x: tipRVec.x-bx*i*0.95,y: tipRVec.y,z: tipRVec.z-bz*i*0.95},0.92-i*0.015,tint);
if (preset.spawnFlare) fx.emitFlareSmoke(preset.spawnFlare[0],preset.spawnFlare[1]-6,preset.spawnFlare[2],22);
} else if (preset.seedParticles === 'tireSmoke') {
for (let i=0;i < 10;i++){fx.emitTireSmoke(state.x-1.2-i*2.8,RUNWAY.y+0.35,state.z+1.85,6);fx.emitTireSmoke(state.x-1.2-i*2.8,RUNWAY.y+0.35,state.z-1.85,6);}
}
fx.update(0.16);
}
if (preset.snapCamera) {
camRig.snapTo(preset.snapCamera.pos,preset.snapCamera.look,preset.snapCamera.fov ?? 56);
aircraft.update(state,preset.input ??{roll: 0,pitch: 0,yaw: 0},state.elapsed,0,camRig.getMode());
world.update(state.elapsed,state,camera.position,state.windDirRad,state.windSpeedMs,shotStorm ?? 0,shotFlash ?? 0,true);
const info=getInfo(),wp=missions.getActiveWaypoint();
cockpit.update(state,info,wp,0,camRig.getMode() === 'cockpit');
if (appMode === 'playing') hud.update(state,info,missions.getItems(),wp,camera,camRig.getMode(),false,toastText,effAero.aircraft.name);
renderer.render(scene,camera);
} else renderFrame(0,preset.input ??{roll: 0,pitch: 0,yaw: 0},true);
return{ok: true,mode: appMode,sortie: selectedSortie,aircraft: effAero.aircraft.id};
},
selectAircraft: (id) =>{const r=selectAircraft(career,id);effAero=computeEffectiveAero(career);aircraft.setVariant(effAero.aircraft);renderTitleMenus();return r;},
purchaseRefit: (id) =>{const r=purchaseRefit(career,id);effAero=computeEffectiveAero(career);renderTitleMenus();return r;},
launchSortie: (id) =>{launchMission(id);return{ok: true,sortie: selectedSortie};},
getState: () => ({ ...state,appMode,cameraMode: camRig.getMode(),sortie: selectedSortie,aircraftId: effAero.aircraft.id,credits: career.credits,refits: [...career.refits],sortiesCount: SORTIE_CAMPAIGN.length}),
};
return{launchMission};
}
