import * as THREE from '../vendor/three.module.min.js';
import { WORLD, clamp, headingToForward, lerp } from './config.js';
import { getTerrainHeight } from './terrainWorld.js';

export const CAM_MODES = ['chase', 'cockpit', 'orbit'];

export function createCameraRig(camera) {
  let mode = 'chase';
  const smoothPos = new THREE.Vector3(-804, 118, 0);
  const smoothLook = new THREE.Vector3(-760, 108, 0);
  let initialized = false;
  let shake = 0;

  function setMode(next) {
    mode = CAM_MODES.includes(next) ? next : 'chase';
    return mode;
  }

  function cycleMode() {
    const idx = (CAM_MODES.indexOf(mode) + 1) % CAM_MODES.length;
    mode = CAM_MODES[idx];
    return mode;
  }

  function addShake(amount) {
    shake = Math.min(1.5, shake + amount);
  }

  function snapTo(pos, look, fov = 58) {
    smoothPos.set(pos[0], pos[1], pos[2]);
    smoothLook.set(look[0], look[1], look[2]);
    camera.position.copy(smoothPos);
    camera.fov = fov;
    camera.updateProjectionMatrix();
    camera.up.set(0, 1, 0);
    camera.lookAt(smoothLook);
    initialized = true;
  }

  function update(state, aircraftRoot, elapsed, dt, overrideOrbit = null) {
    shake = Math.max(0, shake - dt * 2.4);
    const sx = shake > 0 ? Math.sin(elapsed * 55) * shake * 0.65 : 0;
    const sy = shake > 0 ? Math.cos(elapsed * 63) * shake * 0.45 : 0;

    if (mode === 'cockpit') {
      // Eye positioned cleanly inside canopy with clear sightline over cowl + full PFD/MFD visible
      const eyeLocal = new THREE.Vector3(0, 0.88, -0.78);
      const lookLocal = new THREE.Vector3(0, 0.38, -10.5);
      aircraftRoot.updateMatrixWorld(true);
      const eyeW = eyeLocal.applyMatrix4(aircraftRoot.matrixWorld);
      const lookW = lookLocal.applyMatrix4(aircraftRoot.matrixWorld);
      const upW = new THREE.Vector3(0, 1, 0).applyQuaternion(aircraftRoot.quaternion);
      camera.position.copy(eyeW);
      camera.position.x += sx * 0.08;
      camera.position.y += sy * 0.08;
      camera.up.copy(upW);
      camera.lookAt(lookW);
      camera.fov = 66;
      camera.updateProjectionMatrix();
      return;
    }

    camera.up.set(0, 1, 0);
    const fwd = headingToForward(state.heading);
    const right = { x: Math.cos(state.heading), z: Math.sin(state.heading) };

    let desiredPos;
    let desiredLook;
    let targetFov = 56 + clamp((state.speed - 38) * 0.24, 0, 14) + (state.boostActive ? 5 : 0);

    if (overrideOrbit) {
      desiredPos = new THREE.Vector3(
        state.x + Math.cos(overrideOrbit.angle) * overrideOrbit.dist,
        state.y + overrideOrbit.height,
        state.z + Math.sin(overrideOrbit.angle) * overrideOrbit.dist
      );
      desiredLook = new THREE.Vector3(state.x + fwd.x * 4, state.y + 1.2, state.z + fwd.z * 4);
      targetFov = overrideOrbit.fov ?? 52;
    } else if (mode === 'orbit') {
      const a = elapsed * 0.28 + state.heading;
      desiredPos = new THREE.Vector3(
        state.x + Math.cos(a) * 26,
        state.y + 9.5,
        state.z + Math.sin(a) * 26
      );
      desiredLook = new THREE.Vector3(state.x, state.y + 0.8, state.z);
    } else {
      // Dynamic spring-damped chase camera with slight bank-offset hero framing
      const dist = 19.5 + clamp((state.speed - 45) * 0.06, -2, 4);
      const height = 5.4 - Math.sin(state.pitch) * 3.8;
      const sideShift = -Math.sin(state.roll) * 2.4;
      desiredPos = new THREE.Vector3(
        state.x - fwd.x * dist + right.x * sideShift,
        state.y + height,
        state.z - fwd.z * dist + right.z * sideShift
      );
      desiredLook = new THREE.Vector3(
        state.x + fwd.x * 24,
        state.y + 1.2 + Math.sin(state.pitch) * 6,
        state.z + fwd.z * 24
      );
    }

    // Never clip camera underground or underwater!
    const groundClear = Math.max(WORLD.waterY, getTerrainHeight(desiredPos.x, desiredPos.z)) + 4.2;
    if (desiredPos.y < groundClear) desiredPos.y = groundClear;

    if (!initialized || dt === 0) {
      smoothPos.copy(desiredPos);
      smoothLook.copy(desiredLook);
      initialized = true;
    } else {
      const k = clamp(dt * 6.5, 0, 1);
      smoothPos.lerp(desiredPos, k);
      smoothLook.lerp(desiredLook, clamp(dt * 9.0, 0, 1));
    }

    camera.position.set(smoothPos.x + sx, smoothPos.y + sy, smoothPos.z);
    camera.lookAt(smoothLook);
    camera.fov = lerp(camera.fov, targetFov, dt === 0 ? 1 : clamp(dt * 4, 0, 1));
    camera.updateProjectionMatrix();
  }

  return {
    getMode: () => mode,
    setMode,
    cycleMode,
    addShake,
    snapTo,
    update,
  };
}
