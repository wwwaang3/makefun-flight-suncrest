import*as THREE from'../vendor/three.module.min.js';
import{MS_TO_KTS,M_TO_FT,MPS_TO_FPM,RUNWAY,clamp,wrapDeg}from'./config.js';
import{getTerrainHeight}from'./terrainWorld.js';
import{evaluateWeatherHazard}from'./weatherSystem.js';
import{AIRCRAFT_FLEET,REFIT_CATALOG}from'./fleetRefits.js';
const fmt=(s)=>`${String(Math.floor(s/60)).padStart(2,'0')}:${String(Math.floor(s%60)).padStart(2,'0')}.${Math.floor((s%1)*10)}`;
const w2m=(wx,wz,sz)=>({x:(wx/3400+.5)*sz,y:(wz/3400+.5)*sz});
function bakeMap(cv){
const c=cv.getContext('2d'),w=cv.width,h=cv.height,img=c.createImageData(w,h),d=img.data;
for(let py=0;py<h;py++)for(let px=0;px<w;px++){
const y=getTerrainHeight((px/w-.5)*3400,(py/h-.5)*3400),i=(py*w+px)*4;
if(y<0){d[i]=10;d[i+1]=36+clamp((y+20)*1.1,0,22);d[i+2]=56+clamp((y+20)*1.4,0,28)}
else if(y<14){d[i]=58;d[i+1]=104;d[i+2]=74}else if(y<130){d[i]=44;d[i+1]=102+Math.floor(y*.25);d[i+2]=68}
else if(y<210){d[i]=112;d[i+1]=104;d[i+2]=96}else{d[i]=216;d[i+1]=226;d[i+2]=238}d[i+3]=255}
c.putImageData(img,0,0);c.strokeStyle='rgba(130,210,255,0.12)';c.lineWidth=1;
for(let k=1;k<4;k++){c.beginPath();c.moveTo(w*k/4,0);c.lineTo(w*k/4,h);c.moveTo(0,h*k/4);c.lineTo(w,h*k/4);c.stroke()}
}
export function createHudRenderer(){
const $=id=>document.getElementById(id),hud=$('hud'),tOv=$('title-overlay'),pOv=$('pause-overlay'),dOv=$('debrief-overlay');
const hCv=$('heading-canvas'),hc=hCv.getContext('2d'),mCv=$('minimap-canvas'),mc=mCv.getContext('2d'),bg=document.createElement('canvas');
bg.width=mCv.width;bg.height=mCv.height;bakeMap(bg);const pv=new THREE.Vector3();
function drawHdg(hd,wb){
const w=hCv.width,cx=w/2,ppd=3.2;hc.clearRect(0,0,w,hCv.height);hc.font='bold 12px ui-monospace,Menlo,monospace';hc.textAlign='center';
for(let dg=Math.floor((hd-65)/5)*5;dg<=hd+65;dg+=5){
const x=cx+(dg-hd)*ppd,n=((dg%360)+360)%360;if(x<10||x>w-10)continue;
const maj=n%15===0,cd=n===0?'N':n===90?'E':n===180?'S':n===270?'W':null;
hc.strokeStyle=maj?'rgba(245,250,255,0.88)':'rgba(175,212,240,0.42)';hc.lineWidth=maj?2:1.1;hc.beginPath();hc.moveTo(x,maj?6:13);hc.lineTo(x,22);hc.stroke();
if((n%30===0||cd)&&x>=22&&x<=w-22){hc.fillStyle=cd?'#ffd06b':'rgba(240,248,255,0.92)';hc.fillText(cd??String(n).padStart(3,'0'),x,37)}}
if(wb!==null){const wx=cx+clamp(((wb-hd+540)%360)-180,-60,60)*ppd;hc.fillStyle='#48dcff';hc.beginPath();hc.moveTo(wx,2);hc.lineTo(wx-5,10);hc.lineTo(wx+5,10);hc.closePath();hc.fill()}
hc.fillStyle='#ffb84d';hc.beginPath();hc.moveTo(cx,0);hc.lineTo(cx-5,8);hc.lineTo(cx+5,8);hc.closePath();hc.fill();
}
function drawMap(st,items,wp){
const s=mCv.width;mc.clearRect(0,0,s,s);mc.drawImage(bg,0,0);
const r0=w2m(RUNWAY.minX,0,s),r1=w2m(RUNWAY.maxX,0,s);mc.strokeStyle='#f8f9fa';mc.lineWidth=4;mc.beginPath();mc.moveTo(r0.x,r0.y);mc.lineTo(r1.x,r1.y);mc.stroke();
for(const it of items){const p=w2m(it.x,it.z,s);mc.fillStyle=it.hit?'rgba(66,232,160,0.55)':it.kind==='beacon'?'#43e5ff':'#ffc24d';mc.beginPath();mc.arc(p.x,p.y,it.hit?2.5:3.6,0,Math.PI*2);mc.fill()}
if(wp){const p=w2m(wp.x,wp.z,s);mc.strokeStyle='#fff';mc.lineWidth=1.6;mc.beginPath();mc.arc(p.x,p.y,6.2,0,Math.PI*2);mc.stroke()}
const pl=w2m(st.x,st.z,s);mc.save();mc.translate(pl.x,pl.y);mc.rotate(st.heading);mc.fillStyle='#fff';mc.strokeStyle='#071420';mc.lineWidth=1.2;
mc.beginPath();mc.moveTo(0,-7);mc.lineTo(5.5,5);mc.lineTo(0,2.2);mc.lineTo(-5.5,5);mc.closePath();mc.fill();mc.stroke();mc.restore();
}
function updWp(cam,wp,st){
const m=$('wp-marker');if(!wp){m.classList.add('hidden');return}
cam.updateMatrixWorld(true);cam.matrixWorldInverse.copy(cam.matrixWorld).invert();pv.set(wp.x,wp.y,wp.z).project(cam);
const w=window.innerWidth,h=window.innerHeight;let sx=(pv.x*.5+.5)*w,sy=(-pv.y*.5+.5)*h;if(pv.z>1){sx=w-sx;sy=h-90}
m.classList.remove('hidden');m.style.left=`${clamp(sx,72,w-72)}px`;m.style.top=`${clamp(sy,76,h-108)}px`;
$('wp-label').textContent=`${wp.label} · ${Math.round(Math.hypot(wp.x-st.x,wp.z-st.z))}m`;
}
const setUiMode=(md)=>{tOv.classList.toggle('hidden',md!=='title');pOv.classList.toggle('hidden',md!=='paused');dOv.classList.toggle('hidden',md!=='debrief');hud.classList.toggle('hidden',md!=='playing')};
function update(st,info,items,wp,cam,cm,yk,toast,acName='KESTREL-9'){
$('hud-mission-code').textContent=info.code;$('hud-mission-name').textContent=info.name.toUpperCase();
$('hud-ac-tag').textContent=acName.toUpperCase();$('hud-objective').textContent=info.objectiveText;
$('hud-score').textContent=String(st.score).padStart(5,'0');
const ce=$('hud-combo');ce.classList.toggle('hidden',st.combo<=1);ce.textContent=`x${st.combo}`;
const wx=evaluateWeatherHazard(st.windSpeedMs,st.shearKts||0,st.thermalVy||0,st.weatherLabel||'CLEAR'),we=$('hud-wx-pill');
we.className=`wx ${wx.level}${wx.level==='calm'?' hidden':''}`;we.textContent=wx.text;$('hud-timer').textContent=fmt(st.flightTime);
const hd=wrapDeg(st.heading*180/Math.PI);$('hud-hdg').textContent=String(Math.round(hd)).padStart(3,'0');
drawHdg(hd,wp?wrapDeg(Math.atan2(wp.x-st.x,-(wp.z-st.z))*180/Math.PI):null);drawMap(st,items,wp);
$('hud-wind').textContent=`WIND ${String(Math.round(st.windSpeedMs*MS_TO_KTS)).padStart(2,'0')}KT/${String(Math.round(wrapDeg(st.windDirRad*180/Math.PI))).padStart(3,'0')}°`;
$('hud-dist').textContent=`WP ${wp?Math.round(Math.hypot(wp.x-st.x,wp.z-st.z)):0}m`;$('hud-spd').textContent=String(Math.round(st.speed*MS_TO_KTS));
const thr=Math.round(st.throttle*100),fl=Math.round(st.fuel*100),hl=Math.round(st.hull*100);
$('hud-thr').textContent=`${thr}%`;$('bar-thr').style.width=`${thr}%`;
$('hud-fuel').textContent=`${fl}%`;$('bar-fuel').style.width=`${fl}%`;$('bar-fuel').className=`bf ${fl<22?'fill-red':'fill-cyan'}`;
$('hud-hull').textContent=`${hl}%`;$('bar-hull').style.width=`${hl}%`;$('bar-hull').className=`bf ${hl<45?'fill-red':'fill-green'}`;
$('hud-g').textContent=st.gLoad.toFixed(1);$('hud-aoa').textContent=`${st.aoaDeg.toFixed(1)}°`;$('hud-ground-badge').classList.toggle('hidden',!st.onRunway);
$('hud-alt').textContent=String(Math.round(st.y*M_TO_FT));$('hud-alt-m').textContent=`${Math.round(st.y)} m MSL`;
const vs=Math.round(st.vy*MPS_TO_FPM);$('hud-vsi').textContent=`${vs>=0?'+':''}${vs} FPM`;
$('pill-gear').textContent=st.gearDown?'GEAR DN':'GEAR UP';$('pill-gear').className=`pill ${st.gearDown?'pill-on':''}`;
$('pill-flap').textContent=`FLAP ${st.flaps}`;$('pill-flap').className=`pill ${st.flaps>0?'pill-amber':''}`;
$('pill-cam').textContent=cm.toUpperCase();$('hud-cam-short').textContent='Cam';
$('pill-yoke').textContent=yk?'YOKE':'KEYS';$('pill-yoke').className=`pill ${yk?'pill-cyan':''}`;
const al=st.isStalling?'STALL — NOSE DOWN':st.lowAltWarn?'PULL UP — TERRAIN':st.fuel<.16&&!st.onRunway?'LOW FUEL':'';
$('alert-banner').textContent=al;$('alert-banner').classList.toggle('hidden',!al);
$('toast-banner').textContent=toast;$('toast-banner').classList.toggle('hidden',!toast);
$('boresight').classList.toggle('hidden',cm==='cockpit');updWp(cam,wp,st);
}
function showDebrief(rp,cr,cb){
$('debrief-eyebrow').textContent=rp.eyebrow;$('debrief-title').textContent=rp.title;$('debrief-mission').textContent=rp.missionLabel;
const g=$('debrief-grade'),gr=rp.grade.toLowerCase();g.textContent=rp.grade;g.className=`gb ${gr==='s'?'gs-s':'grade-'+gr}`;
$('d-score').textContent=String(rp.score);$('d-cr').textContent=`+${rp.creditsEarned.toLocaleString('en-US')} CR`;
$('d-vsi').textContent=rp.vsiText;$('d-vsi').className=`dv ${rp.vsiClass==='val-green'?'vgr':rp.vsiClass==='val-amber'?'vam':'val-red'}`;
$('d-fh').textContent=`${Math.round(rp.fuel*100)}% / ${Math.round(rp.hull*100)}%`;$('d-bank').textContent=`${cr.credits.toLocaleString('en-US')} CR`;$('debrief-note').textContent=rp.note;
const fl=$('debrief-fleet');fl.innerHTML='';AIRCRAFT_FLEET.forEach((a)=>{const b=document.createElement('button');b.type='button';b.className=`fleet-btn${cr.selectedId===a.id?' active':''}`;b.innerHTML=`<span class="f-n">${a.name}</span><span class="f-s">${cr.ownedAircraft.includes(a.id)?'READY':a.cost+' CR'}</span>`;b.onclick=()=>cb.onSelectAircraft(a.id);fl.appendChild(b)});
const rf=$('debrief-refits');rf.innerHTML='';[...cr.refits.slice(0,4),...REFIT_CATALOG.map((r)=>r.id).filter((i)=>!cr.refits.includes(i)).slice(0,2)].forEach((id)=>{const r=REFIT_CATALOG.find((x)=>x.id===id);if(!r)return;const on=cr.refits.includes(id),sp=document.createElement('span');sp.className=`refit-chip${on?'':' off'}`;sp.textContent=on?`${r.label} ✓`:r.label;rf.appendChild(sp)});
const so=$('debrief-sorties');so.innerHTML='';rp.sorties.forEach((s)=>{const b=document.createElement('button');b.type='button';b.className=`chip-btn${s.id===rp.sortieId?' active':''}`;b.textContent=`S${s.id+1}${cr.completedSorties.includes(s.id)?'✓':''}`;b.onclick=()=>cb.onLaunch(s.id);so.appendChild(b)});
}
return{setUiMode,update,showDebrief};
}
