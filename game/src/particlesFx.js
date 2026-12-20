import * as THREE from '../vendor/three.module.min.js';
import { seededRng } from './config.js';
import { createSmokePuffTex } from './textures.js';

/**
 * Textured billowing alpha-blended particles (zero hard dots!) for tire smoke,
 * wingtip vapor trails, storm relay flare smoke, ring burst sparks, and water spray.
 */
export function createParticlesFx(scene) {
 const rng = seededRng(5512);
 const maxP = 320;
 const pos = new Float32Array(maxP * 3);
 const col = new Float32Array(maxP * 3);
 const sizes = new Float32Array(maxP);
 const pool = Array.from({ length: maxP }, (_, i) => {
  pos[i * 3 + 1] = -999;
  return { active: false, x: 0, y: -999, z: 0, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 1, r: 1, g: 1, b: 1, size: 1, grow: 0 };
 });

 const geo = new THREE.BufferGeometry();
 geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
 geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
 geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));

 const mat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  vertexColors: true,
  uniforms: { uMap: { value: createSmokePuffTex() }, uScale: { value: 390 } },
  vertexShader: `
   attribute float aSize;
   varying vec3 vColor;
   uniform float uScale;
   void main() {
    vColor = color;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = clamp(aSize * (uScale / max(-mv.z, 1.0)), 1.0, 128.0);
    gl_Position = projectionMatrix * mv;
   }
  `,
  fragmentShader: `
   uniform sampler2D uMap;
   varying vec3 vColor;
   void main() {
    vec4 t = texture2D(uMap, gl_PointCoord);
    if (t.a < 0.03) discard;
    gl_FragColor = vec4(vColor * t.rgb, t.a * 0.56);
   }
  `,
 });

 const pts = new THREE.Points(geo, mat);
 pts.frustumCulled = false;
 scene.add(pts);
 let cursor = 0;

 function emit(o) {
  const p = pool[cursor]; cursor = (cursor + 1) % maxP;
  p.active = true; p.x = o.x; p.y = o.y; p.z = o.z;
  p.vx = o.vx ?? 0; p.vy = o.vy ?? 0; p.vz = o.vz ?? 0;
  p.life = 0; p.maxLife = o.maxLife ?? 1;
  p.r = o.r ?? 1; p.g = o.g ?? 1; p.b = o.b ?? 1;
  p.size = o.size ?? 1.2; p.grow = o.grow ?? 0.6;
 }

 function emitContrailPair(tipL, tipR, intensity = 1, tint = [0.98, 0.96, 0.94]) {
  if (intensity <= 0.1) return;
  for (const wp of [tipL, tipR]) {
   emit({
    x: wp.x, y: wp.y, z: wp.z, vx: (rng() - 0.5) * 0.18, vy: 0.04, vz: (rng() - 0.5) * 0.18,
    maxLife: 1.3 * intensity, r: tint[0], g: tint[1], b: tint[2], size: 0.55, grow: 1.15,
   });
  }
 }

 function emitTireSmoke(x, y, z, count = 18) {
  for (let i = 0; i < count; i++) {
   emit({
    x: x + (rng() - 0.5) * 2.4, y: y + rng() * 0.25, z: z + (rng() - 0.5) * 1.8,
    vx: (rng() - 0.5) * 2.6, vy: 0.45 + rng() * 1.2, vz: (rng() - 0.5) * 2.6,
    maxLife: 1.5 + rng() * 0.9, r: 0.90, g: 0.88, b: 0.86, size: 1.8 + rng() * 1.3, grow: 3.6,
   });
  }
 }

 function emitFlareSmoke(x, y, z, count = 14) {
  for (let i = 0; i < count; i++) {
   emit({
    x: x + (rng() - 0.5) * 3.0, y: y + rng() * 6.0, z: z + (rng() - 0.5) * 3.0,
    vx: -2.2 + (rng() - 0.5) * 1.6, vy: 2.0 + rng() * 2.6, vz: (rng() - 0.5) * 1.8,
    maxLife: 1.8 + rng() * 1.0, r: 0.35, g: 1.0, b: 0.72, size: 2.4 + rng() * 1.8, grow: 4.2,
   });
  }
 }

 function emitRingBurst(x, y, z) {
  for (let i = 0; i < 30; i++) {
   const a = rng() * 6.28, s = 8 + rng() * 18;
   emit({ x, y, z, vx: Math.cos(a) * s, vy: (rng() - 0.3) * s, vz: Math.sin(a) * s, maxLife: 0.9 + rng() * 0.5, r: 1, g: 0.78, b: 0.3, size: 1.9, grow: 1.4 });
  }
 }

 function emitWaterSpray(x, y, z, speed) {
  for (let i = 0; i < Math.min(8, Math.max(2, Math.floor(speed / 12))); i++) {
   emit({ x: x + (rng() - 0.5) * 4, y: y + 0.4, z: z + (rng() - 0.5) * 4, vx: (rng() - 0.5) * 10, vy: 3 + rng() * 6, vz: (rng() - 0.5) * 10, maxLife: 0.9, r: 0.84, g: 0.94, b: 1, size: 2.0, grow: 2.8 });
  }
 }

 function emitExplosion(x, y, z) {
  for (let i = 0; i < 50; i++) {
   const hot = i < 28;
   emit({
    x: x + (rng() - 0.5) * 3, y: y + rng() * 2, z: z + (rng() - 0.5) * 3,
    vx: (rng() - 0.5) * 24, vy: 4 + rng() * 16, vz: (rng() - 0.5) * 24,
    maxLife: hot ? 1.2 : 2.4, r: hot ? 1 : 0.25, g: hot ? 0.42 : 0.25, b: hot ? 0.1 : 0.28, size: hot ? 3.8 : 4.8, grow: 6.0,
   });
  }
 }

 function update(dt) {
  for (let i = 0; i < maxP; i++) {
   const p = pool[i];
   if (!p.active) { pos[i * 3 + 1] = -999; sizes[i] = 0; continue; }
   p.life += dt;
   if (p.life >= p.maxLife) { p.active = false; pos[i * 3 + 1] = -999; sizes[i] = 0; continue; }
   p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
   const t = p.life / p.maxLife, fade = 1 - t * t;
   pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z;
   col[i * 3] = p.r * fade; col[i * 3 + 1] = p.g * fade; col[i * 3 + 2] = p.b * fade;
   sizes[i] = p.size + p.grow * t;
  }
  geo.attributes.position.needsUpdate = true;
  geo.attributes.color.needsUpdate = true;
  geo.attributes.aSize.needsUpdate = true;
 }

 return { emitContrailPair, emitTireSmoke, emitFlareSmoke, emitRingBurst, emitWaterSpray, emitExplosion, update };
}
