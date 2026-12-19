import * as THREE from '../vendor/three.module.min.js';
import { PALETTE, WORLD, seededRng } from './config.js';
import { createCloudPuffTex } from './textures.js';

export function createSkySystem(scene, sunDirVec) {
 // Golden-hour Rayleigh/Mie sunset dome blending smoothly into dramatic storm-squall sky
 const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  depthWrite: false,
  uniforms: {
   uSunDir: { value: sunDirVec.clone().normalize() },
   uStorm: { value: 0 },
   uFlash: { value: 0 },
   uTime: { value: 0 },
  },
  vertexShader: `
   varying vec3 vDir;
   void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
   }
  `,
  fragmentShader: `
   uniform vec3 uSunDir;
   uniform float uStorm;
   uniform float uFlash;
   uniform float uTime;
   varying vec3 vDir;
   void main() {
    vec3 d = normalize(vDir);
    float el = clamp(d.y, 0.0, 1.0);
    // Clear golden-hour gradient: twilight cobalt -> alpine blue -> peach-gold horizon
    vec3 clearCol = mix(vec3(1.0, 0.72, 0.42), vec3(0.24, 0.50, 0.80), smoothstep(0.0, 0.28, el));
    clearCol = mix(clearCol, vec3(0.08, 0.19, 0.40), smoothstep(0.22, 0.84, el));
    float sunDot = max(dot(d, normalize(uSunDir)), 0.0);
    clearCol += vec3(0.62, 0.28, 0.09) * pow(1.0 - el, 4.2) * (0.45 + 0.55 * sunDot);
    clearCol += vec3(1.0, 0.84, 0.56) * pow(sunDot, 12.0) * 0.55;
    clearCol += vec3(1.0, 0.92, 0.72) * pow(sunDot, 120.0) * 1.1;
    clearCol += vec3(1.0, 0.97, 0.88) * smoothstep(0.9985, 0.9994, sunDot) * 2.5;

    // Horizontal sunlit cirrus wisps sweeping across twilight sky
    float wisp = sin(el * 42.0 + sin(d.x * 5.0 - d.z * 4.5) * 1.6) * sin(el * 19.0 + d.z * 3.8);
    float cirrMask = smoothstep(0.06, 0.22, el) * (1.0 - smoothstep(0.32, 0.56, el)) * smoothstep(0.28, 0.90, wisp);
    clearCol = mix(clearCol, vec3(1.0, 0.84, 0.62), cirrMask * 0.36 * (1.0 - uStorm));

    // Dramatic storm-relay squall sky: dark indigo anvil tops + amber horizon break + lightning rim
    vec3 stormCol = mix(vec3(0.36, 0.30, 0.26), vec3(0.11, 0.16, 0.24), smoothstep(0.0, 0.32, el));
    stormCol = mix(stormCol, vec3(0.04, 0.07, 0.13), smoothstep(0.28, 0.85, el));
    float breakGlow = pow(1.0 - el, 5.0) * smoothstep(0.15, 0.95, sunDot);
    stormCol += vec3(0.85, 0.42, 0.16) * breakGlow * 0.75;
    float boltRim = exp(-pow((d.x - 0.52) * 3.8, 2.0)) * pow(1.0 - el, 2.6);
    stormCol += vec3(0.58, 0.78, 1.0) * uFlash * boltRim * 1.35;

    vec3 col = mix(clearCol, stormCol, uStorm);
    if (d.y < 0.0) {
     vec3 base = mix(vec3(0.75, 0.56, 0.42), vec3(0.14, 0.18, 0.22), uStorm);
     col = mix(base, vec3(0.05, 0.17, 0.24), clamp(-d.y * 5.0, 0.0, 1.0));
    }
    gl_FragColor = vec4(col, 1.0);
   }
  `,
 });
 const sky = new THREE.Mesh(new THREE.SphereGeometry(9500, 32, 20), skyMat);
 scene.add(sky);

 // Ocean shader with bright sun-glitter reflection path, dual swells, Fresnel sky, shoreline foam
 const oceanGeo = new THREE.PlaneGeometry(WORLD.oceanSize, WORLD.oceanSize, 130, 130);
 oceanGeo.rotateX(-Math.PI / 2);
 const oceanMat = new THREE.ShaderMaterial({
  uniforms: {
   uTime: { value: 0 },
   uSunDir: { value: sunDirVec.clone().normalize() },
   uStorm: { value: 0 },
   uFlash: { value: 0 },
   uFogCol: { value: new THREE.Color(PALETTE.fogColor) },
  },
  vertexShader: `
   uniform float uTime;
   uniform float uStorm;
   varying vec3 vWorldPos;
   varying float vWave;
   void main() {
    vec3 p = position;
    float amp = mix(0.42, 1.55, uStorm);
    float w1 = sin(p.x * 0.024 + uTime * 1.15) * cos(p.z * 0.018 + uTime * 0.9);
    float w2 = sin((p.x * 0.065 - p.z * 0.048) + uTime * 1.9) * 0.45;
    p.y += (w1 + w2) * amp;
    vWave = w1 + w2;
    vec4 wp = modelMatrix * vec4(p, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
   }
  `,
  fragmentShader: `
   uniform float uTime;
   uniform vec3 uSunDir;
   uniform float uStorm;
   uniform float uFlash;
   uniform vec3 uFogCol;
   varying vec3 vWorldPos;
   varying float vWave;
   void main() {
    vec3 V = normalize(cameraPosition - vWorldPos);
    float ripple = mix(1.0, 2.2, uStorm);
    float rx = sin(vWorldPos.x * 0.095 + uTime * 1.6) * 0.06 + cos(vWorldPos.z * 0.14 - uTime * 1.3) * 0.05;
    float rz = cos(vWorldPos.z * 0.11 + uTime * 1.4) * 0.06 + sin(vWorldPos.x * 0.075 + uTime * 2.1) * 0.045;
    vec3 N = normalize(vec3(rx * ripple, 1.0, rz * ripple));
    float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.0);

    float coast = length(vWorldPos.xz - vec2(120.0, 20.0));
    float shallow = 1.0 - smoothstep(320.0, 1500.0, coast);
    vec3 clearWater = mix(vec3(0.03, 0.24, 0.36), vec3(0.09, 0.50, 0.56), shallow * 0.72 + vWave * 0.06);
    vec3 stormWater = mix(vec3(0.03, 0.09, 0.14), vec3(0.07, 0.16, 0.20), shallow * 0.55 + vWave * 0.08);
    vec3 col = mix(clearWater, stormWater, uStorm);

    vec3 skyRefl = mix(vec3(0.68, 0.66, 0.72), vec3(0.18, 0.24, 0.32), uStorm);
    col = mix(col, skyRefl, fresnel * 0.62);

    // Sparkling wave crest foam hints
    float crest = smoothstep(0.88, 1.32, vWave + sin(vWorldPos.x * 0.19 + uTime * 2.2) * 0.32);
    col += mix(vec3(0.65, 0.85, 0.88), vec3(0.45, 0.55, 0.62), uStorm) * crest * mix(0.24, 0.42, uStorm);

    // Intense golden sun glitter reflection ribbon across the fjord!
    vec3 H = normalize(normalize(uSunDir) + V);
    float specTight = pow(max(dot(N, H), 0.0), 140.0);
    float specWide = pow(max(dot(N, H), 0.0), 22.0);
    float shimmer = 0.72 + 0.28 * sin(vWorldPos.x * 0.24 + vWorldPos.z * 0.31 + uTime * 3.8);
    vec3 sunCol = mix(vec3(1.0, 0.86, 0.54), vec3(0.95, 0.62, 0.32), uStorm);
    col += sunCol * specTight * mix(2.2, 0.65, uStorm) * shimmer;
    col += vec3(1.0, 0.66, 0.34) * specWide * mix(0.36, 0.14, uStorm);
    col += vec3(0.45, 0.66, 0.92) * uFlash * 0.25;

    float dist = length(cameraPosition - vWorldPos);
    col = mix(col, uFogCol, smoothstep(1150.0, 5600.0, dist));
    gl_FragColor = vec4(col, 1.0);
   }
  `,
 });
 const ocean = new THREE.Mesh(oceanGeo, oceanMat);
 scene.add(ocean);

 // Soft volumetric layered cloud billows (canvas sprites — zero clay capsules!)
 const cloudTex = createCloudPuffTex();
 const cloudSprites = [];
 const cloudGroup = new THREE.Group();
 const rng = seededRng(7741);
 for (let i = 0; i < 64; i++) {
  const a = rng() * Math.PI * 2;
  const rad = 520 + rng() * 2350;
  const baseY = i < 24 ? 195 + rng() * 145 : 310 + rng() * 260;
  const mat = new THREE.SpriteMaterial({
   map: cloudTex,
   color: i % 3 === 0 ? 0xffdfc2 : 0xffeef4,
   transparent: true,
   opacity: 0.58 + rng() * 0.28,
   depthWrite: false,
  });
  const sp = new THREE.Sprite(mat);
  sp.position.set(Math.cos(a) * rad, baseY, Math.sin(a) * rad);
  const sx = 240 + rng() * 340;
  sp.scale.set(sx, sx * (0.34 + rng() * 0.16), 1);
  cloudGroup.add(sp);
  cloudSprites.push({ sp, mat, baseCol: i % 3 === 0 ? 0xffdfc2 : 0xfff0e4 });
 }
 scene.add(cloudGroup);

 // Distant atmospheric silhouette mountain ring framing the entire fjord horizon
 const ringPts = 96;
 const ringGeo = new THREE.CylinderGeometry(3150, 3450, 420, ringPts, 1, true);
 const rp = ringGeo.attributes.position;
 for (let i = 0; i < rp.count; i++) {
  if (rp.getY(i) > 0) {
   const ang = Math.atan2(rp.getZ(i), rp.getX(i));
   const peak = 80 + Math.abs(Math.sin(ang * 5.0 + 0.7)) * 180 + Math.abs(Math.cos(ang * 13.0)) * 110;
   rp.setY(i, peak);
  } else {
   rp.setY(i, -40);
  }
 }
 ringGeo.computeVertexNormals();
 const silMat = new THREE.MeshBasicMaterial({ color: 0x5c6d82, side: THREE.BackSide, transparent: true, opacity: 0.55 });
 const silRing = new THREE.Mesh(ringGeo, silMat);
 scene.add(silRing);

 // Dynamic 3D slanted rain streaks volume attached to camera during storm mission
 const rainCount = 460;
 const rainPos = new Float32Array(rainCount * 6);
 const rainSeeds = [];
 for (let i = 0; i < rainCount; i++) {
  rainSeeds.push([(rng() - 0.5) * 90, (rng() - 0.5) * 52, (rng() - 0.5) * 90]);
 }
 const rainGeo = new THREE.BufferGeometry();
 rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
 const rainMat = new THREE.LineBasicMaterial({ color: 0xb9d6eb, transparent: true, opacity: 0.42 });
 const rainLines = new THREE.LineSegments(rainGeo, rainMat);
 rainLines.frustumCulled = false;
 rainLines.visible = false;
 scene.add(rainLines);

 function update(elapsed, cameraPos, storm01, flash01, fogColHex) {
  skyMat.uniforms.uTime.value = elapsed;
  skyMat.uniforms.uStorm.value = storm01;
  skyMat.uniforms.uFlash.value = flash01;
  oceanMat.uniforms.uTime.value = elapsed;
  oceanMat.uniforms.uStorm.value = storm01;
  oceanMat.uniforms.uFlash.value = flash01;
  oceanMat.uniforms.uFogCol.value.setHex(fogColHex);

  cloudGroup.position.x = Math.sin(elapsed * 0.005) * 180;
  const clearC = new THREE.Color(), stormC = new THREE.Color(0x4b5868).lerp(new THREE.Color(0x9fb8d4), flash01 * 0.45);
  for (const cs of cloudSprites) {
   clearC.setHex(cs.baseCol).lerp(stormC, storm01 * 0.88);
   cs.mat.color.copy(clearC);
   cs.mat.opacity = 0.58 + storm01 * 0.25;
  }
  silMat.color.setHex(storm01 > 0.4 ? 0x1e2a38 : 0x6f7488);
  silMat.opacity = 0.42 + storm01 * 0.25;

  rainLines.visible = storm01 > 0.15;
  if (rainLines.visible) {
   rainMat.opacity = 0.2 + storm01 * 0.34;
   const arr = rainGeo.attributes.position.array;
   for (let i = 0; i < rainCount; i++) {
    const s = rainSeeds[i];
    const yOff = ((s[1] - elapsed * 62) % 52 + 52) % 52 - 26;
    const x = cameraPos.x + s[0];
    const y = cameraPos.y + yOff;
    const z = cameraPos.z + s[2];
    const k = i * 6;
    arr[k] = x; arr[k + 1] = y; arr[k + 2] = z;
    arr[k + 3] = x - 1.1; arr[k + 4] = y - 3.6; arr[k + 5] = z + 0.7;
   }
   rainGeo.attributes.position.needsUpdate = true;
  }
 }

 return { update, sky, ocean };
}
