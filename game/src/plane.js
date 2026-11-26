// Kestrel Ridge — the aircraft. A bush plane built from primitives in one
// livery (orange over white, "PK-KST" on the tail), plus the flight model:
// throttle, lift, drag, stall, bank-to-turn, fuel and hull.
import * as THREE from 'three';
import { CONFIG, PALETTE } from './config.js';

const { plane: P } = CONFIG;

// Build the plane mesh: fuselage, wings, tail, propeller, gear, floats of
// colour. Forward is -Z in the model's own space, so it flies nose-first.
export function buildPlaneMesh() {
  const group = new THREE.Group();
  group.name = 'kestrel';
  const orange = new THREE.MeshStandardMaterial({ color: PALETTE.planeOrange, roughness: 0.55, metalness: 0.15, flatShading: true });
  const white = new THREE.MeshStandardMaterial({ color: PALETTE.planeWhite, roughness: 0.5, metalness: 0.1, flatShading: true });
  const dark = new THREE.MeshStandardMaterial({ color: PALETTE.planeDark, roughness: 0.6, metalness: 0.3, flatShading: true });
  const glass = new THREE.MeshStandardMaterial({ color: 0x9fd4e8, roughness: 0.15, metalness: 0.4, flatShading: true });

  const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.55, 5.6, 10), orange);
  fuselage.rotation.x = Math.PI / 2;
  fuselage.position.z = 0.4;
  group.add(fuselage);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.85, 1.6, 10), white);
  nose.rotation.x = -Math.PI / 2;
  nose.position.z = -3.4;
  group.add(nose);
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.78, 10, 8), glass);
  canopy.scale.set(1, 0.72, 1.7);
  canopy.position.set(0, 0.62, -0.4);
  group.add(canopy);
  const wing = new THREE.Mesh(new THREE.BoxGeometry(11.4, 0.22, 1.9), white);
  wing.position.set(0, 0.32, -0.5);
  group.add(wing);
  const wingTipL = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.26, 1.9), orange);
  wingTipL.position.set(-5.85, 0.32, -0.5);
  group.add(wingTipL);
  const wingTipR = wingTipL.clone();
  wingTipR.position.x = 5.85;
  group.add(wingTipR);
  const tailplane = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.16, 1.1), white);
  tailplane.position.set(0, 0.28, 3.1);
  group.add(tailplane);
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.7, 1.5), orange);
  fin.position.set(0, 0.95, 3.15);
  group.add(fin);
  // Registration letters, drawn on a tiny canvas texture on the fin.
  const regCanvas = document.createElement('canvas');
  regCanvas.width = 128;
  regCanvas.height = 64;
  const rctx = regCanvas.getContext('2d');
  rctx.fillStyle = '#f4f1e8';
  rctx.fillRect(0, 0, 128, 64);
  rctx.fillStyle = '#2c3138';
  rctx.font = 'bold 34px sans-serif';
  rctx.textAlign = 'center';
  rctx.textBaseline = 'middle';
  rctx.fillText('KST', 64, 34);
  const regTex = new THREE.CanvasTexture(regCanvas);
  regTex.colorSpace = THREE.SRGBColorSpace;
  const regL = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.75), new THREE.MeshBasicMaterial({ map: regTex }));
  regL.position.set(-0.09, 0.95, 3.15);
  regL.rotation.y = -Math.PI / 2;
  group.add(regL);
  const regR = regL.clone();
  regR.position.x = 0.09;
  regR.rotation.y = Math.PI / 2;
  group.add(regR);
  // Propeller: a hub and two blades, spun by the flight model. The blades
  // are faint, so from the cockpit the prop reads as a spinning blur, not
  // a solid bar across the windscreen.
  const prop = new THREE.Group();
  prop.name = 'propeller';
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.5, 8), dark);
  hub.rotation.x = Math.PI / 2;
  prop.add(hub);
  const bladeMat = new THREE.MeshStandardMaterial({ color: 0x1c1f24, roughness: 0.4, metalness: 0.4, transparent: true, opacity: 0.3 });
  for (const s of [-1, 1]) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.34, 2.6, 0.1), bladeMat);
    blade.position.y = s * 1.35;
    prop.add(blade);
  }
  prop.position.z = -4.35;
  group.add(prop);
  // Fixed gear: two legs and wheels, plus a tail wheel.
  for (const s of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.5, 6), dark);
    leg.position.set(s * 0.85, -0.95, -0.9);
    leg.rotation.z = s * 0.35;
    group.add(leg);
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.3, 10), dark);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(s * 1.05, -1.6, -0.9);
    group.add(wheel);
  }
  // Navigation lights: red left, green right, lit.
  const navL = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff2a2a }));
  navL.position.set(-5.9, 0.32, -0.5);
  group.add(navL);
  const navR = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), new THREE.MeshBasicMaterial({ color: 0x2aff66 }));
  navR.position.set(5.9, 0.32, -0.5);
  group.add(navR);
  // A small strobe on the tail.
  const strobe = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  strobe.position.set(0, 1.85, 3.15);
  group.add(strobe);
  group.traverse((o) => { if (o.isMesh) o.castShadow = false; });
  return { group, prop };
}

// Fresh flight state: parked at the runway's west end, facing east.
export function freshFlight() {
  const r = CONFIG.world.runway;
  return {
    x: r.x - r.length / 2 + 60,
    y: r.elevation + 1.9,
    z: r.z,
    heading: Math.PI / 2, // east, down the runway
    pitch: 0,
    roll: 0,
    speed: 0,
    throttle: 0,
    fuel: P.fuelCapacity,
    hull: P.hull,
    gearDown: true,
    flaps: false,
    airborne: false,
    crashed: false,
    landed: false,
    vspeed: 0,
    propAngle: 0,
    time: 0,
  };
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const lerp = (a, b, t) => a + (b - a) * t;

// One fixed step of the flight model. `input` carries the pilot's deflections
// (-1..1): throttle, pitch, roll, plus gear/flaps toggles already applied.
// `wind` is the crosswind in m/s along +X. Returns events: strings the game
// layer turns into score, messages and sounds.
export function stepFlight(state, input, groundH, wind, dt) {
  const events = [];
  state.time += dt;
  const wasAirborne = state.airborne;

  // Throttle: the lever moves at a fixed rate toward the pilot's setting.
  state.throttle = clamp(state.throttle + input.throttle * dt * 0.9, 0, 1);
  const engineOn = state.fuel > 0;
  const thrust = engineOn ? state.throttle * P.accel : 0;

  // Fuel: thirst grows with the throttle.
  if (engineOn) {
    state.fuel = Math.max(0, state.fuel - (P.fuelBurnCruise + (P.fuelBurnFull - P.fuelBurnCruise) * state.throttle) * dt);
    if (state.fuel === 0) events.push('fuel-empty');
  }

  // Speed: thrust minus drag (which grows with speed), plus a downhill gain.
  const drag = P.drag * state.speed * state.speed * 0.01 + (state.gearDown ? P.gearDrag * state.speed : 0) + (state.flaps ? P.flapDrag * state.speed : 0);
  state.speed = Math.max(0, state.speed + (thrust - drag - Math.sin(state.pitch) * 9.8 * 0.55) * dt);
  state.speed = Math.min(state.speed, P.maxSpeed);

  // Lift and stall: below stall speed the wing gives up and the nose drops.
  const liftFactor = state.flaps ? P.flapLift : 1;
  const flying = state.speed > P.stallSpeed * liftFactor * 0.82;
  const stalled = state.airborne && !flying;
  if (stalled) events.push('stall');

  // Attitude: roll and pitch chase the pilot's deflection; the nose follows
  // the bank, so a banked plane turns. A stalled plane mushes instead.
  // Wheels on the ground mean no banking: a parked plane cannot lean.
  const authority = stalled ? 0.25 : 1;
  const targetRoll = state.airborne ? clamp(input.roll, -1, 1) * 0.9 : 0;
  const targetPitch = clamp(input.pitch, -1, 1) * 0.45;
  state.roll = lerp(state.roll, targetRoll, 1 - Math.exp(-P.rollRate * 2.2 * authority * dt));
  state.pitch = lerp(state.pitch, stalled ? -0.3 : targetPitch, 1 - Math.exp(-P.pitchRate * 2.0 * authority * dt));
  state.heading += -Math.sin(state.roll) * P.turnAuthority * (state.speed / P.cruiseSpeed) * dt;
  state.heading = (state.heading + Math.PI * 2) % (Math.PI * 2);

  // Vertical speed: climb when fast and nose-up, sink when slow or idle.
  const climb = flying
    ? Math.sin(state.pitch) * state.speed * 0.9 + (state.throttle - 0.45) * P.climbRate * 0.5
    : -P.sinkRate * (state.speed < 8 ? 1.6 : 1);
  state.vspeed = lerp(state.vspeed, climb, 1 - Math.exp(-2.5 * dt));
  state.y += state.vspeed * dt;

  // Horizontal motion: forward along the heading, plus the wind's push.
  const forward = state.speed * Math.cos(state.pitch);
  state.x += (Math.sin(state.heading) * forward + wind) * dt;
  state.z += Math.cos(state.heading) * forward * dt;

  // Stay inside the charted sea.
  const half = CONFIG.world.size / 2 - 60;
  state.x = clamp(state.x, -half, half);
  state.z = clamp(state.z, -half, half);

  // Take-off: wheels leave the ground once the wing is flying. The surface
  // is the terrain, or the sea itself where there is no land.
  const surface = Math.max(groundH, 0);
  if (!state.airborne && state.y > surface + 2.2 && flying) {
    state.airborne = true;
    events.push('takeoff');
  }
  // Touchdown and crashes: the ground is a hard fact.
  const ground = surface;
  if (state.y <= ground + 1.9) {
    state.y = ground + 1.9;
    const impact = -state.vspeed;
    const onRunway = isOnRunway(state);
    if (state.airborne) {
      if (impact < 3.2 && state.gearDown && Math.abs(state.roll) < 0.3 && onRunway) {
        state.airborne = false;
        state.landed = true;
        events.push('landed');
      } else if (impact < 6 && state.gearDown) {
        state.airborne = false;
        state.hull -= 22;
        events.push('hard-landing');
        if (state.hull <= 0) { state.crashed = true; events.push('crashed'); }
      } else {
        state.crashed = true;
        events.push('crashed');
      }
    }
    state.vspeed = 0;
    if (!state.airborne && state.speed > 0) {
      // Rolling on the ground: brakes and grass slow the plane.
      state.speed = Math.max(0, state.speed - (onRunway ? 6 : 14) * dt);
    }
  }
  if (wasAirborne && !state.airborne && !state.crashed && state.landed) events.push('rollout');
  state.propAngle += (engineOn ? 8 + state.throttle * 40 : 0) * dt;
  return events;
}

export function isOnRunway(state) {
  const r = CONFIG.world.runway;
  return Math.abs(state.z - r.z) < r.width / 2 + 4 && Math.abs(state.x - r.x) < r.length / 2 + 10;
}

// How well a landing went: 0..1, from vertical speed, centreline and speed.
export function landingQuality(state) {
  const r = CONFIG.world.runway;
  const centre = 1 - Math.min(1, Math.abs(state.z - r.z) / (r.width / 2));
  const soft = 1 - Math.min(1, Math.max(0, -state.vspeed) / 3.2);
  const slow = 1 - Math.min(1, Math.max(0, state.speed - 28) / 40);
  return Math.max(0, (centre * 0.45 + soft * 0.35 + slow * 0.2));
}
