// Kestrel Ridge — the world. One scene, assembled from the parts: sky and
// lights, terrain and sea, the runway, the clouds, the ring course and the
// plane. The flight model asks the terrain how high the ground is; the
// renderer asks the scene what to draw. Neither knows the other.
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { buildTerrain, buildSea, buildRunway, buildClouds, buildSky, groundHeight } from './terrain.js';
import { buildPlaneMesh } from './plane.js';
import { buildRingCourse, buildRingMeshes } from './missions.js';

export function createWorld(seed) {
  const scene = new THREE.Scene();
  buildSky(scene);
  const terrain = buildTerrain(seed);
  scene.add(terrain.mesh);
  scene.add(buildSea());
  scene.add(buildRunway());
  const clouds = buildClouds(seed);
  scene.add(clouds);
  const course = buildRingCourse(seed);
  const rings = buildRingMeshes(course);
  scene.add(rings);
  const plane = buildPlaneMesh();
  scene.add(plane.group);
  const noise = terrain.noise;

  // Place the plane mesh where the flight state says it is.
  function syncPlane(flight) {
    const g = plane.group;
    g.position.set(flight.x, flight.y, flight.z);
    g.rotation.set(0, 0, 0);
    g.rotateY(flight.heading + Math.PI);
    g.rotateX(flight.pitch);
    g.rotateZ(flight.roll);
    plane.prop.rotation.z = flight.propAngle;
    // The propeller spins fastest when the engine is working.
    plane.prop.visible = true;
  }

  function groundAt(x, z) {
    return groundHeight(x, z, noise);
  }

  function animateClouds(dt, time) {
    clouds.children.forEach((cloud, i) => {
      cloud.position.x += Math.sin(time * 0.02 + i) * dt * 0.4;
      if (cloud.position.x > CONFIG.world.size) cloud.position.x = -CONFIG.world.size;
    });
  }

  return { scene, course, rings, plane, syncPlane, groundAt, animateClouds, noise };
}
