export const WEATHER_PRESETS={
clear:{label: 'CLEAR',storm: 0.0,base: 2.6,gust: 1.2,dir: 5.4,shift: 0.22,thermal: 1.0},
thermal:{label: 'THERMAL',storm: 0.0,base: 3.4,gust: 2.1,dir: 4.9,shift: 0.35,thermal: 3.6},
front:{label: 'CROSSWIND',storm: 0.32,base: 6.4,gust: 3.8,dir: 3.3,shift: 0.45,thermal: 1.8},
squall:{label: 'SQUALL',storm: 1.0,base: 9.2,gust: 5.6,dir: 4.5,shift: 0.65,thermal: 2.2},
glacier:{label: 'GLACIER',storm: 0.18,base: 5.8,gust: 3.2,dir: 5.9,shift: 0.30,thermal: 4.2},
duskIfr:{label: 'DUSK IFR',storm: 0.08,base: 4.2,gust: 1.8,dir: 3.6,shift: 0.18,thermal: 0.8},
};
const THERMAL_CORES=[
{ x: 260,z: -380,r: 210,lift: 1.0},
{ x: 760,z: -560,r: 260,lift: 1.25},
{ x: 480,z: -760,r: 240,lift: 1.15},
{ x: 1020,z: -420,r: 220,lift: 0.9},
];
export function sampleWindAndThermals(x,y,z,preset,elapsed,stormDamp=1.0) {
const w=WEATHER_PRESETS[preset] || preset || WEATHER_PRESETS.clear;
const wave=Math.sin(elapsed*0.68)*0.58+Math.sin(elapsed*1.85+x*0.004)*0.42;
const dirRad=w.dir+Math.sin(elapsed*0.24+z*0.002)*w.shift;
const speedMs=Math.max(1.0,w.base+wave*w.gust*(0.65+0.35*stormDamp));
let thermalVy=0;
for (const tc of THERMAL_CORES) {
const d=Math.hypot(x-tc.x,z-tc.z);
if (d < tc.r && y < 380) {
const band=1-d / tc.r;
thermalVy=Math.max(thermalVy,band*band*w.thermal*tc.lift*(0.8+0.2*Math.sin(elapsed*1.2+tc.x)));
}
}
return{dirRad,speedMs,thermalVy,storm: w.storm,label: w.label};
}
export function computeSquallShear(x,y,z,preset,elapsed,stormDamp=1.0) {
const w=WEATHER_PRESETS[preset] || preset || WEATHER_PRESETS.clear;
if (w.gust < 2.5) return{rollKick: 0,pitchKick: 0,shearKts: 0};
const cell=Math.sin(elapsed*2.9+x*0.009)*Math.cos(elapsed*1.7+z*0.008);
const amp=Math.max(0,w.gust-2.0)*0.016*stormDamp*(y < 240 ? 1.15 : 0.85);
return{rollKick: cell*amp*2.2,pitchKick: Math.sin(elapsed*3.7)*amp,shearKts: Math.round(Math.abs(cell)*w.gust*2.4)};
}
export function evaluateWeatherHazard(windSpeedMs,shearKts,thermalVy,label) {
if (shearKts >= 9 || windSpeedMs >= 11.5) return{text: `SHEAR ${shearKts}KT`,level: 'shear'};
if (windSpeedMs >= 8.2) return{text: `${label} ${Math.round(windSpeedMs*1.9438)}KT`,level: 'storm'};
if (thermalVy >= 1.4) return{text: `THERMAL +${thermalVy.toFixed(1)}`,level: 'thermal'};
return{text: `${label} ${Math.round(windSpeedMs*1.9438)}KT`,level: 'calm'};
}
