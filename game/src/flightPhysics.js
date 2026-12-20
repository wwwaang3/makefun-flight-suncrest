import { AERO, RUNWAY, WORLD, clamp, headingToForward, lerp, wrapRadPi } from './config.js';
import { getTerrainHeight, isOnApronSurface, isOnRunwaySurface } from './terrainWorld.js';
import { computeSquallShear, sampleWindAndThermals } from './weatherSystem.js';
export function createFlightState() {
 return {
  x: -780,
  y: 92,
  z: 0,
  vx: 56,
  vy: -2.0,
  vz: 0,
  heading: Math.PI / 2, // 090° East straight down RWY 09
  pitch: -0.02,
  roll: 0,
  speed: 56,
  throttleCmd: 0.68,
  throttle: 0.68,
  gearDown: true,
  flaps: 0, // 0, 1, 2
  fuel: 1.0,
  hull: 1.0,
  gLoad: 1.0,
  aoaDeg: 2.0,
  isStalling: false,
  onGround: false,
  onRunway: false,
  exploded: false,
  landedVsi: null,
  touchdownCenterErr: 0,
  score: 0,
  combo: 1,
  comboTimer: 0,
  elapsed: 0,
  flightTime: 0,
  windDirRad: 5.4, windSpeedMs: 2.6, thermalVy: 0, shearKts: 0, weatherLabel: 'CLEAR',
  boostActive: false,
  braking: false,
  stallWarnTimer: 0,
  lowAltWarn: false,
  stoppedOnRunway: false,
 };
}
export function resetStateForSpawn(state, spawn, fuelStart = 1.0) {
 state.x = spawn.x; state.y = spawn.y; state.z = spawn.z;
 state.heading = spawn.heading; state.pitch = spawn.pitch ?? 0; state.roll = spawn.roll ?? 0; state.speed = spawn.speed;
 const fwd = headingToForward(state.heading), cosP = Math.cos(state.pitch);
 state.vx = fwd.x * cosP * state.speed; state.vz = fwd.z * cosP * state.speed; state.vy = Math.sin(state.pitch) * state.speed;
 state.throttleCmd = spawn.throttle ?? 0.68; state.throttle = state.throttleCmd;
 state.gearDown = spawn.gearDown ?? true; state.flaps = spawn.flaps ?? 0;
 state.fuel = clamp(fuelStart, 0.1, 1.0); state.hull = 1.0; state.gLoad = 1.0; state.aoaDeg = 2.0;
 state.thermalVy = 0; state.shearKts = 0;
 state.isStalling = false; state.onGround = false; state.onRunway = false; state.exploded = false;
 state.landedVsi = null; state.touchdownCenterErr = 0; state.score = 0; state.combo = 1; state.comboTimer = 0; state.flightTime = 0;
 state.lowAltWarn = false; state.stoppedOnRunway = false;
}
export function stepFlightPhysics(state, input, weatherPreset, dt, events, eff = null) {
 if (state.exploded) return;
 state.flightTime += dt;
 const stormDamp = eff?.stormDamp ?? 1.0;
 const w = sampleWindAndThermals(state.x, state.y, state.z, weatherPreset, state.elapsed, stormDamp);
 const sh = computeSquallShear(state.x, state.y, state.z, weatherPreset, state.elapsed, stormDamp);
 state.windDirRad = w.dirRad; state.windSpeedMs = w.speedMs; state.thermalVy = w.thermalVy; state.shearKts = sh.shearKts; state.weatherLabel = w.label;
 state.throttleCmd = clamp(state.throttleCmd + input.throttleDelta * dt * 0.68, 0, 1);
 if (state.fuel <= 0) state.throttleCmd = 0;
 state.throttle = lerp(state.throttle, state.throttleCmd, clamp(dt * AERO.throttleSpool, 0, 1));
 state.boostActive = input.space && !state.onGround && state.fuel > 0.02;
 state.braking = input.space && state.onGround;
 const burnRate = lerp(AERO.fuelBurnIdle, AERO.fuelBurnMax, state.throttle) * (state.boostActive ? 1.55 : 1.0) * (eff?.fuelBurnScale ?? 1.0);
 state.fuel = Math.max(0, state.fuel - burnRate * dt);
 if (state.comboTimer > 0) { state.comboTimer -= dt; if (state.comboTimer <= 0) { state.comboTimer = 0; state.combo = 1; } }
 const sc = eff?.stallClean ?? AERO.stallSpeedClean, sf = eff?.stallFlaps ?? AERO.stallSpeedFlaps;
 const stallSpeed = state.flaps >= 2 ? sf : state.flaps === 1 ? (sc + sf) * 0.5 : sc;
 const controlAuthority = state.onGround ? 0.45 : clamp((state.speed - 10) / 30, 0.28, 1.0);
 if (state.onGround) {
  state.heading = wrapRadPi(state.heading + (input.yaw + input.roll * 0.65) * clamp(state.speed / 12, 0.15, 1.0) * 0.95 * dt);
  state.roll = lerp(state.roll, 0, clamp(dt * 8, 0, 1));
  state.pitch = lerp(state.pitch, state.speed > 26 ? clamp(input.pitch * 0.26, -0.02, 0.24) : 0, clamp(dt * 5.2, 0, 1));
 } else {
  state.roll = Math.abs(input.roll) > 0.01 ? clamp(state.roll + input.roll * (eff?.rollRate ?? AERO.rollRate) * controlAuthority * dt, -1.32, 1.32) : lerp(state.roll, 0, clamp(dt * 0.55, 0, 1));
  state.roll = clamp(state.roll + sh.rollKick * dt * 2.4, -1.35, 1.35);
  state.heading = wrapRadPi(state.heading + (Math.sin(state.roll) * (24 / Math.max(state.speed, 22)) * 1.45 + input.yaw * AERO.yawRate * 0.65) * dt);
  state.pitch = clamp(state.pitch + (input.pitch * AERO.pitchRate * controlAuthority + sh.pitchKick) * dt, -0.95, 0.95);
  if (Math.abs(input.pitch) < 0.02) state.pitch = lerp(state.pitch, -0.01, clamp(dt * 0.18, 0, 1));
 }
 state.isStalling = !state.onGround && state.speed < stallSpeed;
 if (state.isStalling) { state.pitch = lerp(state.pitch, -0.26, clamp(dt * 1.8, 0, 1)); state.roll += Math.sin(state.elapsed * 29) * 0.27 * dt; state.stallWarnTimer += dt; } else state.stallWarnTimer = 0;
 const thrustForce = state.fuel > 0 ? state.throttle * (eff?.maxThrust ?? AERO.maxThrust) * (state.boostActive ? AERO.boostMult : 1.0) : 0;
 const dragForce = 0.5 * 1.225 * state.speed * state.speed * 0.72 * (1 + state.flaps * 0.24) * (state.gearDown ? 1.18 : 1.0);
 let accel = (thrustForce - dragForce - AERO.mass * 9.81 * Math.sin(state.pitch)) / AERO.mass;
 if (state.onGround) { accel -= Math.min(state.braking ? 15.5 : 1.8 + state.flaps * 1.1, Math.max(0, state.speed * 1.8)); if (state.throttle < 0.05 && state.speed < 2.2) accel = -state.speed * 4.5; }
 state.speed = clamp(state.speed + accel * dt, 0, eff?.maxSpeed ?? AERO.maxSpeed);
 const fwd = headingToForward(state.heading), cosP = Math.cos(state.pitch);
 const terrainY = Math.max(WORLD.waterY, getTerrainHeight(state.x, state.z)), groundEffect = clamp(1 - (state.y - terrainY) / 12, 0, 1) * 0.24;
 const liftFactor = clamp((state.speed / stallSpeed) ** 2 * 0.55 * (1 + state.flaps * 0.28 + groundEffect), 0, 1.85);
 const targetVy = state.onGround ? 0 : Math.sin(state.pitch) * state.speed + (liftFactor - 1.0) * 6.5 + w.thermalVy - (state.isStalling ? (stallSpeed - state.speed) * 1.3 : 0) - Math.abs(Math.sin(state.roll)) * 2.2;
 const prevVy = state.vy; state.vy = lerp(state.vy, clamp(targetVy, -32, 32), clamp(dt * (state.onGround ? 18 : 3.2), 0, 1));
 state.gLoad = clamp(1 + ((state.vy - prevVy) / Math.max(dt * 9.81, 0.001)) * 0.25 + (1 / Math.max(Math.cos(state.roll), 0.35) - 1) * 0.85, -1.5, 4.8);
 state.aoaDeg = clamp(((state.pitch - Math.atan2(state.vy, Math.max(state.speed, 8))) * 180) / Math.PI + 2.2, -12, 22);
 const wpx = state.onGround ? 0 : Math.sin(state.windDirRad + Math.PI) * state.windSpeedMs * 0.42, wpz = state.onGround ? 0 : Math.cos(state.windDirRad + Math.PI) * -state.windSpeedMs * 0.42;
 state.vx = lerp(state.vx, fwd.x * cosP * state.speed + wpx, clamp(dt * (state.onGround ? 10 : 4.2), 0, 1));
 state.vz = lerp(state.vz, fwd.z * cosP * state.speed + wpz, clamp(dt * (state.onGround ? 10 : 4.2), 0, 1));
 state.x += state.vx * dt; state.z += state.vz * dt; state.y += state.vy * dt;
 const dC = Math.hypot(state.x, state.z);
 if (dC > WORLD.boundaryRadius) { state.heading = lerp(state.heading, Math.atan2(-state.x, state.z), clamp(dt * 1.4, 0, 1)); state.x = (state.x / dC) * WORLD.boundaryRadius; state.z = (state.z / dC) * WORLD.boundaryRadius; }
 if (state.y > WORLD.ceilingY) { state.y = WORLD.ceilingY; state.vy = Math.min(0, state.vy); }
 const gH = getTerrainHeight(state.x, state.z), overWater = gH < WORLD.waterY;
 const onRwy = isOnRunwaySurface(state.x, state.z) || isOnApronSurface(state.x, state.z);
 const surfaceY = onRwy ? RUNWAY.y : Math.max(WORLD.waterY, gH), gearBottomY = surfaceY + AERO.gearHeight;
 const dmgScale = eff?.damageScale ?? 1.0, hardVsi = eff?.hardLandingVsi ?? AERO.hardLandingVsi, crashVsi = eff?.crashLandingVsi ?? AERO.crashLandingVsi;
 state.lowAltWarn = !state.onGround && !onRwy && state.y - surfaceY < 26 && state.vy < -3.0;
 if (state.y <= gearBottomY) {
  const impactVsi = state.vy, wasAir = !state.onGround; state.y = gearBottomY;
  if (overWater) {
   events.waterSplash(state.x, WORLD.waterY + 0.4, state.z, state.speed);
   if (impactVsi < -7.5 || Math.abs(state.roll) > 0.72) triggerCrash(state, events, 'WATER IMPACT');
   else { state.hull = Math.max(0, state.hull - dt * 0.48 * dmgScale); state.vy = Math.max(0.8, -impactVsi * 0.35); state.speed *= 0.94; if (state.hull <= 0) triggerCrash(state, events, 'HULL BREACH'); }
   return;
  }
  if (wasAir) {
   if (!state.gearDown || Math.abs(state.roll) > 0.65 || impactVsi < crashVsi) { triggerCrash(state, events, !state.gearDown ? 'GEAR-UP IMPACT' : 'HARD IMPACT'); return; }
   if (onRwy) { state.landedVsi = impactVsi; state.touchdownCenterErr = Math.abs(state.z); events.touchdown(state.x, surfaceY + 0.3, state.z, impactVsi, true); if (impactVsi < hardVsi) state.hull = Math.max(0.15, state.hull - clamp((Math.abs(impactVsi) - 5) * 0.08 * dmgScale, 0.05, 0.42)); }
   else { events.touchdown(state.x, surfaceY + 0.3, state.z, impactVsi, false); state.hull = Math.max(0, state.hull - clamp((Math.abs(impactVsi) * 0.06 + 0.08) * dmgScale, 0.08, 0.55)); state.speed *= 0.72; if (state.hull <= 0) { triggerCrash(state, events, 'TERRAIN IMPACT'); return; } }
  }
  if (state.onGround && state.speed > 32 && input.pitch > 0.35 && state.pitch > 0.08) { state.onGround = false; state.onRunway = false; state.vy = Math.max(3.2, Math.sin(state.pitch) * state.speed); }
  else {
   state.onGround = true; state.onRunway = onRwy; state.vy = 0;
   if (onRwy && state.speed < 2.4 && state.throttle < 0.08) { state.stoppedOnRunway = true; state.fuel = lerp(state.fuel, 1, clamp(dt * 0.9, 0, 1)); state.hull = lerp(state.hull, 1, clamp(dt * 0.9, 0, 1)); }
   else if (!onRwy) state.speed *= Math.max(0, 1 - dt * 0.45);
  }
 } else if (state.onGround && state.y > gearBottomY + 0.8) { state.onGround = false; state.onRunway = false; }
}
function triggerCrash(state, events, reason) {
 state.exploded = true;
 state.hull = 0;
 state.speed = 0;
 state.vy = 0;
 events.crash(state.x, state.y, state.z, reason);
}
