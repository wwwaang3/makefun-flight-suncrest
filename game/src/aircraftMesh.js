import * as THREE from '../vendor/three.module.min.js';
import { PALETTE, clamp, lerp } from './config.js';
import { createAircraftLiveryTex, createGlowSpriteTex, createPropBlurTex } from './textures.js';

/**
 * Kestrel-9 twin-tail turboprop bush trainer — brushed-aluminum riveted livery,
 * crimson/ivory/navy trim, smooth radial motion-blur prop disc, and nav light halos.
 */
export function createAircraftMesh() {
 const root = new THREE.Group();
 root.rotation.order = 'YXZ';

 const livery = createAircraftLiveryTex();
 const bodyMat = new THREE.MeshStandardMaterial({
  map: livery.map, bumpMap: livery.bumpMap, bumpScale: 0.04, roughness: 0.32, metalness: 0.42,
 });
 const ivory = new THREE.MeshStandardMaterial({ color: PALETTE.hullWhite, roughness: 0.28, metalness: 0.24 });
 const navy = new THREE.MeshStandardMaterial({ color: PALETTE.hullNavy, roughness: 0.32, metalness: 0.38 });
 const crimson = new THREE.MeshStandardMaterial({ color: PALETTE.hullCoral, roughness: 0.32, metalness: 0.25 });
 const dark = new THREE.MeshStandardMaterial({ color: PALETTE.hullDark, roughness: 0.55, metalness: 0.45 });
 const glass = new THREE.MeshStandardMaterial({ color: 0x2d5870, roughness: 0.06, metalness: 0.8, transparent: true, opacity: 0.72 });

 // Smooth aerodynamic lathe fuselage profile (nose -Z to tail +Z)
 const fusePts = [
  new THREE.Vector2(0.01, -4.15), new THREE.Vector2(0.32, -3.95), new THREE.Vector2(0.56, -3.35),
  new THREE.Vector2(0.72, -2.2), new THREE.Vector2(0.76, -0.5), new THREE.Vector2(0.68, 1.4),
  new THREE.Vector2(0.46, 3.2), new THREE.Vector2(0.24, 5.2), new THREE.Vector2(0.06, 5.6),
 ];
 const fuseGeo = new THREE.LatheGeometry(fusePts, 20);
 fuseGeo.rotateX(Math.PI / 2);
 const fuseMain = new THREE.Mesh(fuseGeo, bodyMat);
 fuseMain.scale.set(0.95, 1.0, 1.0);
 fuseMain.castShadow = true;
 root.add(fuseMain);

 // Crimson nose cowling & turbo chin scoop
 const cowl = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.68, 1.45, 18), crimson);
 cowl.rotation.x = Math.PI / 2; cowl.position.set(0, 0, -3.32); cowl.castShadow = true;
 root.add(cowl);
 const intake = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.30, 1.05), dark);
 intake.position.set(0, -0.56, -2.95); root.add(intake);

 // Dorsal spine blade antenna & side racing strakes
 const dorsal = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.42, 1.9), navy);
 dorsal.position.set(0, 0.68, 2.35); root.add(dorsal);
 const ant = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.45, 0.22), crimson);
 ant.position.set(0, 0.94, 0.6); ant.rotation.x = 0.25; root.add(ant);

 // Canopy shell (hidden in cockpit mode)
 const canopyGroup = new THREE.Group();
 const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.68, 18, 12), glass);
 canopy.scale.set(0.92, 0.78, 2.25); canopy.position.set(0, 0.62, -0.62);
 const frameBow = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.10, 0.14), dark); frameBow.position.set(0, 0.68, -1.2);
 const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.65, 0.2), dark); seatBack.position.set(0, 0.42, -0.2);
 const pfdGlow = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.22), new THREE.MeshBasicMaterial({ color: 0x45e6b0 }));
 pfdGlow.position.set(0, 0.42, -1.5); pfdGlow.rotation.x = 0.2;
 canopyGroup.add(canopy, frameBow, seatBack, pfdGlow);
 root.add(canopyGroup);

 // Sculpted spinner + smooth radial motion-blur prop disc (zero boxy blade bar!)
 const propPivot = new THREE.Group();
 propPivot.position.set(0, 0, -4.16);
 const spinner = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.85, 16), ivory);
 spinner.rotation.x = -Math.PI / 2; spinner.position.z = -0.36;
 propPivot.add(spinner);

 const blurMat = new THREE.MeshBasicMaterial({
  map: createPropBlurTex(), transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false,
 });
 const blurDisc = new THREE.Mesh(new THREE.CircleGeometry(1.42, 32), blurMat);
 blurDisc.position.z = 0.02;
 propPivot.add(blurDisc);
 root.add(propPivot);

 // Swept tapered wings with crimson tips, navy winglets, articulated flaps/ailerons & nav halos
 const aileronL = new THREE.Group(), aileronR = new THREE.Group();
 const flapL = new THREE.Group(), flapR = new THREE.Group();
 const redTex = createGlowSpriteTex('255,58,48'), grnTex = createGlowSpriteTex('56,255,148');

 for (const s of [-1, 1]) {
  const wSide = new THREE.Group();
  wSide.rotation.z = s * 0.055; wSide.position.set(0, -0.02, -0.45);
  const inner = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.22, 1.65), ivory);
  inner.position.set(s * 1.9, 0, 0.08); inner.rotation.y = -s * 0.08; inner.castShadow = true;
  const band = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.23, 1.56), navy);
  band.position.set(s * 3.15, 0, 0.24); band.rotation.y = -s * 0.1;
  const outer = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.17, 1.18), ivory);
  outer.position.set(s * 4.5, 0, 0.42); outer.rotation.y = -s * 0.14; outer.castShadow = true;
  const tip = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.18, 1.05), crimson);
  tip.position.set(s * 5.65, 0, 0.58); tip.rotation.y = -s * 0.16;
  const winglet = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.88, 0.68), navy);
  winglet.position.set(s * 6.14, 0.36, 0.72); winglet.rotation.z = -s * 0.22; winglet.rotation.x = -0.18;

  const fg = s === -1 ? flapL : flapR; fg.position.set(s * 2.1, -0.04, 0.92);
  const fm = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.08, 0.42), navy); fm.position.z = 0.18; fg.add(fm);
  const ag = s === -1 ? aileronL : aileronR; ag.position.set(s * 4.35, -0.02, 0.98);
  const am = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.07, 0.34), crimson); am.position.z = 0.15; ag.add(am);

  const navHalo = new THREE.Sprite(new THREE.SpriteMaterial({
   map: s === -1 ? redTex : grnTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  navHalo.position.set(s * 6.22, 0.10, 0.56); navHalo.scale.set(2.3, 2.3, 1);

  wSide.add(inner, band, outer, tip, winglet, fg, ag, navHalo);
  root.add(wSide);
 }

 // Twin canted V-tail / H-stabilizer
 const hStab = new THREE.Mesh(new THREE.BoxGeometry(4.1, 0.12, 0.96), ivory);
 hStab.position.set(0, 0.28, 4.95); hStab.castShadow = true; root.add(hStab);
 const elevPivot = new THREE.Group(); elevPivot.position.set(0, 0.28, 5.42);
 const elev = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.08, 0.38), crimson); elev.position.z = 0.18;
 elevPivot.add(elev); root.add(elevPivot);
 const rudderPivots = [];
 for (const s of [-1, 1]) {
  const fh = new THREE.Group(); fh.position.set(s * 1.98, 0.28, 4.95); fh.rotation.z = -s * 0.28;
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.58, 1.1), navy); fin.position.set(0, 0.72, 0.05); fin.rotation.x = 0.22; fin.castShadow = true;
  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.36, 0.86), crimson); cap.position.set(0, 1.5, 0.2);
  const rp = new THREE.Group(); rp.position.set(0, 0.72, 0.62);
  const rm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.25, 0.32), ivory); rm.position.z = 0.14; rp.add(rm);
  rudderPivots.push(rp); fh.add(fin, cap, rp); root.add(fh);
 }

 // Tail white strobe halo & exhaust pipes
 const strobeHalo = new THREE.Sprite(new THREE.SpriteMaterial({
  map: createGlowSpriteTex('255,255,255'), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
 }));
 strobeHalo.position.set(0, 0.36, 5.68); strobeHalo.scale.set(2.2, 2.2, 1);
 root.add(strobeHalo);
 for (const s of [-1, 1]) {
  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.55, 8), dark);
  pipe.rotation.x = Math.PI / 2; pipe.position.set(s * 0.68, -0.34, -2.55); root.add(pipe);
 }

 // Retractable tricycle landing gear with fairings
 const gearGroup = new THREE.Group();
 const tireMat = new THREE.MeshStandardMaterial({ color: 0x16191e, roughness: 0.9 });
 const strutMat = new THREE.MeshStandardMaterial({ color: 0xbcc5cf, metalness: 0.72, roughness: 0.28 });
 const nStrut = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.06, 1.25, 8), strutMat); nStrut.position.set(0, -0.88, -2.65);
 const nWheel = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.18, 12), tireMat); nWheel.rotation.z = Math.PI / 2; nWheel.position.set(0, -1.48, -2.65);
 gearGroup.add(nStrut, nWheel);
 for (const s of [-1, 1]) {
  const ms = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.25, 0.22), strutMat); ms.position.set(s * 1.48, -0.78, 0.15); ms.rotation.z = s * 0.38;
  const mw = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.24, 12), tireMat); mw.rotation.z = Math.PI / 2; mw.position.set(s * 1.82, -1.4, 0.15);
  const spat = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), ivory); spat.scale.set(0.48, 0.56, 1.38); spat.position.set(s * 1.82, -1.24, 0.15);
  gearGroup.add(ms, mw, spat);
 }
 root.add(gearGroup);

 // Feathered landing light cone (fades smoothly to zero at tip, zero hard oval edge!)
 const coneMat = new THREE.ShaderMaterial({
  transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
  uniforms: { uOp: { value: 0.16 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: 'uniform float uOp; varying vec2 vUv; void main(){ float f=smoothstep(0.0,0.85,vUv.y); gl_FragColor=vec4(1.0,0.92,0.72, uOp*f*f); }',
 });
 const lCone = new THREE.Mesh(new THREE.ConeGeometry(1.6, 14, 14, 1, true), coneMat);
 lCone.rotation.x = Math.PI / 2; lCone.position.set(0, -0.58, -10.8);
 root.add(lCone);

 const tipL = new THREE.Object3D(); tipL.position.set(-6.12, 0.12, 0.65);
 const tipR = new THREE.Object3D(); tipR.position.set(6.12, 0.12, 0.65);
 root.add(tipL, tipR);

 let gearDeploy = 1, propSpin = 0;

 function update(state, input, elapsed, dt, cameraMode) {
  root.position.set(state.x, state.y, state.z);
  root.rotation.set(state.pitch, -state.heading, -state.roll);

  const ext = cameraMode !== 'cockpit';
  canopyGroup.visible = ext;
  fuseMain.visible = ext;
  root.visible = !state.exploded;

  propSpin += dt * (26 + (0.25 + state.throttle * 1.2) * 44);
  propPivot.rotation.z = propSpin;
  blurMat.opacity = clamp(0.48 + state.throttle * 0.34, 0.42, 0.85);

  aileronL.rotation.x = input.roll * 0.42;
  aileronR.rotation.x = -input.roll * 0.42;
  elevPivot.rotation.x = -input.pitch * 0.44;
  for (const rp of rudderPivots) rp.rotation.y = input.yaw * 0.45;
  flapL.rotation.x = state.flaps * 0.34;
  flapR.rotation.x = state.flaps * 0.34;

  gearDeploy = lerp(gearDeploy, state.gearDown ? 1 : 0, clamp(dt * 4.5, 0, 1));
  gearGroup.position.y = (1 - gearDeploy) * 0.92;
  gearGroup.scale.setScalar(Math.max(0.001, gearDeploy));
  gearGroup.visible = gearDeploy > 0.05;
  lCone.visible = state.gearDown && !state.exploded;
  coneMat.uniforms.uOp.value = state.onGround ? 0.22 : 0.08;

  const flash = (elapsed % 1.1) < 0.09 || ((elapsed % 1.1) > 0.18 && (elapsed % 1.1) < 0.25);
  strobeHalo.scale.setScalar(flash ? 3.2 : 1.1);
 }

 return { root, tipL, tipR, update };
}
