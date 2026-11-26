// Kestrel Ridge — camera. Two rigs, one job each: a chase camera that
// trails the plane and never fights the pilot, and a cockpit camera that
// sits where the pilot sits and looks where the nose points.
import * as THREE from 'three';
import { CONFIG } from './config.js';

const { camera: C } = CONFIG;

export function createCamera() {
  const cam = new THREE.PerspectiveCamera(62, 16 / 9, 0.1, 9000);
  const chasePos = new THREE.Vector3(0, 60, -60);
  const lookAt = new THREE.Vector3();
  const tmp = new THREE.Vector3();
  let mode = 'chase';

  function forwardOf(flight) {
    return new THREE.Vector3(Math.sin(flight.heading), 0, Math.cos(flight.heading));
  }

  function update(flight, dt, planeGroup) {
    if (mode === 'cockpit') {
      // Cockpit: at the pilot's seat, looking out over the nose.
      planeGroup.updateWorldMatrix(true, false);
      const seat = new THREE.Vector3(C.cockpitOffset.x, C.cockpitOffset.y, C.cockpitOffset.z);
      planeGroup.localToWorld(seat);
      cam.position.copy(seat);
      tmp.set(Math.sin(flight.heading), Math.tan(flight.pitch) * 0.9, Math.cos(flight.heading));
      lookAt.copy(seat).add(tmp.multiplyScalar(60));
      cam.up.set(-Math.sin(flight.roll) * 0.4, 1, 0);
      cam.lookAt(lookAt);
      return;
    }
    // Chase: trail behind and above, eased toward its target so a hard bank
    // does not whip the view around.
    const fwd = forwardOf(flight);
    tmp.set(flight.x, flight.y, flight.z).addScaledVector(fwd, -C.chaseDistance);
    tmp.y += C.chaseHeight + Math.max(0, -flight.pitch) * 8;
    const k = 1 - Math.exp(-C.chaseLag * dt);
    chasePos.lerp(tmp, k);
    cam.position.copy(chasePos);
    lookAt.set(flight.x, flight.y + 1, flight.z).addScaledVector(fwd, 26);
    cam.up.set(0, 1, 0);
    cam.lookAt(lookAt);
  }

  function setMode(next) {
    if (next !== 'chase' && next !== 'cockpit') return;
    if (next === mode) return;
    mode = next;
    if (mode === 'chase') {
      chasePos.set(0, 60, -60);
    }
  }

  function toggle() { setMode(mode === 'chase' ? 'cockpit' : 'chase'); }
  function getMode() { return mode; }

  // Put the chase camera exactly where it belongs, now: used when play
  // starts and when a screenshot scene is staged, so the first frame already
  // has the aircraft in it instead of a swoop from the island centre.
  function snap(flight) {
    if (mode !== 'chase') return;
    const fwd = forwardOf(flight);
    chasePos.set(flight.x, flight.y, flight.z).addScaledVector(fwd, -C.chaseDistance);
    chasePos.y += C.chaseHeight + Math.max(0, -flight.pitch) * 8;
  }

  return { camera: cam, update, setMode, toggle, getMode, snap };
}
