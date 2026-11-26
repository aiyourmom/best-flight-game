// Kestrel Ridge — tuning constants. One place for every number the game
// balances on, so a tweak never means hunting through the flight code.
export const CONFIG = {
  world: {
    seed: 20261126,
    size: 4200, // metres, square sea the islands sit in
    seaLevel: 0,
    // Main island: a broad cone the runway is cut into.
    mainIsland: { x: 0, z: 0, radius: 980, peak: 300 },
    islets: [
      { x: 1560, z: -860, radius: 420, peak: 150 },
      { x: -1380, z: 1320, radius: 380, peak: 120 },
      { x: 1180, z: 1560, radius: 260, peak: 80 },
    ],
    // The runway: a flat strip on the main island, east-west.
    runway: { x: -140, z: 330, length: 620, width: 34, heading: 90, elevation: 9 },
  },
  plane: {
    stallSpeed: 24, // m/s: below this the wing stops flying
    cruiseSpeed: 62, // m/s at full throttle, level
    maxSpeed: 96,
    accel: 11, // m/s^2 at full throttle
    drag: 0.055, // quadratic-ish drag coefficient
    climbRate: 9, // m/s at full throttle, nose up
    sinkRate: 6, // m/s gliding, throttle idle
    rollRate: 1.9, // rad/s at full deflection
    pitchRate: 1.1,
    turnAuthority: 0.9, // how much bank turns the nose
    fuelCapacity: 100,
    fuelBurnCruise: 0.16, // per second at cruise throttle
    fuelBurnFull: 0.42, // per second at full throttle
    hull: 100,
    gearDrag: 0.02,
    flapLift: 1.25,
    flapDrag: 0.05,
  },
  missions: {
    ringCount: 8,
    ringRadius: 26,
    ringScore: 100,
    landingScore: 250,
    landingQualityBonus: 250,
    timeBonusPerSecond: 4,
    parTimeSeconds: 150,
  },
  camera: {
    chaseDistance: 26,
    chaseHeight: 7,
    chaseLag: 4.5, // how fast the chase camera catches up
    cockpitOffset: { x: 0, y: 1.75, z: 0.55 },
  },
  shots: {
    width: 1280,
    height: 720,
  },
};

// Colours, one flat-shaded style across terrain, sky and aircraft.
export const PALETTE = {
  skyTop: 0x2f6fb2,
  skyHorizon: 0xcfe6f2,
  sea: 0x1d6f8f,
  seaDeep: 0x14506b,
  sand: 0xd9c28a,
  grass: 0x5d8a4a,
  grassDark: 0x466f38,
  rock: 0x8a7f74,
  snow: 0xeef2f4,
  runway: 0x3a3f46,
  runwayLine: 0xf2f2e8,
  planeOrange: 0xe86a1c,
  planeWhite: 0xf4f1e8,
  planeDark: 0x2c3138,
  ring: 0xffc21c,
  ringNext: 0x2ee6a8,
  cloud: 0xffffff,
};
