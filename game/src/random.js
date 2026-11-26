// Kestrel Ridge — seeded randomness. Every world, ring course and gust is
// drawn from one seed, so the same seed always builds the same island and
// the screenshot scenes are reproducible frame for frame.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Smooth 2D value noise: a grid of random heights, bilinearly blended,
// stacked in octaves. Deterministic for a given seed.
export function makeNoise2D(seed) {
  const rand = mulberry32(seed);
  const size = 64;
  const grid = new Float32Array((size + 1) * (size + 1));
  for (let i = 0; i < grid.length; i += 1) grid[i] = rand();
  const smooth = (t) => t * t * (3 - 2 * t);
  function at(ix, iz) {
    const x = ((ix % size) + size) % size;
    const z = ((iz % size) + size) % size;
    return grid[z * (size + 1) + x];
  }
  return function noise(x, z, scale) {
    const gx = x / scale;
    const gz = z / scale;
    const ix = Math.floor(gx);
    const iz = Math.floor(gz);
    const fx = smooth(gx - ix);
    const fz = smooth(gz - iz);
    const a = at(ix, iz);
    const b = at(ix + 1, iz);
    const c = at(ix, iz + 1);
    const d = at(ix + 1, iz + 1);
    return (a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz) * 2 - 1;
  };
}

// A slow gust field: one value per second of flight, blended.
export function makeGusts(seed) {
  const rand = mulberry32(seed ^ 0x9e3779b9);
  const knots = [];
  for (let i = 0; i < 512; i += 1) knots.push((rand() * 2 - 1) * 3.2);
  return function gust(t) {
    const i = Math.floor(t) % 512;
    const j = (i + 1) % 512;
    const f = t - Math.floor(t);
    return knots[i] + (knots[j] - knots[i]) * f;
  };
}
