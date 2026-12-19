import * as THREE from '../vendor/three.module.min.js';
import { PALETTE, RUNWAY, WORLD, clamp, lerp, seededRng } from './config.js';
import { createGlowSpriteTex, createHangarTex, createRockCliffTex, createRunwayPbr, createTerrainDetailTex } from './textures.js';
import { createSkySystem } from './skyWater.js';

function hash2(ix, iz) {
 let n = Math.imul(ix, 374761393) + Math.imul(iz, 668265263);
 n = (n ^ (n >>> 13)) >>> 0;
 n = Math.imul(n, 1274126177) >>> 0;
 return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}
const smooth = (t) => t * t * (3 - 2 * t);

function valueNoise(x, z) {
 const ix = Math.floor(x), iz = Math.floor(z);
 const fx = smooth(x - ix), fz = smooth(z - iz);
 return lerp(lerp(hash2(ix, iz), hash2(ix + 1, iz), fx), lerp(hash2(ix, iz + 1), hash2(ix + 1, iz + 1), fx), fz);
}

export function fbm(x, z, oct = 4) {
 let s = 0, a = 0.5, f = 1, n = 0;
 for (let i = 0; i < oct; i++) { s += a * valueNoise(x * f, z * f); n += a; a *= 0.5; f *= 2.04; }
 return s / n;
}

const gauss = (dx, dz, rx, rz) => Math.exp(-(dx * dx) / (rx * rx) - (dz * dz) / (rz * rz));

export const OUTPOSTS = [
 { name: 'OUTPOST ALPHA', x: -180, z: 620, r: 105 },
 { name: 'OUTPOST BRAVO', x: 540, z: 830, r: 105 },
 { name: 'OUTPOST CHARLIE', x: 1060, z: 360, r: 95 },
];
export const SEA_ARCH = { x: 760, z: -200, yaw: -0.96, span: 126, height: 104 };

export function getTerrainHeight(x, z) {
 const nB = fbm(x * 0.00085 + 11.3, z * 0.00085 - 7.1, 4);
 const nD = fbm(x * 0.0032 - 3.7, z * 0.0032 + 5.2, 4);
 const ridge = 1 - Math.abs(fbm(x * 0.0014 + 2.1, z * 0.0014 + 9.4, 4) * 2 - 1);
 let h = -22 + nB * 14;

 // Main Suncrest plateau peninsula
 const pDist = Math.hypot(Math.max(0, Math.abs(x) - 340), Math.max(0, Math.abs(z + 10) - 95));
 h = Math.max(h, lerp(-20, RUNWAY.y - 2 + (nD - 0.5) * 4, smooth(clamp(1 - (pDist - 60) / 145, 0, 1))));

 // Alpine Fjord ridge north of runway
 h = Math.max(h, -12 + gauss(x - 160, z + 680, 920, 420) * (150 + Math.pow(Math.max(0, ridge), 1.45) * 340 + nD * 55));
 h += gauss(x - 620, z + 960, 290, 260) * (245 + ridge * 130);
 h += gauss(x + 280, z + 860, 310, 270) * (220 + ridge * 115);
 h += gauss(x + 880, z + 640, 280, 240) * (180 + ridge * 95);

 // East volcanic caldera with crater lake
 const cr = Math.hypot(x - 1120, z + 480);
 if (cr < 560) {
  const rim = Math.exp(-Math.pow((cr - 255) / 118, 2));
  const ch = -10 + clamp(1 - cr / 560, 0, 1) * 115 + rim * (175 + nD * 82 + ridge * 45);
  h = Math.max(h, cr < 145 ? lerp(6, ch, smooth(clamp((cr - 85) / 60, 0, 1))) : ch);
 }
 h = Math.max(h, -12 + gauss(x - 495, z + 108, 125, 110) * (54 + nD * 14));

 // NE canyon corridor carve
 const vx = 600, vz = -200, tS = clamp(((x - 420) * vx + (z + 160) * vz) / (vx * vx + vz * vz), 0, 1);
 const cD = Math.hypot(x - (420 + tS * vx), z - (-160 + tS * vz));
 if (cD < 175) h = lerp(h, Math.min(h, -6 + nD * 6), smooth(clamp(1 - cD / 175, 0, 1)) * 0.88);

 // Flanking approach sea stacks + distant rocky islets
 h = Math.max(h, -12 + gauss(x + 760, z + 275, 110, 95) * (92 + ridge * 38));
 h = Math.max(h, -12 + gauss(x + 690, z - 285, 125, 100) * (108 + ridge * 42));
 h = Math.max(h, -12 + gauss(x + 1140, z + 390, 130, 110) * (128 + ridge * 50));
 h = Math.max(h, -12 + gauss(x - 160, z - 880, 95, 85) * 66);
 h = Math.max(h, -12 + gauss(x - 900, z - 1040, 140, 110) * 124);
 h = Math.max(h, -12 + gauss(x + 480, z - 660, 130, 105) * 86);

 // Southern Archipelago Outpost Islands (Mission 2 Storm Relay Drop)
 for (const op of OUTPOSTS) {
  const d = Math.hypot(x - op.x, z - op.z);
  if (d < op.r * 2.2) {
   const m = clamp(1 - d / (op.r * 1.9), 0, 1);
   const isle = -14 + Math.pow(smooth(m), 0.72) * (44 + nD * 22);
   h = Math.max(h, d < 32 ? lerp(20, isle, smooth(d / 32)) : isle);
  }
 }

 // Clear west approach water corridor
 if (x < -375 && Math.abs(z) < 175) {
  h = lerp(h, -16, smooth(clamp((-375 - x) / 95, 0, 1)) * smooth(clamp((175 - Math.abs(z)) / 55, 0, 1)));
 }
 // Dead-flat Runway 09/27 plateau
 const rD = Math.hypot(Math.max(0, Math.abs(x) - 348), Math.max(0, Math.abs(z + 18) - 82));
 if (rD < 72) h = lerp(h, RUNWAY.y, smooth(clamp(1 - rD / 72, 0, 1)));

 const edge = Math.hypot(x, z) / WORLD.halfSize;
 if (edge > 0.86) h = lerp(h, -24, smooth(clamp((edge - 0.86) / 0.14, 0, 1)));
 return h;
}

export const isOnRunwaySurface = (x, z) => x >= RUNWAY.minX - 10 && x <= RUNWAY.maxX + 10 && Math.abs(z) <= RUNWAY.halfWidth + 4;
export const isOnApronSurface = (x, z) => x >= -260 && x <= 40 && z >= -82 && z <= 22;

function buildTerrainMesh(detailTex) {
 const geo = new THREE.PlaneGeometry(WORLD.size, WORLD.size, WORLD.gridSegments, WORLD.gridSegments);
 geo.rotateX(-Math.PI / 2);
 const pos = geo.attributes.position;
 for (let i = 0; i < pos.count; i++) pos.setY(i, getTerrainHeight(pos.getX(i), pos.getZ(i)));
 geo.computeVertexNormals();
 const nrm = geo.attributes.normal;
 const cols = new Float32Array(pos.count * 3);
 const c = new THREE.Color();
 const cSand = new THREE.Color(0xd1b384), cGrass = new THREE.Color(0x4f7840), cAlpine = new THREE.Color(0x2f543b);
 const cRock = new THREE.Color(0x74695f), cOchre = new THREE.Color(0xa17d5a), cSnow = new THREE.Color(0xf2efe9), cBed = new THREE.Color(0x134e59);
 for (let i = 0; i < pos.count; i++) {
  const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), ny = nrm.getY(i);
  const j = (hash2(Math.floor(x * 0.08), Math.floor(z * 0.08)) - 0.5) * 0.08;
  if (y < -1.5) c.copy(cBed).offsetHSL(0, 0, j * 0.4);
  else if (y < 7.5) c.copy(cSand).lerp(cGrass, smooth(clamp((y - 2.2) / 5.3, 0, 1)));
  else if (y < 140) {
   const slope = smooth(clamp((0.84 - ny) / 0.25, 0, 1));
   c.copy(cGrass).lerp(cAlpine, clamp((y - 30) / 110, 0, 1)).lerp(cOchre, slope * 0.5).lerp(cRock, slope * 0.55);
   if (Math.abs(x) < 355 && Math.abs(z + 18) < 92 && y > 16) c.lerp(new THREE.Color(0x527341), 0.72);
  } else if (y < 208) {
   const t = smooth(clamp((y - 140) / 68, 0, 1));
   c.copy(cAlpine).lerp(cRock, clamp(t * 0.85 + smooth(clamp((0.86 - ny) / 0.26, 0, 1)) * 0.65, 0, 1));
  } else {
   c.copy(cRock).lerp(cSnow, smooth(clamp((y - 196) / 48, 0, 1)) * smooth(clamp((ny - 0.44) / 0.3, 0, 1)));
  }
  c.offsetHSL(0, 0, j * 0.45);
  cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b;
 }
 geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
 const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
  vertexColors: true, map: detailTex.map, bumpMap: detailTex.bumpMap, bumpScale: 2.2,
  roughness: 0.92, metalness: 0.02, flatShading: false,
 }));
 mesh.receiveShadow = true;
 return mesh;
}

function buildStratifiedRock(rad, height, seed, rockTex) {
 const geo = new THREE.CylinderGeometry(rad * 0.68, rad * 1.15, height, 18, 6);
 const p = geo.attributes.position;
 for (let i = 0; i < p.count; i++) {
  const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
  const n = fbm(x * 0.08 + seed, y * 0.12 - seed, 3) * 0.36 - 0.14;
  const strata = Math.sin(y * 0.45 + seed) * 0.09;
  p.setX(i, x * (1 + n + strata));
  p.setZ(i, z * (1 + n + strata));
 }
 geo.computeVertexNormals();
 const mat = new THREE.MeshStandardMaterial({ map: rockTex.map, bumpMap: rockTex.bumpMap, bumpScale: 1.4, roughness: 0.9, metalness: 0.04 });
 return new THREE.Mesh(geo, mat);
}

function buildSeaArch(rockTex) {
 const g = new THREE.Group();
 g.position.set(SEA_ARCH.x, 0, SEA_ARCH.z);
 g.rotation.y = SEA_ARCH.yaw;
 const r = SEA_ARCH.span * 0.56;
 const mat = new THREE.MeshStandardMaterial({ map: rockTex.map, bumpMap: rockTex.bumpMap, bumpScale: 1.8, roughness: 0.92 });
 const moss = new THREE.MeshStandardMaterial({ color: 0x3b693c, roughness: 0.9 });
 // Smooth arch curve using extruded curved torus-like span + stratified basalt pillars
 const archGeo = new THREE.TorusGeometry(r, 15, 10, 28, Math.PI);
 const ap = archGeo.attributes.position;
 for (let i = 0; i < ap.count; i++) {
  const n = (fbm(ap.getX(i) * 0.06, ap.getY(i) * 0.07, 3) - 0.5) * 7.5;
  ap.setX(i, ap.getX(i) + n * 0.6);
  ap.setY(i, ap.getY(i) * 1.42 + n * 0.5);
  ap.setZ(i, ap.getZ(i) * 1.65 + n);
 }
 archGeo.computeVertexNormals();
 const arch = new THREE.Mesh(archGeo, mat);
 arch.castShadow = true; arch.receiveShadow = true;
 g.add(arch);
 for (const s of [-1, 1]) {
  const pillar = buildStratifiedRock(21, 56, s * 7.1, rockTex);
  pillar.position.set(s * r, 4, 0);
  g.add(pillar);
 }
 const crown = new THREE.Mesh(new THREE.BoxGeometry(58, 7, 32), moss);
 crown.position.set(0, r * 1.42 + 12, 0);
 g.add(crown);
 return g;
}

function makeFadeBeamMat(colorHex, opacity) {
 return new THREE.ShaderMaterial({
  transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
  uniforms: { uCol: { value: new THREE.Color(colorHex) }, uOp: { value: opacity } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: 'uniform vec3 uCol; uniform float uOp; varying vec2 vUv; void main(){ float f=smoothstep(0.0,0.85,vUv.y); gl_FragColor=vec4(uCol, uOp*f*f); }',
 });
}

function buildLighthouse(x, y, z, scale = 1, beamOpacity = 0.24) {
 const g = new THREE.Group();
 g.position.set(x, y, z);
 g.scale.setScalar(scale);
 const white = new THREE.MeshStandardMaterial({ color: 0xf0ece2, roughness: 0.72 });
 const red = new THREE.MeshStandardMaterial({ color: 0xcf3828, roughness: 0.58 });
 const slate = new THREE.MeshStandardMaterial({ color: 0x1e3545, roughness: 0.45, metalness: 0.35 });
 const base = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 5.8, 28, 14), white); base.position.y = 14; base.castShadow = true;
 // Sized accurately outside the tapered white stone shaft so crimson stripes pop cleanly!
 const band1 = new THREE.Mesh(new THREE.CylinderGeometry(4.65, 5.26, 7.2, 14), red); band1.position.y = 10.2;
 const band2 = new THREE.Mesh(new THREE.CylinderGeometry(3.86, 4.35, 5.8, 14), red); band2.position.y = 20.6;
 const gallery = new THREE.Mesh(new THREE.CylinderGeometry(4.3, 3.5, 1.8, 14), slate); gallery.position.y = 28.4;
 const lamp = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 3.6, 12), new THREE.MeshBasicMaterial({ color: 0xffe8a6 })); lamp.position.y = 31;
 const cap = new THREE.Mesh(new THREE.ConeGeometry(3.2, 4.6, 14), slate); cap.position.y = 35;

 const haloMat = new THREE.SpriteMaterial({ map: createGlowSpriteTex('255,212,122'), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.9 });
 const halo = new THREE.Sprite(haloMat); halo.position.y = 31; halo.scale.set(28, 28, 1);

 const beamPivot = new THREE.Group(); beamPivot.position.y = 31;
 const beamGeo = new THREE.ConeGeometry(18, 210, 18, 1, true);
 beamGeo.translate(0, -105, 0);
 beamGeo.rotateZ(Math.PI / 2);
 const beamMat = makeFadeBeamMat(0xffd27a, beamOpacity);
 const beam1 = new THREE.Mesh(beamGeo, beamMat);
 const beam2 = new THREE.Mesh(beamGeo, beamMat); beam2.rotation.y = Math.PI;
 beamPivot.add(beam1, beam2);
 g.add(base, band1, band2, gallery, lamp, cap, halo, beamPivot);
 return { group: g, beamPivot, beamMat, haloMat };
}

function buildAirportAndLandmarks(rockTex) {
 const group = new THREE.Group();
 const papiMeshes = [], strobeMeshes = [], lighthouses = [];
 const warmGlow = createGlowSpriteTex('255,196,104');
 const greenGlow = createGlowSpriteTex('72,255,164');
 const redGlow = createGlowSpriteTex('255,82,72');

 // PBR weathered Runway 09/27 with wet sunset sheen & rubber skid marks
 const rwPbr = createRunwayPbr();
 const rwGeo = new THREE.PlaneGeometry(RUNWAY.maxX - RUNWAY.minX, RUNWAY.halfWidth * 2);
 rwGeo.rotateX(-Math.PI / 2);
 const rwMesh = new THREE.Mesh(rwGeo, new THREE.MeshStandardMaterial({
  map: rwPbr.map, roughnessMap: rwPbr.roughnessMap, bumpMap: rwPbr.bumpMap, bumpScale: 0.25,
  roughness: 0.72, metalness: 0.14,
 }));
 rwMesh.position.set(0, RUNWAY.y + 0.09, 0);
 rwMesh.receiveShadow = true;
 group.add(rwMesh);

 // Apron concrete & connector taxiways
 const apronMat = new THREE.MeshStandardMaterial({ color: 0x3b424c, roughness: 0.85, metalness: 0.08 });
 const apron = new THREE.Mesh(new THREE.PlaneGeometry(310, 58), apronMat);
 apron.rotation.x = -Math.PI / 2; apron.position.set(-115, RUNWAY.y + 0.06, -54); apron.receiveShadow = true;
 group.add(apron);
 for (const tx of [-210, -25]) {
  const taxi = new THREE.Mesh(new THREE.PlaneGeometry(24, 30), apronMat);
  taxi.rotation.x = -Math.PI / 2; taxi.position.set(tx, RUNWAY.y + 0.06, -28); group.add(taxi);
 }

 // Runway edge lights + soft warm ground pools
 const bulbGeo = new THREE.SphereGeometry(0.42, 6, 6);
 const eWhite = new THREE.MeshBasicMaterial({ color: 0xfff0c4 });
 const eAmber = new THREE.MeshBasicMaterial({ color: 0xffa63a });
 const poolMat = new THREE.MeshBasicMaterial({ map: warmGlow, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.45 });
 const poolGeo = new THREE.PlaneGeometry(5.8, 5.8); poolGeo.rotateX(-Math.PI / 2);
 for (let x = RUNWAY.minX + 12; x <= RUNWAY.maxX - 12; x += 36) {
  for (const s of [-1, 1]) {
   const z = s * (RUNWAY.halfWidth + 2);
   const b = new THREE.Mesh(bulbGeo, Math.abs(x) > 220 ? eAmber : eWhite);
   b.position.set(x, RUNWAY.y + 0.65, z);
   const pool = new THREE.Mesh(poolGeo, poolMat); pool.position.set(x, RUNWAY.y + 0.14, z);
   group.add(b, pool);
  }
 }

 // Threshold green/red bar + REIL pulsing strobes
 const tGreen = new THREE.MeshBasicMaterial({ color: 0x4dff9e });
 const tRed = new THREE.MeshBasicMaterial({ color: 0xff4d4d });
 for (let z = -RUNWAY.halfWidth + 3; z <= RUNWAY.halfWidth - 3; z += 4.5) {
  const gL = new THREE.Mesh(bulbGeo, tGreen); gL.position.set(RUNWAY.minX - 1, RUNWAY.y + 0.65, z);
  const rL = new THREE.Mesh(bulbGeo, tRed); rL.position.set(RUNWAY.maxX + 1, RUNWAY.y + 0.65, z);
  group.add(gL, rL);
 }
 const reilSprites = [];
 for (const s of [-1, 1]) {
  const rs = new THREE.Sprite(new THREE.SpriteMaterial({ map: greenGlow, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  rs.position.set(RUNWAY.minX - 2, RUNWAY.y + 1.4, s * (RUNWAY.halfWidth + 4.5)); rs.scale.set(9, 9, 1);
  group.add(rs); reilSprites.push(rs);
 }

 // PAPI 4-light glide slope indicator
 for (let i = 0; i < 4; i++) {
  const h = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.9, 2.2), new THREE.MeshStandardMaterial({ color: 0x20262e, roughness: 0.7 }));
  h.position.set(RUNWAY.papiX, RUNWAY.y + 0.65, RUNWAY.papiZ - i * 3.8);
  const lMat = new THREE.MeshBasicMaterial({ color: i < 2 ? 0xffffff : 0xff3b3b });
  const l = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.7, 1.5), lMat);
  l.position.set(RUNWAY.papiX - 0.85, RUNWAY.y + 0.72, RUNWAY.papiZ - i * 3.8);
  group.add(h, l); papiMeshes.push({ mat: lMat, idx: i });
 }

 // ALSF approach trestle strobes
 const pierMat = new THREE.MeshStandardMaterial({ color: 0x525a64, roughness: 0.8 });
 for (let i = 0; i < 8; i++) {
  const px = RUNWAY.minX - 30 - i * 32, poleH = RUNWAY.y + 4;
  const bar = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.8, i === 2 ? 22 : 9), pierMat); bar.position.set(px, RUNWAY.y - 0.5, 0);
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.65, poleH, 6), pierMat); post.position.set(px, RUNWAY.y - 0.5 - poleH * 0.5, 0);
  const sMat = new THREE.MeshBasicMaterial({ color: 0xffe49c });
  const strobe = new THREE.Mesh(new THREE.SphereGeometry(1.0, 8, 8), sMat); strobe.position.set(px, RUNWAY.y + 0.75, 0);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: warmGlow, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.72 }));
  glow.position.set(px, RUNWAY.y + 0.75, 0); glow.scale.set(6.5, 6.5, 1);
  group.add(bar, post, strobe, glow); strobeMeshes.push({ mat: sMat, glow, idx: i });
 }

 // Control Tower with glowing radar cab + beacon
 const tower = new THREE.Group(); tower.position.set(-48, RUNWAY.y, -68);
 const concrete = new THREE.MeshStandardMaterial({ color: 0xd8d3c8, roughness: 0.82 });
 const trimNavy = new THREE.MeshStandardMaterial({ color: PALETTE.hullNavy, roughness: 0.48, metalness: 0.3 });
 const cabGlass = new THREE.MeshStandardMaterial({ color: 0x6dd6ec, roughness: 0.14, metalness: 0.5, emissive: 0x16647a, emissiveIntensity: 0.95 });
 const shaft = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 5.8, 22, 8), concrete); shaft.position.y = 11; shaft.castShadow = true;
 const deck = new THREE.Mesh(new THREE.CylinderGeometry(8.2, 6.2, 2.2, 8), trimNavy); deck.position.y = 22.8;
 const cab = new THREE.Mesh(new THREE.CylinderGeometry(8.6, 6.9, 5.8, 8), cabGlass); cab.position.y = 26.8;
 const roof = new THREE.Mesh(new THREE.CylinderGeometry(9.4, 9.0, 1.4, 8), concrete); roof.position.y = 30.3;
 const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.3, 9, 6), pierMat); mast.position.y = 35;
 const beaconMat = new THREE.MeshBasicMaterial({ color: 0xffb84d });
 const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.9, 8, 8), beaconMat); beacon.position.y = 39.8;
 const beaconHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: warmGlow, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
 beaconHalo.position.y = 39.8; beaconHalo.scale.set(16, 16, 1);
 tower.add(shaft, deck, cab, roof, mast, beacon, beaconHalo);
 group.add(tower);

 // Corrugated steel twin hangars with warm glowing interior bay spilling onto apron!
 const hgTex = createHangarTex();
 const hgWall = new THREE.MeshStandardMaterial({ map: hgTex.map, bumpMap: hgTex.bumpMap, bumpScale: 0.45, roughness: 0.72, metalness: 0.25 });
 const hgRoof = new THREE.MeshStandardMaterial({ color: 0x1b3446, roughness: 0.5, metalness: 0.45 });
 const spillMat = new THREE.MeshBasicMaterial({ map: warmGlow, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.42 });
 for (const hx of [-130, -206]) {
  const hg = new THREE.Group(); hg.position.set(hx, RUNWAY.y, -70);
  const body = new THREE.Mesh(new THREE.BoxGeometry(44, 12.5, 28), hgWall); body.position.y = 6.25; body.castShadow = true; body.receiveShadow = true;
  const r = new THREE.Mesh(new THREE.BoxGeometry(46.5, 2.2, 30.5), hgRoof); r.position.y = 13.1;
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(44.2, 1.25, 28.4), new THREE.MeshStandardMaterial({ color: PALETTE.hullCoral, roughness: 0.55 })); stripe.position.y = 10.6;
  const bayBack = new THREE.Mesh(new THREE.PlaneGeometry(34, 8.8), new THREE.MeshBasicMaterial({ color: 0x5c3c1e })); bayBack.position.set(0, 4.4, 14.12);
  const ceilingLight = new THREE.Mesh(new THREE.PlaneGeometry(30, 1.1), new THREE.MeshBasicMaterial({ color: 0xffd78c })); ceilingLight.position.set(0, 8.1, 14.16);
  const floorSpill = new THREE.Mesh(new THREE.PlaneGeometry(42, 24), spillMat); floorSpill.rotation.x = -Math.PI / 2; floorSpill.position.set(0, 0.14, 23);
  hg.add(body, r, stripe, bayBack, ceilingLight, floorSpill);
  group.add(hg);
 }

 // Fuel truck & hazard barrels on apron
 const truck = new THREE.Group(); truck.position.set(-165, RUNWAY.y, -40); truck.rotation.y = 0.25;
 const tCab = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.4, 2.8), new THREE.MeshStandardMaterial({ color: PALETTE.hullCoral, roughness: 0.45 })); tCab.position.set(2.4, 1.4, 0);
 const tTank = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, 5.2, 12), new THREE.MeshStandardMaterial({ color: 0xf1f1ec, metalness: 0.38, roughness: 0.34 }));
 tTank.rotation.z = Math.PI / 2; tTank.position.set(-1.3, 1.65, 0);
 truck.add(tCab, tTank); group.add(truck);
 for (let i = 0; i < 4; i++) {
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 1.2, 8), new THREE.MeshStandardMaterial({ color: i % 2 === 0 ? 0xd94832 : 0x204d66, roughness: 0.55 }));
  drum.position.set(-158 + i * 1.1, RUNWAY.y + 0.6, -44); group.add(drum);
 }

 // Windsock
 const wsPole = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 10, 6), concrete); wsPole.position.set(-252, RUNWAY.y + 5, 32); group.add(wsPole);
 const windsockPivot = new THREE.Group(); windsockPivot.position.set(-252, RUNWAY.y + 9.6, 32);
 for (let i = 0; i < 4; i++) {
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.75 - i * 0.11, 0.64 - i * 0.11, 1.4, 8), new THREE.MeshStandardMaterial({ color: i % 2 === 0 ? PALETTE.hullCoral : 0xffffff, roughness: 0.7 }));
  cone.rotation.z = Math.PI / 2; cone.position.x = 0.7 + i * 1.38; windsockPivot.add(cone);
 }
 group.add(windsockPivot);

 // East headland lighthouse
 const eastLh = buildLighthouse(495, getTerrainHeight(495, -108) - 1, -108, 1.0, 0.14);
 group.add(eastLh.group); lighthouses.push(eastLh);

 // Outpost Islands (Mission 2 Storm Relay Drop) — Alpha gets iconic headland lighthouse + lit fuel pad!
 OUTPOSTS.forEach((op, idx) => {
  const oy = getTerrainHeight(op.x, op.z);
  const pad = new THREE.Mesh(new THREE.CylinderGeometry(16, 18, 2.4, 16), concrete); pad.position.set(op.x, oy + 0.6, op.z);
  const ring = new THREE.Mesh(new THREE.RingGeometry(8, 10.2, 24), new THREE.MeshBasicMaterial({ color: PALETTE.ringCyan, side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2; ring.position.set(op.x, oy + 1.85, op.z);
  const shed = new THREE.Mesh(new THREE.BoxGeometry(11, 5.8, 7.5), hgWall); shed.position.set(op.x - 17, oy + 2.9, op.z + 8);
  const padGlow = new THREE.Mesh(new THREE.PlaneGeometry(38, 38), new THREE.MeshBasicMaterial({ map: greenGlow, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.42 }));
  padGlow.rotation.x = -Math.PI / 2; padGlow.position.set(op.x, oy + 1.9, op.z);
  group.add(pad, ring, shed, padGlow);
  // Corner red marker lamps
  for (let k = 0; k < 4; k++) {
   const a = (k * Math.PI) / 2 + 0.4;
   const ml = new THREE.Sprite(new THREE.SpriteMaterial({ map: redGlow, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
   ml.position.set(op.x + Math.cos(a) * 14, oy + 3.2, op.z + Math.sin(a) * 14); ml.scale.set(5, 5, 1); group.add(ml);
  }
  if (idx === 0) {
   const olh = buildLighthouse(op.x + 28, oy - 1, op.z - 22, 1.35, 0.34);
   group.add(olh.group); lighthouses.push(olh);
  } else {
   const mast2 = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 1.1, 28, 6), pierMat); mast2.position.set(op.x + 17, oy + 14, op.z - 10);
   const tip = new THREE.Sprite(new THREE.SpriteMaterial({ map: redGlow, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
   tip.position.set(op.x + 17, oy + 28.5, op.z - 10); tip.scale.set(7, 7, 1);
   group.add(mast2, tip);
  }
 });

 // Dramatic foreground sea-stack monoliths with stratified basalt texture
 const stackSpots = [[-660, 220, 24, 62], [-640, -245, 22, 74], [380, 480, 26, 68]];
 stackSpots.forEach(([sx, sz, r, h], i) => {
  const st = buildStratifiedRock(r, h, 2.5 + i * 4.1, rockTex);
  st.position.set(sx, h * 0.34, sz);
  group.add(st);
 });

 return { group, papiMeshes, strobeMeshes, reilSprites, windsockPivot, beaconMat, beaconHalo, lighthouses };
}

function buildInstancedForest() {
 const rng = seededRng(20261219);
 const pts = [];
 for (let i = 0; i < 7200 && pts.length < 1750; i++) {
  const x = (rng() * 2 - 1) * 1920, z = (rng() * 2 - 1) * 1880;
  if (Math.abs(x) < 395 && Math.abs(z + 18) < 118) continue;
  const y = getTerrainHeight(x, z);
  if (y < 10.5 || y > 165) continue;
  if (Math.abs(getTerrainHeight(x + 8, z) - y) > 6.5 || Math.abs(getTerrainHeight(x, z + 8) - y) > 6.5) continue;
  pts.push({ x, y, z, s: 0.72 + rng() * 1.05, ry: rng() * 6.28 });
 }
 const g = new THREE.Group();
 const trunkG = new THREE.CylinderGeometry(0.4, 0.72, 6, 5); trunkG.translate(0, 3, 0);
 const c1G = new THREE.ConeGeometry(4.4, 9.5, 7); c1G.translate(0, 7.2, 0);
 const c2G = new THREE.ConeGeometry(3.4, 8.2, 7); c2G.translate(0, 11.4, 0);
 const c3G = new THREE.ConeGeometry(2.2, 6.8, 7); c3G.translate(0, 15.2, 0);

 const trunks = new THREE.InstancedMesh(trunkG, new THREE.MeshStandardMaterial({ color: 0x4b3426, roughness: 0.96 }), pts.length);
 const c1 = new THREE.InstancedMesh(c1G, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88 }), pts.length);
 const c2 = new THREE.InstancedMesh(c2G, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 }), pts.length);
 const c3 = new THREE.InstancedMesh(c3G, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82 }), pts.length);

 const dummy = new THREE.Object3D(), col = new THREE.Color();
 pts.forEach((p, idx) => {
  dummy.position.set(p.x, p.y - 0.8, p.z); dummy.rotation.set(0, p.ry, 0); dummy.scale.setScalar(p.s); dummy.updateMatrix();
  trunks.setMatrixAt(idx, dummy.matrix); c1.setMatrixAt(idx, dummy.matrix); c2.setMatrixAt(idx, dummy.matrix); c3.setMatrixAt(idx, dummy.matrix);
  const hue = 0.35 + (rng() - 0.5) * 0.06, sat = 0.36 + rng() * 0.16, lit = 0.17 + rng() * 0.08;
  col.setHSL(hue, sat, lit); c1.setColorAt(idx, col);
  col.setHSL(hue - 0.01, sat, lit + 0.04); c2.setColorAt(idx, col);
  col.setHSL(hue - 0.02, sat, lit + 0.075); c3.setColorAt(idx, col);
 });
 c1.instanceColor.needsUpdate = true; c2.instanceColor.needsUpdate = true; c3.instanceColor.needsUpdate = true;
 g.add(trunks, c1, c2, c3);
 return g;
}

export function createWorld(scene) {
 const sunDirVec = new THREE.Vector3(...WORLD.sunDir).normalize();
 const fog = new THREE.FogExp2(PALETTE.fogColor, 0.00024);
 scene.fog = fog;

 const skySys = createSkySystem(scene, sunDirVec);
 const terrainTex = createTerrainDetailTex();
 const rockTex = createRockCliffTex();
 scene.add(buildTerrainMesh(terrainTex));
 scene.add(buildSeaArch(rockTex));
 const airport = buildAirportAndLandmarks(rockTex);
 scene.add(airport.group);
 scene.add(buildInstancedForest());

 const hemi = new THREE.HemisphereLight(0x9acbff, 0x4b6352, 1.25); scene.add(hemi);
 const sunLight = new THREE.DirectionalLight(0xffd092, 2.95);
 sunLight.position.copy(sunDirVec).multiplyScalar(1400);
 sunLight.castShadow = true;
 sunLight.shadow.mapSize.set(2048, 2048);
 sunLight.shadow.camera.near = 200; sunLight.shadow.camera.far = 3000;
 sunLight.shadow.camera.left = -420; sunLight.shadow.camera.right = 420;
 sunLight.shadow.camera.top = 420; sunLight.shadow.camera.bottom = -420;
 sunLight.shadow.bias = -0.0004;
 scene.add(sunLight);
 const fillLight = new THREE.DirectionalLight(0x8bbbf2, 0.92);
 fillLight.position.set(-700, 520, 620); scene.add(fillLight);

 let stormBlend = 0;

 function update(elapsed, aircraftPos, cameraPos, windDirRad, windSpeedMs, stormTarget = 0, flash01 = 0, instant = false) {
  stormBlend = instant ? stormTarget : lerp(stormBlend, stormTarget, 0.12);
  if (Math.abs(stormBlend - stormTarget) < 0.01) stormBlend = stormTarget;

  const fogHex = new THREE.Color(PALETTE.fogColor).lerp(new THREE.Color(0x233040), stormBlend).getHex();
  fog.color.setHex(fogHex);
  fog.density = lerp(0.00023, 0.00048, stormBlend);
  hemi.intensity = lerp(1.25, 0.56, stormBlend);
  sunLight.intensity = lerp(2.95, 0.72, stormBlend);
  fillLight.intensity = lerp(0.92, 0.58 + flash01 * 1.15, stormBlend);

  skySys.update(elapsed, cameraPos, stormBlend, flash01, fogHex);

  airport.windsockPivot.rotation.y = windDirRad + Math.sin(elapsed * 5.2) * 0.07;
  airport.windsockPivot.rotation.z = -clamp(0.55 - windSpeedMs * 0.045, 0.03, 0.52) + Math.sin(elapsed * 7.8) * 0.05;

  const seq = Math.floor(elapsed * 10) % 8;
  for (const s of airport.strobeMeshes) {
   const lit = ((s.idx - (7 - seq) + 8) % 8) === 0;
   s.mat.color.setHex(lit ? 0xffffff : 0xffaa44);
   s.glow.scale.setScalar(lit ? 11.5 : 5.5);
  }
  const reilOn = (elapsed % 1.0) < 0.12;
  for (const rs of airport.reilSprites) rs.scale.setScalar(reilOn ? 14 : 6.5);

  const pulse = 0.55 + 0.45 * Math.sin(elapsed * 4.4);
  airport.beaconMat.color.setRGB(1.0, 0.55 + pulse * 0.38, 0.16 + pulse * 0.25);
  airport.beaconHalo.scale.setScalar(12 + pulse * 10);

  for (const lh of airport.lighthouses) {
   lh.beamPivot.rotation.y = elapsed * 0.65 + 0.8;
   lh.beamMat.uniforms.uOp.value = lerp(0.14, 0.32, stormBlend);
   lh.haloMat.opacity = lerp(0.75, 1.0, stormBlend);
  }

  const dx = RUNWAY.touchdownX09 - aircraftPos.x, dy = aircraftPos.y - (RUNWAY.y + 1.5);
  const whiteCount = clamp(Math.round(((dx > 15 ? Math.atan2(dy, dx) * (180 / Math.PI) : 3.6) - 2.3) / 0.85), 0, 4);
  for (const p of airport.papiMeshes) p.mat.color.setHex(p.idx < whiteCount ? 0xfff8e6 : 0xff3030);
 }

 return { update, sunDirVec, getTerrainHeight };
}
