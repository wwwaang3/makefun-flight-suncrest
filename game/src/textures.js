import * as THREE from '../vendor/three.module.min.js';
import { seededRng } from './config.js';

function makeCanvas(w, h) {
 const c = document.createElement('canvas');
 c.width = w;
 c.height = h;
 return { c, ctx: c.getContext('2d') };
}

function finalizeTex(canvas, srgb = true, repeatX = 1, repeatY = 1) {
 const t = new THREE.CanvasTexture(canvas);
 if (srgb) t.colorSpace = THREE.SRGBColorSpace;
 t.anisotropy = 8;
 if (repeatX > 1 || repeatY > 1) {
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeatX, repeatY);
 }
 return t;
}

export function createTerrainDetailTex() {
 const sz = 256;
 const alb = makeCanvas(sz, sz);
 const bmp = makeCanvas(sz, sz);
 const rng = seededRng(3101);
 alb.ctx.fillStyle = '#c8cec4';
 alb.ctx.fillRect(0, 0, sz, sz);
 bmp.ctx.fillStyle = '#808080';
 bmp.ctx.fillRect(0, 0, sz, sz);
 for (let i = 0; i < 4200; i++) {
  const x = rng() * sz, y = rng() * sz, r = 0.8 + rng() * 3.8;
  const d = Math.floor((rng() - 0.5) * 46);
  alb.ctx.fillStyle = `rgba(${198 + d},${202 + d},${190 + d},0.28)`;
  alb.ctx.beginPath(); alb.ctx.arc(x, y, r, 0, 6.28); alb.ctx.fill();
  bmp.ctx.fillStyle = `rgba(${128 + d * 2},${128 + d * 2},${128 + d * 2},0.35)`;
  bmp.ctx.beginPath(); bmp.ctx.arc(x, y, r * 0.9, 0, 6.28); bmp.ctx.fill();
 }
 // Subtle mossy strata streaks
 for (let i = 0; i < 90; i++) {
  const y = rng() * sz, h = 2 + rng() * 5;
  alb.ctx.fillStyle = rng() > 0.5 ? 'rgba(130,148,120,0.16)' : 'rgba(235,232,222,0.14)';
  alb.ctx.fillRect(0, y, sz, h);
  bmp.ctx.fillStyle = 'rgba(70,70,70,0.18)';
  bmp.ctx.fillRect(0, y, sz, h * 0.5);
 }
 return { map: finalizeTex(alb.c, true, 28, 28), bumpMap: finalizeTex(bmp.c, false, 28, 28) };
}

export function createRockCliffTex() {
 const sz = 256;
 const alb = makeCanvas(sz, sz);
 const bmp = makeCanvas(sz, sz);
 const rng = seededRng(4419);
 alb.ctx.fillStyle = '#7e7366';
 alb.ctx.fillRect(0, 0, sz, sz);
 bmp.ctx.fillStyle = '#7f7f7f';
 bmp.ctx.fillRect(0, 0, sz, sz);
 // Stratified basalt & ochre sediment bands
 for (let y = 0; y < sz; y += 6) {
  const tone = 82 + Math.floor(rng() * 56);
  const warm = Math.floor(rng() * 20);
  alb.ctx.fillStyle = `rgba(${tone + warm},${tone + Math.floor(warm * 0.4)},${tone - 8},0.55)`;
  alb.ctx.fillRect(0, y, sz, 4 + rng() * 5);
  const bv = 55 + Math.floor(rng() * 140);
  bmp.ctx.fillStyle = `rgba(${bv},${bv},${bv},0.6)`;
  bmp.ctx.fillRect(0, y, sz, 3 + rng() * 3);
 }
 // Vertical fracture cracks + moss ledges
 for (let i = 0; i < 65; i++) {
  const x = rng() * sz;
  alb.ctx.strokeStyle = 'rgba(38,34,30,0.42)';
  alb.ctx.lineWidth = 1 + rng() * 2;
  alb.ctx.beginPath(); alb.ctx.moveTo(x, 0); alb.ctx.lineTo(x + (rng() - 0.5) * 18, sz); alb.ctx.stroke();
  bmp.ctx.strokeStyle = 'rgba(20,20,20,0.65)';
  bmp.ctx.beginPath(); bmp.ctx.moveTo(x, 0); bmp.ctx.lineTo(x + (rng() - 0.5) * 18, sz); bmp.ctx.stroke();
 }
 for (let i = 0; i < 18; i++) {
  alb.ctx.fillStyle = 'rgba(66,102,58,0.42)';
  alb.ctx.fillRect(rng() * sz, rng() * sz, 28 + rng() * 50, 4 + rng() * 4);
 }
 return { map: finalizeTex(alb.c, true, 3, 2), bumpMap: finalizeTex(bmp.c, false, 3, 2) };
}

export function createRunwayPbr() {
 const w = 2048, h = 256;
 const alb = makeCanvas(w, h);
 const rgh = makeCanvas(w, h);
 const bmp = makeCanvas(w, h);
 const rng = seededRng(9027);

 alb.ctx.fillStyle = '#2d333b'; alb.ctx.fillRect(0, 0, w, h);
 rgh.ctx.fillStyle = '#b8b8b8'; rgh.ctx.fillRect(0, 0, w, h);
 bmp.ctx.fillStyle = '#808080'; bmp.ctx.fillRect(0, 0, w, h);

 // Subtle wet sunset sheen patches down runway center
 for (let i = 0; i < 24; i++) {
  const px = rng() * w, py = 40 + rng() * (h - 80), rx = 60 + rng() * 140;
  const g = rgh.ctx.createRadialGradient(px, py, 8, px, py, rx);
  g.addColorStop(0, 'rgba(65,65,65,0.65)');
  g.addColorStop(1, 'rgba(180,180,180,0)');
  rgh.ctx.fillStyle = g;
  rgh.ctx.fillRect(px - rx, py - rx, rx * 2, rx * 2);
 }
 // Asphalt aggregate noise
 for (let i = 0; i < 8500; i++) {
  const x = rng() * w, y = rng() * h, v = 34 + Math.floor(rng() * 34);
  alb.ctx.fillStyle = `rgba(${v},${v + 2},${v + 6},0.26)`;
  alb.ctx.fillRect(x, y, 2 + rng() * 3, 2);
  const bv = 90 + Math.floor(rng() * 76);
  bmp.ctx.fillStyle = `rgba(${bv},${bv},${bv},0.35)`;
  bmp.ctx.fillRect(x, y, 2, 2);
 }
 // Heavy rubber touchdown skid tracks
 for (const tx of [330, w - 330]) {
  const grad = alb.ctx.createRadialGradient(tx, h / 2, 12, tx, h / 2, 210);
  grad.addColorStop(0, 'rgba(14,16,20,0.78)');
  grad.addColorStop(1, 'rgba(14,16,20,0)');
  alb.ctx.fillStyle = grad;
  alb.ctx.fillRect(tx - 210, 26, 420, h - 52);
 }
 // Crisp painted markings
 const c = alb.ctx;
 c.fillStyle = '#ece9df';
 c.fillRect(14, 15, w - 28, 7);
 c.fillRect(14, h - 22, w - 28, 7);
 c.fillStyle = '#d9993a';
 c.fillRect(14, 2, w - 28, 4);
 c.fillRect(14, h - 6, w - 28, 4);
 c.fillStyle = '#f3f4f6';
 for (const xStart of [28, w - 122]) {
  for (let i = 0; i < 8; i++) {
   const y = 29 + i * 25.5 + (i === 3 ? -3 : i === 4 ? 3 : 0);
   c.fillRect(xStart, y, 92, 14);
  }
 }
 for (let x = 270; x < w - 270; x += 110) c.fillRect(x, h / 2 - 4, 62, 8);
 for (const ax of [360, w - 455]) {
  c.fillRect(ax, 46, 95, 22); c.fillRect(ax, h - 68, 95, 22);
  c.fillRect(ax + 150, 56, 52, 12); c.fillRect(ax + 150, h - 68, 52, 12);
 }
 const drawNum = (txt, x, rot) => {
  c.save(); c.translate(x, h / 2); c.rotate(rot);
  c.fillStyle = '#f6f7f9'; c.font = 'bold 104px ui-monospace, Menlo, monospace';
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(txt, 0, 0);
  c.restore();
 };
 drawNum('09', 192, Math.PI / 2);
 drawNum('27', w - 192, -Math.PI / 2);
 return {
  map: finalizeTex(alb.c, true),
  roughnessMap: finalizeTex(rgh.c, false),
  bumpMap: finalizeTex(bmp.c, false),
 };
}

export function createHangarTex() {
 const sz = 256;
 const alb = makeCanvas(sz, sz);
 const bmp = makeCanvas(sz, sz);
 alb.ctx.fillStyle = '#cfd3d6'; alb.ctx.fillRect(0, 0, sz, sz);
 bmp.ctx.fillStyle = '#808080'; bmp.ctx.fillRect(0, 0, sz, sz);
 for (let x = 0; x < sz; x += 8) {
  alb.ctx.fillStyle = x % 16 === 0 ? 'rgba(90,100,112,0.18)' : 'rgba(255,255,255,0.16)';
  alb.ctx.fillRect(x, 0, 4, sz);
  bmp.ctx.fillStyle = x % 16 === 0 ? '#505050' : '#b4b4b4';
  bmp.ctx.fillRect(x, 0, 4, sz);
 }
 // Subtle lower weathering grime
 const g = alb.ctx.createLinearGradient(0, sz * 0.55, 0, sz);
 g.addColorStop(0, 'rgba(42,40,36,0)'); g.addColorStop(1, 'rgba(42,40,36,0.34)');
 alb.ctx.fillStyle = g; alb.ctx.fillRect(0, 0, sz, sz);
 return { map: finalizeTex(alb.c, true, 3, 1), bumpMap: finalizeTex(bmp.c, false, 3, 1) };
}

export function createAircraftLiveryTex() {
 const w = 512, h = 256;
 const alb = makeCanvas(w, h);
 const bmp = makeCanvas(w, h);
 const c = alb.ctx;
 c.fillStyle = '#edf0f4'; c.fillRect(0, 0, w, h);
 // Subtle brushed aluminum grain
 const rng = seededRng(1903);
 for (let y = 0; y < h; y += 2) {
  c.fillStyle = `rgba(${180 + Math.floor(rng() * 40)},${185 + Math.floor(rng() * 40)},${195 + Math.floor(rng() * 40)},0.14)`;
  c.fillRect(0, y, w, 1);
 }
 // Crisp navy + crimson racing trim stripes
 c.fillStyle = '#13283d'; c.fillRect(0, 108, w, 34);
 c.fillStyle = '#d9412d'; c.fillRect(0, 144, w, 16);
 c.fillStyle = '#e89d3c'; c.fillRect(0, 102, w, 4);
 // Panel seam lines & rivets
 c.strokeStyle = 'rgba(28,36,46,0.28)'; c.lineWidth = 1.5;
 bmp.ctx.fillStyle = '#808080'; bmp.ctx.fillRect(0, 0, w, h);
 bmp.ctx.strokeStyle = '#383838'; bmp.ctx.lineWidth = 1.5;
 for (let x = 64; x < w; x += 64) {
  c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke();
  bmp.ctx.beginPath(); bmp.ctx.moveTo(x, 0); bmp.ctx.lineTo(x, h); bmp.ctx.stroke();
  for (let y = 16; y < h; y += 24) {
   c.fillStyle = 'rgba(30,40,52,0.3)';
   c.fillRect(x + 4, y, 2, 2);
   bmp.ctx.fillStyle = '#484848';
   bmp.ctx.fillRect(x + 4, y, 2, 2);
  }
 }
 return { map: finalizeTex(alb.c, true), bumpMap: finalizeTex(bmp.c, false) };
}

export function createPropBlurTex() {
 const sz = 256;
 const { c, ctx } = makeCanvas(sz, sz);
 const cx = sz / 2, cy = sz / 2;
 // Soft radial translucent prop wash disc
 const rg = ctx.createRadialGradient(cx, cy, 12, cx, cy, 124);
 rg.addColorStop(0.0, 'rgba(35,40,48,0.28)');
 rg.addColorStop(0.25, 'rgba(210,224,240,0.16)');
 rg.addColorStop(0.78, 'rgba(235,244,255,0.22)');
 rg.addColorStop(0.89, 'rgba(235,84,56,0.34)');
 rg.addColorStop(0.95, 'rgba(255,220,165,0.22)');
 rg.addColorStop(1.0, 'rgba(255,255,255,0)');
 ctx.fillStyle = rg;
 ctx.beginPath(); ctx.arc(cx, cy, 124, 0, 6.283); ctx.fill();
 // Smooth 3-sector motion-blur arcs (zero hard boxy bar!)
 for (let i = 0; i < 3; i++) {
  ctx.save(); ctx.translate(cx, cy); ctx.rotate((i * Math.PI * 2) / 3);
  const ag = ctx.createLinearGradient(-32, 0, 32, 0);
  ag.addColorStop(0, 'rgba(30,36,44,0)');
  ag.addColorStop(0.5, 'rgba(36,42,52,0.26)');
  ag.addColorStop(1, 'rgba(30,36,44,0)');
  ctx.fillStyle = ag;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, 118, -0.34, 0.34); ctx.closePath(); ctx.fill();
  ctx.restore();
 }
 return finalizeTex(c, true);
}

export function createCloudPuffTex() {
 const sz = 256;
 const { c, ctx } = makeCanvas(sz, sz);
 const blobs = [
  [128, 122, 68, 0.72], [84, 138, 52, 0.62], [174, 136, 54, 0.62],
  [108, 96, 48, 0.66], [154, 102, 46, 0.58], [60, 154, 38, 0.42], [198, 150, 36, 0.42],
 ];
 for (const [bx, by, r, a] of blobs) {
  const g = ctx.createRadialGradient(bx, by - r * 0.2, r * 0.1, bx, by, r);
  g.addColorStop(0, `rgba(255,250,242,${a})`);
  g.addColorStop(0.55, `rgba(248,224,200,${a * 0.55})`);
  g.addColorStop(1, 'rgba(200,185,205,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(bx, by, r, 0, 6.283); ctx.fill();
 }
 return finalizeTex(c, true);
}

export function createSmokePuffTex() {
 const sz = 128;
 const { c, ctx } = makeCanvas(sz, sz);
 const lobes = [[64, 64, 42, 0.65], [48, 56, 30, 0.42], [80, 70, 32, 0.38], [62, 48, 28, 0.32]];
 for (const [x, y, r, a] of lobes) {
  const g = ctx.createRadialGradient(x, y, 2, x, y, r);
  g.addColorStop(0, `rgba(255,255,255,${a})`);
  g.addColorStop(0.55, `rgba(235,238,242,${a * 0.48})`);
  g.addColorStop(1, 'rgba(220,225,230,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill();
 }
 return finalizeTex(c, true);
}

export function createGlowSpriteTex(rgb = '255,214,132') {
 const sz = 128;
 const { c, ctx } = makeCanvas(sz, sz);
 const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
 g.addColorStop(0, `rgba(255,255,255,1)`);
 g.addColorStop(0.22, `rgba(${rgb},0.85)`);
 g.addColorStop(0.55, `rgba(${rgb},0.26)`);
 g.addColorStop(1, `rgba(${rgb},0)`);
 ctx.fillStyle = g; ctx.fillRect(0, 0, sz, sz);
 return finalizeTex(c, true);
}

export function createLeatherTex() {
 const sz = 256;
 const { c, ctx } = makeCanvas(sz, sz);
 const rng = seededRng(8802);
 ctx.fillStyle = '#1b1f26'; ctx.fillRect(0, 0, sz, sz);
 for (let i = 0; i < 4200; i++) {
  const v = 22 + Math.floor(rng() * 18);
  ctx.fillStyle = `rgb(${v},${v + 2},${v + 6})`;
  ctx.fillRect(rng() * sz, rng() * sz, 2 + rng() * 2, 2 + rng() * 2);
 }
 // Subtle stitch seam along front edge
 ctx.strokeStyle = 'rgba(218,164,96,0.45)';
 ctx.setLineDash([6, 6]); ctx.lineWidth = 1.6;
 ctx.beginPath(); ctx.moveTo(0, 18); ctx.lineTo(sz, 18); ctx.stroke();
 return finalizeTex(c, true, 4, 1);
}
