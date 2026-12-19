import { AERO, RUNWAY, WORLD, clamp, headingToForward, lerp, wrapRadPi } from './config.js';
import { getTerrainHeight, isOnApronSurface, isOnRunwaySurface } from './terrainWorld.js';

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
    windDirRad: 5.4,   // from NW
    windSpeedMs: 2.6,  // ~5 kts base
    boostActive: false,
    braking: false,
    stallWarnTimer: 0,
    lowAltWarn: false,
    stoppedOnRunway: false,
  };
}

export function resetStateForSpawn(state, spawn) {
  state.x = spawn.x;
  state.y = spawn.y;
  state.z = spawn.z;
  state.heading = spawn.heading;
  state.pitch = spawn.pitch ?? 0;
  state.roll = spawn.roll ?? 0;
  state.speed = spawn.speed;
  const fwd = headingToForward(state.heading);
  const cosP = Math.cos(state.pitch);
  state.vx = fwd.x * cosP * state.speed;
  state.vz = fwd.z * cosP * state.speed;
  state.vy = Math.sin(state.pitch) * state.speed;
  state.throttleCmd = spawn.throttle ?? 0.68;
  state.throttle = state.throttleCmd;
  state.gearDown = spawn.gearDown ?? true;
  state.flaps = spawn.flaps ?? 0;
  state.fuel = 1.0;
  state.hull = 1.0;
  state.gLoad = 1.0;
  state.aoaDeg = 2.0;
  state.isStalling = false;
  state.onGround = false;
  state.onRunway = false;
  state.exploded = false;
  state.landedVsi = null;
  state.touchdownCenterErr = 0;
  state.score = 0;
  state.combo = 1;
  state.comboTimer = 0;
  state.flightTime = 0;
  state.lowAltWarn = false;
  state.stoppedOnRunway = false;
}

export function stepFlightPhysics(state, input, missionWind, dt, events) {
  if (state.exploded) return;
  state.flightTime += dt;

  // Dynamic wind & crosswind gusts (stronger in Mission 2 Storm Relay Drop)
  const gustWave = Math.sin(state.elapsed * 0.65) * 0.6 + Math.sin(state.elapsed * 1.9 + 1.3) * 0.4;
  state.windDirRad = missionWind.dir + Math.sin(state.elapsed * 0.22) * missionWind.shift;
  state.windSpeedMs = Math.max(1.0, missionWind.base + gustWave * missionWind.gust);

  // Throttle command & engine spool lag
  state.throttleCmd = clamp(state.throttleCmd + input.throttleDelta * dt * 0.68, 0, 1);
  if (state.fuel <= 0) state.throttleCmd = 0;
  state.throttle = lerp(state.throttle, state.throttleCmd, clamp(dt * AERO.throttleSpool, 0, 1));

  // Fuel burn scaled by throttle + boost
  state.boostActive = input.space && !state.onGround && state.fuel > 0.02;
  state.braking = input.space && state.onGround;
  const burnRate = lerp(AERO.fuelBurnIdle, AERO.fuelBurnMax, state.throttle) * (state.boostActive ? 1.55 : 1.0);
  state.fuel = Math.max(0, state.fuel - burnRate * dt);

  // Combo decay timer
  if (state.comboTimer > 0) {
    state.comboTimer -= dt;
    if (state.comboTimer <= 0) {
      state.comboTimer = 0;
      state.combo = 1;
    }
  }

  const stallSpeed = state.flaps >= 2 ? AERO.stallSpeedFlaps : state.flaps === 1 ? 21.4 : AERO.stallSpeedClean;
  const controlAuthority = state.onGround ? 0.45 : clamp((state.speed - 10) / 30, 0.28, 1.0);

  // Attitude controls
  if (state.onGround) {
    // Nosewheel steering + gentle pitch rotation on takeoff
    const steer = (input.yaw + input.roll * 0.65) * clamp(state.speed / 12, 0.15, 1.0);
    state.heading = wrapRadPi(state.heading + steer * 0.95 * dt);
    state.roll = lerp(state.roll, 0, clamp(dt * 8, 0, 1));
    const rotateTarget = state.speed > 26 ? clamp(input.pitch * 0.26, -0.02, 0.24) : 0;
    state.pitch = lerp(state.pitch, rotateTarget, clamp(dt * 5.2, 0, 1));
  } else {
    // Roll input + auto-leveling gentleness when hands off
    if (Math.abs(input.roll) > 0.01) {
      state.roll = clamp(state.roll + input.roll * AERO.rollRate * controlAuthority * dt, -1.32, 1.32);
    } else {
      state.roll = lerp(state.roll, 0, clamp(dt * 0.55, 0, 1));
    }
    // Coordinated bank-to-turn + manual rudder yaw
    const bankTurnRate = Math.sin(state.roll) * (24 / Math.max(state.speed, 22)) * 1.45;
    state.heading = wrapRadPi(state.heading + (bankTurnRate + input.yaw * AERO.yawRate * 0.65) * dt);

    // Pitch control + storm gust bump
    const gustBump = missionWind.gust > 3 ? Math.sin(state.elapsed * 3.7) * 0.035 * (missionWind.gust / 6) : 0;
    state.pitch = clamp(state.pitch + (input.pitch * AERO.pitchRate * controlAuthority + gustBump) * dt, -0.95, 0.95);
    if (Math.abs(input.pitch) < 0.02) {
      state.pitch = lerp(state.pitch, -0.01, clamp(dt * 0.18, 0, 1));
    }
  }

  // Stall check & realistic nose-drop buffet
  const airspeed = state.speed;
  state.isStalling = !state.onGround && airspeed < stallSpeed;
  if (state.isStalling) {
    state.pitch = lerp(state.pitch, -0.26, clamp(dt * 1.8, 0, 1));
    state.roll += Math.sin(state.elapsed * 29) * 0.045 * dt * 6;
    state.stallWarnTimer += dt;
  } else {
    state.stallWarnTimer = 0;
  }

  // Forward acceleration vs drag & gravity slope
  const flapDrag = 1 + state.flaps * 0.24;
  const gearDrag = state.gearDown ? 1.18 : 1.0;
  const boostFactor = state.boostActive ? AERO.boostMult : 1.0;
  const thrustForce = state.fuel > 0 ? state.throttle * AERO.maxThrust * boostFactor : 0;
  const dragForce = 0.5 * 1.225 * airspeed * airspeed * 0.72 * flapDrag * gearDrag;
  const gravitySlope = -AERO.mass * 9.81 * Math.sin(state.pitch);
  let accel = (thrustForce - dragForce + gravitySlope) / AERO.mass;

  if (state.onGround) {
    const rollResist = state.braking ? 15.5 : 1.8 + state.flaps * 1.1;
    accel -= Math.min(rollResist, Math.max(0, state.speed * 1.8));
    if (state.throttle < 0.05 && state.speed < 2.2) accel = -state.speed * 4.5;
  }

  state.speed = clamp(state.speed + accel * dt, 0, AERO.maxSpeed);

  const fwd = headingToForward(state.heading);
  const cosP = Math.cos(state.pitch);
  const desiredVx = fwd.x * cosP * state.speed;
  const desiredVz = fwd.z * cosP * state.speed;

  // Ground height & ground effect cushion
  const terrainY = Math.max(WORLD.waterY, getTerrainHeight(state.x, state.z));
  const agl = state.y - terrainY;
  const groundEffect = clamp(1 - agl / 12, 0, 1) * 0.24;

  // Lift vs weight → vertical speed
  const flapLift = 1 + state.flaps * 0.28 + groundEffect;
  const liftFactor = clamp((state.speed / stallSpeed) * (state.speed / stallSpeed) * 0.55 * flapLift, 0, 1.85);
  const sinkFromStall = state.isStalling ? (stallSpeed - state.speed) * 1.3 : 0;
  const targetVy = state.onGround
    ? 0
    : Math.sin(state.pitch) * state.speed + (liftFactor - 1.0) * 6.5 - sinkFromStall - Math.abs(Math.sin(state.roll)) * 2.2;

  const prevVy = state.vy;
  state.vy = lerp(state.vy, clamp(targetVy, -32, 32), clamp(dt * (state.onGround ? 18 : 3.2), 0, 1));
  state.gLoad = clamp(1 + (state.vy - prevVy) / Math.max(dt * 9.81, 0.001) * 0.25 + (1 / Math.max(Math.cos(state.roll), 0.35) - 1) * 0.85, -1.5, 4.8);
  state.aoaDeg = clamp(((state.pitch - Math.atan2(state.vy, Math.max(state.speed, 8))) * 180) / Math.PI + 2.2, -12, 22);

  // Subtle crosswind drift while airborne
  const windPushX = state.onGround ? 0 : Math.sin(state.windDirRad + Math.PI) * state.windSpeedMs * 0.42;
  const windPushZ = state.onGround ? 0 : Math.cos(state.windDirRad + Math.PI) * -state.windSpeedMs * 0.42;

  state.vx = lerp(state.vx, desiredVx + windPushX, clamp(dt * (state.onGround ? 10 : 4.2), 0, 1));
  state.vz = lerp(state.vz, desiredVz + windPushZ, clamp(dt * (state.onGround ? 10 : 4.2), 0, 1));

  state.x += state.vx * dt;
  state.z += state.vz * dt;
  state.y += state.vy * dt;

  // Soft boundary steerback so player stays over the sculpted fjord world
  const distFromCenter = Math.hypot(state.x, state.z);
  if (distFromCenter > WORLD.boundaryRadius) {
    const inward = Math.atan2(-state.x, state.z);
    state.heading = lerp(state.heading, inward, clamp(dt * 1.4, 0, 1));
    state.x = (state.x / distFromCenter) * WORLD.boundaryRadius;
    state.z = (state.z / distFromCenter) * WORLD.boundaryRadius;
  }
  if (state.y > WORLD.ceilingY) {
    state.y = WORLD.ceilingY;
    state.vy = Math.min(0, state.vy);
  }

  // Re-evaluate surface underneath after move
  const gHeight = getTerrainHeight(state.x, state.z);
  const overWater = gHeight < WORLD.waterY;
  const onRwy = isOnRunwaySurface(state.x, state.z) || isOnApronSurface(state.x, state.z);
  const surfaceY = onRwy ? RUNWAY.y : Math.max(WORLD.waterY, gHeight);
  const gearBottomY = surfaceY + AERO.gearHeight;

  state.lowAltWarn = !state.onGround && !onRwy && state.y - surfaceY < 26 && state.vy < -3.0;

  if (state.y <= gearBottomY) {
    const impactVsi = state.vy;
    const wasAirborne = !state.onGround;
    state.y = gearBottomY;

    if (overWater) {
      // Skimming or crashing into Suncrest Bay
      events.waterSplash(state.x, WORLD.waterY + 0.4, state.z, state.speed);
      if (impactVsi < -7.5 || Math.abs(state.roll) > 0.72) {
        triggerCrash(state, events, 'WATER IMPACT');
      } else {
        state.hull = Math.max(0, state.hull - dt * 0.48);
        state.vy = Math.max(0.8, -impactVsi * 0.35);
        state.speed *= 0.94;
        if (state.hull <= 0) triggerCrash(state, events, 'HULL BREACH');
      }
      return;
    }

    if (wasAirborne) {
      if (!state.gearDown || Math.abs(state.roll) > 0.65 || impactVsi < AERO.crashLandingVsi) {
        triggerCrash(state, events, !state.gearDown ? 'GEAR-UP IMPACT' : 'HARD IMPACT');
        return;
      }
      if (onRwy) {
        state.landedVsi = impactVsi;
        state.touchdownCenterErr = Math.abs(state.z);
        events.touchdown(state.x, surfaceY + 0.3, state.z, impactVsi, true);
        if (impactVsi < AERO.hardLandingVsi) {
          state.hull = Math.max(0.15, state.hull - clamp((Math.abs(impactVsi) - 5) * 0.08, 0.06, 0.42));
        }
      } else {
        // Off-runway rough terrain bump
        events.touchdown(state.x, surfaceY + 0.3, state.z, impactVsi, false);
        state.hull = Math.max(0, state.hull - clamp(Math.abs(impactVsi) * 0.06 + 0.08, 0.1, 0.55));
        state.speed *= 0.72;
        if (state.hull <= 0) {
          triggerCrash(state, events, 'TERRAIN IMPACT');
          return;
        }
      }
    }

    // Decide whether rotating for takeoff or rolling on ground
    if (state.onGround && state.speed > 32 && input.pitch > 0.35 && state.pitch > 0.08) {
      state.onGround = false;
      state.onRunway = false;
      state.vy = Math.max(3.2, Math.sin(state.pitch) * state.speed);
    } else {
      state.onGround = true;
      state.onRunway = onRwy;
      state.vy = 0;
      if (onRwy && state.speed < 2.4 && state.throttle < 0.08) {
        state.stoppedOnRunway = true;
        // Refuel & repair service on full stop at Suncrest Strip!
        state.fuel = lerp(state.fuel, 1.0, clamp(dt * 0.9, 0, 1));
        state.hull = lerp(state.hull, 1.0, clamp(dt * 0.9, 0, 1));
      } else if (!onRwy) {
        state.speed *= Math.max(0, 1 - dt * 0.45);
      }
    }
  } else if (state.onGround && state.y > gearBottomY + 0.8) {
    state.onGround = false;
    state.onRunway = false;
  }
}

function triggerCrash(state, events, reason) {
  state.exploded = true;
  state.hull = 0;
  state.speed = 0;
  state.vy = 0;
  events.crash(state.x, state.y, state.z, reason);
}
