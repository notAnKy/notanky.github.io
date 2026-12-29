import * as THREE from 'three';
import { Kit, solid, toon } from './world/kit';
import type { Solid } from './world/planet';
import { R, ROAD, STOPS, WATER, clamp, height, mix, nearRoad, normalAt, road, smooth } from './world/sphere';

const { sin, cos, PI, abs, min, max, sign } = Math;
const V = () => new THREE.Vector3();
export type Drive = { gas: number; turn: number; boost: boolean; to: THREE.Vector3 | null };

const paint = toon();
function model() {
  const yellow = '#ffd21f', dark = '#1a1036', glass = '#3d5bd9';
  const k = new Kit().box(0, 0.42, 0, 1.9, 0.72, 3.5, yellow, { r: 0.26 }).box(0, 1.02, -0.15, 1.62, 0.78, 1.95, yellow, { r: 0.3 });
  k.box(0, 1.12, -0.15, 1.68, 0.46, 1.5, glass, { r: 0.1 }).box(0, 1.12, -0.15, 1.36, 0.46, 2.02, glass, { r: 0.1 });
  k.box(0, 0.4, 1.72, 1.8, 0.26, 0.3, '#ffffff', { r: 0.1 }).box(0, 0.4, -1.72, 1.8, 0.26, 0.3, '#ffffff', { r: 0.1 }).box(0, 0.72, 1.74, 0.8, 0.18, 0.08, dark, { r: 0.03 });
  for (const m of [-1, 1]) {
    for (let i = 0; i < 9; i++) for (const row of [0, 1]) if ((i + row) % 2) k.box(m * 0.955, 0.72 + row * 0.13, -1.05 + i * 0.26, 0.03, 0.13, 0.26, dark, { r: 0, line: false });
    k.cyl(m * 0.62, 0.62, 1.76, 0.2, 0.2, 0.12, '#fff6c9', { rx: PI / 2, n: 14, glow: true }).box(m * 0.68, 0.72, -1.78, 0.34, 0.18, 0.06, '#ff2f45', { glow: true }).box(m * 1.02, 1.05, 0.72, 0.24, 0.2, 0.14, yellow, { r: 0.06 });
  }
  const body = k.build(); for (const m of body.children as THREE.Mesh[]) if (m.material === solid) m.material = paint;
  const c = document.createElement('canvas'); c.width = 256; c.height = 96; const x = c.getContext('2d')!;
  x.fillStyle = '#fff6c9'; x.fillRect(0, 0, 256, 96); x.fillStyle = dark; x.font = '84px Lalezar'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('TAXI', 128, 54);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const sign3 = new Kit().box(0, 1.78, -0.1, 1.06, 0.42, 0.34, dark, { r: 0.08 }).build(); body.add(sign3);
  for (const f of [0, PI]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.96, 0.34), new THREE.MeshBasicMaterial({ map: tex })); m.position.set(0, 1.99, -0.1 + (f ? -0.18 : 0.18)); m.rotation.y = f; body.add(m); }
  const wheel = new Kit().cyl(0, -0.16, 0, 0.4, 0.4, 0.32, dark, { n: 18 }).cyl(0, -0.18, 0, 0.21, 0.21, 0.36, '#ffffff', { n: 6, line: false });
  const root = new THREE.Group(), wheels: THREE.Group[] = []; root.add(body);
  for (const [wx, wz] of [[-0.86, 1.08], [0.86, 1.08], [-0.86, -1.08], [0.86, -1.08]]) { const pivot = new THREE.Group(), w = wheel.build(); w.rotation.z = PI / 2; pivot.position.set(wx, 0.4, wz); const spin = new THREE.Group(); spin.add(w); pivot.add(spin); root.add(pivot); wheels.push(pivot); }
  return { root, body, wheels };
}

export class Taxi {
  view = model();
  u = V(); f = V(); up = V(); p = V(); vel = V();
  y = 0; vy = 0; air = false; steer = 0; speed = 0; wet = false;
  /** Set while the taxi drives or flies by itself. */
  ride: { kind: 'road'; stop: number; way: number } | { kind: 'fly'; stop: number; a: THREE.Vector3; b: THREE.Vector3; k: number; time: number; high: number } | null = null;
  arrived: (stop: number) => void = () => {};
  bump: (power: number, what: 'hit' | 'land' | 'splash') => void = () => {};
  private near = { t: 0, d: 0 };
  private lean = 0; private pitch = 0; private squash = 0; private side = V(); private q = V(); private m = new THREE.Matrix4();

  constructor(private solids: Solid[]) { this.place(-0.16); }
  place(t: number) {
    road(t, this.u); road(t + 0.01, this.q); this.f.copy(this.q).sub(this.u); this.settle();
    this.vel.set(0, 0, 0); this.y = height(this.u); this.vy = 0; this.up.copy(this.u); this.ride = null; this.sync(0);
  }
  private settle() { this.f.addScaledVector(this.u, -this.f.dot(this.u)).normalize(); }
  jump() { if (!this.air && !this.ride) { this.vy = 9.5; this.y += 0.05; this.air = true; } }

  go(stop: number, calm = false) {
    const here = nearRoad(this.u, this.near); let way = ((stop - here.t + STOPS * 1.5) % STOPS) - STOPS / 2;
    if (here.d < 9 && abs(way) < 0.05) { this.vel.multiplyScalar(0.3); this.ride = null; this.arrived(stop); return; }
    if (!calm && here.d < 12 && abs(way) <= 1.45) { this.ride = { kind: 'road', stop, way: sign(way) }; return; }
    const angle = this.u.angleTo(road(stop, this.q));
    this.ride = { kind: 'fly', stop, a: this.u.clone(), b: this.q.clone(), k: 0, time: calm ? 0.01 : 1.5 + angle * 0.55, high: 7 + angle * 9 };
    this.vel.set(0, 0, 0);
  }

  update(dt: number, d: Drive) {
    if (this.ride && (d.gas || d.turn || d.to) && this.ride.kind === 'road') this.ride = null;
    if (this.ride?.kind === 'fly') { this.fly(dt); return; }
    let { gas, turn } = d, top = d.boost ? 27 : 17;
    this.side.crossVectors(this.u, this.f);
    let ahead = this.vel.dot(this.f), slide = this.vel.dot(this.side);
    const near = nearRoad(this.u, this.near);
    const toward = (at: THREE.Vector3) => { this.q.copy(at).addScaledVector(this.u, -at.dot(this.u)); return Math.atan2(this.q.dot(this.side), this.q.dot(this.f)); };
    if (this.ride) {
      const left = (((this.ride.stop - near.t) * this.ride.way) % STOPS + STOPS) % STOPS, close = left > STOPS / 2 ? 0 : left;
      const a = toward(road(near.t + this.ride.way * (0.09 + abs(ahead) * 0.0045), V()));
      turn = clamp(a * 3.2, -1, 1); top = 24; const want = max(2.5, min(24, close * 62)) * (abs(a) > 1.2 ? 0.25 : abs(a) > 0.5 ? 0.6 : 1);
      gas = clamp((want - ahead) * 0.6, -1, 1);
      if (close < 0.012 || (close > 5 && close !== left)) { const stop = this.ride.stop; this.ride = null; this.vel.multiplyScalar(0.2); this.arrived(stop); }
    } else if (d.to) {
      const a = toward(d.to), far = R * this.u.angleTo(d.to);
      turn = clamp(a * 2.6, -1, 1); gas = far < 2.2 ? 0 : clamp(far / 9, 0.35, 1) * (abs(a) > 1.9 ? 0.45 : 1);
    }
    // Holding the gas alone follows the road, so nobody has to fight the bends.
    if (!this.ride && !d.to && gas > 0 && !turn && near.d < ROAD + 0.6 && ahead > 1) {
      const way = this.q.copy(road(near.t + 0.02, V())).sub(road(near.t, V())).dot(this.f) >= 0 ? 1 : -1, a = toward(road(near.t + way * (0.12 + ahead * 0.006), V()));
      if (abs(a) < 0.75) turn = clamp(a * 4, -1, 1);
    }
    this.steer += (turn - this.steer) * min(1, dt * 9);
    const ground = height(this.u), floor = max(ground, WATER - 0.12), wet = ground < WATER - 0.15 && this.y < WATER + 0.3;
    if (wet && !this.wet) this.bump(abs(ahead) / 10 + 0.4, 'splash');
    this.wet = wet; if (wet) top = 9;
    if (!this.air) {
      if (gas) { if (gas * ahead < 0) ahead += gas * 46 * dt; else if (abs(ahead) < top * (gas < 0 ? 0.5 : 1) || abs(ahead) > top + 1) ahead += (abs(ahead) > top ? -sign(ahead) * 14 : gas * 21) * dt; }
      else ahead -= sign(ahead) * min(abs(ahead), (6 + abs(ahead) * 0.55) * dt);
      if (wet) ahead *= 1 - dt * 1.4;
      slide *= Math.exp(-dt * (d.boost ? 3.4 : 6.5));
    }
    const rate = this.steer * clamp(abs(ahead) / 5) * (ahead < 0 && !d.to && !this.ride ? -1 : 1) * (this.air ? 0.8 : 2.35 - 0.02 * abs(ahead));
    this.vel.copy(this.f).multiplyScalar(ahead).addScaledVector(this.side, slide);
    this.f.applyAxisAngle(this.u, rate * dt); this.settle();
    this.u.addScaledVector(this.vel, dt / R).normalize(); this.hitThings();
    this.vel.addScaledVector(this.u, -this.vel.dot(this.u)); this.settle(); this.speed = ahead;

    const now = max(height(this.u), WATER - 0.12 + (wet ? sin(performance.now() / 260) * 0.05 : 0)), guess = this.y + this.vy * dt - 13 * dt * dt;
    if (guess > now + 0.015 && (this.air || this.vy > 1.2)) { this.vy -= 26 * dt; this.y += this.vy * dt; this.air = true; }
    else { if (this.air && this.vy < -4) { this.squash = min(1, -this.vy / 16); this.bump(-this.vy / 16, 'land'); } this.vy = clamp((now - this.y) / max(dt, 0.004), -8, 9); this.y = now; if (this.air || floor === now) this.air = false; }
    this.up.lerp(this.air ? this.u : normalAt(this.u, this.q), min(1, dt * (this.air ? 3 : 12))).normalize();
    this.lean += (-this.steer * clamp(abs(ahead) / 15) * 0.13 - this.lean) * min(1, dt * 8);
    this.pitch += (-(gas * (ahead >= 0 ? 1 : -1)) * 0.055 - this.pitch) * min(1, dt * 7);
    this.squash *= Math.exp(-dt * 7); this.sync(dt);
  }

  private fly(dt: number) {
    const r = this.ride as Extract<Taxi['ride'], { kind: 'fly' }>; r.k = min(1, r.k + dt / r.time);
    const e = smooth(0, 1, r.k), angle = r.a.angleTo(r.b), s = sin(angle) || 1, before = this.q.copy(this.u).clone();
    this.u.copy(r.a).multiplyScalar(sin((1 - e) * angle) / s).addScaledVector(r.b, sin(e * angle) / s).normalize();
    const move = before.subVectors(this.u, before); if (move.lengthSq() > 1e-8) { this.f.lerp(move.normalize(), min(1, dt * 6)); this.settle(); }
    this.y = height(this.u) * (1 - sin(e * PI)) + sin(e * PI) * r.high + 0.02; this.up.lerp(this.u, min(1, dt * 6)).normalize();
    this.pitch = cos(r.k * PI) * -0.35; this.lean *= 0.9; this.speed = 20; this.air = true;
    if (r.k >= 1) { road(r.stop + 0.01, this.q); this.u.copy(r.b); this.f.lerp(this.q.sub(this.u).normalize(), 0.9); this.settle(); this.y = height(this.u); this.vy = 0; this.air = false; this.pitch = 0; this.squash = 1; this.ride = null; this.speed = 0; this.bump(1, 'land'); this.sync(dt); this.arrived(r.stop); return; }
    this.sync(dt);
  }

  private hitThings() {
    if (this.y > height(this.u) + 3) return;
    for (const s of this.solids) {
      const dot = s.u.dot(this.u); if (dot < 0.985) continue;
      const d = R * Math.acos(min(1, dot)), reach = s.r + 1.05; if (d >= reach) continue;
      const n = this.q.copy(this.u).sub(s.u).addScaledVector(this.u, -(1 - dot)).normalize();
      this.u.addScaledVector(n, (reach - d) / R).normalize();
      const into = this.vel.dot(n); if (into < 0) { this.vel.addScaledVector(n, -into * 1.35); if (into < -3) this.bump(min(1, -into / 14), 'hit'); }
    }
  }

  private sync(dt: number) {
    const { root, body, wheels } = this.view; this.p.copy(this.u).multiplyScalar(R + this.y);
    const z = this.q.copy(this.f).addScaledVector(this.up, -this.f.dot(this.up)).normalize(), x = this.side.crossVectors(this.up, z);
    root.quaternion.setFromRotationMatrix(this.m.makeBasis(x, this.up, z)); root.position.copy(this.p);
    body.rotation.set(this.pitch, 0, this.lean); body.scale.set(1 + this.squash * 0.14, 1 - this.squash * 0.24, 1 + this.squash * 0.1);
    wheels.forEach((w, i) => { if (i < 2) w.rotation.y = this.steer * 0.45; w.children[0].rotation.x += (this.speed * dt) / 0.4; });
  }
  private beams = this.makeBeams();
  private makeBeams() {
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { on: { value: 0 } },
      vertexShader: 'varying vec2 vU; void main() { vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: 'varying vec2 vU; uniform float on; void main() { float w = abs(vU.x - .5) * 2.; float a = (1. - vU.y) * step(w, 1.) * (1. - smoothstep(.75, 1., w)); gl_FragColor = vec4(1., .88, .5, a * .42 * on); }' });
    const g = new THREE.PlaneGeometry(1, 7.5, 6, 8), p = g.attributes.position;
    // Wider and lower the further it goes, like light on a road.
    for (let i = 0; i < p.count; i++) { const k = p.getY(i) / 7.5 + 0.5; p.setXYZ(i, p.getX(i) * mix(0.35, 3.4, k), mix(0.6, 0.12 - 0.62 * k * k, smooth(0, 0.35, k)), 1.8 + k * 7.5); }
    for (const x of [-0.62, 0.62]) { const b = new THREE.Mesh(g, m); b.position.x = x; b.renderOrder = 3; this.view.root.add(b); }
    return m;
  }
  headlights(on: number) { this.beams.uniforms.on.value = on; paint.color.setScalar(1 + on * 0.75); for (const b of this.view.root.children) if (b instanceof THREE.Mesh) b.visible = on > 0.02; }
  get onRoad() { return nearRoad(this.u, this.near).d < ROAD; }
  get roadAt() { return nearRoad(this.u, this.near); }
}
