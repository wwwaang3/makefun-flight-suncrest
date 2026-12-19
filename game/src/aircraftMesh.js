import * as THREE from '../vendor/three.module.min.js';
import { PALETTE, clamp, lerp } from './config.js';

/**
 * Builds the articulated Kestrel-9 twin-tail turboprop bush trainer.
 * Local orientation: nose faces -Z, +X is starboard (right wing), +Y is up.
 */
export function createAircraftMesh() {
  const root = new THREE.Group();
  root.rotation.order = 'YXZ';

  const white = new THREE.MeshStandardMaterial({ color: PALETTE.hullWhite, roughness: 0.30, metalness: 0.18 });
  const teal = new THREE.MeshStandardMaterial({ color: PALETTE.hullTeal, roughness: 0.34, metalness: 0.28 });
  const coral = new THREE.MeshStandardMaterial({ color: PALETTE.hullCoral, roughness: 0.36, metalness: 0.20 });
  const dark = new THREE.MeshStandardMaterial({ color: PALETTE.hullDark, roughness: 0.60, metalness: 0.35 });
  const glass = new THREE.MeshStandardMaterial({
    color: 0x3b6e88,
    roughness: 0.08,
    metalness: 0.72,
    transparent: true,
    opacity: 0.72,
  });
  const cabinGlow = new THREE.MeshBasicMaterial({ color: 0x45e6b0 });

  // Sculpted fuselage spine (nose along -Z to tail +Z)
  const fuseMain = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.76, 4.4, 14), white);
  fuseMain.rotation.x = Math.PI / 2;
  fuseMain.scale.set(0.95, 1.0, 1.08);
  fuseMain.position.set(0, 0.05, -0.35);
  fuseMain.castShadow = true;
  root.add(fuseMain);

  // Tapered tail cone
  const tailCone = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.68, 3.85, 12), white);
  tailCone.rotation.x = Math.PI / 2;
  tailCone.position.set(0, 0.14, 3.65);
  tailCone.castShadow = true;
  root.add(tailCone);

  // Coral nose cowling & turbo intake chin
  const cowl = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.70, 1.55, 14), coral);
  cowl.rotation.x = Math.PI / 2;
  cowl.position.set(0, 0.0, -3.28);
  cowl.castShadow = true;
  root.add(cowl);

  const intake = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.34, 1.1), dark);
  intake.position.set(0, -0.58, -2.92);
  root.add(intake);

  // Teal side fuselage stripe & belly skid fairing
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.24, 5.2), teal);
  stripe.position.set(0, 0.04, 0.2);
  root.add(stripe);

  const dorsalFin = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.42, 1.9), teal);
  dorsalFin.position.set(0, 0.68, 2.35);
  root.add(dorsalFin);

  // Bubble canopy + visible glowing avionics deck inside
  const canopyGroup = new THREE.Group();
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.68, 16, 12), glass);
  canopy.scale.set(0.92, 0.78, 2.2);
  canopy.position.set(0, 0.62, -0.6);
  const frameRing = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.12, 0.16), dark);
  frameRing.position.set(0, 0.66, -1.2);
  const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.65, 0.2), dark);
  seatBack.position.set(0, 0.42, -0.2);
  const pfdGlow = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.24), cabinGlow);
  pfdGlow.position.set(0, 0.42, -1.52);
  pfdGlow.rotation.x = 0.2;
  canopyGroup.add(canopy, frameRing, seatBack, pfdGlow);
  root.add(canopyGroup);

  // Propeller spinner + 3 blades + translucent disc blur
  const propPivot = new THREE.Group();
  propPivot.position.set(0, 0.0, -4.16);
  const spinner = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.82, 12), white);
  spinner.rotation.x = -Math.PI / 2;
  spinner.position.z = -0.35;
  propPivot.add(spinner);

  for (let i = 0; i < 3; i++) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.32, 0.04), dark);
    blade.position.y = 0.66;
    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.042), coral);
    tip.position.y = 1.24;
    const holder = new THREE.Group();
    holder.rotation.z = (i * Math.PI * 2) / 3;
    holder.add(blade, tip);
    propPivot.add(holder);
  }
  const blurMat = new THREE.MeshBasicMaterial({
    color: 0xdceeff,
    transparent: true,
    opacity: 0.22,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const blurDisc = new THREE.Mesh(new THREE.CircleGeometry(1.38, 24), blurMat);
  blurDisc.position.z = 0.02;
  propPivot.add(blurDisc);
  root.add(propPivot);

  // Swept tapered high-aspect wings with coral tips, winglets, ailerons & flaps
  const aileronL = new THREE.Group();
  const aileronR = new THREE.Group();
  const flapL = new THREE.Group();
  const flapR = new THREE.Group();

  for (const s of [-1, 1]) {
    const wingSide = new THREE.Group();
    wingSide.rotation.z = s * 0.055; // crisp 3.1° dihedral
    wingSide.position.set(0, -0.02, -0.45);

    const innerWing = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.22, 1.65), white);
    innerWing.position.set(s * 1.9, 0, 0.08);
    innerWing.rotation.y = -s * 0.08;
    innerWing.castShadow = true;
    wingSide.add(innerWing);

    const outerWing = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.17, 1.18), white);
    outerWing.position.set(s * 4.5, 0, 0.42);
    outerWing.rotation.y = -s * 0.14;
    outerWing.castShadow = true;
    wingSide.add(outerWing);

    const tipStripe = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.18, 1.05), coral);
    tipStripe.position.set(s * 5.65, 0, 0.58);
    tipStripe.rotation.y = -s * 0.16;
    wingSide.add(tipStripe);

    // Swept winglet
    const winglet = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.85, 0.68), teal);
    winglet.position.set(s * 6.14, 0.36, 0.72);
    winglet.rotation.z = -s * 0.22;
    winglet.rotation.x = -0.18;
    wingSide.add(winglet);

    // Articulated flap (inboard trailing edge)
    const flapGroup = s === -1 ? flapL : flapR;
    flapGroup.position.set(s * 2.1, -0.04, 0.92);
    const flapMesh = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.08, 0.42), teal);
    flapMesh.position.z = 0.18;
    flapGroup.add(flapMesh);
    wingSide.add(flapGroup);

    // Articulated aileron (outboard trailing edge)
    const ailGroup = s === -1 ? aileronL : aileronR;
    ailGroup.position.set(s * 4.35, -0.02, 0.98);
    const ailMesh = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.07, 0.34), coral);
    ailMesh.position.z = 0.15;
    ailGroup.add(ailMesh);
    wingSide.add(ailGroup);

    // Wingtip nav lights (Port = Red, Starboard = Green)
    const navMat = new THREE.MeshBasicMaterial({ color: s === -1 ? 0xff3b3b : 0x35ff8d });
    const nav = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), navMat);
    nav.position.set(s * 6.18, 0.08, 0.56);
    wingSide.add(nav);

    root.add(wingSide);
  }

  // Twin canted V-tail / H-stabilizer empennage (signature Kestrel-9 silhouette!)
  const hStab = new THREE.Mesh(new THREE.BoxGeometry(4.1, 0.12, 0.96), white);
  hStab.position.set(0, 0.28, 4.95);
  hStab.castShadow = true;
  root.add(hStab);

  const elevatorPivot = new THREE.Group();
  elevatorPivot.position.set(0, 0.28, 5.42);
  const elevMesh = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.08, 0.38), coral);
  elevMesh.position.z = 0.18;
  elevatorPivot.add(elevMesh);
  root.add(elevatorPivot);

  const rudderPivots = [];
  for (const s of [-1, 1]) {
    const finHolder = new THREE.Group();
    finHolder.position.set(s * 1.98, 0.28, 4.95);
    finHolder.rotation.z = -s * 0.28; // outward twin canted fins
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.55, 1.1), teal);
    fin.position.set(0, 0.72, 0.05);
    fin.rotation.x = 0.22;
    fin.castShadow = true;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.34, 0.86), coral);
    cap.position.set(0, 1.48, 0.2);
    const rudPivot = new THREE.Group();
    rudPivot.position.set(0, 0.72, 0.62);
    const rud = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.25, 0.32), white);
    rud.position.z = 0.14;
    rudPivot.add(rud);
    rudderPivots.push(rudPivot);
    finHolder.add(fin, cap, rudPivot);
    root.add(finHolder);
  }

  // Tail white strobe light
  const strobeMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const tailStrobe = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), strobeMat);
  tailStrobe.position.set(0, 0.34, 5.65);
  root.add(tailStrobe);

  // Twin side exhaust stubs + warm glow
  for (const s of [-1, 1]) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.55, 8), dark);
    pipe.rotation.x = Math.PI / 2;
    pipe.position.set(s * 0.68, -0.34, -2.55);
    root.add(pipe);
  }

  // Retractable tricycle landing gear
  const gearGroup = new THREE.Group();
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x171a1f, roughness: 0.9 });
  const strutMat = new THREE.MeshStandardMaterial({ color: 0xbac3cc, metalness: 0.7, roughness: 0.3 });

  // Nose gear
  const noseStrut = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.06, 1.25, 8), strutMat);
  noseStrut.position.set(0, -0.88, -2.65);
  const noseWheel = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.18, 12), tireMat);
  noseWheel.rotation.z = Math.PI / 2;
  noseWheel.position.set(0, -1.48, -2.65);
  gearGroup.add(noseStrut, noseWheel);

  // Main gears
  for (const s of [-1, 1]) {
    const mStrut = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.25, 0.22), strutMat);
    mStrut.position.set(s * 1.48, -0.78, 0.15);
    mStrut.rotation.z = s * 0.38;
    const mWheel = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.24, 12), tireMat);
    mWheel.rotation.z = Math.PI / 2;
    mWheel.position.set(s * 1.82, -1.40, 0.15);
    const spat = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 8), white);
    spat.scale.set(0.48, 0.56, 1.38);
    spat.position.set(s * 1.82, -1.24, 0.15);
    gearGroup.add(mStrut, mWheel, spat);
  }
  root.add(gearGroup);

  // Nose landing headlight cone glow
  const headMat = new THREE.MeshBasicMaterial({ color: 0xfff5d4 });
  const headLamp = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), headMat);
  headLamp.position.set(0, -0.56, -3.55);
  root.add(headLamp);

  // Empty anchors for wingtip contrails (world-space transform queries)
  const tipL = new THREE.Object3D();
  tipL.position.set(-6.1, 0.12, 0.65);
  const tipR = new THREE.Object3D();
  tipR.position.set(6.1, 0.12, 0.65);
  const noseRef = new THREE.Object3D();
  noseRef.position.set(0, 0.42, -3.8);
  root.add(tipL, tipR, noseRef);

  let gearDeploy = 1;
  let propSpin = 0;

  function update(state, input, elapsed, dt, cameraMode) {
    root.position.set(state.x, state.y, state.z);
    root.rotation.set(state.pitch, -state.heading, -state.roll);

    // Hide canopy & rear fuselage cylinder only in cockpit mode so pilot sees clear glass PFD + coral cowl + prop!
    const exteriorBody = cameraMode !== 'cockpit';
    canopyGroup.visible = exteriorBody;
    fuseMain.visible = exteriorBody;
    stripe.visible = exteriorBody;
    root.visible = !state.exploded;

    // Propeller RPM proportional to throttle & airspeed
    const rpmFactor = 0.25 + state.throttle * 1.15;
    propSpin += dt * (28 + rpmFactor * 42);
    propPivot.rotation.z = propSpin;
    blurMat.opacity = clamp(0.08 + state.throttle * 0.26, 0.08, 0.34);

    // Animated control surfaces
    const ailAngle = input.roll * 0.42;
    aileronL.rotation.x = ailAngle;
    aileronR.rotation.x = -ailAngle;
    elevatorPivot.rotation.x = -input.pitch * 0.44;
    for (const rp of rudderPivots) rp.rotation.y = input.yaw * 0.45;
    const flapAngle = state.flaps * 0.34;
    flapL.rotation.x = flapAngle;
    flapR.rotation.x = flapAngle;

    // Smooth landing gear retract/extend animation
    const targetGear = state.gearDown ? 1 : 0;
    gearDeploy = lerp(gearDeploy, targetGear, clamp(dt * 4.5, 0, 1));
    gearGroup.position.y = (1 - gearDeploy) * 0.92;
    gearGroup.scale.setScalar(Math.max(0.001, gearDeploy));
    gearGroup.visible = gearDeploy > 0.05;

    // Tail strobe double-flash
    const flash = (elapsed % 1.2) < 0.07 || ((elapsed % 1.2) > 0.16 && (elapsed % 1.2) < 0.22);
    strobeMat.color.setHex(flash ? 0xffffff : 0x627382);
  }

  return {
    root,
    tipL,
    tipR,
    noseRef,
    update,
  };
}
