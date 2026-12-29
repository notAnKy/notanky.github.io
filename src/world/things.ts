import * as THREE from 'three';
import type { Taxi } from '../taxi';
import { Kit } from './kit';
import { rnd } from './planet';
import { R, WATER, height, road, spots } from './sphere';

const { sin, cos, PI, max, min } = Math;
type Thing = { p: THREE.Vector3; v: THREE.Vector3; q: THREE.Quaternion; w: THREE.Vector3; r: number; home: THREE.Matrix4; awake: number; walk?: number; bounce: number };
type Set = { mesh: THREE.Group; list: Thing[]; dirty: boolean };

const a = new THREE.Vector3(), b = new THREE.Vector3(), up = new THREE.Vector3(), spin = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), m = new THREE.Matrix4();

/** Loose things. They sleep until the taxi hits them. */
export function buildThings(hit: (power: number) => void) {
  const group = new THREE.Group(), sets: Set[] = [];
  const put = (kit: Kit, r: number, at: THREE.Matrix4[], bounce = 0.35, walk = false) => {
    const mesh = kit.many(at); group.add(mesh);
    const list = at.map((home) => { const t: Thing = { p: new THREE.Vector3(), v: new THREE.Vector3(), q: new THREE.Quaternion(), w: new THREE.Vector3(), r, home, awake: 0, bounce, walk: walk ? rnd() * 6 : undefined }; home.decompose(t.p, t.q, b); return t; });
    sets.push({ mesh, list, dirty: true });
  };
  const at = (place: number, x: number, z: number, lift = 0, turn = 0) => {
    const u = a.set(x, 0, z).applyMatrix4(spots[place].matrix).normalize().clone(), n = spots[place].z.clone().addScaledVector(u, -spots[place].z.dot(u)).normalize().applyAxisAngle(u, turn);
    return new THREE.Matrix4().makeBasis(b.crossVectors(u, n).clone(), u, n).setPosition(u.multiplyScalar(R + height(u) + lift));
  };
  const beside = (t: number, side: number, lift: number) => { const p = road(t), q = road(t + 0.004), s = new THREE.Vector3().crossVectors(p, q.sub(p)).normalize(), u = p.addScaledVector(s, side / R).normalize(), x = s; return new THREE.Matrix4().makeBasis(x, u, new THREE.Vector3().crossVectors(x, u)).setPosition(u.clone().multiplyScalar(R + height(u) + lift)); };

  const pins: THREE.Matrix4[] = []; for (let row = 0; row < 4; row++) for (let i = 0; i <= row; i++) pins.push(at(0, 7.5 + row * 0.95, 9.2 + (i - row / 2) * 1.1, 0.62));
  put(new Kit().cyl(0, -0.62, 0, 0.26, 0.2, 0.62, '#ffffff', { n: 12 }).ball(0, 0.02, 0, 0.27, '#ffffff', { n: 12 }).cyl(0, 0.18, 0, 0.12, 0.2, 0.3, '#ff3b4e', { n: 12, line: false }).ball(0, 0.56, 0, 0.18, '#ffffff', { n: 10 }), 0.45, pins);
  const cones: THREE.Matrix4[] = []; for (const t of [0.4, 1.55, 2.55, 3.45, 4.5, 5.6, 8.5, 10.4, 11.5]) for (let i = 0; i < 4; i++) cones.push(beside(t + i * 0.035, (t * 2) % 2 > 1 ? 1.7 : -1.7, 0.4));
  put(new Kit().box(0, -0.4, 0, 0.75, 0.12, 0.75, '#ff6a2b', { r: 0.03 }).cone(0, -0.3, 0, 0.3, 0.95, '#ff6a2b', { n: 12 }).cyl(0, -0.05, 0, 0.16, 0.21, 0.2, '#ffffff', { n: 12, line: false }), 0.4, cones);
  const boxes: THREE.Matrix4[] = []; for (const [p, x, z] of [[2, 8.5, 7], [10, -8, 7.5], [9, 7.5, 7]] as const) for (const [i, y] of [[0, 0], [1, 0], [2, 0], [0.5, 1], [1.5, 1], [1, 2]]) boxes.push(at(p, x + i * 1.05, z, 0.5 + y * 1.01));
  put(new Kit().box(0, -0.5, 0, 1, 1, 1, '#e08a3c', { r: 0.06 }).box(0, -0.5, 0, 0.22, 1.02, 1.02, '#ffe2a0', { r: 0, line: false }), 0.52, boxes, 0.2);
  const balls: THREE.Matrix4[] = []; for (let i = 0; i < 10; i++) balls.push(at(5, -9 + i * 0.4 + rnd() * 9, 6.5 + rnd() * 3, 0.5));
  put(new Kit().ball(0, 0, 0, 0.5, '#ff3b4e', { n: 12 }).ring(0, 0, 0, 0.47, 0.06, '#ffffff', { n: 18, line: false }), 0.5, balls, 0.75);
  const big = [at(0, -9, 9.5, 1), at(3, 9, 7, 1), at(9, -9, 8, 1)];
  const football = new Kit().ball(0, 0, 0, 1, '#ffffff', { n: 18 }); for (const v of new THREE.IcosahedronGeometry(1, 0).attributes.position.array.length ? [[0, 1, 1.618], [0, -1, 1.618], [0, 1, -1.618], [0, -1, -1.618], [1, 1.618, 0], [-1, 1.618, 0], [1, -1.618, 0], [-1, -1.618, 0], [1.618, 0, 1], [-1.618, 0, 1], [1.618, 0, -1], [-1.618, 0, -1]] : []) { const l = 1.9021; football.ball((v[0] / l) * 0.72, (v[1] / l) * 0.72, (v[2] / l) * 0.72, 0.42, '#1a1036', { n: 8, line: false }); }
  put(football, 1, big, 0.7);
  const crowd: THREE.Matrix4[] = []; for (let i = 0; i < 14; i++) crowd.push(at(7, -9 + (i * 19) / 13 + rnd(), 5.4 + (i % 3) * 2.6 + rnd(), 0.95, rnd() * 6));
  const skin = '#7fdc4a'; put(new Kit().box(0, 0.12, 0, 0.72, 0.66, 0.66, skin, { r: 0.1 }).box(0, -0.52, 0, 0.62, 0.66, 0.38, '#5a4fd0', { r: 0.08 }).box(-0.17, -0.95, 0, 0.24, 0.5, 0.28, '#2b1d66', { r: 0.05 }).box(0.17, -0.95, 0, 0.24, 0.5, 0.28, '#2b1d66', { r: 0.05 }).box(-0.4, -0.12, 0.38, 0.2, 0.2, 0.8, skin, { r: 0.05 }).box(0.4, -0.08, 0.38, 0.2, 0.2, 0.8, skin, { r: 0.05 }).box(-0.17, 0.46, 0.34, 0.16, 0.13, 0.04, '#fff36b', { glow: true }).box(0.17, 0.46, 0.34, 0.16, 0.13, 0.04, '#fff36b', { glow: true }).box(0, 0.22, 0.33, 0.34, 0.1, 0.04, '#1a1036', { r: 0, line: false }), 0.75, crowd, 0.3, true);

  const write = (s: Set) => { s.list.forEach((t, i) => { m.compose(t.p, t.q, one); for (const mesh of s.mesh.children as THREE.InstancedMesh[]) mesh.setMatrixAt(i, m); }); for (const mesh of s.mesh.children as THREE.InstancedMesh[]) mesh.instanceMatrix.needsUpdate = true; s.dirty = false; };
  sets.forEach(write);
  return {
    group,
    update(dt: number, taxi: Taxi) {
      const center = a.copy(taxi.p).addScaledVector(taxi.up, 0.7).clone(), fast = taxi.vel.length(), flying = taxi.ride?.kind === 'fly';
      for (const s of sets) {
        for (const t of s.list) {
          const gap = b.copy(t.p).sub(center), d = gap.length();
          if (d > 40) { if (t.awake || t.walk !== undefined) { if (d > 60 && t.awake) { t.home.decompose(t.p, t.q, up); t.v.set(0, 0, 0); t.awake = 0; s.dirty = true; } } continue; }
          if (!flying && d < t.r + 1.35 && (t.awake > 0 || fast > 0.6)) {
            gap.divideScalar(d || 1); const push = max(0, taxi.vel.dot(gap) - t.v.dot(gap));
            if (push > 0.3) { up.copy(t.p).normalize(); t.v.addScaledVector(gap, push * 1.25).addScaledVector(up, push * 0.42 + 0.6); t.w.set(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(push * 1.5).add(up.cross(gap).multiplyScalar(push * 0.9)); t.awake = 6; hit(min(1, push / 14)); }
          }
          if (t.awake <= 0) {
            if (t.walk === undefined) continue;
            // Zombies slowly walk toward the taxi.
            t.walk += dt * 5; up.copy(t.p).normalize(); const to = gap.copy(taxi.p).sub(t.p); const far = to.length(); to.addScaledVector(up, -to.dot(up)).normalize();
            if (far < 24 && far > 2.4) t.p.addScaledVector(to, dt * 1.15);
            const u = b.copy(t.p).normalize(); t.p.copy(u).multiplyScalar(R + max(height(u), WATER) + 1.2 + Math.abs(sin(t.walk)) * 0.1);
            m.makeBasis(new THREE.Vector3().crossVectors(up, to), up, to); spin.setFromRotationMatrix(m); t.q.slerp(spin, min(1, dt * 3)); t.q.multiply(spin.setFromAxisAngle(up.set(0, 0, 1), sin(t.walk) * 0.012)); s.dirty = true; continue;
          }
          s.dirty = true; up.copy(t.p).normalize(); const ground = R + max(height(up), WATER) + t.r * 0.9;
          t.v.addScaledVector(up, -26 * dt); t.p.addScaledVector(t.v, dt); const r = t.p.length();
          if (r < ground) {
            t.p.setLength(ground); const down = t.v.dot(up); if (down < 0) t.v.addScaledVector(up, -down * (1 + (down < -1.5 ? t.bounce : 0)));
            const slow = Math.exp(-dt * (t.bounce > 0.6 ? 0.7 : 3.2)); t.v.multiplyScalar(slow); t.w.multiplyScalar(Math.exp(-dt * (t.bounce > 0.6 ? 0.8 : 3.6)));
            if (t.bounce > 0.6) t.w.lerp(gap.crossVectors(up, t.v).divideScalar(t.r), min(1, dt * 8));
            if (t.v.lengthSq() < 0.05) t.awake -= dt * 3;
          }
          t.awake -= dt * 0.35; const w = t.w.length(); if (w > 0.01) t.q.premultiply(spin.setFromAxisAngle(gap.copy(t.w).divideScalar(w), w * dt));
          if (t.awake <= 0 && t.walk !== undefined) t.v.set(0, 0, 0);
        }
        if (s.dirty) write(s);
      }
    },
  };
}
void cos; void PI;
