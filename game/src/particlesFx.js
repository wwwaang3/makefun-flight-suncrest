import * as THREE from '../vendor/three.module.min.js';
import { seededRng } from './config.js';

/**
 * Lightweight pooled particle FX: wingtip contrails, touchdown tire smoke,
 * ring burst sparks, water spray, and crash fireball debris.
 */
export function createParticlesFx(scene) {
  const rng = seededRng(5512);
  const maxParticles = 320;
  const positions = new Float32Array(maxParticles * 3);
  const colors = new Float32Array(maxParticles * 3);
  const sizes = new Float32Array(maxParticles);

  const pool = [];
  for (let i = 0; i < maxParticles; i++) {
    pool.push({
      active: false,
      x: 0, y: -999, z: 0,
      vx: 0, vy: 0, vz: 0,
      life: 0, maxLife: 1,
      r: 1, g: 1, b: 1,
      size: 1, grow: 0,
    });
    positions[i * 3 + 1] = -999;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));

  // Soft circular puff shader so smoke/contrails/sparks look volumetric without external textures!
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexColors: true,
    uniforms: { uScale: { value: 360 } },
    vertexShader: `
      attribute float aSize;
      varying vec3 vColor;
      uniform float uScale;
      void main() {
        vColor = color;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = clamp(aSize * (uScale / max(-mv.z, 1.0)), 1.0, 96.0);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      varying vec3 vColor;
      void main() {
        float d = length(gl_PointCoord - vec2(0.5));
        if (d > 0.5) discard;
        float alpha = pow(smoothstep(0.5, 0.02, d), 1.65) * 0.46;
        gl_FragColor = vec4(vColor, alpha);
      }
    `,
  });

  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  scene.add(points);

  let cursor = 0;

  function emit(opts) {
    const p = pool[cursor];
    cursor = (cursor + 1) % maxParticles;
    p.active = true;
    p.x = opts.x;
    p.y = opts.y;
    p.z = opts.z;
    p.vx = opts.vx ?? 0;
    p.vy = opts.vy ?? 0;
    p.vz = opts.vz ?? 0;
    p.life = 0;
    p.maxLife = opts.maxLife ?? 1.0;
    p.r = opts.r ?? 1;
    p.g = opts.g ?? 1;
    p.b = opts.b ?? 1;
    p.size = opts.size ?? 1.2;
    p.grow = opts.grow ?? 0.6;
  }

  function emitContrailPair(tipLWorld, tipRWorld, intensity = 1) {
    if (intensity <= 0.1) return;
    for (const wp of [tipLWorld, tipRWorld]) {
      emit({
        x: wp.x, y: wp.y, z: wp.z,
        vx: (rng() - 0.5) * 0.25,
        vy: 0.05,
        vz: (rng() - 0.5) * 0.25,
        maxLife: 1.25 * intensity,
        r: 0.98, g: 0.98, b: 1.0,
        size: 0.34,
        grow: 0.92,
      });
    }
  }

  function emitTireSmoke(x, y, z, count = 18) {
    for (let i = 0; i < count; i++) {
      emit({
        x: x + (rng() - 0.5) * 3.2,
        y: y + rng() * 0.35,
        z: z + (rng() - 0.5) * 2.8,
        vx: (rng() - 0.5) * 3.4,
        vy: 0.6 + rng() * 1.6,
        vz: (rng() - 0.5) * 3.4,
        maxLife: 1.5 + rng() * 1.0,
        r: 0.94, g: 0.94, b: 0.96,
        size: 1.0 + rng() * 0.9,
        grow: 2.8,
      });
    }
  }

  function emitRingBurst(x, y, z) {
    for (let i = 0; i < 34; i++) {
      const a = rng() * Math.PI * 2;
      const spd = 8 + rng() * 18;
      emit({
        x, y, z,
        vx: Math.cos(a) * spd,
        vy: (rng() - 0.35) * spd,
        vz: Math.sin(a) * spd,
        maxLife: 0.85 + rng() * 0.55,
        r: 1.0, g: 0.78 + rng() * 0.2, b: 0.25 + rng() * 0.25,
        size: 1.6 + rng() * 1.4,
        grow: 1.5,
      });
    }
  }

  function emitWaterSpray(x, y, z, speed) {
    const n = Math.min(8, Math.max(2, Math.floor(speed / 12)));
    for (let i = 0; i < n; i++) {
      emit({
        x: x + (rng() - 0.5) * 4,
        y: y + 0.4,
        z: z + (rng() - 0.5) * 4,
        vx: (rng() - 0.5) * 10,
        vy: 3 + rng() * 6,
        vz: (rng() - 0.5) * 10,
        maxLife: 0.9,
        r: 0.85, g: 0.96, b: 1.0,
        size: 1.6,
        grow: 2.6,
      });
    }
  }

  function emitExplosion(x, y, z) {
    for (let i = 0; i < 55; i++) {
      const hot = i < 30;
      emit({
        x: x + (rng() - 0.5) * 3,
        y: y + rng() * 2,
        z: z + (rng() - 0.5) * 3,
        vx: (rng() - 0.5) * 26,
        vy: 4 + rng() * 18,
        vz: (rng() - 0.5) * 26,
        maxLife: hot ? 1.1 + rng() * 0.6 : 2.2 + rng() * 1.2,
        r: hot ? 1.0 : 0.24,
        g: hot ? 0.35 + rng() * 0.45 : 0.24,
        b: hot ? 0.08 : 0.26,
        size: hot ? 3.2 : 4.2,
        grow: 5.5,
      });
    }
  }

  function update(dt) {
    const posAttr = geo.attributes.position;
    const colAttr = geo.attributes.color;
    const sizeAttr = geo.attributes.aSize;

    for (let i = 0; i < maxParticles; i++) {
      const p = pool[i];
      if (!p.active) {
        positions[i * 3 + 1] = -999;
        sizes[i] = 0;
        continue;
      }
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        positions[i * 3 + 1] = -999;
        sizes[i] = 0;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const t = p.life / p.maxLife;
      const fade = 1 - t * t;
      positions[i * 3] = p.x;
      positions[i * 3 + 1] = p.y;
      positions[i * 3 + 2] = p.z;
      colors[i * 3] = p.r * fade;
      colors[i * 3 + 1] = p.g * fade;
      colors[i * 3 + 2] = p.b * fade;
      sizes[i] = p.size + p.grow * t;
    }
    posAttr.needsUpdate = true;
    colAttr.needsUpdate = true;
    sizeAttr.needsUpdate = true;
  }

  return {
    emitContrailPair,
    emitTireSmoke,
    emitRingBurst,
    emitWaterSpray,
    emitExplosion,
    update,
  };
}
