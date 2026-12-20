import { AERO } from './config.js';
const KEY='suncrest_career_v4';
export const AIRCRAFT_FLEET=[
{ id: 'kestrel',name: 'Kestrel-9',role: 'Twin-Boom Bush STOL',cost: 0,span: 1.0,bodyCol: 0xf2f0ea,accentCol: 0x13283d,tipCol: 0xd9412d,stats:{thrust: 1.0,fuel: 1.0,stall: 1.0,armor: 1.0,agility: 1.0,speed: 1.0,dropCap: 1.0}},
{ id: 'albatross',name: 'Albatross-4',role: 'Heavy Cargo Long-Range',cost: 2200,span: 1.18,bodyCol: 0xe6e9ec,accentCol: 0x1a4d5c,tipCol: 0xe08d2b,stats:{thrust: 1.08,fuel: 1.48,stall: 0.90,armor: 1.38,agility: 0.78,speed: 0.94,dropCap: 1.5}},
{ id: 'swift',name: 'Swift-X',role: 'Canyon Aerobatic Racer',cost: 3400,span: 0.86,bodyCol: 0xf6f6f8,accentCol: 0x1c2233,tipCol: 0x1fb6d4,stats:{thrust: 1.28,fuel: 0.84,stall: 1.08,armor: 0.86,agility: 1.32,speed: 1.22,dropCap: 0.9}},
];
export const REFIT_CATALOG=[
{ id: 'aux',label: 'AUX TANK',name: 'Aux Fuel Cell',cost: 500,effect: '+28% fuel range',mod:{fuel: 0.28}},
{ id: 'turbo',label: 'TURBO PROP',name: 'Turbo Feather Prop',cost: 650,effect: '+16% climb thrust',mod:{thrust: 0.16}},
{ id: 'slat',label: 'STOL SLATS',name: 'Leading-Edge Slats',cost: 550,effect: '-14% stall speed',mod:{stall: -0.14}},
{ id: 'gear', label: 'TUNDRA GEAR', name: 'Tundra Shock Gear', cost: 600, effect: '+2.6 m/s impact tol', mod: { gearTol: 2.6 } },
{ id: 'armor',label: 'KEVLAR SKIN',name: 'Kevlar Belly Plate',cost: 750,effect: '+30% hull armor',mod:{armor: 0.30}},
{ id: 'radar',label: 'STORM RADAR',name: 'Shear Dampener',cost: 800,effect: '-38% storm buffet',mod:{stability: 0.38}},
{ id: 'winch',label: 'CARGO WINCH',name: 'Relay Winch Rig',cost: 700,effect: '+35% drop bonus',mod:{dropBonus: 0.35}},
{ id: 'fadec',label: 'FADEC ECU',name: 'Lean Cruise ECU',cost: 680,effect: '-18% fuel burn',mod:{burnSave: 0.18}},
{ id: 'vortex',label: 'VORTEX TIPS',name: 'Vortex Winglets',cost: 820,effect: '+14% roll agility',mod:{agility: 0.14}},
];
const DEF=() => ({ credits: 1450,selectedId: 'kestrel',ownedAircraft: ['kestrel'],refits: ['aux','turbo','radar'],bestScores: {},completedSorties: []});
export function loadCareerState() {
try {
const r=JSON.parse(localStorage.getItem(KEY) || 'null');
if (!r || typeof r !== 'object') return DEF();
return {
credits: Number.isFinite(r.credits) ? Math.max(0,Math.floor(r.credits)) : 1450,
selectedId: AIRCRAFT_FLEET.some((a) => a.id === r.selectedId) ? r.selectedId : 'kestrel',
ownedAircraft: Array.isArray(r.ownedAircraft) && r.ownedAircraft.length ? [...new Set(['kestrel',...r.ownedAircraft])] : ['kestrel'],
refits: Array.isArray(r.refits) ? r.refits.filter((id) => REFIT_CATALOG.some((x) => x.id === id)) : [],
bestScores: r.bestScores && typeof r.bestScores === 'object' ? r.bestScores : {},
completedSorties: Array.isArray(r.completedSorties) ? r.completedSorties : [],
};
} catch{return DEF();}
}
export function saveCareerState(c){try{localStorage.setItem(KEY,JSON.stringify(c));} catch {} return c;}
export const getAircraftDef=(id) => AIRCRAFT_FLEET.find((a) => a.id === id) || AIRCRAFT_FLEET[0];
export function computeEffectiveAero(career) {
const ac=getAircraftDef(career.selectedId),s=ac.stats;
let fuelCap=s.fuel,thrustMult=s.thrust,stallMult=s.stall,armorMult=s.armor,agilityMult=s.agility;
let gearTol=0,stability=0,dropBonus=0,burnSave=0;
for (const rid of career.refits) {
const m=REFIT_CATALOG.find((r) => r.id === rid)?.mod;if (!m) continue;
if (m.fuel) fuelCap += m.fuel;
if (m.thrust) thrustMult += m.thrust;
if (m.stall) stallMult += m.stall;
if (m.armor) armorMult += m.armor;
if (m.agility) agilityMult += m.agility;
if (m.gearTol) gearTol += m.gearTol;
if (m.stability) stability += m.stability;
if (m.dropBonus) dropBonus += m.dropBonus;
if (m.burnSave) burnSave += m.burnSave;
}
return {
aircraft: ac,
maxThrust: AERO.maxThrust*thrustMult,
maxSpeed: AERO.maxSpeed*s.speed*(1+(thrustMult-1)*0.25),
stallClean: AERO.stallSpeedClean*Math.max(0.68,stallMult),
stallFlaps: AERO.stallSpeedFlaps*Math.max(0.68,stallMult),
fuelBurnScale: Math.max(0.45,(1-Math.min(0.45,burnSave)) / fuelCap),
rollRate: AERO.rollRate*agilityMult,
hardLandingVsi: AERO.hardLandingVsi-gearTol,
crashLandingVsi: AERO.crashLandingVsi-gearTol*1.15,
damageScale: 1 / armorMult,
stormDamp: Math.max(0.35,1-Math.min(0.65,stability)),
dropMult: s.dropCap*(1+dropBonus),
};
}
export function selectAircraft(career,id) {
const ac=getAircraftDef(id);
if (career.ownedAircraft.includes(ac.id)){career.selectedId=ac.id;saveCareerState(career);return{ok: true,msg: `SELECTED ${ac.name.toUpperCase()}`};}
if (career.credits < ac.cost) return{ok: false,msg: `NEED ${ac.cost} CR`};
career.credits -= ac.cost;career.ownedAircraft.push(ac.id);career.selectedId=ac.id;saveCareerState(career);
return{ok: true,msg: `UNLOCKED ${ac.name.toUpperCase()}`};
}
export function purchaseRefit(career,id) {
const r=REFIT_CATALOG.find((x) => x.id === id);
if (!r) return{ok: false,msg: 'UNKNOWN REFIT'};
if (career.refits.includes(r.id)) return{ok: false,msg: `${r.label} INSTALLED`};
if (career.credits < r.cost) return{ok: false,msg: `NEED ${r.cost} CR`};
career.credits -= r.cost;career.refits.push(r.id);saveCareerState(career);
return{ok: true,msg: `FITTED ${r.label}`};
}
export function recordSortieResult(career,sortieId,score,creditsEarned,landed) {
career.credits += Math.max(0,Math.round(creditsEarned));
if (score > (career.bestScores[sortieId] || 0)) career.bestScores[sortieId]=score;
if (landed && !career.completedSorties.includes(sortieId)) career.completedSorties.push(sortieId);
return saveCareerState(career);
}
export function activeRefitTag(career) {
const labels=career.refits.slice(0,2).map((id) => REFIT_CATALOG.find((r) => r.id === id)?.label.split(' ')[0] || id.toUpperCase());
return labels.length ? labels.join('+') : 'STOCK';
}
