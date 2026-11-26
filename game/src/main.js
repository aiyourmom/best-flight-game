// Kestrel Ridge — the game itself. Boots the renderer, wires the world, the
// flight model, the missions, the HUD and the sound together, and runs the
// loop: title, flying, paused, crashed. With ?shot=<name>&seed=<n> it stages
// one deterministic scene instead, freezes it, and raises window.__shotReady
// so a screenshot tool knows the frame is the game, rendered by its own code.
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { createWorld } from './world.js';
import { freshFlight, stepFlight, isOnRunway } from './plane.js';
import { createInput } from './input.js';
import { createCamera } from './camera.js';
import { createMissions, setMission, stepMissions, nextRingTarget, pulseNextRing } from './missions.js';
import { createAudio } from './audio.js';
import { createHud } from './hud.js';
import { stageShot } from './shots.js';
import { makeGusts } from './random.js';

const STEP = 1 / 60;
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') || CONFIG.world.seed) || CONFIG.world.seed;

const canvas3d = document.getElementById('game');
const canvasHud = document.getElementById('hud');
const statusEl = document.getElementById('status');

const renderer = new THREE.WebGLRenderer({ canvas: canvas3d, antialias: true });
renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
renderer.setSize(window.innerWidth, window.innerHeight);

const world = createWorld(seed);
const flight = freshFlight();
const missions = createMissions(seed);
const gustAt = makeGusts(seed);
const input = createInput(canvas3d);
const camera = createCamera();
const audio = createAudio();
const hud = createHud(canvasHud);

let screen = 'title'; // title | play | paused | over
let time = 0;
let frozen = false;
let fps = 60;
let lastFrame = performance.now();
let accumulator = 0;
let titleAngle = 0;
let crashReason = '';
let lastWarnAt = 0;

function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(w, h);
  camera.camera.aspect = w / h;
  camera.camera.updateProjectionMatrix();
  hud.resize(w, h);
}
window.addEventListener('resize', resize);
resize();

function announce(msg) {
  statusEl.textContent = msg;
}

// --- screens drawn on the HUD canvas ---------------------------------------
function drawTitle() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const ctx = canvasHud.getContext('2d');
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(8, 14, 22, 0.45)';
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffc21c';
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillText('M A K E . F U N   F L I G H T   G A M E', w / 2, h * 0.30);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 64px system-ui, sans-serif';
  ctx.fillText('KESTREL RIDGE', w / 2, h * 0.38);
  ctx.fillStyle = '#cfe0ea';
  ctx.font = '400 19px system-ui, sans-serif';
  ctx.fillText('A bush plane, an island chain, and eight glowing rings.', w / 2, h * 0.46);
  ctx.font = '400 16px system-ui, sans-serif';
  ctx.fillText('W/S throttle · A/D or mouse to bank · C camera · G gear · F flaps · 1/2/3 mission', w / 2, h * 0.53);
  ctx.fillText('Fly the rings in order, or put her down soft on the runway to refuel.', w / 2, h * 0.57);
  ctx.fillStyle = '#2ee6a8';
  ctx.font = '700 20px system-ui, sans-serif';
  ctx.fillText('Press ENTER or click to fly', w / 2, h * 0.66);
  ctx.fillStyle = '#9fb4c4';
  ctx.font = '400 14px system-ui, sans-serif';
  ctx.fillText('1 Ring Run · 2 Landing · 3 Free Flight — pick a mission, then fly.', w / 2, h * 0.72);
}

function drawOver() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const ctx = canvasHud.getContext('2d');
  ctx.fillStyle = 'rgba(8, 10, 14, 0.55)';
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ff5a4e';
  ctx.font = '800 52px system-ui, sans-serif';
  ctx.fillText(crashReason || 'CRASHED', w / 2, h * 0.4);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 26px system-ui, sans-serif';
  ctx.fillText(`Score ${missions.score} · Rings ${missions.ringsHit} of ${missions.course.length} · Best combo x${missions.bestCombo}`, w / 2, h * 0.5);
  ctx.fillStyle = '#2ee6a8';
  ctx.font = '700 20px system-ui, sans-serif';
  ctx.fillText('Press R to fly again', w / 2, h * 0.6);
}

// --- events -----------------------------------------------------------------
function handleFlightEvents(events) {
  for (const e of events) {
    if (e === 'takeoff') { missions.message = 'Airborne — gear up with G when you are clear.'; missions.messageUntil = time + 4; }
    if (e === 'fuel-empty') { missions.message = 'Fuel empty — glide her down, any flat ground will do.'; missions.messageUntil = time + 5; audio.warning(); }
    if (e === 'stall' && time - lastWarnAt > 2) { lastWarnAt = time; audio.warning(); }
    if (e === 'crashed') {
      crashReason = flight.y <= 1.5 ? 'DITCHED IN THE SEA' : 'CRASHED';
      audio.crash();
      screen = 'over';
      announce(`Crashed. Score ${missions.score}. Press R to fly again.`);
    }
    if (e === 'hard-landing') { missions.message = 'Hard landing — hull took a hit.'; missions.messageUntil = time + 4; audio.warning(); }
    if (e === 'landed') { missions.message = 'Down safe — refuelled.'; missions.messageUntil = time + 4; audio.landing(); }
  }
}

function handleMissionEvents(events) {
  for (const e of events) {
    if (e.type === 'ring') {
      missions.message = `Ring ${e.ring + 1} — +${e.gained} (combo x${e.combo})`;
      missions.messageUntil = time + 2.5;
      audio.ring();
    }
    if (e.type === 'course-done') {
      missions.message = `Course complete! Time bonus +${e.bonus}.`;
      missions.messageUntil = time + 6;
      audio.landing();
    }
    if (e.type === 'landed-score') {
      missions.message = `Landing +${e.gained} — quality ${Math.round(e.quality * 100)}%. Tank full.`;
      missions.messageUntil = time + 4;
    }
  }
}

// --- the loop ---------------------------------------------------------------
function step(dt) {
  time += dt;
  const wind = gustAt(time);
  if (screen === 'title') {
    // A slow orbit over the island while the pilot reads the title.
    titleAngle += dt * 0.05;
    const cx = Math.cos(titleAngle) * 700;
    const cz = Math.sin(titleAngle) * 700;
    camera.camera.position.set(cx, 320, cz);
    camera.camera.lookAt(0, 60, 0);
    world.animateClouds(dt, time);
    return;
  }
  if (screen !== 'play') return;
  const defl = input.read();
  const groundH = world.groundAt(flight.x, flight.z);
  const flightEvents = stepFlight(flight, defl, groundH, wind, dt);
  handleFlightEvents(flightEvents);
  const missionEvents = stepMissions(missions, flight, world.rings, time, dt);
  handleMissionEvents(missionEvents);
  pulseNextRing(missions, world.rings, time);
  world.animateClouds(dt, time);
  world.syncPlane(flight);
  camera.update(flight, dt, world.plane.group);
  audio.update(flight.throttle, flight.speed, flight.airborne);

  if (input.wasPressed('c')) camera.toggle();
  if (input.wasPressed('g')) { flight.gearDown = !flight.gearDown; missions.message = flight.gearDown ? 'Gear down.' : 'Gear up.'; missions.messageUntil = time + 2; }
  if (input.wasPressed('f')) { flight.flaps = !flight.flaps; missions.message = flight.flaps ? 'Flaps down — slower, more lift.' : 'Flaps up.'; missions.messageUntil = time + 2; }
  if (input.wasPressed('p')) { screen = 'paused'; announce('Paused. Press P to resume.'); }
  if (input.wasPressed('m')) { const muted = audio.toggleMute(); missions.message = muted ? 'Sound off.' : 'Sound on.'; missions.messageUntil = time + 2; }
  if (input.wasPressed('1')) setMission(missions, 'rings', time);
  if (input.wasPressed('2')) setMission(missions, 'landing', time);
  if (input.wasPressed('3')) setMission(missions, 'free', time);
  if (input.wasPressed('r') && screen === 'over') restart();
}

function restart() {
  const keep = { score: missions.score };
  Object.assign(flight, freshFlight());
  missions.ringIndex = 0;
  missions.ringsHit = 0;
  missions.combo = 0;
  missions.finished = false;
  missions.landedCount = 0;
  missions.startTime = time;
  missions.score = 0;
  screen = 'play';
  announce('Flying again.');
  void keep;
}

function frame(now) {
  requestAnimationFrame(frame);
  const dtReal = Math.min(0.1, (now - lastFrame) / 1000);
  lastFrame = now;
  fps = Math.round(1 / Math.max(dtReal, 0.001));
  if (frozen) {
    renderer.render(world.scene, camera.camera);
    return;
  }
  accumulator += dtReal;
  let guard = 0;
  while (accumulator >= STEP && guard < 5) {
    step(STEP);
    accumulator -= STEP;
    guard += 1;
  }
  if (screen === 'play') {
    hud.draw({ flight, mission: missions, wind: gustAt(time), time, mode: camera.getMode(), fps });
  } else if (screen === 'title') {
    drawTitle();
  } else if (screen === 'over') {
    hud.draw({ flight, mission: missions, wind: gustAt(time), time, mode: camera.getMode(), fps });
    drawOver();
  } else if (screen === 'paused') {
    hud.draw({ flight, mission: missions, wind: gustAt(time), time, mode: camera.getMode(), fps });
    const w = window.innerWidth;
    const h = window.innerHeight;
    const ctx = canvasHud.getContext('2d');
    ctx.fillStyle = 'rgba(8, 14, 22, 0.5)';
    ctx.fillRect(0, 0, w, h);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 34px system-ui, sans-serif';
    ctx.fillText('PAUSED — press P to resume', w / 2, h / 2);
  }
  renderer.render(world.scene, camera.camera);
}

// --- start ------------------------------------------------------------------
function startPlaying() {
  if (screen !== 'title') return;
  audio.ensure();
  setMission(missions, 'rings', time);
  camera.snap(flight);
  screen = 'play';
  announce('Flying. Ring 1 of 8 is ahead.');
}

window.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && screen === 'title') startPlaying();
  if (e.key === 'r' && screen === 'over') restart();
  if (e.key === 'p' && screen === 'paused') { screen = 'play'; announce('Flying.'); }
});
canvas3d.addEventListener('click', () => { audio.ensure(); startPlaying(); });

if (shotName) {
  // Screenshot mode: stage the scene, put the camera where it belongs,
  // freeze it, render once, signal ready.
  if (shotName === 'cockpit') camera.setMode('cockpit');
  const staged = stageShot(shotName, world, flight, missions, gustAt, 0);
  time = staged.time;
  world.syncPlane(flight);
  camera.snap(flight);
  camera.update(flight, 1 / 60, world.plane.group);
  // A hook for play-testing: the staged flight and mission state, so a
  // screenshot tool can read what the autopilot actually achieved.
  window.__kestrel = { flight, missions, ringsHit: staged.ringsHit ?? 0 };
  console.log(`[shot] ${shotName} staged in ${time.toFixed(1)}s, rings hit: ${staged.ringsHit ?? 0}, speed ${(flight.speed * 1.944).toFixed(0)} kt`);
  setMission(missions, 'rings', time);
  hud.draw({ flight, mission: missions, wind: gustAt(time), time, mode: camera.getMode(), fps: 60 });
  renderer.render(world.scene, camera.camera);
  frozen = true;
  window.__shotReady = true;
} else {
  world.syncPlane(flight);
  requestAnimationFrame(frame);
  announce('Kestrel Ridge. Press Enter or click to fly.');
}
