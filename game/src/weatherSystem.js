export const WEATHER_PRESETS={
clear:{label:'CLEAR',storm:0,base:2.6,gust:1.2,dir:5.4,shift:.22,thermal:1},
thermal:{label:'THERMAL',storm:0,base:3.4,gust:2.1,dir:4.9,shift:.35,thermal:3.6},
front:{label:'CROSSWIND',storm:.32,base:6.4,gust:3.8,dir:3.3,shift:.45,thermal:1.8},
squall:{label:'SQUALL',storm:1,base:9.2,gust:5.6,dir:4.5,shift:.65,thermal:2.2},
glacier:{label:'GLACIER',storm:.18,base:5.8,gust:3.2,dir:5.9,shift:.3,thermal:4.2},
duskIfr:{label:'DUSK IFR',storm:.08,base:4.2,gust:1.8,dir:3.6,shift:.18,thermal:.8},
};
const CORES=[[260,-380,210,1],[760,-560,260,1.25],[480,-760,240,1.15],[1020,-420,220,.9]];
const getW=(p)=>WEATHER_PRESETS[p]||p||WEATHER_PRESETS.clear;
export function sampleWindAndThermals(x,y,z,preset,t,damp=1){
const w=getW(preset),wv=Math.sin(t*.68)*.58+Math.sin(t*1.85+x*.004)*.42;
let tv=0;for(const[cx,cz,r,l]of CORES){const d=Math.hypot(x-cx,z-cz);if(d<r&&y<380)tv=Math.max(tv,(1-d/r)**2*w.thermal*l*(.8+.2*Math.sin(t*1.2+cx)))}
return{dirRad:w.dir+Math.sin(t*.24+z*.002)*w.shift,speedMs:Math.max(1,w.base+wv*w.gust*(.65+.35*damp)),thermalVy:tv,storm:w.storm,label:w.label};
}
export function computeSquallShear(x,y,z,preset,t,damp=1){
const w=getW(preset);if(w.gust<2.5)return{rollKick:0,pitchKick:0,shearKts:0};
const c=Math.sin(t*2.9+x*.009)*Math.cos(t*1.7+z*.008),a=Math.max(0,w.gust-2)*.016*damp*(y<240?1.15:.85);
return{rollKick:c*a*2.2,pitchKick:Math.sin(t*3.7)*a,shearKts:Math.round(Math.abs(c)*w.gust*2.4)};
}
export const evaluateWeatherHazard=(wm,sk,tv,lb)=>sk>=9||wm>=11.5?{text:`SHEAR ${sk}KT`,level:'shear'}:wm>=8.2?{text:`${lb} ${Math.round(wm*1.9438)}KT`,level:'storm'}:tv>=1.4?{text:`THERMAL +${tv.toFixed(1)}`,level:'thermal'}:{text:`${lb} ${Math.round(wm*1.9438)}KT`,level:'calm'};
