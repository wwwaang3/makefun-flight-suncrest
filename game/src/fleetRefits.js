import{AERO}from'./config.js';
const KEY='suncrest_career_v4';
export const AIRCRAFT_FLEET=[
{id:'kestrel',name:'Kestrel-9',role:'Twin-Boom Bush STOL',cost:0,span:1,bodyCol:0xf2f0ea,accentCol:0x13283d,tipCol:0xd9412d,stats:{thrust:1,fuel:1,stall:1,armor:1,agility:1,speed:1,dropCap:1}},
{id:'albatross',name:'Albatross-4',role:'Heavy Cargo Long-Range',cost:2200,span:1.18,bodyCol:0xe6e9ec,accentCol:0x1a4d5c,tipCol:0xe08d2b,stats:{thrust:1.08,fuel:1.48,stall:.9,armor:1.38,agility:.78,speed:.94,dropCap:1.5}},
{id:'swift',name:'Swift-X',role:'Canyon Aerobatic Racer',cost:3400,span:.86,bodyCol:0xf6f6f8,accentCol:0x1c2233,tipCol:0x1fb6d4,stats:{thrust:1.28,fuel:.84,stall:1.08,armor:.86,agility:1.32,speed:1.22,dropCap:.9}},
];
export const REFIT_CATALOG=[
{id:'aux',label:'AUX TANK',name:'Aux Fuel Cell',cost:500,effect:'+28% fuel',mod:{fuel:.28}},
{id:'turbo',label:'TURBO PROP',name:'Turbo Prop',cost:650,effect:'+16% thrust',mod:{thrust:.16}},
{id:'slat',label:'STOL SLATS',name:'Edge Slats',cost:550,effect:'-14% stall',mod:{stall:-.14}},
{id:'gear',label:'TUNDRA GEAR',name:'Shock Gear',cost:600,effect:'+2.6 m/s tol',mod:{gearTol:2.6}},
{id:'armor',label:'KEVLAR SKIN',name:'Belly Plate',cost:750,effect:'+30% armor',mod:{armor:.3}},
{id:'radar',label:'STORM RADAR',name:'Shear Damp',cost:800,effect:'-38% buffet',mod:{stability:.38}},
{id:'winch',label:'CARGO WINCH',name:'Winch Rig',cost:700,effect:'+35% drop',mod:{dropBonus:.35}},
{id:'fadec',label:'FADEC ECU',name:'Lean ECU',cost:680,effect:'-18% burn',mod:{burnSave:.18}},
{id:'vortex',label:'VORTEX TIPS',name:'Winglets',cost:820,effect:'+14% roll',mod:{agility:.14}},
];
const DEF=()=>({credits:1450,selectedId:'kestrel',ownedAircraft:['kestrel'],refits:['aux','turbo','radar'],bestScores:{},completedSorties:[]});
export const getAircraftDef=(id)=>AIRCRAFT_FLEET.find((a)=>a.id===id)||AIRCRAFT_FLEET[0];
export function saveCareerState(c){try{localStorage.setItem(KEY,JSON.stringify(c))}catch{}return c}
export function loadCareerState(){
try{const r=JSON.parse(localStorage.getItem(KEY)||'null');if(!r||typeof r!=='object')return DEF();
return{credits:Number.isFinite(r.credits)?Math.max(0,Math.floor(r.credits)):1450,selectedId:AIRCRAFT_FLEET.some((a)=>a.id===r.selectedId)?r.selectedId:'kestrel',ownedAircraft:Array.isArray(r.ownedAircraft)&&r.ownedAircraft.length?[...new Set(['kestrel',...r.ownedAircraft])]:['kestrel'],refits:Array.isArray(r.refits)?r.refits.filter((i)=>REFIT_CATALOG.some((x)=>x.id===i)):[],bestScores:r.bestScores&&typeof r.bestScores==='object'?r.bestScores:{},completedSorties:Array.isArray(r.completedSorties)?r.completedSorties:[]}}catch{return DEF()}
}
export function computeEffectiveAero(c){
const ac=getAircraftDef(c.selectedId),s=ac.stats;
let fc=s.fuel,tm=s.thrust,sm=s.stall,am=s.armor,gm=s.agility,gt=0,st=0,db=0,bs=0;
for(const id of c.refits){const m=REFIT_CATALOG.find((r)=>r.id===id)?.mod;if(!m)continue;fc+=m.fuel||0;tm+=m.thrust||0;sm+=m.stall||0;am+=m.armor||0;gm+=m.agility||0;gt+=m.gearTol||0;st+=m.stability||0;db+=m.dropBonus||0;bs+=m.burnSave||0}
return{aircraft:ac,maxThrust:AERO.maxThrust*tm,maxSpeed:AERO.maxSpeed*s.speed*(1+(tm-1)*.25),stallClean:AERO.stallSpeedClean*Math.max(.68,sm),stallFlaps:AERO.stallSpeedFlaps*Math.max(.68,sm),fuelBurnScale:Math.max(.45,(1-Math.min(.45,bs))/fc),rollRate:AERO.rollRate*gm,hardLandingVsi:AERO.hardLandingVsi-gt,crashLandingVsi:AERO.crashLandingVsi-gt*1.15,damageScale:1/am,stormDamp:Math.max(.35,1-Math.min(.65,st)),dropMult:s.dropCap*(1+db)};
}
export function selectAircraft(c,id){
const a=getAircraftDef(id);
if(c.ownedAircraft.includes(a.id)){c.selectedId=a.id;saveCareerState(c);return{ok:true,msg:`SELECTED ${a.name.toUpperCase()}`}}
if(c.credits<a.cost)return{ok:false,msg:`NEED ${a.cost} CR`};
c.credits-=a.cost;c.ownedAircraft.push(a.id);c.selectedId=a.id;saveCareerState(c);return{ok:true,msg:`UNLOCKED ${a.name.toUpperCase()}`};
}
export function purchaseRefit(c,id){
const r=REFIT_CATALOG.find((x)=>x.id===id);
if(!r)return{ok:false,msg:'UNKNOWN REFIT'};
if(c.refits.includes(r.id))return{ok:false,msg:`${r.label} INSTALLED`};
if(c.credits<r.cost)return{ok:false,msg:`NEED ${r.cost} CR`};
c.credits-=r.cost;c.refits.push(r.id);saveCareerState(c);return{ok:true,msg:`FITTED ${r.label}`};
}
export function recordSortieResult(c,id,sc,cr,ok){
c.credits+=Math.max(0,Math.round(cr));if(sc>(c.bestScores[id]||0))c.bestScores[id]=sc;
if(ok&&!c.completedSorties.includes(id))c.completedSorties.push(id);return saveCareerState(c);
}
export const activeRefitTag=(c)=>c.refits.slice(0,2).map((i)=>REFIT_CATALOG.find((r)=>r.id===i)?.label.split(' ')[0]||i.toUpperCase()).join('+')||'STOCK';
