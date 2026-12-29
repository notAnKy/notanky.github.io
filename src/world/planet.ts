import * as THREE from 'three';
import { Kit, toon } from './kit';
import { R, ROAD, STOPS, SUN, WATER, height, mix, nearRoad, normalAt, onSphere, road, smooth, spots } from './sphere';

const { sin, cos, PI, max, abs } = Math;
export const time = { value: 0 };
let seed = 7;
export const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const V = () => new THREE.Vector3();

/** A round mesh with even triangles. */
function ball(level: number) {
  const base = new THREE.IcosahedronGeometry(1, 0), p = base.attributes.position;
  const points: THREE.Vector3[] = [], found = new Map<string, number>(); let faces: number[] = [];
  for (let i = 0; i < p.count; i++) {
    const v = V().fromBufferAttribute(p, i), k = v.toArray().map((n) => n.toFixed(3)).join();
    if (!found.has(k)) { found.set(k, points.length); points.push(v.normalize()); }
    faces.push(found.get(k)!);
  }
  for (let l = 0; l < level; l++) {
    const middle = new Map<number, number>(), next: number[] = [];
    const mid = (a: number, b: number) => {
      const k = a < b ? a * 1e6 + b : b * 1e6 + a; let i = middle.get(k);
      if (i === undefined) { i = points.length; points.push(points[a].clone().add(points[b]).normalize()); middle.set(k, i); }
      return i;
    };
    for (let i = 0; i < faces.length; i += 3) {
      const [a, b, c] = [faces[i], faces[i + 1], faces[i + 2]], x = mid(a, b), y = mid(b, c), z = mid(c, a);
      next.push(a, x, z, b, y, x, c, z, y, x, y, z);
    }
    faces = next;
  }
  return { points, faces };
}

/* Ground colours change as you go around: meadow, violet dusk, blue night, pink sunrise. */
const LAND = ['#5fd43f', '#4fcb46', '#58d13c', '#8ccf3a', '#c9a23c', '#5a4fd0', '#5140c4', '#3f8f6a', '#6a35c8', '#2fb3a4', '#f59ac0', '#8fdc50'].map((c) => new THREE.Color(c));
function landColor(u: THREE.Vector3, out: THREE.Color) {
  const t = (((Math.atan2(u.x, u.z) / (2 * PI)) * STOPS) % STOPS + STOPS) % STOPS, i = Math.floor(t);
  return out.copy(LAND[i]).lerp(LAND[(i + 1) % STOPS], smooth(0.3, 0.7, t - i));
}

function ground() {
  const { points, faces } = ball(6), n = points.length;
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), high = new Float32Array(n), c = new THREE.Color();
  points.forEach((u, i) => {
    const h = height(u); high[i] = h;
    pos.set([u.x * (R + h), u.y * (R + h), u.z * (R + h)], i * 3); landColor(u, c).toArray(col, i * 3);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('high', new THREE.BufferAttribute(high, 1)); g.setIndex(faces); g.computeVertexNormals();
  const m = toon();
  m.onBeforeCompile = (s) => {
    s.uniforms.time = time;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float high; varying float vHigh; varying vec3 vAt;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvHigh = high; vAt = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vHigh; varying vec3 vAt; uniform float time;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        float wob = sin(vAt.x * 1.3 + sin(vAt.z * .9) * 1.7) * sin(vAt.y * 1.1 + sin(vAt.x * .7) * 1.4) + .5 * sin(vAt.z * 2.1 + vAt.y * 1.7);
        diffuseColor.rgb *= wob > .55 ? .88 : (wob < -.8 ? 1.1 : 1.);
        float edge = vHigh + wob * .05;
        if (edge < -.22) diffuseColor.rgb = vec3(1., .84, .42);
        if (edge < -.44) diffuseColor.rgb = vec3(.93, .72, .3);
        if (vHigh < ${WATER.toFixed(2)} + .1 + .05 * sin(time * 1.4 + wob * 3.)) diffuseColor.rgb = vec3(1.);
        if (edge > 3.1) diffuseColor.rgb = mix(vec3(.42, .36, .72), vec3(.5, .44, .8), step(.0, wob));
        if (edge > 4.7) diffuseColor.rgb = vec3(1.);`);
  };
  const mesh = new THREE.Mesh(g, m); mesh.receiveShadow = true; mesh.castShadow = true;
  return mesh;
}

function sea() {
  const { points, faces } = ball(5), g = new THREE.BufferGeometry(), r = R + WATER;
  const pos = new Float32Array(points.length * 3), col = new Float32Array(points.length * 3).fill(1);
  points.forEach((u, i) => pos.set([u.x * r, u.y * r, u.z * r], i * 3));
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(pos.map((x) => x / r), 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(faces);
  const m = toon({ color: '#1697ff' });
  m.onBeforeCompile = (s) => {
    s.uniforms.time = time;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt; uniform float time;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        float w = sin(vAt.x * 1.6 + time * .7 + sin(vAt.z * 1.1) * 2.) * sin(vAt.y * 1.9 - time * .5 + sin(vAt.x * .8) * 2.);
        if (w > .8) diffuseColor.rgb = vec3(.55, .9, 1.); else if (w < -.45) diffuseColor.rgb *= .84;`);
  };
  const mesh = new THREE.Mesh(g, m); mesh.receiveShadow = true;
  return mesh;
}

/** One strip of road. `from` and `to` are distances from the middle. */
function strip(from: number, to: number, lift: number, color: string) {
  const N = 900, W = 4, pos: number[] = [], nor: number[] = [], idx: number[] = [], p = V(), q = V(), side = V(), u = V();
  for (let i = 0; i <= N; i++) {
    const t = (i / N) * STOPS; road(t, p); road(t + 0.004, q); side.crossVectors(p, q.sub(p)).normalize();
    for (let j = 0; j <= W; j++) {
      u.copy(p).addScaledVector(side, mix(from, to, j / W) / R).normalize(); const r = R + height(u) + lift;
      pos.push(u.x * r, u.y * r, u.z * r); nor.push(u.x, u.y, u.z);
      if (i < N && j < W) { const a = i * (W + 1) + j, b = a + W + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx);
  const mesh = new THREE.Mesh(g, toon({ vertexColors: false, color, side: THREE.DoubleSide })); mesh.receiveShadow = true;
  return mesh;
}

/** A matrix that stands something on the ground. */
export function stand(u: THREE.Vector3, turn = 0, size = 1, lift = 0, tilt = false) {
  const up = tilt ? normalAt(u, V()) : u.clone(), x = V().set(up.y, up.z, up.x).cross(up).normalize(), z = V().crossVectors(x, up);
  const c = cos(turn), s = sin(turn), fx = x.clone().multiplyScalar(c).addScaledVector(z, s), fz = V().crossVectors(fx, up);
  return new THREE.Matrix4().makeBasis(fx, up, fz).scale(new THREE.Vector3(size, size, size)).setPosition(u.clone().multiplyScalar(R + height(u) + lift));
}

export type Solid = { u: THREE.Vector3; r: number };

function plants(solids: Solid[]) {
  const group = new THREE.Group();
  const round = new Kit().cyl(0, -0.3, 0, 0.16, 0.24, 1.5, '#7a4326', { n: 8 }).ball(0, 2, 0, 1.15, '#22b14c', { n: 10 }).ball(0.65, 1.65, 0.3, 0.7, '#22b14c', { n: 9 }).ball(-0.5, 2.5, -0.2, 0.75, '#35c95a', { n: 9 });
  const pine = new Kit().cyl(0, -0.3, 0, 0.16, 0.22, 1.1, '#5d3352', { n: 8 }).cone(0, 0.6, 0, 1.25, 1.7, '#1fae8b', { n: 9 }).cone(0, 1.6, 0, 0.98, 1.5, '#27c09a', { n: 9 }).cone(0, 2.5, 0, 0.66, 1.3, '#31d3aa', { n: 9 });
  const pink = new Kit().cyl(0, -0.3, 0, 0.13, 0.22, 1.5, '#6b3a4a', { n: 8 }).ball(0, 2, 0, 1.05, '#ff6fb1', { n: 10 }).ball(0.7, 1.75, 0.2, 0.7, '#ff8cc3', { n: 9 }).ball(-0.6, 1.8, -0.3, 0.65, '#ff5aa5', { n: 9 });
  const palm = new Kit().tube([[0, -0.3, 0], [0.12, 1, 0], [0.45, 2.1, 0], [0.95, 3.1, 0]], 0.15, '#b5733c', { n: 7 });
  for (let i = 0; i < 7; i++) { const a = (i / 7) * PI * 2; palm.tube([[0.95, 3.1, 0], [0.95 + cos(a) * 0.8, 3.45, sin(a) * 0.8], [0.95 + cos(a) * 1.55, 2.75, sin(a) * 1.55]], 0.13, i % 2 ? '#1faa4a' : '#33c25c', { n: 4 }); }
  const rock = new Kit().add(new THREE.DodecahedronGeometry(0.6, 0), '#8d86c9', [0, 0.2, 0]).add(new THREE.DodecahedronGeometry(0.35, 0), '#a59ee0', [0.6, 0.1, 0.2]);
  const lists: Record<string, THREE.Matrix4[]> = { round: [], pine: [], pink: [], palm: [], rock: [], tuft: [], flower: [] };
  const u = V(), near = { t: 0, d: 0 };
  for (let i = 0; i < 6400; i++) {
    const y = rnd() * 2 - 1, a = rnd() * PI * 2, s = Math.sqrt(1 - y * y); u.set(s * sin(a), y, s * cos(a));
    const h = height(u); nearRoad(u, near);
    if (h < WATER + 0.15 || h > 4.4) continue;
    const place = max(...spots.map((p) => p.u.dot(u)));
    if (near.d < ROAD + 0.9 || place > cos(8.6 / R)) continue;
    const pick = rnd(), sand = h < -0.2;
    if (i > 900) { if (!sand && h < 3 && lists.tuft.length < 1500) (rnd() < 0.2 ? lists.flower : lists.tuft).push(stand(u, a, 0.7 + rnd() * 0.7)); continue; }
    if (near.d < ROAD + 3.2 || solids.some((o) => o.u.dot(u) > cos(2.6 / R))) continue;
    const size = 0.75 + rnd() * 0.55, t = near.t;
    const kind = pick < 0.12 ? 'rock' : sand ? 'palm' : h > 2 || (t > 4.6 && t < 8.6) ? 'pine' : t > 9.2 && t < 11 ? 'pink' : pick < 0.3 ? 'palm' : 'round';
    lists[kind].push(stand(u, a * 3, size)); solids.push({ u: u.clone(), r: kind === 'rock' ? 0.6 * size : 0.32 * size });
  }
  const tuft = new Kit(); for (const [x, z, r] of [[0, 0, 0.25], [0.16, 0.05, -0.2], [-0.12, 0.1, 0.05]]) tuft.cone(x, -0.05, z, 0.07, 0.5, '#3cc04a', { n: 4, rz: r, line: false });
  const flower = new Kit().cyl(0, 0, 0, 0.03, 0.03, 0.35, '#2a9a4a', { n: 5, line: false }).ball(0, 0.4, 0, 0.13, '#ffffff', { n: 6, line: false }).ball(0, 0.47, 0, 0.07, '#ffd21f', { n: 5, line: false });
  const kits: Record<string, Kit> = { round, pine, pink, palm, rock, tuft, flower };
  for (const k in kits) group.add(kits[k].many(lists[k], k !== 'tuft' && k !== 'flower'));
  return group;
}

/** Soft light around lamps and windows. Only visible at night. */
export function halos(list: { p: THREE.Vector3; c: string; size: number }[]) {
  const g = new THREE.BufferGeometry(), c = new THREE.Color();
  g.setAttribute('position', new THREE.Float32BufferAttribute(list.flatMap((l) => l.p.toArray()), 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(list.flatMap((l) => c.set(l.c).toArray()), 3));
  g.setAttribute('size', new THREE.Float32BufferAttribute(list.map((l) => l.size), 1));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { px: halfHeight },
    vertexShader: 'attribute float size; attribute vec3 color; varying vec3 vC; uniform float px; void main() { vec4 p = modelViewMatrix * vec4(position, 1.); vC = color; gl_Position = projectionMatrix * p; gl_PointSize = size * px * projectionMatrix[1][1] / max(1., -p.z); }',
    fragmentShader: 'varying vec3 vC; void main() { float d = length(gl_PointCoord - .5) * 2.; float a = smoothstep(1., 0., d); gl_FragColor = vec4(vC, a * a * .5);\n#include <colorspace_fragment>\n }',
  });
  const points = new THREE.Points(g, m); points.frustumCulled = false;
  return points;
}
export const halfHeight = { value: 400 };

function lamps(solids: Solid[]) {
  const post = new Kit().cyl(0, -0.2, 0, 0.09, 0.14, 3.6, '#3a2a78', { n: 8 }).tube([[0, 3.3, 0], [0.25, 3.75, 0], [0.9, 3.8, 0]], 0.08, '#3a2a78', { n: 6 }).cyl(0.95, 3.55, 0, 0.12, 0.34, 0.25, '#3a2a78', { n: 10 });
  const lit = new Kit().ball(0.95, 3.5, 0, 0.2, '#fff2b0', { glow: true, n: 8 });
  const at: THREE.Matrix4[] = [], on: THREE.Matrix4[] = [], glows: { p: THREE.Vector3; c: string; size: number }[] = [], p = V(), q = V();
  for (let i = 0; i < STOPS * 2; i++) {
    const t = Math.floor(i / 2) + (i % 2 ? 0.64 : 0.36); road(t, p); road(t + 0.004, q);
    const s = i % 2 ? 1 : -1, side = V().crossVectors(p, q.sub(p)).normalize(), u = p.clone().addScaledVector(side, (s * (ROAD + 0.75)) / R).normalize();
    if (i === 8 || spots.some((o) => o.u.dot(u) > cos(8.2 / R))) continue;
    const x = side.multiplyScalar(-s), z = V().crossVectors(x, u).normalize(), m = new THREE.Matrix4().makeBasis(V().crossVectors(u, z), u, z).setPosition(u.clone().multiplyScalar(R + height(u)));
    at.push(m); solids.push({ u, r: 0.25 });
    if (u.dot(SUN) < 0.12) { on.push(m); glows.push({ p: V().set(0.95, 3.4, 0).applyMatrix4(m), c: '#ffb84a', size: 5 }); }
  }
  const g = new THREE.Group(); g.add(post.many(at), lit.many(on, false), halos(glows));
  return g;
}

function clouds() {
  const g = new THREE.Group(), kit = new Kit().ball(0, 0, 0, 1.6, '#ffffff', { sy: 0.75, n: 22, line: false }).ball(1.7, -0.15, 0.2, 1.2, '#ffffff', { sy: 0.75, n: 20, line: false }).ball(-1.7, -0.2, -0.1, 1.15, '#ffffff', { sy: 0.7, n: 20, line: false }).ball(0.5, 0.3, 0.9, 1.1, '#ffffff', { sy: 0.8, n: 20, line: false });
  const list = Array.from({ length: 26 }, () => { const u = onSphere(rnd() * PI * 2, (rnd() - 0.5) * 2.5), m = stand(u, rnd() * 6, 0.8 + rnd() * 0.9); return m.setPosition(u.multiplyScalar(R + 14 + rnd() * 5)); });
  g.add(kit.many(list, false));
  return g;
}

export function sky() {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false,
    uniforms: { up: { value: V().set(0, 1, 0) }, top: { value: new THREE.Color() }, low: { value: new THREE.Color() }, stars: { value: 0 }, sun: { value: SUN }, bend: { value: 1 } },
    vertexShader: 'varying vec3 vD; void main() { vD = position; vec4 p = projectionMatrix * vec4(mat3(modelViewMatrix) * position, 1.); gl_Position = p.xyww; }',
    fragmentShader: `varying vec3 vD; uniform vec3 up, top, low, sun; uniform float stars, bend;
      float hash(vec3 p) { p = fract(p * .3183 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      void main() {
        vec3 d = normalize(vD); float h = dot(d, up);
        vec3 c = mix(low, top, smoothstep(-.08, .5, mix(d.y * .5 + .2, h, bend)));
        float s = dot(d, sun); c = mix(c, vec3(1., .96, .7), step(.9945, s)); c = mix(c, vec3(1., .85, .45), (step(.99, s) - step(.9945, s)) * .55);
        float m = dot(d, -sun); c = mix(c, vec3(.88, .9, 1.), step(.996, m));
        vec3 g = d * 46., id = floor(g), f = fract(g) - .5; float r = hash(id);
        if (r > .955) c += stars * step(length(f), .05 + .12 * fract(r * 91.)) * vec3(1., .97, .9);
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), m); mesh.frustumCulled = false; mesh.renderOrder = -10;
  return mesh;
}

export function buildPlanet() {
  const group = new THREE.Group(), solids: Solid[] = [], air = clouds();
  group.add(ground(), sea(), strip(-ROAD - 0.32, ROAD + 0.32, 0.05, '#fff6df'), strip(-ROAD, ROAD, 0.09, '#4b3d86'));
  const dash = new Kit().box(0, 0, 0, 0.2, 0.05, 1.25, '#ffd21f', { r: 0, line: false }), marks: THREE.Matrix4[] = [], p = V(), q = V();
  for (let i = 0; i < 150; i++) {
    const t = (i / 150) * STOPS; road(t, p); road(t + 0.004, q);
    if (abs(t - Math.round(t)) < 0.06) continue;
    const z = q.sub(p).addScaledVector(p, -q.dot(p)).normalize(), x = V().crossVectors(p, z).normalize(); z.crossVectors(x, p);
    marks.push(new THREE.Matrix4().makeBasis(x, p.clone(), z).setPosition(p.clone().multiplyScalar(R + height(p) + 0.09)));
  }
  group.add(dash.many(marks, false), lamps(solids), plants(solids), air);
  return { group, solids, update: (dt: number) => { time.value += dt; air.rotation.y += dt * 0.012; } };
}
