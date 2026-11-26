// Kestrel Ridge — missions. Three ways to fly, one score: fly the ring
// course in order, land the plane on the runway, or cruise free and chase
// low passes. The mission layer only judges; the flight model flies.
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { mulberry32 } from './random.js';
import { isOnRunway, landingQuality } from './plane.js';

const { missions: M, world } = CONFIG;

// The ring course: a loop around the islands, each ring placed where a pilot
// can see the next one from the last. Seeded, so every pilot flies the same
// course and every screenshot shows the same rings.
export function buildRingCourse(seed) {
  const rand = mulberry32(seed ^ 0x51ab);
  // A loop around the island, over the sea: every ring stands clear of the
  // ground by at least 40 m, so a pilot can actually fly the course instead
  // of meeting a mountainside. (An earlier course put ring 0 inside the
  // main island's peak — the autopilot proved it by crashing into it.)
  const course = [
    { x: 600, y: 100, z: -900 },
    { x: 1400, y: 140, z: -700 },
    { x: 1650, y: 170, z: 300 },
    { x: 900, y: 200, z: 1300 },
    { x: 0, y: 180, z: 1500 },
    { x: -900, y: 150, z: 1100 },
    { x: -1500, y: 130, z: 200 },
    { x: -1100, y: 110, z: -800 },
  ];
  // A little seeded jitter, so the course feels hand-placed, not gridded.
  return course.map((p, i) => ({
    x: p.x + (rand() - 0.5) * 60,
    y: p.y + (rand() - 0.5) * 30,
    z: p.z + (rand() - 0.5) * 60,
    index: i,
  }));
}

export function buildRingMeshes(course) {
  const group = new THREE.Group();
  group.name = 'rings';
  const geo = new THREE.TorusGeometry(M.ringRadius, 1.6, 10, 40);
  for (const ring of course) {
    const mat = new THREE.MeshStandardMaterial({
      color: 0xffc21c, emissive: 0xcf8a00, emissiveIntensity: 0.9,
      roughness: 0.4, metalness: 0.2,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(ring.x, ring.y, ring.z);
    // Face the ring at the pilot coming down the course.
    mesh.lookAt(ring.x + 300, ring.y, ring.z + 300);
    mesh.userData.ringIndex = ring.index;
    group.add(mesh);
    // A floating number plate under each ring, so the order reads at a glance.
    const plate = makeNumberPlate(ring.index + 1);
    plate.position.set(ring.x, ring.y - M.ringRadius - 12, ring.z);
    group.add(plate);
  }
  return group;
}

function makeNumberPlate(n) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = 'rgba(20,26,34,0.85)';
  ctx.beginPath();
  ctx.arc(64, 64, 58, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffc21c';
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 62px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(n), 64, 68);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 18),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide }),
  );
  return mesh;
}

// Mission state: which mission, what is next, what the pilot has earned.
export function createMissions(seed) {
  const course = buildRingCourse(seed);
  return {
    course,
    mode: 'rings', // 'rings' | 'landing' | 'free'
    ringIndex: 0,
    ringsHit: 0,
    combo: 0,
    score: 0,
    bestCombo: 0,
    startTime: 0,
    elapsed: 0,
    finished: false,
    landedCount: 0,
    message: '',
    messageUntil: 0,
  };
}

export function setMission(m, mode, time) {
  m.mode = mode;
  m.ringIndex = 0;
  m.ringsHit = 0;
  m.combo = 0;
  m.finished = false;
  m.startTime = time;
  m.elapsed = 0;
  m.message = mode === 'rings'
    ? 'Ring run — fly through the glowing rings in order.'
    : mode === 'landing'
      ? 'Landing — put her down on the runway, gear down, nice and soft.'
      : 'Free flight — explore the islands. Low passes over the rings still count.';
  m.messageUntil = time + 5;
}

// One step of mission logic. Returns events for the game layer.
export function stepMissions(m, flight, ringsGroup, time, dt) {
  const events = [];
  m.elapsed = time - m.startTime;
  if (m.mode === 'rings' && !m.finished) {
    const ring = m.course[m.ringIndex];
    if (ring) {
      const dx = flight.x - ring.x;
      const dy = flight.y - ring.y;
      const dz = flight.z - ring.z;
      const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (dist < M.ringRadius) {
        m.combo += 1;
        m.bestCombo = Math.max(m.bestCombo, m.combo);
        const gained = M.ringScore * m.combo;
        m.score += gained;
        m.ringsHit += 1;
        events.push({ type: 'ring', ring: m.ringIndex, gained, combo: m.combo });
        const mesh = ringsGroup.children.find((c) => c.userData.ringIndex === m.ringIndex);
        if (mesh) {
          mesh.material = mesh.material.clone();
          mesh.material.color.setHex(0x2ee6a8);
          mesh.material.emissive.setHex(0x0d7a52);
        }
        m.ringIndex += 1;
        if (m.ringIndex >= m.course.length) {
          m.finished = true;
          const bonus = Math.max(0, Math.round((M.parTimeSeconds - m.elapsed) * M.timeBonusPerSecond));
          m.score += bonus;
          events.push({ type: 'course-done', bonus });
        } else {
          m.message = `Ring ${m.ringIndex + 1} of ${m.course.length} — follow the green beacon.`;
          m.messageUntil = time + 3;
        }
      }
    }
  }
  // A landing counts in every mode: the runway is always home.
  if (flight.landed && !flight._landingScored) {
    flight._landingScored = true;
    const q = landingQuality(flight);
    const gained = Math.round(M.landingScore + q * M.landingQualityBonus);
    m.score += gained;
    m.landedCount += 1;
    events.push({ type: 'landed-score', gained, quality: q });
    flight.fuel = CONFIG.plane.fuelCapacity;
    events.push({ type: 'refuel' });
  }
  if (!flight.landed) flight._landingScored = false;
  return events;
}

// Where the next ring is, for the HUD arrow and the beacon light.
export function nextRingTarget(m) {
  if (m.mode !== 'rings' || m.finished) return null;
  return m.course[m.ringIndex] ?? null;
}

// Highlight the next ring: pulse its emissive so it reads as the target.
export function pulseNextRing(m, ringsGroup, time) {
  const target = nextRingTarget(m);
  if (!target) return;
  const mesh = ringsGroup.children.find((c) => c.userData.ringIndex === target.index);
  if (!mesh) return;
  const pulse = 0.6 + Math.sin(time * 4) * 0.4;
  mesh.material.emissiveIntensity = 0.7 + pulse;
  mesh.scale.setScalar(1 + pulse * 0.04);
}
