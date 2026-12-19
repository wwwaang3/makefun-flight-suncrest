// Shared constants, world layout, aerodynamic tuning, and palette for SUNCREST.

export const RUNWAY = {
  y: 18,
  minX: -320,
  maxX: 320,
  halfWidth: 19,
  thresholdX09: -304,
  thresholdX27: 304,
  touchdownX09: -200,
  touchdownX27: 200,
  papiX: -232,
  papiZ: -26,
  glideSlopeDeg: 3.6,
};

export const WORLD = {
  size: 4600,
  halfSize: 2300,
  gridSegments: 192,
  waterY: 0,
  oceanSize: 16000,
  ceilingY: 980,
  boundaryRadius: 2150,
  sunDir: [0.64, 0.34, -0.69],
};

export const AERO = {
  mass: 1150,
  wingArea: 14.5,
  maxThrust: 5400,
  boostMult: 1.38,
  cruiseSpeed: 58,      // ~113 kts
  minSpawnSpeed: 42,
  stallSpeedClean: 24.5, // ~47.6 kts
  stallSpeedFlaps: 18.8, // ~36.5 kts
  maxSpeed: 108,         // ~210 kts
  fuelBurnIdle: 0.0018,  // fraction per sec
  fuelBurnMax: 0.0095,
  hardLandingVsi: -5.2,  // m/s
  crashLandingVsi: -10.8,
  gearHeight: 1.75,      // aircraft origin height above runway when wheels rest
  rollRate: 2.35,
  pitchRate: 1.48,
  yawRate: 0.92,
  throttleSpool: 1.45,
};

export const PALETTE = {
  skyZenith: 0x1d4d8f,
  skyMid: 0x4c93d1,
  skyHorizon: 0xffc384,
  sunGlow: 0xfff0c4,
  fogColor: 0xd9b898,
  waterDeep: 0x0a4962,
  waterShallow: 0x1e8f9e,
  foam: 0xeaf7fa,
  hullWhite: 0xf4f6f8,
  hullTeal: 0x155d6e,
  hullCoral: 0xf05d3b,
  hullDark: 0x222c37,
  ringGold: 0xffc24d,
  ringCyan: 0x43e5ff,
  ringDone: 0x42e8a0,
};

export const FIXED_DT = 1 / 60;
export const MS_TO_KTS = 1.943844;
export const M_TO_FT = 3.28084;
export const MPS_TO_FPM = 196.8504;

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function wrapDeg(deg) {
  let d = deg % 360;
  if (d < 0) d += 360;
  return d;
}

export function wrapRadPi(rad) {
  let r = (rad + Math.PI) % (Math.PI * 2);
  if (r < 0) r += Math.PI * 2;
  return r - Math.PI;
}

export function headingToForward(headingRad) {
  return { x: Math.sin(headingRad), z: -Math.cos(headingRad) };
}

export function seededRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
