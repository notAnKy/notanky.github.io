import * as THREE from 'three';
import { places } from '../data';
import { Kit } from './kit';
import { halos, rnd, type Solid } from './planet';
import { R, ROAD, ROAD_Z, height, road, spots } from './sphere';

const { sin, cos, PI, max, min, abs, floor } = Math, TAU = PI * 2;
type Tick = (t: number, near: number, car: THREE.Vector3, dt: number) => void;

/** What a place can use while it is being built. */
class Site {
  still = new Kit();
  root = new THREE.Group();
  ticks: Tick[] = [];
  glows: { p: THREE.Vector3; c: string; size: number }[] = [];
  constructor(private index: number, private solids: Solid[]) { this.root.applyMatrix4(spots[index].matrix); }
  /** Something that moves. */
  move(kit: Kit, x: number, y: number, z: number, tick?: (o: THREE.Group, t: number, near: number, car: THREE.Vector3, dt: number) => void) {
    const o = kit.build(); o.position.set(x, y, z); this.root.add(o);
    if (tick) this.ticks.push((t, near, car, dt) => tick(o, t, near, car, dt));
    return o;
  }
  /** Something a car cannot drive through. */
  block(x: number, z: number, r: number) { this.solids.push({ u: new THREE.Vector3(x, 0, z).applyMatrix4(spots[this.index].matrix).normalize(), r }); }
  light(x: number, y: number, z: number, c: string, size: number) { this.glows.push({ p: new THREE.Vector3(x, y, z), c, size }); }
  /** Local position of a point on the road, `side` units from its middle. */
  onRoad(dt: number, side: number, up = 0) {
    const t = this.index + dt, p = road(t), q = road(t + 0.004), s = new THREE.Vector3().crossVectors(p, q.sub(p)).normalize();
    const u = p.addScaledVector(s, side / R).normalize();
    return u.multiplyScalar(R + height(u) + up).applyMatrix4(spots[this.index].inverse);
  }
  done() { this.root.add(this.still.build()); if (this.glows.length) this.root.add(halos(this.glows)); return this; }
}

const WHITE = '#fff8ea', NIGHT = '#2b1d66';

function home(s: Site) {
  // A white and blue house from Mahdia, with the flag.
  const k = s.still, blue = '#1c6fe8';
  k.cyl(0, -1.4, -1, 7.6, 8, 1.55, '#ffe2a0', { n: 40 });
  k.box(-1, 0, -2, 7, 3.6, 5, WHITE, { r: 0.2 }).box(2.6, 0, -1.4, 3.4, 5.4, 3.8, WHITE, { r: 0.2 });
  k.ball(2.6, 5.4, -1.4, 1.55, blue, { n: 20 }).ball(2.6, 7.05, -1.4, 0.2, '#ffd21f', { n: 8 });
  k.box(-1, 3.55, -2, 7.3, 0.35, 5.3, blue, { r: 0.1 });
  k.box(-1.6, 0, 0.5, 1.5, 2.2, 0.2, blue).ring(-1.6, 2.2, 0.52, 0.72, 0.1, blue, { arc: PI }).ball(-1.15, 1.1, 0.66, 0.09, '#ffd21f', { n: 6 });
  for (const [x, y, z] of [[-3.5, 1.3, 0.5], [0.3, 1.3, 0.5], [2.6, 2.9, 0.5]]) { k.box(x, y, z, 1.05, 1.2, 0.16, '#ffd98a', { r: 0.05 }); for (const m of [-1, 1]) k.box(x + m * 0.78, y - 0.05, z, 0.45, 1.3, 0.2, blue, { r: 0.05 }); }
  for (const x of [-4.1, -3.5, -2.9]) k.ball(x, 0.45, 1.3, 0.42, x === -3.5 ? '#ff3f8e' : '#ff6fb1', { n: 8 });
  k.box(-3.5, 0, 1.3, 2, 0.4, 0.6, '#d96a3a', { r: 0.08 });
  k.cyl(-5.8, 0, 1.6, 0.09, 0.12, 7, '#f3efff', { n: 8 }).ball(-5.8, 7.05, 1.6, 0.18, '#ffd21f', { n: 8 });
  const flag = new Kit().box(1.55, -1, 0, 3, 2, 0.08, '#f2102b', { r: 0.03 });
  const moon = new THREE.Shape(), R1 = 0.4, R2 = 0.32, dx = 0.11, cx = (R1 * R1 - R2 * R2 + dx * dx) / (2 * dx), cy = Math.sqrt(R1 * R1 - cx * cx), a = Math.atan2(cy, cx), b = Math.atan2(cy, cx - dx);
  moon.absarc(0, 0, R1, a, TAU - a, false); moon.absarc(dx, 0, R2, TAU - b, b, true);
  const star = new THREE.Shape(Array.from({ length: 10 }, (_, i) => { const r = i % 2 ? 0.092 : 0.24, t = (i / 10) * TAU + PI; return new THREE.Vector2(cos(t) * r, sin(t) * r); }));
  for (const f of [-1, 1]) {
    const flat = (g: THREE.BufferGeometry, c: string, x: number, z: number) => { if (f < 0) g.rotateY(PI); flag.add(g, c, [1.55 + x, 0, f * z], { glow: true }); };
    const mirror = (shape: THREE.Shape) => { const g = new THREE.ShapeGeometry(shape, 24); if (f < 0) { g.scale(-1, 1, 1); const p = g.index!.array; for (let i = 0; i < p.length; i += 3) [p[i], p[i + 1]] = [p[i + 1], p[i]]; } return g; };
    flat(new THREE.PlaneGeometry(2.92, 1.92), '#f2102b', 0, 0.045); flat(new THREE.CircleGeometry(0.58, 32), '#ffffff', 0, 0.05); flat(mirror(moon), '#f2102b', 0, 0.06); flat(mirror(star), '#f2102b', 0.13, 0.06);
  }
  s.move(flag, -5.7, 5.8, 1.6, (o, t) => { o.rotation.y = 0.25 + sin(t * 2.1) * 0.14; o.rotation.z = sin(t * 3) * 0.03; });
  s.block(-1, -2, 3.6); s.block(2.6, -1.4, 2.4); s.block(-3.4, -0.6, 1.9); s.block(-5.8, 1.6, 0.3);
}

function disklens(s: Site) {
  const k = s.still, colors = ['#ff4d4d', '#ffc21a', '#8a4dff', '#ff7ac2', '#2f7bff', '#ffffff'], share = [0.3, 0.2, 0.15, 0.12, 0.1, 0.13], tall = [2.6, 1.9, 1.5, 1.1, 0.8, 0.45];
  k.box(0, -1.5, -0.6, 12.4, 2.4, 11, '#1f3f7a', { r: 0.7 }).box(0, 0.75, -0.6, 11.4, 0.3, 10, '#2f5cae', { r: 0.12 });
  for (const x of [-5.2, 5.2]) for (const z of [-5.1, 3.9]) k.cyl(x, 1, z, 0.26, 0.26, 0.2, '#c9d6ff', { n: 6 });
  const pie = new Kit(); let a = 0;
  share.forEach((part, i) => { const g = new THREE.CylinderGeometry(3.9, 3.9, tall[i], max(4, floor(part * 40)), 1, false, a, part * TAU - 0.05); pie.add(g, colors[i], [0, tall[i] / 2, 0]); a += part * TAU; });
  pie.cyl(0, 0, 0, 0.9, 0.9, 3, '#c9d6ff');
  s.move(pie, -1, 1.1, -0.9, (o, t, near) => { o.rotation.y += 0.004 + near * 0.012; });
  k.cyl(4.3, 1, 2.6, 0.75, 0.75, 1.6, '#c9d6ff');
  const arm = new Kit().box(-1.9, 0, 0, 3.9, 0.28, 0.5, '#eef2ff').box(-3.8, -0.2, 0, 0.6, 0.6, 0.7, '#ffd21f');
  s.move(arm, 4.3, 3.9, 2.6, (o, t) => { o.rotation.y = -0.75 + sin(t * 1.7) * 0.28 + sin(t * 5.1) * 0.05; });
  const lens = new Kit().ring(0, 0, 0, 2, 0.3, '#ffd21f', { n: 40 }).box(0, -5, 0, 0.7, 2.9, 0.7, '#ff4d4d', { r: 0.3 });
  const glass = new THREE.Mesh(new THREE.CircleGeometry(1.85, 32), new THREE.MeshBasicMaterial({ color: '#bff4ff', transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false }));
  const o = s.move(lens, 0, 7.4, 1.4, (m, t) => { m.position.set(-1 + sin(t * 0.8) * 2.4, 7.2 + sin(t * 1.6) * 0.3, 1.2 + cos(t * 0.8)); m.rotation.set(-0.35, 0, -0.55 + sin(t * 0.8) * 0.18); });
  o.add(glass); s.block(0, -0.6, 6.1);
}

function postswap(s: Site) {
  const k = s.still, ink = '#2b2f8f';
  k.cyl(0, -1.4, -0.5, 7.2, 7.6, 1.5, '#ffd9a8', { n: 36 });
  for (const m of [-1, 1]) k.tube([[m * 4.3, 8.4, -0.5], [m * 5.5, 8, -0.5], [m * 5.6, 6.2, -0.5], [m * 5.8, 5, -0.5], [m * 6.7, 4.3, -0.5], [m * 5.8, 3.6, -0.5], [m * 5.6, 2.4, -0.5], [m * 5.5, 0.6, -0.5], [m * 4.3, 0.3, -0.5]], 0.52, ink, { n: 44 });
  const arrow: [number, number][] = [[-3, -0.55], [0.8, -0.55], [0.8, -1.35], [3, 0], [0.8, 1.35], [0.8, 0.55], [-3, 0.55]];
  s.move(new Kit().slab(arrow, 0.9, '#ff6a2b', [0, 0, 0]), 0, 6.2, -0.5, (o, t, near) => { o.position.x = sin(t * (1.6 + near)) * 1.1; });
  s.move(new Kit().slab(arrow.map(([x, y]) => [-x, y] as [number, number]).reverse(), 0.9, '#22b8ff', [0, 0, 0]), 0, 3, -0.5, (o, t, near) => { o.position.x = -sin(t * (1.6 + near)) * 1.1; });
  for (let i = 0; i < 6; i++) {
    const letter = new Kit().box(0, -0.42, 0, 1.25, 0.84, 0.12, '#ffffff', { r: 0.05 }).slab([[-0.5, 0.36], [0, -0.08], [0.5, 0.36]], 0.03, '#ff9ac4', [0, 0, 0.07], { line: false });
    s.move(letter, 0, 0, 0, (o, t) => { const a = t * 0.7 + (i / 6) * TAU; o.position.set(cos(a) * 4.2, 9.2 + sin(a * 2) * 0.7, -0.5 + sin(a) * 2.6); o.rotation.set(0, sin(a) * 0.6, sin(a * 3) * 0.2); });
  }
  s.block(-5.6, -0.5, 1.1); s.block(5.6, -0.5, 1.1); s.block(0, -0.5, 2.2);
}

function gamescan(s: Site) {
  const k = s.still, body = '#f4f2ff';
  k.cyl(0, -1.4, -1, 7.2, 7.6, 1.5, '#a5e86a', { n: 36 });
  const pad = new Kit().box(0, -1.9, 0, 7.4, 3.9, 1.7, body, { r: 0.8 });
  for (const m of [-1, 1]) {
    pad.ball(m * 3.6, 0.1, 0, 2.05, body, { sz: 0.52, n: 20 }).tube([[m * 4, -0.6, 0], [m * 4.7, -2.3, 0.1], [m * 4.9, -3.4, 0.2]], 0.95, body);
    pad.box(m * 3.5, 1.75, -0.1, 2.3, 0.7, 1, NIGHT, { r: 0.3 }).cyl(m * 1.6, -1.6, 0.95, 0.85, 0.95, 0.35, NIGHT, { rx: PI / 2 }).cyl(m * 1.6, -1.65, 1.35, 0.62, 0.62, 0.3, '#5a45c9', { rx: PI / 2 });
  }
  pad.box(-3.6, -0.35, 1.02, 1.8, 0.62, 0.42, NIGHT, { r: 0.08 }).box(-3.6, -0.94, 1.02, 0.62, 1.8, 0.42, NIGHT, { r: 0.08 });
  for (const [x, y, c] of [[3.6, 0.65, '#ffc21a'], [3.6, -0.75, '#19c964'], [2.9, -0.05, '#2f7bff'], [4.3, -0.05, '#ff3b4e']] as const) pad.ball(x, y, 1.05, 0.38, c, { sz: 0.7, n: 12 });
  pad.box(0, 0.65, 0.85, 1.7, 0.4, 0.2, '#8fdc22', { glow: true });
  s.move(pad, 0, 5.2, -1.2, (o, t) => { o.position.y = 5.2 + sin(t * 1.3) * 0.25; o.rotation.set(-0.22, sin(t * 0.6) * 0.16, sin(t * 0.9) * 0.05); });
  // The scanner over the road.
  const post = (side: number) => s.onRoad(0.22, side);
  const a = post(-ROAD - 1), b = post(ROAD + 1);
  for (const p of [a, b]) { k.box(p.x, p.y - 0.3, p.z, 1.3, 5.6, 0.9, '#ff4d8d', { r: 0.2 }); k.box(p.x, p.y + 1, p.z + (p === a ? 0.45 : -0.45) * (a.z < b.z ? 1 : -1), 0.7, 3.2, 0.12, '#d6ff7a', { glow: true }); s.block(p.x, p.z, 0.55); }
  k.box((a.x + b.x) / 2, (a.y + b.y) / 2 + 5, (a.z + b.z) / 2, 1.5, 1.1, abs(a.z - b.z) + 1.3, '#ff4d8d', { r: 0.25 });
  const beam = new THREE.Mesh(new THREE.PlaneGeometry(abs(a.z - b.z) - 0.8, 4.9), new THREE.MeshBasicMaterial({ color: '#b6ff3d', transparent: true, opacity: 0.4, side: THREE.DoubleSide, depthWrite: false }));
  beam.rotation.y = PI / 2; s.root.add(beam);
  s.ticks.push((t, near) => { beam.position.set((a.x + b.x) / 2 + sin(t * 2.4) * 0.6, a.y + 2.5, (a.z + b.z) / 2); (beam.material as THREE.MeshBasicMaterial).opacity = 0.22 + near * 0.25 + sin(t * 9) * 0.05; });
  s.block(0, -1.2, 4.2);
}

function xray(s: Site) {
  const k = s.still, bone = '#ffffff', bad = '#ff8a1f';
  // Ribs over the road. Orange ones are trackers.
  const v = (p: THREE.Vector3): [number, number, number] => [p.x, p.y, p.z], spine: [number, number, number][] = [];
  for (let i = -4; i <= 4; i++) {
    const dt = 0.42 + i * 0.052, size = 1 - abs(i) * 0.035, wide = (ROAD + 1.15) * size, top = 6.4 * size, c = i === -2 || i === 1 || i === 2 ? bad : bone;
    const mid = s.onRoad(dt, 0, top); spine.push(v(mid));
    for (const m of [-1, 1]) k.tube([v(mid), v(s.onRoad(dt, m * wide * 0.72, top * 0.93)), v(s.onRoad(dt, m * wide * 1.08, top * 0.55)), v(s.onRoad(dt, m * wide, top * 0.18)), v(s.onRoad(dt, m * wide * 0.86, -0.2))], 0.27, c, { n: 18 });
    k.ball(mid.x, mid.y + 0.1, mid.z, 0.55, bone, { n: 10 });
    for (const m of [-1, 1]) { const p = s.onRoad(dt, m * wide * 1.03); s.block(p.x, p.z, 0.2); }
  }
  k.tube(spine, 0.34, bone, { n: 30 });
  // A browser window with eyes that follow the taxi.
  k.cyl(0, -1.4, -1.5, 6.6, 7, 1.5, '#ffb48f', { n: 36 });
  k.box(0, 0.6, -2.4, 9.4, 6.4, 0.7, '#ffffff', { r: 0.3 }).box(0, 6, -2.38, 9.4, 1, 0.8, '#2f7bff', { r: 0.25 });
  for (const [i, c] of ['#ff4d4d', '#ffd21f', '#19c964'].entries()) k.ball(-4 + i * 0.7, 6.5, -1.95, 0.22, c, { n: 8 });
  k.box(-3, -0.2, -2.6, 0.6, 1.2, 0.5, '#2b2f8f').box(3, -0.2, -2.6, 0.6, 1.2, 0.5, '#2b2f8f');
  const look = new THREE.Vector3();
  for (const [x, y, r] of [[-2.6, 4.1, 1.15], [0.5, 4.6, 0.8], [2.9, 3.7, 1.25], [-0.5, 2.3, 0.95], [-3.5, 1.9, 0.55], [1.7, 1.6, 0.6]] as const) {
    const eye = new Kit().ball(0, 0, 0, r, '#ffffff', { n: 18 }).ball(0, 0, r * 0.62, r * 0.55, '#2f7bff', { n: 14, line: false }).ball(0, 0, r * 0.95, r * 0.3, '#170a33', { n: 10, line: false });
    s.move(eye, x, y, -1.8, (o, t, near, car) => { o.lookAt(look.copy(car)); o.scale.y = (t * 0.45 + x) % 3 < 0.09 ? 0.15 : 1; });
  }
  s.block(-2.8, -2.4, 1.8); s.block(0, -2.4, 1.8); s.block(2.8, -2.4, 1.8);
}

function synflood(s: Site) {
  const k = s.still;
  k.cyl(0, -1.4, -1, 7.4, 7.8, 1.5, '#7b6cf0', { n: 40 });
  k.box(0, 0, -1, 3.6, 7.6, 3.2, '#3a35b8', { r: 0.25 });
  for (let i = 0; i < 6; i++) { k.box(0, 0.7 + i * 1.12, 0.62, 3, 0.75, 0.14, '#1c1a63', { r: 0.05 }); for (let j = 0; j < 3; j++) k.box(-1.1 + j * 0.45, 0.95 + i * 1.12, 0.74, 0.24, 0.24, 0.06, ['#3dff9e', '#3dff9e', '#ffd21f'][(i + j) % 3], { glow: true }); k.box(0.9, 1 + i * 1.12, 0.74, 0.8, 0.12, 0.06, '#6fd3ff', { glow: true }); }
  s.light(0, 4, 1, '#4d7dff', 9);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(5.4, 32, 16, 0, TAU, 0, PI / 2), new THREE.MeshBasicMaterial({ color: '#4dffb0', transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false }));
  dome.position.set(0, 0, -1); s.root.add(dome);
  k.ring(0, 0.15, -1, 5.45, 0.16, '#4dffb0', { rx: PI / 2, n: 48, glow: true });
  const cage = new Kit(); for (let i = 0; i < 4; i++) cage.ring(0, 0, 0, 5.42, 0.05, '#4dffb0', { ry: (i / 4) * PI, arc: PI, n: 40, glow: true }); cage.ring(0, 2.8, 0, 4.64, 0.05, '#4dffb0', { rx: PI / 2, n: 40, glow: true });
  s.move(cage, 0, 0, -1, (o, t) => { o.rotation.y = t * 0.15; });
  let hit = 0;
  s.ticks.push((t, near, car, dt) => { hit = max(0, hit - dt * 3); (dome.material as THREE.MeshBasicMaterial).opacity = 0.13 + hit * 0.22; });
  for (let i = 0; i < 16; i++) {
    const packet = new Kit().ball(0, 0, 0, 0.42, '#ff3b4e', { n: 10 }), a = rnd() * TAU, b = 0.25 + rnd() * 0.85, off = rnd(), speed = 0.42 + rnd() * 0.2; let last = 0;
    const d = new THREE.Vector3(cos(a) * cos(b), sin(b), sin(a) * cos(b));
    s.move(packet, 0, 0, 0, (o, t) => {
      const p = (t * speed + off) % 1; if (p > 0.5 && last <= 0.5) hit = 1; last = p;
      const far = p < 0.5 ? 5.85 + (0.5 - p) * 20 : 5.85 + (p - 0.5) * 9; o.position.copy(d).multiplyScalar(far); o.position.y -= p > 0.5 ? (p - 0.5) ** 2 * 26 : 0; o.position.z -= 1; o.scale.setScalar(min(1, p * 8, (1 - p) * 6));
    });
  }
  s.block(0, -1, 5.5);
}

function king(s: Site) {
  const k = s.still, gold = '#ffc21a';
  k.cyl(0, -1.4, -1, 7.3, 7.7, 1.5, '#5b2fc0', { n: 36 });
  k.box(0, 0, -1, 7.6, 1.5, 7.6, '#ff2f6d', { r: 0.7 });
  for (const x of [-3.7, 3.7]) for (const z of [-4.7, 2.7]) k.ball(x, 0.8, z, 0.6, gold, { n: 12 });
  const crown = new Kit().cyl(0, 0, 0, 3, 2.75, 1.3, gold, { n: 32 }).cyl(0, 1.2, 0, 2.75, 2.75, 0.2, '#ff2f6d', { n: 32, line: false });
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU, x = sin(a) * 2.8, z = cos(a) * 2.8, high = i % 2 ? 1.5 : 2.5; crown.cone(x, 1.05, z, 0.95, high, gold, { n: 4, ry: a }).ball(x, 1.1 + high, z, 0.34, i % 2 ? '#22b8ff' : '#ff3b4e', { n: 10 }).ball(sin(a) * 2.95, 0.65, cos(a) * 2.95, 0.3, ['#19e08a', '#ff3b4e', '#22b8ff', '#ffffff'][i % 4], { n: 9 }); }
  s.move(crown, 0, 1.6, -1, (o, t, near) => { o.position.y = 1.55 + abs(sin(t * 2)) * 0.35 * (0.3 + near); o.rotation.y = t * 0.25; o.rotation.z = sin(t * 2) * 0.03; });
  const suits: [string, (c: Kit, z: number) => void][] = [
    ['#ff3b4e', (c, z) => c.slab([[0, 0.8], [0.6, 0], [0, -0.8], [-0.6, 0]], 0.02, '#ffffff', [0, 0, z], { line: false })],
    ['#22b8ff', (c, z) => c.add(new THREE.CircleGeometry(0.62, 20), '#ffffff', [0, 0, z], { line: false, ry: z < 0 ? PI : 0 })],
    ['#19c964', (c, z) => c.slab([[-0.2, -0.75], [0.2, -0.75], [0.2, -0.2], [0.75, -0.2], [0.75, 0.2], [0.2, 0.2], [0.2, 0.75], [-0.2, 0.75], [-0.2, 0.2], [-0.75, 0.2], [-0.75, -0.2], [-0.2, -0.2]], 0.02, '#ffffff', [0, 0, z], { line: false })],
    ['#ffb01f', (c, z) => c.slab([[0, 0.8], [0.25, 0.2], [0.8, 0.2], [0.35, -0.15], [0.5, -0.75], [0, -0.35], [-0.5, -0.75], [-0.35, -0.15], [-0.8, 0.2], [-0.25, 0.2]], 0.02, '#ffffff', [0, 0, z], { line: false })],
    ['#a855ff', (c, z) => c.slab([[-0.6, -0.6], [0.6, -0.6], [0, 0.7]], 0.02, '#ffffff', [0, 0, z], { line: false })],
  ];
  suits.forEach(([c, draw], i) => {
    const card = new Kit().box(0, -1.75, 0, 2.5, 3.5, 0.14, '#ffffff', { r: 0.06 }).box(0, -1.52, 0, 2.05, 3.04, 0.2, c, { r: 0.04, line: false }); draw(card, 0.14); draw(card, -0.14);
    s.move(card, 0, 0, 0, (o, t) => { const a = t * 0.45 + (i / 5) * TAU; o.position.set(sin(a) * 5.2, 6 + sin(t * 1.4 + i) * 0.7, -1 + cos(a) * 5.2); o.rotation.set(0, a + sin(t + i) * 0.4, sin(t * 1.1 + i) * 0.14); });
  });
  s.light(0, 4, -1, '#ffb52e', 13); s.block(0, -1, 4.9);
}

function zombies(s: Site) {
  const k = s.still;
  k.cyl(0, -1.4, -1.5, 7, 7.4, 1.5, '#5d6f63', { n: 36 });
  const house = (x: number, z: number, w: number, h: number, d: number, c: string, lit: number) => {
    k.box(x, 0, z, w, h, d, c, { r: 0.08 });
    for (let i = 0; i < 4; i++) k.box(x - w / 2 + (i + 0.5) * (w / 4), h - 0.1, z + (i % 2 ? 0.3 : -0.4), w / 4.4, 0.4 + ((i * 7) % 5) * 0.32, d * 0.55, c, { r: 0.05, rz: i % 2 ? 0.1 : -0.08 });
    let n = 0; for (let y = 1.1; y < h - 1; y += 1.7) for (let i = -1; i <= 1; i += 2) { const on = n++ === lit; k.box(x + i * w * 0.24, y, z + d / 2, w * 0.24, 0.95, 0.1, on ? '#ffe066' : '#221548', { glow: on, r: 0.03 }); if (on) s.light(x + i * w * 0.24, y + 0.5, z + d / 2 + 0.4, '#ffd23f', 4); else k.box(x + i * w * 0.24, y + 0.36, z + d / 2 + 0.08, w * 0.34, 0.2, 0.08, '#9a6238', { r: 0.02, rz: 0.25 * i }); }
  };
  house(-3.4, -3, 4.2, 6.4, 3.4, '#8d5a86', 2); house(2.4, -3.8, 4.6, 8.2, 3.2, '#566a9e', 5);
  k.box(5.4, 0, 0.4, 0.3, 3.4, 0.3, '#7a4b2a').box(5.4, 2.3, 0.6, 3, 1.3, 0.2, '#ffd21f', { rz: -0.1 }).box(5.4, 2.8, 0.74, 2.2, 0.2, 0.05, '#1a1036', { rz: -0.1, line: false });
  for (const [x, z, r] of [[-1.2, 2.4, 0.2], [0.9, 2.7, -0.25]]) { k.box(x, 0.2, z, 2.5, 0.35, 0.3, '#ff6a2b', { ry: r, rz: 0.12 }).box(x, 0.85, z, 2.5, 0.35, 0.3, '#fff8ea', { ry: r, rz: -0.08 }); for (const m of [-1, 1]) k.box(x + m * 0.8, -0.1, z, 0.22, 1.5, 0.22, '#7a4b2a', { ry: r }); }
  for (const [x, z] of [[-5.6, 1.5], [-4.7, 1.9], [4, 2]]) k.cyl(x, 0, z, 0.5, 0.5, 1.2, '#2fbf5a', { n: 12 }).ring(x, 0.7, z, 0.5, 0.06, '#1c8c40', { rx: PI / 2, n: 14 });
  s.light(5, 1, 3, '#7dff3a', 7); s.block(-3.4, -3, 2.6); s.block(2.4, -3.8, 2.8); s.block(0, 2.5, 1.4); s.block(5.4, 0.4, 0.4);
}

function wraith(s: Site) {
  const k = s.still, neon = ['#ff2f9e', '#28e0ff', '#ffe23d', '#b388ff'];
  k.cyl(0, -1.4, -1.2, 7.3, 7.7, 1.5, '#3b1d8f', { n: 40 });
  [[0, -2.2, 3, 12.5], [-3.6, -1.2, 2.5, 7.8], [3.6, -1.8, 2.7, 9.4], [-2, -5, 2.6, 9.6], [2.6, -5.2, 2.4, 6.6], [-5.2, 1.4, 1.9, 4.4], [4.9, 1.6, 2, 5.4]].forEach(([x, z, w, h], n) => {
    k.box(x, 0, z, w, h, w, ['#2d1b80', '#46209c', '#25338f'][n % 3], { r: 0.08 });
    for (let y = 0.8; y < h - 0.7; y += 0.95) for (let i = 0; i < 3; i++) for (const f of [0, 1, 2, 3]) if (rnd() < 0.62) {
      const c = neon[floor(rnd() * 4)], o = (i - 1) * w * 0.29, e = w / 2 + 0.02;
      k.box(x + (f === 0 ? o : f === 1 ? e : f === 2 ? -o : -e), y, z + (f === 0 ? e : f === 1 ? -o : f === 2 ? -e : o), f % 2 ? 0.06 : w * 0.17, 0.5, f % 2 ? w * 0.17 : 0.06, c, { glow: true });
    }
    k.box(x, h, z, w * 1.06, 0.16, w * 1.06, neon[n % 4], { glow: true });
  });
  k.cone(0, 12.5, -2.2, 0.8, 4, '#ff2f9e', { n: 6 }).ball(0, 16.7, -2.2, 0.35, '#ffffff', { glow: true, n: 8 });
  s.light(0, 16.7, -2.2, '#ff5ab8', 8); s.light(0, 5, 1, '#ff2f9e', 14); s.light(-3.6, 6, 1, '#28e0ff', 9); s.light(3.7, 6, 1, '#8a5bff', 10);
  // Someone swinging between the towers.
  const hero = new Kit().ball(0, 0.75, 0, 0.36, '#141033', { n: 10 }).box(0, -0.35, 0, 0.62, 0.95, 0.42, '#141033', { r: 0.15 }).box(-0.2, -1.05, 0, 0.24, 0.8, 0.26, '#141033', { rz: -0.3 }).box(0.25, -1, 0.1, 0.24, 0.8, 0.26, '#141033', { rz: 0.5 }).slab([[-0.9, -0.9], [0, 0.5], [0.9, -0.9], [0, -0.45]], 0.06, '#ff2f9e', [0, 0, -0.35]).box(0, 0.7, 0.32, 0.4, 0.12, 0.06, '#28e0ff', { glow: true });
  const swing = new THREE.Group(); swing.position.set(0, 11.5, 0.6); s.root.add(swing);
  const rope = new Kit().cyl(0, -5.2, 0, 0.045, 0.045, 5.2, '#ffffff', { glow: true, n: 5 }).build(), body = hero.build(); body.position.y = -5.9; swing.add(rope, body);
  s.ticks.push((t) => { swing.rotation.z = sin(t * 1.5) * 1.05; swing.rotation.y = sin(t * 0.4) * 0.5; body.rotation.z = -sin(t * 1.5 + 0.6) * 0.5; });
  s.block(0, -2.4, 4.6); s.block(-5.2, 1.4, 1.2); s.block(4.9, 1.6, 1.3);
}

function fnhub(s: Site) {
  const k = s.still;
  k.cyl(0, -1.6, -1, 6.4, 7, 1.4, '#2fd0c0', { n: 36 });
  const isle = new Kit().cyl(0, -0.6, 0, 4.7, 4.3, 0.9, '#6fe04a', { n: 14 }).cone(0, -4, 0, 4.2, 3.6, '#a06ad8', { n: 12, rx: PI }).cyl(0, -0.75, 0, 4.85, 4.7, 0.35, '#ffd98a', { n: 14 });
  isle.box(-2.4, 0.3, 1.1, 1.5, 1.2, 1.3, '#fff8ea', { r: 0.08 }).cone(-2.4, 1.5, 1.1, 1.35, 1, '#ff4d4d', { n: 4, ry: PI / 4 }).box(2.6, 0.3, -0.6, 1.2, 1.7, 1.2, '#ffd21f', { r: 0.08 }).cone(2.6, 2, -0.6, 1.1, 0.9, '#2f7bff', { n: 4, ry: PI / 4 });
  for (const [x, z] of [[-3, -1.6], [-1.7, -2.8], [1.6, -2.9], [3.2, 1.7]]) isle.cyl(x, 0.3, z, 0.1, 0.13, 0.5, '#7a4326', { n: 6 }).cone(x, 0.7, z, 0.62, 1.4, '#1fae5b', { n: 8 });
  isle.box(1.2, 0.3, 2.6, 1.2, 0.65, 0.8, '#b5632e', { r: 0.1 }).cyl(1.2, 0.55, 2.6, 0.4, 0.4, 1.2, '#ffc21a', { rz: PI / 2, n: 14 });
  const base = s.move(isle, 0, 5, -1, (o, t) => { o.position.y = 5 + sin(t * 1.1) * 0.4; o.rotation.y = t * 0.16; });
  const pin = new Kit().ball(0, 0, 0, 1.45, '#ff3b4e', { n: 20 }).cone(0, -3.3, 0, 1.1, 2.7, '#ff3b4e', { n: 18, rx: PI }).ball(0, 0.05, 0, 0.7, '#ffffff', { n: 14, sz: 2.12, line: false }).build();
  base.add(pin); s.ticks.push((t, near) => { pin.position.set(0.1, 3.8 + abs(sin(t * 2.6)) * (0.3 + near * 0.9), 0); pin.rotation.y = -t * 0.5; });
  const crate = new Kit().ball(0, 2.7, 0, 1.35, '#8a4dff', { n: 16 }).ball(0, 2.75, 0, 1.38, '#ffd21f', { n: 16, sx: 0.32, line: false }).box(0, -0.6, 0, 1.2, 1.1, 1.2, '#22b8ff', { r: 0.08 }).cyl(0.45, 0.4, 0, 0.03, 0.03, 1.4, '#ffffff', { n: 4, line: false }).cyl(-0.45, 0.4, 0, 0.03, 0.03, 1.4, '#ffffff', { n: 4, line: false });
  s.move(crate, 0, 0, 0, (o, t) => { const a = t * 0.35; o.position.set(cos(a) * 7, 8 + sin(t * 0.9) * 0.8, -1 + sin(a) * 6); });
  k.cyl(0, -0.2, -1, 0.5, 0.9, 0.7, '#ffffff', { n: 16 }); s.block(0, -1, 1.6);
}

function library(s: Site) {
  const k = s.still, wood = '#c4552d', c = ['#ff4d4d', '#22b8ff', '#ffd21f', '#19c964', '#a855ff', '#ff7ac2', '#ff8a1f', '#fff8ea'];
  k.cyl(0, -1.4, -1.4, 7, 7.4, 1.5, '#ffd0de', { n: 36 });
  k.box(0, 0, -2.5, 9.6, 9, 0.4, '#8d3a22', { r: 0.1 });
  for (const x of [-4.7, 4.7]) k.box(x, 0, -1.4, 0.5, 9.2, 2.6, wood, { r: 0.1 });
  for (let y = 0; y <= 9; y += 2.95) k.box(0, y, -1.4, 9.8, 0.45, 2.6, wood, { r: 0.1 });
  for (let row = 0; row < 3; row++) for (let x = -4.2, i = 0; x < 4; i++) {
    const w = 0.55 + ((i * 7 + row * 3) % 4) * 0.14, h = 1.85 + ((i * 5 + row) % 3) * 0.2; if (x + w > 4.3) break;
    if (!(row === 1 && i === 5)) k.box(x + w / 2, 0.45 + row * 2.95, -1.3, w - 0.05, h, 1.8, c[(i * 3 + row * 2) % 8], { r: 0.06 }).box(x + w / 2, 0.75 + row * 2.95, -0.38, w * 0.55, 0.9, 0.05, '#ffffff', { r: 0, line: false }); x += w;
  }
  s.move(new Kit().box(0, 0, 0, 0.75, 2.1, 1.8, '#ffd21f', { r: 0.06 }).box(0, 0.3, 0.92, 0.45, 0.9, 0.05, '#ffffff', { r: 0, line: false }), 0, 3.4, -1.3, (o, t, near) => { const p = max(0, sin(t * 1.4)) * (0.5 + near); o.position.set(-0.3, 3.4 + p * 0.3, -1.2 + p * 1.6); o.rotation.x = p * 0.3; });
  const cup = new Kit().cyl(0, 0, 0, 0.7, 0.8, 0.5, NIGHT, { n: 14 }).cyl(0, 0.5, 0, 0.16, 0.3, 0.7, '#ffc21a', { n: 10 }).cyl(0, 1.1, 0, 1, 0.5, 1.3, '#ffc21a', { n: 18 }); for (const m of [-1, 1]) cup.ring(m * 1, 1.75, 0, 0.42, 0.11, '#ffc21a', { n: 16 });
  s.move(cup, 0, 9.3, -1.4, (o, t) => { o.rotation.y = t * 0.8; });
  // A small arcade machine beside it.
  k.box(6, 0, 1.4, 1.7, 3.4, 1.4, '#5a45c9', { r: 0.15 }).box(6, 1.9, 2.05, 1.3, 1, 0.2, '#8dfff0', { r: 0.05, rx: -0.15 }).box(6, 1.35, 2.3, 1.5, 0.25, 0.7, '#ff4d8d', { r: 0.08 }).ball(5.7, 1.8, 2.35, 0.14, '#ff3b4e', { n: 8 }).box(6, 3.3, 1.7, 1.8, 0.6, 1.1, '#ffd21f', { r: 0.12 });
  s.block(-3.2, -1.4, 2); s.block(0, -1.4, 2); s.block(3.2, -1.4, 2); s.block(6, 1.4, 1.2);
}

function contact(s: Site) {
  // A lighthouse, and a letterbox big enough to notice.
  const k = s.still, red = '#ff3b3b';
  k.cyl(0, -1.4, -1.4, 7, 7.5, 1.5, '#cfe6ff', { n: 30 }); for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; if (sin(a) < 0.6) k.add(new THREE.DodecahedronGeometry(0.9 + (i % 3) * 0.25, 0), '#9a92d8', [cos(a) * 6.4, 0, -1.4 + sin(a) * 6.4]); }
  const x = -2.4, z = -2.6; for (let i = 0; i < 5; i++) k.cyl(x, i * 1.9, z, 1.75 - (i + 1) * 0.14, 1.75 - i * 0.14, 1.92, i % 2 ? '#ffffff' : red, { n: 24 });
  k.cyl(x, 9.5, z, 1.7, 1.5, 0.35, '#ffffff', { n: 24 }).cyl(x, 9.85, z, 0.8, 0.8, 1.4, '#fff3a8', { glow: true, n: 16 }).cone(x, 11.2, z, 1.35, 1.2, red, { n: 20 }).ball(x, 12.5, z, 0.2, '#ffd21f', { n: 8 }).ring(x, 10.5, z, 1.55, 0.06, '#ffffff', { rx: PI / 2 }); for (let i = 0; i < 8; i++) k.cyl(x + cos(i * PI / 4) * 1.55, 9.8, z + sin(i * PI / 4) * 1.55, 0.05, 0.05, 0.75, '#ffffff', { n: 5, line: false });
  k.box(x, 0, z + 1.65, 1, 1.8, 0.3, '#2b2f8f', { r: 0.1 });
  const beam = new THREE.Group(); beam.position.set(x, 10.5, z); for (const m of [0, PI]) { const g = new THREE.ConeGeometry(2, 12, 20, 1, true); g.translate(0, -6, 0); g.rotateZ(PI / 2); const c = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#fff3a8', transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide })); c.rotation.y = m; beam.add(c); }
  s.root.add(beam); s.ticks.push((t) => { beam.rotation.y = t * 0.8; });
  k.cyl(3, -0.3, 0.6, 0.28, 0.34, 3, '#7a4b2a', { n: 10 }).box(3, 2.5, 0.6, 2.5, 1.5, 3.6, '#2f7bff', { r: 0.12 }).cyl(3, 2.2, 0.6, 1.25, 1.25, 3.6, '#2f7bff', { rx: PI / 2, n: 24 }).box(3, 2.7, 2.42, 1.9, 1.7, 0.12, '#142a6b', { r: 0.05 });
  s.move(new Kit().box(0, -0.6, 0, 1.6, 1.15, 0.14, '#ffffff', { r: 0.05 }).slab([[-0.7, 0.45], [0, -0.1], [0.7, 0.45]], 0.04, '#ff9ac4', [0, 0, 0.09], { line: false }), 3, 3.5, 2.6, (o, t, near) => { const p = (sin(t * 2) * 0.5 + 0.5) * (0.4 + near * 0.6); o.position.set(3, 3.5 + p * 0.5, 2.5 + p * 1.1); o.rotation.set(-0.5 * p, sin(t * 2) * 0.12, 0); });
  s.move(new Kit().box(0, 0, 0, 0.16, 1.5, 0.3, '#ffffff', { r: 0.04 }).box(0, 1, 0.45, 0.18, 0.6, 0.9, red, { r: 0.05 }), 4.4, 3.2, 0.2, (o, t, near) => { o.rotation.x = -1.4 + near * 1.4 + sin(t * 5) * 0.05 * near; });
  s.block(x, z, 2); s.block(3, 0.6, 1.8);
}

const builders = [home, disklens, postswap, gamescan, xray, synflood, king, zombies, wraith, fnhub, library, contact];

/** A screen beside the road with a real picture of the project on it. */
function board(s: Site, file: string, color: string) {
  const at = s.onRoad(-0.155, 0), out = s.onRoad(-0.155, 1).sub(at).normalize(); if (out.z > 0) out.negate();
  at.addScaledVector(out, ROAD + 2.4);
  const kit = new Kit().box(0, -0.6, 0, 0.35, 2, 0.35, NIGHT).box(0, 1.2, 0, 4.9, 3.1, 0.4, color, { r: 0.18 });
  const g = kit.build(), tex = new THREE.TextureLoader().load(`/shots/${file}.webp`); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const face = new THREE.Mesh(new THREE.PlaneGeometry(4.5, 2.7), new THREE.MeshBasicMaterial({ map: tex })); face.position.set(0, 2.75, 0.215); g.add(face);
  g.position.copy(at); const to = s.onRoad(-0.34, 0); g.rotation.y = Math.atan2(to.x - at.x, to.z - at.z); s.root.add(g); s.block(at.x, at.z, 1.3);
}

export function buildPlaces(solids: Solid[]) {
  const group = new THREE.Group();
  const sites = builders.map((make, i) => { const s = new Site(i, solids); make(s); if (places[i].shots[0]) board(s, places[i].shots[0][0], places[i].color); group.add(s.done().root); return s; });
  const nears = sites.map(() => 0);
  return {
    group,
    update(t: number, dt: number, car: THREE.Vector3) {
      const u = car.clone().normalize();
      sites.forEach((s, i) => {
        const dot = u.dot(spots[i].u); if (dot < 0.1 && car.length() < R + 12) return;
        nears[i] += ((dot > cos(17 / R) ? 1 : 0) - nears[i]) * min(1, dt * 3);
        for (const tick of s.ticks) tick(t, nears[i], car, dt);
      });
    },
  };
}
