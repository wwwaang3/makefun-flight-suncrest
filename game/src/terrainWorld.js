import * as THREE from '../vendor/three.module.min.js';
import { PALETTE, RUNWAY, WORLD, clamp, lerp, seededRng } from './config.js';

// Deterministic value noise & FBM for heightfield and biome coloration.
function hash2(ix, iz) {
  let n = Math.imul(ix, 374761393) + Math.imul(iz, 668265263);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function smooth(t) {
  return t * t * (3 - 2 * t);
}

function valueNoise(x, z) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = smooth(x - ix);
  const fz = smooth(z - iz);
  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);
  return lerp(lerp(a, b, fx), lerp(c, d, fx), fz);
}

export function fbm(x, z, octaves = 5) {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += amp * valueNoise(x * freq, z * freq);
    norm += amp;
    amp *= 0.5;
    freq *= 2.04;
  }
  return sum / norm;
}

function gaussian(dx, dz, rx, rz) {
  const q = (dx * dx) / (rx * rx) + (dz * dz) / (rz * rz);
  return Math.exp(-q);
}

export const OUTPOSTS = [
  { name: 'OUTPOST ALPHA', x: -180, z: 620, r: 95 },
  { name: 'OUTPOST BRAVO', x: 540, z: 830, r: 105 },
  { name: 'OUTPOST CHARLIE', x: 1060, z: 360, r: 92 },
];

export const SEA_ARCH = { x: 760, z: -200, yaw: -0.96, span: 126, height: 104 };

/**
 * Pure deterministic terrain heightfield (meters relative to sea level Y=0).
 * Keeps the Runway 09/27 plateau flat at Y=18 and west approach over open water.
 */
export function getTerrainHeight(x, z) {
  const nBroad = fbm(x * 0.00085 + 11.3, z * 0.00085 - 7.1, 4);
  const nDetail = fbm(x * 0.0032 - 3.7, z * 0.0032 + 5.2, 4);
  const ridge = 1 - Math.abs(fbm(x * 0.0014 + 2.1, z * 0.0014 + 9.4, 4) * 2 - 1);

  // Base seafloor
  let h = -22 + nBroad * 14;

  // Main Suncrest coastal plateau peninsula (supports RWY 09/27)
  const platDistX = Math.max(0, Math.abs(x) - 340);
  const platDistZ = Math.max(0, Math.abs(z + 10) - 95);
  const platDist = Math.hypot(platDistX, platDistZ);
  const platShell = clamp(1 - (platDist - 60) / 145, 0, 1);
  h = Math.max(h, lerp(-20, RUNWAY.y - 2 + (nDetail - 0.5) * 4, smooth(platShell)));

  // Dramatic Alpine Fjord ridge north of runway (Z < -180)
  const northSpine = gaussian(x - 160, z + 680, 920, 420);
  const northPeaks = Math.pow(Math.max(0, ridge), 1.45) * 340 + nDetail * 55;
  h = Math.max(h, -12 + northSpine * (150 + northPeaks));

  // Twin sentinel snow peaks framing fjord skyline
  h += gaussian(x - 620, z + 960, 290, 260) * (240 + ridge * 130);
  h += gaussian(x + 280, z + 860, 310, 270) * (215 + ridge * 115);
  h += gaussian(x + 880, z + 640, 280, 240) * (175 + ridge * 95);

  // East volcanic caldera island around (1120, -480) with crater lake
  const cdx = x - 1120;
  const cdz = z + 480;
  const cr = Math.hypot(cdx, cdz);
  if (cr < 560) {
    const rim = Math.exp(-Math.pow((cr - 255) / 118, 2));
    const flank = clamp(1 - cr / 560, 0, 1);
    const craterH = -10 + flank * 115 + rim * (175 + nDetail * 82 + ridge * 45);
    const lakeCut = cr < 145 ? lerp(6, craterH, smooth(clamp((cr - 85) / 60, 0, 1))) : craterH;
    h = Math.max(h, lakeCut);
  }

  // East lighthouse headland right beyond RWY 27
  h = Math.max(h, -12 + gaussian(x - 495, z + 108, 125, 110) * (54 + nDetail * 14));

  // Carve dramatic canyon corridor running NE from runway toward Sea Arch & Caldera
  const cx1 = 420, cz1 = -160;
  const cx2 = 1020, cz2 = -360;
  const vx = cx2 - cx1, vz = cz2 - cz1;
  const tSeg = clamp(((x - cx1) * vx + (z - cz1) * vz) / (vx * vx + vz * vz), 0, 1);
  const cDist = Math.hypot(x - (cx1 + tSeg * vx), z - (cz1 + tSeg * vz));
  if (cDist < 175) {
    const carve = smooth(clamp(1 - cDist / 175, 0, 1));
    h = lerp(h, Math.min(h, -6 + nDetail * 6), carve * 0.88);
  }

  // Flanking sea stacks framing west approach (safe outside Z = ±180!)
  h = Math.max(h, -12 + gaussian(x + 760, z + 275, 110, 95) * (92 + ridge * 38));
  h = Math.max(h, -12 + gaussian(x + 690, z - 285, 125, 100) * (108 + ridge * 42));
  h = Math.max(h, -12 + gaussian(x + 1140, z + 390, 130, 110) * (128 + ridge * 50));

  // Southern Archipelago Outpost Islands (Mission 2)
  for (const op of OUTPOSTS) {
    const d = Math.hypot(x - op.x, z - op.z);
    if (d < op.r * 2.2) {
      const m = clamp(1 - d / (op.r * 1.9), 0, 1);
      const isle = -14 + Math.pow(smooth(m), 0.72) * (42 + nDetail * 20);
      // Slight flat crest for beacon pad
      const crest = d < 30 ? lerp(20, isle, smooth(d / 30)) : isle;
      h = Math.max(h, crest);
    }
  }

  // Secondary picturesque rocky islets
  h = Math.max(h, -12 + gaussian(x - 160, z - 880, 95, 85) * 66);
  h = Math.max(h, -12 + gaussian(x - 900, z - 1040, 140, 110) * 124);
  h = Math.max(h, -12 + gaussian(x + 480, z - 660, 130, 105) * 86);

  // Enforce dead-clear western approach corridor over sparkling water (X < -390, |Z| < 155)
  if (x < -375 && Math.abs(z) < 175) {
    const bx = smooth(clamp((-375 - x) / 95, 0, 1));
    const bz = smooth(clamp((175 - Math.abs(z)) / 55, 0, 1));
    h = lerp(h, -16, bx * bz);
  }

  // Enforce dead-flat airport plateau strictly at RUNWAY.y = 18m
  const rx = Math.max(0, Math.abs(x) - 348);
  const rz = Math.max(0, Math.abs(z + 18) - 82);
  const rDist = Math.hypot(rx, rz);
  if (rDist < 72) {
    const blend = smooth(clamp(1 - rDist / 72, 0, 1));
    h = lerp(h, RUNWAY.y, blend);
  }

  // Subtle world rim dropoff into open ocean
  const edge = Math.hypot(x, z) / WORLD.halfSize;
  if (edge > 0.86) {
    h = lerp(h, -24, smooth(clamp((edge - 0.86) / 0.14, 0, 1)));
  }
  return h;
}

export function isOnRunwaySurface(x, z) {
  return x >= RUNWAY.minX - 10 && x <= RUNWAY.maxX + 10 && Math.abs(z) <= RUNWAY.halfWidth + 4;
}

export function isOnApronSurface(x, z) {
  return x >= -260 && x <= 40 && z >= -82 && z <= 22;
}

function createRunwayTexture() {
  const w = 2048;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');

  // Sun-baked slate asphalt base
  ctx.fillStyle = '#333942';
  ctx.fillRect(0, 0, w, h);

  // Subtle tire wear & asphalt aggregate variation
  const rng = seededRng(9027);
  for (let i = 0; i < 6000; i++) {
    const x = rng() * w;
    const y = rng() * h;
    const v = 42 + Math.floor(rng() * 28);
    ctx.fillStyle = `rgba(${v},${v + 3},${v + 7},0.22)`;
    ctx.fillRect(x, y, 2 + rng() * 3, 2);
  }
  // Darkened rubber skid marks near touchdown zones
  for (const tx of [330, w - 330]) {
    const grad = ctx.createRadialGradient(tx, h / 2, 10, tx, h / 2, 180);
    grad.addColorStop(0, 'rgba(18,20,24,0.68)');
    grad.addColorStop(1, 'rgba(18,20,24,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(tx - 190, 20, 380, h - 40);
  }

  // Crisp edge lines
  ctx.fillStyle = '#f2f0e6';
  ctx.fillRect(14, 14, w - 28, 7);
  ctx.fillRect(14, h - 21, w - 28, 7);

  // Amber edge shoulder chevron ticks
  ctx.fillStyle = '#d99e3f';
  ctx.fillRect(14, 2, w - 28, 4);
  ctx.fillRect(14, h - 6, w - 28, 4);

  // Threshold piano keys (West = 09, East = 27)
  ctx.fillStyle = '#f5f6f8';
  for (const xStart of [28, w - 122]) {
    for (let i = 0; i < 8; i++) {
      const y = 29 + i * 25.5;
      if (i === 3 || i === 4) {
        ctx.fillRect(xStart, y + (i === 3 ? -3 : 3), 92, 14);
      } else {
        ctx.fillRect(xStart, y, 92, 14);
      }
    }
  }

  // Dashed centerline
  ctx.fillStyle = '#f6f7f9';
  for (let x = 270; x < w - 270; x += 110) {
    ctx.fillRect(x, h / 2 - 4, 62, 8);
  }

  // Touchdown zone aiming bars (big white pairs)
  for (const ax of [360, w - 455]) {
    ctx.fillRect(ax, 46, 95, 22);
    ctx.fillRect(ax, h - 68, 95, 22);
    ctx.fillRect(ax + 150, 56, 52, 12);
    ctx.fillRect(ax + 150, h - 68, 52, 12);
  }

  // Painted runway numbers "09" (readable approaching East +X) and "27" (approaching West -X)
  ctx.save();
  ctx.translate(192, h / 2);
  ctx.rotate(Math.PI / 2);
  ctx.fillStyle = '#f8f9fb';
  ctx.font = 'bold 104px ui-monospace, Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('09', 0, 0);
  ctx.restore();

  ctx.save();
  ctx.translate(w - 192, h / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.fillStyle = '#f8f9fb';
  ctx.font = 'bold 104px ui-monospace, Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('27', 0, 0);
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function createSkyDome(sunDirVec) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uSunDir: { value: sunDirVec.clone().normalize() },
      uZenith: { value: new THREE.Color(PALETTE.skyZenith) },
      uMid: { value: new THREE.Color(PALETTE.skyMid) },
      uHorizon: { value: new THREE.Color(PALETTE.skyHorizon) },
      uSunCol: { value: new THREE.Color(PALETTE.sunGlow) },
    },
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uSunDir;
      uniform vec3 uZenith;
      uniform vec3 uMid;
      uniform vec3 uHorizon;
      uniform vec3 uSunCol;
      varying vec3 vWorldDir;
      void main() {
        vec3 d = normalize(vWorldDir);
        float elev = clamp(d.y, 0.0, 1.0);
        vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.28, elev));
        col = mix(col, uZenith, smoothstep(0.22, 0.85, elev));

        // Warm golden horizon band opposite & around sun
        float sunDot = max(dot(d, normalize(uSunDir)), 0.0);
        float warmBand = pow(1.0 - elev, 4.0) * (0.45 + 0.55 * sunDot);
        col += vec3(0.45, 0.24, 0.08) * warmBand;

        // Atmospheric Mie scatter glow & crisp solar disc
        col += uSunCol * pow(sunDot, 10.0) * 0.42;
        col += vec3(1.0, 0.92, 0.72) * pow(sunDot, 110.0) * 0.95;
        col += vec3(1.0, 0.98, 0.90) * smoothstep(0.9986, 0.9994, sunDot) * 2.2;

        // Below horizon mirror tint so distant haze blends cleanly
        if (d.y < 0.0) {
          col = mix(uHorizon * 0.86, vec3(0.11, 0.34, 0.44), clamp(-d.y * 5.0, 0.0, 1.0));
        }
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  return new THREE.Mesh(new THREE.SphereGeometry(9500, 32, 20), mat);
}

function createOcean(sunDirVec) {
  const geo = new THREE.PlaneGeometry(WORLD.oceanSize, WORLD.oceanSize, 120, 120);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.ShaderMaterial({
    transparent: false,
    uniforms: {
      uTime: { value: 0 },
      uSunDir: { value: sunDirVec.clone().normalize() },
      uDeep: { value: new THREE.Color(PALETTE.waterDeep) },
      uShallow: { value: new THREE.Color(PALETTE.waterShallow) },
      uFogCol: { value: new THREE.Color(PALETTE.fogColor) },
    },
    vertexShader: `
      uniform float uTime;
      varying vec3 vWorldPos;
      varying float vWave;
      void main() {
        vec3 p = position;
        float w1 = sin(p.x * 0.025 + uTime * 1.1) * cos(p.z * 0.019 + uTime * 0.8);
        float w2 = sin((p.x * 0.06 - p.z * 0.05) + uTime * 1.7) * 0.4;
        p.y += (w1 + w2) * 0.42;
        vWave = w1 + w2;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uDeep;
      uniform vec3 uShallow;
      uniform vec3 uFogCol;
      varying vec3 vWorldPos;
      varying float vWave;
      void main() {
        vec3 V = normalize(cameraPosition - vWorldPos);
        float rx = sin(vWorldPos.x * 0.08 + uTime * 1.5) * 0.07 + cos(vWorldPos.z * 0.11 - uTime * 1.2) * 0.05;
        float rz = cos(vWorldPos.z * 0.09 + uTime * 1.3) * 0.07 + sin(vWorldPos.x * 0.06 + uTime * 1.9) * 0.04;
        vec3 N = normalize(vec3(rx, 1.0, rz));

        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.2);
        // Subtle bay turquoise sheen near Suncrest peninsula & islands
        float coastDist = length(vWorldPos.xz - vec2(120.0, 20.0));
        float shallowMask = 1.0 - smoothstep(320.0, 1450.0, coastDist);
        vec3 col = mix(uDeep, uShallow, shallowMask * 0.72 + vWave * 0.08);
        col = mix(col, vec3(0.48, 0.74, 0.86), fresnel * 0.58);

        // Sparkling wave crest hints
        float glint = smoothstep(0.95, 1.35, vWave + sin(vWorldPos.x * 0.17 + uTime * 2.0) * 0.35);
        col += vec3(0.55, 0.78, 0.82) * glint * 0.22;

        // Golden solar reflection path
        vec3 H = normalize(normalize(uSunDir) + V);
        float spec = pow(max(dot(N, H), 0.0), 96.0);
        float specBroad = pow(max(dot(N, H), 0.0), 18.0);
        col += vec3(1.0, 0.85, 0.56) * spec * 1.65;
        col += vec3(1.0, 0.68, 0.36) * specBroad * 0.24;

        // Smooth distance fog matching scene horizon
        float dist = length(cameraPosition - vWorldPos);
        float fogF = smoothstep(1300.0, 6200.0, dist);
        col = mix(col, uFogCol, fogF);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  return { mesh: new THREE.Mesh(geo, mat), mat };
}

function buildTerrainMesh() {
  const seg = WORLD.gridSegments;
  const geo = new THREE.PlaneGeometry(WORLD.size, WORLD.size, seg, seg);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    pos.setY(i, getTerrainHeight(pos.getX(i), pos.getZ(i)));
  }
  geo.computeVertexNormals();
  const nrm = geo.attributes.normal;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();

  const cSand = new THREE.Color(0xdcc394);
  const cGrass = new THREE.Color(0x4f7d42);
  const cAlpine = new THREE.Color(0x346141);
  const cRock = new THREE.Color(0x766c62);
  const cOchre = new THREE.Color(0x9a7d60);
  const cSnow = new THREE.Color(0xf1f5fa);
  const cBed = new THREE.Color(0x165e68);

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const ny = nrm.getY(i);
    const jitter = (hash2(Math.floor(x * 0.08), Math.floor(z * 0.08)) - 0.5) * 0.08;

    if (y < -1.5) {
      c.copy(cBed).offsetHSL(0, 0, jitter * 0.4);
    } else if (y < 7.5) {
      c.copy(cSand).lerp(cGrass, smooth(clamp((y - 2.2) / 5.3, 0, 1)));
    } else if (y < 140) {
      const slope = smooth(clamp((0.84 - ny) / 0.25, 0, 1));
      c.copy(cGrass).lerp(cAlpine, clamp((y - 30) / 110, 0, 1));
      c.lerp(cOchre, slope * 0.45).lerp(cRock, slope * 0.55);
      // Warm manicured turf on airport plateau
      if (Math.abs(x) < 355 && Math.abs(z + 18) < 92 && y > 16) {
        c.lerp(new THREE.Color(0x5d8445), 0.72);
      }
    } else if (y < 208) {
      const t = smooth(clamp((y - 140) / 68, 0, 1));
      const slope = smooth(clamp((0.86 - ny) / 0.26, 0, 1));
      c.copy(cAlpine).lerp(cRock, clamp(t * 0.85 + slope * 0.65, 0, 1));
    } else {
      const snowAmt = smooth(clamp((y - 196) / 48, 0, 1)) * smooth(clamp((ny - 0.45) / 0.3, 0, 1));
      c.copy(cRock).lerp(cSnow, snowAmt);
    }
    c.offsetHSL(0, 0, jitter * 0.45);
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.88,
    metalness: 0.03,
    flatShading: true,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  return mesh;
}

function buildSeaArch() {
  const group = new THREE.Group();
  group.position.set(SEA_ARCH.x, 0, SEA_ARCH.z);
  group.rotation.y = SEA_ARCH.yaw;

  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xb89c80, emissive: 0x3b2c20, emissiveIntensity: 0.24, roughness: 0.9, metalness: 0.03, flatShading: true });
  const capMat = new THREE.MeshStandardMaterial({ color: 0x4f7d45, roughness: 0.85, flatShading: true });

  // Sculpted giant stone arch curved from box/dodeca segments so planes fly right through!
  const archR = SEA_ARCH.span * 0.56;
  const segs = 14;
  for (let i = 0; i <= segs; i++) {
    const a = (i / segs) * Math.PI;
    const bx = Math.cos(a) * archR;
    const by = Math.sin(a) * SEA_ARCH.height;
    const w = 30 - Math.sin(a) * 10;
    const h = 24 - Math.sin(a) * 4;
    const block = new THREE.Mesh(new THREE.DodecahedronGeometry(w * 0.72, 1), stoneMat);
    block.scale.set(1.15, h / w + 0.35, 1.55);
    block.position.set(bx, by, (i % 2 === 0 ? 1 : -1) * 2.5);
    block.rotation.set(i * 0.2, i * 0.4, a);
    block.castShadow = true;
    block.receiveShadow = true;
    group.add(block);
    if (by > SEA_ARCH.height * 0.76) {
      const cap = new THREE.Mesh(new THREE.DodecahedronGeometry(w * 0.5, 0), capMat);
      cap.scale.set(1.3, 0.38, 1.45);
      cap.position.set(bx, by + h * 0.52, 0);
      group.add(cap);
    }
  }
  // Sturdy sea pillar anchors plunging beneath water
  for (const s of [-1, 1]) {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(20, 32, 34, 9), stoneMat);
    base.position.set(s * archR, -6, 0);
    group.add(base);
  }
  return group;
}

function buildAirportAndLandmarks() {
  const group = new THREE.Group();
  const papiMeshes = [];
  const strobeMeshes = [];

  // Runway surface slightly above terrain plateau to eliminate z-fighting
  const rwLen = RUNWAY.maxX - RUNWAY.minX;
  const rwGeo = new THREE.PlaneGeometry(rwLen, RUNWAY.halfWidth * 2);
  rwGeo.rotateX(-Math.PI / 2);
  const rwMat = new THREE.MeshStandardMaterial({
    map: createRunwayTexture(),
    roughness: 0.85,
    metalness: 0.08,
  });
  const rwMesh = new THREE.Mesh(rwGeo, rwMat);
  rwMesh.position.set(0, RUNWAY.y + 0.09, 0);
  rwMesh.receiveShadow = true;
  group.add(rwMesh);

  // Paved shoulder / concrete apron & taxiway connector
  const apronMat = new THREE.MeshStandardMaterial({ color: 0x4b535c, roughness: 0.9 });
  const apron = new THREE.Mesh(new THREE.PlaneGeometry(310, 56), apronMat);
  apron.rotation.x = -Math.PI / 2;
  apron.position.set(-115, RUNWAY.y + 0.06, -54);
  apron.receiveShadow = true;
  group.add(apron);

  for (const tx of [-210, -25]) {
    const taxi = new THREE.Mesh(new THREE.PlaneGeometry(24, 30), apronMat);
    taxi.rotation.x = -Math.PI / 2;
    taxi.position.set(tx, RUNWAY.y + 0.06, -28);
    group.add(taxi);
  }

  // Runway edge lights
  const edgeWhite = new THREE.MeshBasicMaterial({ color: 0xfff0c2 });
  const edgeAmber = new THREE.MeshBasicMaterial({ color: 0xffa63a });
  const bulbGeo = new THREE.SphereGeometry(0.45, 6, 6);
  for (let x = RUNWAY.minX + 12; x <= RUNWAY.maxX - 12; x += 36) {
    const mat = Math.abs(x) > 220 ? edgeAmber : edgeWhite;
    for (const s of [-1, 1]) {
      const b = new THREE.Mesh(bulbGeo, mat);
      b.position.set(x, RUNWAY.y + 0.6, s * (RUNWAY.halfWidth + 2));
      group.add(b);
    }
  }

  // Threshold green/red bar lights
  const thrGreen = new THREE.MeshBasicMaterial({ color: 0x44ff9c });
  const thrRed = new THREE.MeshBasicMaterial({ color: 0xff4c4c });
  for (let z = -RUNWAY.halfWidth + 3; z <= RUNWAY.halfWidth - 3; z += 4.5) {
    const gL = new THREE.Mesh(bulbGeo, thrGreen);
    gL.position.set(RUNWAY.minX - 1, RUNWAY.y + 0.65, z);
    group.add(gL);
    const rL = new THREE.Mesh(bulbGeo, thrRed);
    rL.position.set(RUNWAY.maxX + 1, RUNWAY.y + 0.65, z);
    group.add(rL);
  }

  // PAPI 4-light glide slope indicator left of RWY 09 threshold
  for (let i = 0; i < 4; i++) {
    const housing = new THREE.Mesh(
      new THREE.BoxGeometry(1.6, 0.9, 2.2),
      new THREE.MeshStandardMaterial({ color: 0x22272e, roughness: 0.7 })
    );
    housing.position.set(RUNWAY.papiX, RUNWAY.y + 0.65, RUNWAY.papiZ - i * 3.8);
    group.add(housing);
    const lampMat = new THREE.MeshBasicMaterial({ color: i < 2 ? 0xffffff : 0xff3b3b });
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.65, 1.5), lampMat);
    lamp.position.set(RUNWAY.papiX - 0.85, RUNWAY.y + 0.72, RUNWAY.papiZ - i * 3.8);
    group.add(lamp);
    papiMeshes.push({ lamp, mat: lampMat, idx: i });
  }

  // Approach Lighting System (ALSF) trestle piers leading west across Suncrest Bay!
  const pierMat = new THREE.MeshStandardMaterial({ color: 0x5c646d, roughness: 0.8 });
  for (let i = 0; i < 8; i++) {
    const px = RUNWAY.minX - 30 - i * 32;
    const poleH = RUNWAY.y + 4;
    const bar = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.8, i === 2 ? 22 : 9), pierMat);
    bar.position.set(px, RUNWAY.y - 0.5, 0);
    group.add(bar);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.65, poleH, 6), pierMat);
    post.position.set(px, (RUNWAY.y - 0.5) - poleH * 0.5, 0);
    group.add(post);
    const sMat = new THREE.MeshBasicMaterial({ color: 0xffe8a3 });
    const strobe = new THREE.Mesh(new THREE.SphereGeometry(1.15, 8, 8), sMat);
    strobe.position.set(px, RUNWAY.y + 0.7, 0);
    group.add(strobe);
    strobeMeshes.push({ mat: sMat, idx: i });
  }

  // Control Tower
  const tower = new THREE.Group();
  tower.position.set(-48, RUNWAY.y, -68);
  const concrete = new THREE.MeshStandardMaterial({ color: 0xe3dfd6, roughness: 0.8 });
  const trimTeal = new THREE.MeshStandardMaterial({ color: PALETTE.hullTeal, roughness: 0.5, metalness: 0.25 });
  const cabGlass = new THREE.MeshStandardMaterial({ color: 0x62c3dc, roughness: 0.15, metalness: 0.55, emissive: 0x0b3a4a, emissiveIntensity: 0.65 });
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 5.8, 22, 8), concrete);
  shaft.position.y = 11;
  shaft.castShadow = true;
  tower.add(shaft);
  const deck = new THREE.Mesh(new THREE.CylinderGeometry(8.2, 6.2, 2.2, 8), trimTeal);
  deck.position.y = 22.8;
  tower.add(deck);
  const cab = new THREE.Mesh(new THREE.CylinderGeometry(8.6, 6.9, 5.8, 8), cabGlass);
  cab.position.y = 26.8;
  tower.add(cab);
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(9.4, 9.0, 1.4, 8), concrete);
  roof.position.y = 30.3;
  tower.add(roof);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.3, 9, 6), pierMat);
  mast.position.y = 35;
  tower.add(mast);
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xffb84d });
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.95, 8, 8), beaconMat);
  beacon.position.y = 39.8;
  tower.add(beacon);
  group.add(tower);

  // Twin Hangars with warm interior glow strips
  const hangarRoof = new THREE.MeshStandardMaterial({ color: 0x264c5c, roughness: 0.55, metalness: 0.35 });
  const hangarWall = new THREE.MeshStandardMaterial({ color: 0xd9d4c7, roughness: 0.85 });
  const doorGlow = new THREE.MeshBasicMaterial({ color: 0xffcc7a });
  for (const hx of [-130, -206]) {
    const hg = new THREE.Group();
    hg.position.set(hx, RUNWAY.y, -70);
    const body = new THREE.Mesh(new THREE.BoxGeometry(44, 12.5, 28), hangarWall);
    body.position.y = 6.25;
    body.castShadow = true;
    hg.add(body);
    const r = new THREE.Mesh(new THREE.BoxGeometry(46.5, 2.2, 30.5), hangarRoof);
    r.position.y = 13.1;
    hg.add(r);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(44.2, 1.2, 28.4), new THREE.MeshStandardMaterial({ color: PALETTE.hullCoral, roughness: 0.6 }));
    stripe.position.y = 10.6;
    hg.add(stripe);
    const opening = new THREE.Mesh(new THREE.PlaneGeometry(34, 8.8), new THREE.MeshStandardMaterial({ color: 0x2a241f, roughness: 0.9 }));
    opening.position.set(0, 4.4, 14.12);
    hg.add(opening);
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(32, 0.7), doorGlow);
    strip.position.set(0, 8.4, 14.16);
    hg.add(strip);
    group.add(hg);
  }

  // Fuel truck parked on apron
  const truck = new THREE.Group();
  truck.position.set(-165, RUNWAY.y, -40);
  truck.rotation.y = 0.25;
  const tCab = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.4, 2.8), new THREE.MeshStandardMaterial({ color: PALETTE.hullCoral }));
  tCab.position.set(2.4, 1.4, 0);
  const tTank = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, 5.2, 10), new THREE.MeshStandardMaterial({ color: 0xf4f4f0, metalness: 0.3, roughness: 0.4 }));
  tTank.rotation.z = Math.PI / 2;
  tTank.position.set(-1.3, 1.65, 0);
  truck.add(tCab, tTank);
  group.add(truck);

  // Animated windsock near RWY 09 threshold
  const wsPole = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 10, 6), concrete);
  wsPole.position.set(-252, RUNWAY.y + 5, 32);
  group.add(wsPole);
  const windsockPivot = new THREE.Group();
  windsockPivot.position.set(-252, RUNWAY.y + 9.6, 32);
  for (let i = 0; i < 4; i++) {
    const segCol = i % 2 === 0 ? PALETTE.hullCoral : 0xffffff;
    const cone = new THREE.Mesh(
      new THREE.CylinderGeometry(0.75 - i * 0.11, 0.64 - i * 0.11, 1.4, 8),
      new THREE.MeshStandardMaterial({ color: segCol, roughness: 0.7 })
    );
    cone.rotation.z = Math.PI / 2;
    cone.position.x = 0.7 + i * 1.38;
    windsockPivot.add(cone);
  }
  group.add(windsockPivot);

  // Headland Lighthouse on East cliff
  const lhY = getTerrainHeight(495, -108);
  const lh = new THREE.Group();
  lh.position.set(495, lhY - 1, -108);
  const lhBase = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 5.4, 24, 10), concrete);
  lhBase.position.y = 12;
  const lhBand = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 4.4, 6, 10), new THREE.MeshStandardMaterial({ color: PALETTE.hullCoral }));
  lhBand.position.y = 16;
  const lhLamp = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 3.2, 10), new THREE.MeshBasicMaterial({ color: 0xffe49e }));
  lhLamp.position.y = 25.5;
  const lhCap = new THREE.Mesh(new THREE.ConeGeometry(3.4, 4.5, 10), trimTeal);
  lhCap.position.y = 29;
  lh.add(lhBase, lhBand, lhLamp, lhCap);
  group.add(lh);

  // Southern Archipelago Outpost relay towers + landing beacons
  for (const op of OUTPOSTS) {
    const oy = getTerrainHeight(op.x, op.z);
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(15, 17, 2.2, 12), concrete);
    pad.position.set(op.x, oy + 0.6, op.z);
    const hLine = new THREE.Mesh(new THREE.RingGeometry(6, 7.6, 20), new THREE.MeshBasicMaterial({ color: PALETTE.ringCyan, side: THREE.DoubleSide }));
    hLine.rotation.x = -Math.PI / 2;
    hLine.position.set(op.x, oy + 1.85, op.z);
    const rMast = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 1.2, 26, 6), pierMat);
    rMast.position.set(op.x + 16, oy + 13, op.z - 10);
    const rTip = new THREE.Mesh(new THREE.SphereGeometry(1.1, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff5a5a }));
    rTip.position.set(op.x + 16, oy + 26.4, op.z - 10);
    const shed = new THREE.Mesh(new THREE.BoxGeometry(10, 5.5, 7), new THREE.MeshStandardMaterial({ color: 0xd8d3c4 }));
    shed.position.set(op.x - 16, oy + 2.8, op.z + 8);
    group.add(pad, hLine, rMast, rTip, shed);
  }

  return { group, papiMeshes, strobeMeshes, windsockPivot, beaconMat };
}

function buildInstancedForest() {
  const rng = seededRng(20261219);
  const placements = [];
  for (let i = 0; i < 6500 && placements.length < 1650; i++) {
    const x = (rng() * 2 - 1) * 1900;
    const z = (rng() * 2 - 1) * 1850;
    // Exclude airport plateau & immediate approach sightline
    if (Math.abs(x) < 395 && Math.abs(z + 18) < 118) continue;
    const y = getTerrainHeight(x, z);
    if (y < 11 || y > 162) continue;
    // Skip steep cliffs
    const sx = Math.abs(getTerrainHeight(x + 8, z) - y);
    const sz = Math.abs(getTerrainHeight(x, z + 8) - y);
    if (sx > 6.4 || sz > 6.4) continue;
    placements.push({ x, y, z, s: 0.78 + rng() * 0.95, ry: rng() * Math.PI * 2 });
  }

  const group = new THREE.Group();
  const trunkGeo = new THREE.CylinderGeometry(0.45, 0.75, 5.5, 5);
  trunkGeo.translate(0, 2.75, 0);
  const crownGeo1 = new THREE.ConeGeometry(4.2, 10.5, 6);
  crownGeo1.translate(0, 8.2, 0);
  const crownGeo2 = new THREE.ConeGeometry(3.0, 8.5, 6);
  crownGeo2.translate(0, 13.4, 0);

  const trunks = new THREE.InstancedMesh(trunkGeo, new THREE.MeshStandardMaterial({ color: 0x5c3e2b, roughness: 0.95 }), placements.length);
  const c1 = new THREE.InstancedMesh(crownGeo1, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, flatShading: true }), placements.length);
  const c2 = new THREE.InstancedMesh(crownGeo2, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82, flatShading: true }), placements.length);

  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  placements.forEach((p, idx) => {
    dummy.position.set(p.x, p.y - 0.6, p.z);
    dummy.rotation.set(0, p.ry, 0);
    dummy.scale.setScalar(p.s);
    dummy.updateMatrix();
    trunks.setMatrixAt(idx, dummy.matrix);
    c1.setMatrixAt(idx, dummy.matrix);
    c2.setMatrixAt(idx, dummy.matrix);
    const hue = 0.34 + (rng() - 0.5) * 0.07;
    const sat = 0.42 + rng() * 0.16;
    const lit = 0.21 + rng() * 0.10;
    col.setHSL(hue, sat, lit);
    c1.setColorAt(idx, col);
    col.setHSL(hue - 0.01, sat, lit + 0.055);
    c2.setColorAt(idx, col);
  });
  c1.instanceColor.needsUpdate = true;
  c2.instanceColor.needsUpdate = true;
  group.add(trunks, c1, c2);
  return group;
}

function buildClouds() {
  const rng = seededRng(7741);
  const group = new THREE.Group();
  const mat = new THREE.MeshLambertMaterial({ color: 0xfff8ed, emissive: 0xffd2b0, emissiveIntensity: 0.44, transparent: true, opacity: 0.9 });
  const sphereGeo = new THREE.IcosahedronGeometry(1, 2);

  for (let i = 0; i < 36; i++) {
    const cg = new THREE.Group();
    const angle = rng() * Math.PI * 2;
    const rad = 420 + rng() * 1950;
    cg.position.set(Math.cos(angle) * rad, 255 + rng() * 210, Math.sin(angle) * rad);
    const puffs = 4 + Math.floor(rng() * 4);
    for (let j = 0; j < puffs; j++) {
      const m = new THREE.Mesh(sphereGeo, mat);
      const sx = 34 + rng() * 52;
      const sy = 15 + rng() * 22;
      const sz = 28 + rng() * 38;
      m.scale.set(sx, sy, sz);
      m.position.set((j - puffs * 0.5) * 34 + (rng() - 0.5) * 14, (rng() - 0.5) * 10, (rng() - 0.5) * 24);
      cg.add(m);
    }
    group.add(cg);
  }
  return group;
}

function buildSailboats() {
  const boats = [];
  const group = new THREE.Group();
  const spots = [
    [-560, 120], [-740, -145], [-920, 220], [-480, 310], [260, 420], [-610, -440], [720, 280],
  ];
  const hullMat = new THREE.MeshStandardMaterial({ color: 0xf6f6f2, roughness: 0.45 });
  const sailMat = new THREE.MeshStandardMaterial({ color: 0xfff3de, side: THREE.DoubleSide, roughness: 0.8 });
  const accent = new THREE.MeshStandardMaterial({ color: PALETTE.hullTeal });

  spots.forEach(([x, z], i) => {
    const b = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.BoxGeometry(11, 2.2, 4), hullMat);
    hull.position.y = 0.8;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(11.1, 0.5, 4.1), accent);
    stripe.position.y = 1.6;
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 13, 5), hullMat);
    mast.position.set(0.8, 7.2, 0);
    const sailGeo = new THREE.BufferGeometry();
    sailGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([
      0.8, 2.6, 0,
      0.8, 13.0, 0,
      -4.6, 2.6, 0.6,
    ]), 3));
    sailGeo.computeVertexNormals();
    const sail = new THREE.Mesh(sailGeo, sailMat);
    b.add(hull, stripe, mast, sail);
    b.position.set(x, WORLD.waterY, z);
    b.rotation.y = i * 1.1;
    group.add(b);
    boats.push({ mesh: b, phase: i * 1.37 });
  });
  return { group, boats };
}

export function createWorld(scene) {
  const sunDirVec = new THREE.Vector3(...WORLD.sunDir).normalize();
  scene.fog = new THREE.FogExp2(PALETTE.fogColor, 0.00023);

  const sky = createSkyDome(sunDirVec);
  scene.add(sky);

  const ocean = createOcean(sunDirVec);
  scene.add(ocean.mesh);

  const terrain = buildTerrainMesh();
  scene.add(terrain);

  const seaArch = buildSeaArch();
  scene.add(seaArch);

  const airport = buildAirportAndLandmarks();
  scene.add(airport.group);

  const forest = buildInstancedForest();
  scene.add(forest);

  const clouds = buildClouds();
  scene.add(clouds);

  const sail = buildSailboats();
  scene.add(sail.group);

  // Lighting tuned for crisp golden-hour relief with readable shadowed canyon & wing surfaces
  const hemi = new THREE.HemisphereLight(0x9acbff, 0x4c6e58, 1.32);
  scene.add(hemi);

  const sunLight = new THREE.DirectionalLight(0xffd49e, 2.85);
  sunLight.position.copy(sunDirVec).multiplyScalar(1400);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.near = 200;
  sunLight.shadow.camera.far = 3000;
  const sBound = 420;
  sunLight.shadow.camera.left = -sBound;
  sunLight.shadow.camera.right = sBound;
  sunLight.shadow.camera.top = sBound;
  sunLight.shadow.camera.bottom = -sBound;
  sunLight.shadow.bias = -0.0005;
  scene.add(sunLight);

  const fillLight = new THREE.DirectionalLight(0x96c4f2, 0.95);
  fillLight.position.set(-700, 520, 620);
  scene.add(fillLight);

  function update(elapsed, aircraftPos, windDirRad, windSpeedMs) {
    ocean.mat.uniforms.uTime.value = elapsed;

    // Gentle cloud drift
    clouds.position.x = Math.sin(elapsed * 0.006) * 160;

    // Sailboat wave bob
    for (const b of sail.boats) {
      b.mesh.position.y = WORLD.waterY + Math.sin(elapsed * 1.4 + b.phase) * 0.32;
      b.mesh.rotation.z = Math.sin(elapsed * 1.1 + b.phase) * 0.04;
      b.mesh.rotation.x = Math.cos(elapsed * 0.9 + b.phase) * 0.03;
    }

    // Windsock reacts smoothly to wind direction & speed
    airport.windsockPivot.rotation.y = windDirRad + Math.sin(elapsed * 5.2) * 0.07;
    const droop = clamp(0.55 - windSpeedMs * 0.045, 0.03, 0.52);
    airport.windsockPivot.rotation.z = -droop + Math.sin(elapsed * 7.8) * 0.05;

    // Sequenced runway approach strobes ("rabbit" pulse toward RWY 09)
    const seq = Math.floor(elapsed * 10) % 8;
    for (const s of airport.strobeMeshes) {
      const dist = (s.idx - (7 - seq) + 8) % 8;
      s.mat.color.setHex(dist === 0 ? 0xffffff : 0xffaa44);
    }

    // Control tower rotating amber beacon pulse
    const pulse = 0.55 + 0.45 * Math.sin(elapsed * 4.4);
    airport.beaconMat.color.setRGB(1.0, 0.55 + pulse * 0.38, 0.16 + pulse * 0.25);

    // Live PAPI glide slope lights based on aircraft elevation angle relative to RWY 09 touchdown
    const dx = RUNWAY.touchdownX09 - aircraftPos.x;
    const dy = aircraftPos.y - (RUNWAY.y + 1.5);
    const angleDeg = dx > 15 ? Math.atan2(dy, dx) * (180 / Math.PI) : 3.6;
    const whiteCount = clamp(Math.round((angleDeg - 2.3) / 0.85), 0, 4);
    for (const p of airport.papiMeshes) {
      p.mat.color.setHex(p.idx < whiteCount ? 0xfff8e6 : 0xff3030);
    }
  }

  return {
    update,
    sunDirVec,
    sky,
    ocean: ocean.mesh,
    terrain,
    getTerrainHeight,
  };
}
