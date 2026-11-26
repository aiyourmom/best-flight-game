// Kestrel Ridge — terrain. One height function builds the whole archipelago:
// a main island with a flattened runway shelf, smaller islets, and the sea.
// The same function answers "how high is the ground here?" for the flight
// model, so the mesh the eye sees and the ground the plane can hit agree.
import * as THREE from 'three';
import { CONFIG, PALETTE } from './config.js';
import { makeNoise2D, mulberry32 } from './random.js';

const { world } = CONFIG;

function islandHeight(x, z, c, noise) {
  const dx = x - c.x;
  const dz = z - c.z;
  const d = Math.sqrt(dx * dx + dz * dz);
  const t = d / c.radius;
  if (t >= 1.35) return -30;
  // A beach slope from the shoreline down into the sea: no cliff at the
  // coast, so the sand ring reads and the island meets the water gently.
  if (t >= 1) return -30 * ((t - 1) / 0.35);
  const fall = Math.cos(t * (Math.PI / 2));
  const rough = 1 + 0.35 * noise(x * 0.9 + c.x, z * 0.9 + c.z, 260);
  return c.peak * fall * fall * rough;
}

function runwayFlatten(x, z) {
  const r = world.runway;
  // Runway runs east-west; measure distance across (z) and along (x) it.
  const across = Math.abs(z - r.z);
  const along = Math.abs(x - r.x);
  const halfLen = r.length / 2;
  // Beyond each threshold, an approach corridor: the cap rises gently away
  // from the runway (a 9% glidepath), so a plane on final never meets a
  // ridge just past the threshold, and take-offs clear the far end.
  const beyond = Math.max(0, along - halfLen);
  if (across > r.width * 2.2 || along > halfLen + 420) return null;
  const edge = Math.max(0, (across - r.width * 0.7) / (r.width * 0.9));
  return r.elevation + beyond * 0.09 + edge * edge * 26;
}

export function groundHeight(x, z, noise) {
  let h = -30;
  h = Math.max(h, islandHeight(x, z, world.mainIsland, noise));
  for (const islet of world.islets) h = Math.max(h, islandHeight(x, z, islet, noise));
  const flat = runwayFlatten(x, z);
  if (flat !== null) h = Math.min(h, flat);
  return h;
}

function colourFor(h, noise, x, z) {
  const c = new THREE.Color();
  if (h < 3) c.setHex(PALETTE.sand);
  else if (h < 70) c.setHex(PALETTE.grass);
  else if (h < 130) c.setHex(PALETTE.grassDark);
  else if (h < 210) c.setHex(PALETTE.rock);
  else c.setHex(PALETTE.snow);
  const n = noise(x, z, 90) * 0.1;
  c.offsetHSL(0, 0, n);
  return c;
}

// Build the island mesh: a displaced grid, vertex-coloured, flat shaded.
export function buildTerrain(seed) {
  const noise = makeNoise2D(seed);
  const segments = 180;
  const geo = new THREE.PlaneGeometry(world.size, world.size, segments, segments);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colours = new Float32Array(pos.count * 3);
  const colour = new THREE.Color();
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const h = groundHeight(x, z, noise);
    pos.setY(i, h);
    colour.copy(colourFor(h, noise, x, z));
    colours[i * 3] = colour.r;
    colours[i * 3 + 1] = colour.g;
    colours[i * 3 + 2] = colour.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95, metalness: 0 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'terrain';
  return { mesh, noise };
}

// The sea: one big flat plane, slightly transparent, catching the sun.
export function buildSea() {
  const geo = new THREE.PlaneGeometry(world.size * 2.4, world.size * 2.4, 1, 1);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshStandardMaterial({
    color: PALETTE.sea, roughness: 0.25, metalness: 0.35,
    transparent: true, opacity: 0.94,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = world.seaLevel;
  mesh.name = 'sea';
  return mesh;
}

// The runway: a dark strip with a pale centreline and threshold bars,
// laid a hair above the flattened shelf so it never z-fights the ground.
export function buildRunway() {
  const r = world.runway;
  const group = new THREE.Group();
  group.name = 'runway';
  const strip = new THREE.Mesh(
    new THREE.PlaneGeometry(r.length, r.width),
    new THREE.MeshStandardMaterial({ color: PALETTE.runway, roughness: 0.9 }),
  );
  strip.rotation.x = -Math.PI / 2;
  strip.position.set(r.x, r.elevation + 0.25, r.z);
  group.add(strip);
  const lineMat = new THREE.MeshStandardMaterial({ color: PALETTE.runwayLine, roughness: 0.8 });
  for (let i = -2; i <= 2; i += 1) {
    const dash = new THREE.Mesh(new THREE.PlaneGeometry(34, 2.2), lineMat);
    dash.rotation.x = -Math.PI / 2;
    dash.position.set(r.x + i * 90, r.elevation + 0.35, r.z);
    group.add(dash);
  }
  for (const end of [-1, 1]) {
    for (let i = -2; i <= 2; i += 1) {
      const bar = new THREE.Mesh(new THREE.PlaneGeometry(6, 5), lineMat);
      bar.rotation.x = -Math.PI / 2;
      bar.position.set(r.x + end * (r.length / 2 - 18), r.elevation + 0.35, r.z + i * 6.5);
      group.add(bar);
    }
  }
  // A windsock mast at the runway's near end, so the wind has a face.
  const mast = new THREE.Mesh(
    new THREE.CylinderGeometry(0.5, 0.7, 14, 6),
    new THREE.MeshStandardMaterial({ color: PALETTE.planeDark, roughness: 0.8 }),
  );
  mast.position.set(r.x - r.length / 2 - 26, r.elevation + 7, r.z + 24);
  group.add(mast);
  const sock = new THREE.Mesh(
    new THREE.ConeGeometry(1.6, 7, 8),
    new THREE.MeshStandardMaterial({ color: PALETTE.planeOrange, roughness: 0.7 }),
  );
  sock.rotation.z = Math.PI / 2;
  sock.position.set(r.x - r.length / 2 - 22, r.elevation + 13, r.z + 24);
  group.add(sock);
  return group;
}

// Drifting clouds: soft white puffs, each a cluster of flattened spheres.
export function buildClouds(seed) {
  const rand = mulberry32(seed ^ 0x51ab);
  const group = new THREE.Group();
  group.name = 'clouds';
  const mat = new THREE.MeshStandardMaterial({
    color: PALETTE.cloud, roughness: 1, metalness: 0,
    transparent: true, opacity: 0.88, flatShading: true,
    // A little self-light, so a cloud never reads as a dark rock from below.
    emissive: 0x8a949c, emissiveIntensity: 0.55,
  });
  for (let i = 0; i < 26; i += 1) {
    const cloud = new THREE.Group();
    const puffs = 3 + Math.floor(rand() * 4);
    for (let p = 0; p < puffs; p += 1) {
      const s = 26 + rand() * 42;
      const puff = new THREE.Mesh(new THREE.SphereGeometry(s, 7, 5), mat);
      puff.position.set((rand() - 0.5) * 90, (rand() - 0.5) * 10, (rand() - 0.5) * 40);
      puff.scale.y = 0.45;
      cloud.add(puff);
    }
    cloud.position.set((rand() - 0.5) * world.size * 1.7, 260 + rand() * 160, (rand() - 0.5) * world.size * 1.7);
    group.add(cloud);
  }
  return group;
}

// Sky, sun and lights: one warm afternoon, so the whole game shares a style.
export function buildSky(scene) {
  const top = new THREE.Color(PALETTE.skyTop);
  const horizon = new THREE.Color(PALETTE.skyHorizon);
  const canvas = document.createElement('canvas');
  canvas.width = 4;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, `#${top.getHexString()}`);
  grad.addColorStop(0.62, `#${horizon.getHexString()}`);
  grad.addColorStop(1, '#e8f1f2');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 4, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  scene.background = tex;
  scene.fog = new THREE.Fog(0xcfe0ea, 900, 3600);
  const hemi = new THREE.HemisphereLight(0xbfd9ee, 0x4a6b4a, 0.85);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff2d8, 2.1);
  sun.position.set(900, 1200, 500);
  scene.add(sun);
  const sunBall = new THREE.Mesh(
    new THREE.SphereGeometry(46, 16, 12),
    new THREE.MeshBasicMaterial({ color: 0xfff6d8, fog: false }),
  );
  sunBall.position.set(1500, 900, -2600);
  scene.add(sunBall);
}
