/*
 * The camera on where you fell (online PvP): it draws up and slowly round your body until the server stands you
 * somewhere. In the multiplayer chunk (pvp-view.ts hands it to walk.ts `die()`), so the boot never downloads it
 * (scripts/budget.mjs `bootJs`).
 */
import * as THREE from 'three';

/** A frame of it: where he fell, the way the camera faces, and walk.ts `cameraRoom()`; the way it faces now */
export type DeathCam = (dt: number, pos: THREE.Vector3, yaw: number, room: (from: THREE.Vector3, dir: THREE.Vector3, want: number, min: number, skipUnder: number) => number) => number;

export function createDeathCam(camera: THREE.PerspectiveCamera, reduced: boolean): DeathCam {
  let t = 0;
  const at = new THREE.Vector3();
  const out = new THREE.Vector3();
  return (dt, pos, yaw, room) => {
    t += dt;
    if (!reduced) yaw += dt * 0.16;
    at.set(pos.x, pos.y + 0.45, pos.z);
    out.set(Math.sin(yaw) * Math.cos(0.75), Math.sin(0.75), Math.cos(yaw) * Math.cos(0.75));
    out.multiplyScalar(room(at, out, 1.4 + 2 * Math.min(1, t / 2.5), 0.35, 0.5)).add(at);
    if (reduced) camera.position.copy(out);
    else camera.position.lerp(out, 1 - Math.exp(-5 * dt));
    at.y -= 0.3;
    camera.lookAt(at);
    return yaw;
  };
}
