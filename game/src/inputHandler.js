import { clamp } from './config.js';

export function createInputHandler(onAction) {
  const keys = new Set();
  let yokeEnabled = false;
  let mouseX = 0;
  let mouseY = 0;

  function onKeyDown(e) {
    const code = e.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
      e.preventDefault();
    }
    if (!keys.has(code)) {
      if (code === 'KeyC') onAction('cycleCamera');
      else if (code === 'KeyG') onAction('toggleGear');
      else if (code === 'KeyB') onAction('cycleFlaps');
      else if (code === 'KeyP' || code === 'Escape') onAction('togglePause');
      else if (code === 'KeyM') onAction('toggleAudio');
      else if (code === 'KeyY') onAction('toggleYoke');
      else if (code === 'Digit1') onAction('mission0');
      else if (code === 'Digit2') onAction('mission1');
      else if (code === 'Digit3') onAction('mission2');
      else if (code === 'KeyR') onAction('restart');
    }
    keys.add(code);
  }

  function onKeyUp(e) {
    keys.delete(e.code);
  }

  function onMouseMove(e) {
    if (!yokeEnabled) return;
    mouseX = clamp((e.clientX / window.innerWidth) * 2 - 1, -1, 1);
    mouseY = clamp((e.clientY / window.innerHeight) * 2 - 1, -1, 1);
  }

  function onBlur() {
    keys.clear();
  }

  window.addEventListener('keydown', onKeyDown, { passive: false });
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('mousemove', onMouseMove);
  window.addEventListener('blur', onBlur);

  function sample() {
    let pitch = 0;
    let roll = 0;
    let yaw = 0;
    let throttleDelta = 0;

    if (keys.has('KeyS') || keys.has('ArrowDown')) pitch += 1;  // pull back = nose up
    if (keys.has('KeyW') || keys.has('ArrowUp')) pitch -= 1;    // push nose down
    if (keys.has('KeyD') || keys.has('ArrowRight')) roll += 1;  // bank right
    if (keys.has('KeyA') || keys.has('ArrowLeft')) roll -= 1;   // bank left
    if (keys.has('KeyE')) yaw += 1;
    if (keys.has('KeyQ')) yaw -= 1;
    if (keys.has('ShiftLeft') || keys.has('ShiftRight')) throttleDelta += 1;
    if (keys.has('ControlLeft') || keys.has('ControlRight') || keys.has('KeyF')) throttleDelta -= 1;

    if (yokeEnabled && pitch === 0 && roll === 0) {
      roll = Math.abs(mouseX) > 0.08 ? mouseX : 0;
      pitch = Math.abs(mouseY) > 0.08 ? mouseY : 0;
    }

    return {
      pitch: clamp(pitch, -1, 1),
      roll: clamp(roll, -1, 1),
      yaw: clamp(yaw, -1, 1),
      throttleDelta: clamp(throttleDelta, -1, 1),
      space: keys.has('Space'),
    };
  }

  function toggleYoke() {
    yokeEnabled = !yokeEnabled;
    if (!yokeEnabled) {
      mouseX = 0;
      mouseY = 0;
    }
    return yokeEnabled;
  }

  return {
    sample,
    toggleYoke,
    isYokeEnabled: () => yokeEnabled,
  };
}
