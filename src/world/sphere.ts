import { Matrix4, Vector3 } from 'three';

/** The planet: everything about its shape, its road and where places stand. */
export const R = 46;
export const STOPS = 12;
export const WATER = -0.62;
export const ROAD = 2.5;
const OFFSET = 11.2; // from the road to the middle of a place

const { sin, cos, PI, abs, sqrt, min, max } = Math;
export const clamp = (x: number, a = 0, b = 1) => min(b, max(a, x));
export const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;

export const onSphere = (lon: number, lat: number, out = new Vector3()) => out.set(cos(lat) * sin(lon), sin(lat), cos(lat) * cos(lon));

/** The sun never moves, so half the planet is always at night. */
export const SUN = onSphere(PI / 6, 0.34).normalize();

const AMP = 0.262;
const roadLat = (t: number) => AMP * (cos(PI * t) - 0.06 * cos(3 * PI * t));
/** A point of the road. Whole numbers are the stops. */
export const road = (t: number, out = new Vector3()) => onSphere((t / STOPS) * 2 * PI, roadLat(t), out);

const SAMPLES = 1440;
const samples = Float32Array.from({ length: SAMPLES * 3 });
{ const v = new Vector3(); for (let i = 0; i < SAMPLES; i++) road((i / SAMPLES) * STOPS, v).toArray(samples, i * 3); }

export type Near = { t: number; d: number };
/** The closest part of the road, and how far it is. */
export function nearRoad(u: Vector3, out: Near = { t: 0, d: 0 }): Near {
  const guess = Math.round((Math.atan2(u.x, u.z) / (2 * PI)) * SAMPLES);
  const reach = abs(u.y) > 0.8 ? SAMPLES / 2 : 190;
  let best = -2, at = 0;
  for (let k = -reach; k < reach; k++) {
    const i = (((guess + k) % SAMPLES) + SAMPLES) % SAMPLES, j = i * 3;
    const dot = u.x * samples[j] + u.y * samples[j + 1] + u.z * samples[j + 2];
    if (dot > best) { best = dot; at = i; }
  }
  out.t = (at / SAMPLES) * STOPS;
  out.d = R * sqrt(max(0, 2 - 2 * best));
  return out;
}

export type Spot = { u: Vector3; x: Vector3; z: Vector3; matrix: Matrix4; inverse: Matrix4 };
/** Each place stands beside its stop. Locally +z looks at the road and +y is up. */
export const spots: Spot[] = Array.from({ length: STOPS }, (_, i) => {
  const side = i % 2 ? -1 : 1, lon = (i / STOPS) * 2 * PI, lat = roadLat(i) + (side * OFFSET) / R;
  const u = onSphere(lon, lat);
  const z = new Vector3(-sin(lat) * sin(lon), cos(lat), -sin(lat) * cos(lon)).multiplyScalar(-side);
  const x = new Vector3().crossVectors(u, z);
  const matrix = new Matrix4().makeBasis(x, u, z).setPosition(u.clone().multiplyScalar(R));
  return { u, x, z, matrix, inverse: matrix.clone().invert() };
});
export const ROAD_Z = OFFSET;

const wave = (u: Vector3) =>
  sin(u.x * 5.1 + 1.3) * cos(u.y * 4.3 + 0.4) + 0.7 * sin(u.z * 6.7 + u.x * 3.1 + 2) + 0.45 * sin(u.y * 11 + u.z * 7) * cos(u.x * 9);

const tmp: Near = { t: 0, d: 0 };
/** Height of the ground above the planet's radius. */
export function height(u: Vector3): number {
  const { d } = nearRoad(u, tmp);
  const wild = smooth(4.2, 15, d);
  let h = 0;
  if (wild > 0) {
    h = 1.15 * wave(u) + 0.35;
    h += 6.5 * smooth(0.72, 0.97, u.y) * (1 + 0.35 * sin(u.x * 21) * cos(u.z * 19));
    h -= 3.4 * smooth(0.6, 0.86, -u.y) - 3.6 * smooth(0.985, 0.998, -u.y);
    h *= wild;
  }
  for (const s of spots) {
    const c = u.dot(s.u);
    if (c < 0.93) continue;
    const near = 1 - smooth(8.4, 13, R * Math.acos(min(1, c)));
    if (near > 0) h = mix(h, R / c - R, near);
  }
  return h;
}

const a = new Vector3(), b = new Vector3(), pa = new Vector3(), pb = new Vector3(), pc = new Vector3();
/** Direction the ground faces. */
export function normalAt(u: Vector3, out: Vector3) {
  a.set(u.y, u.z, u.x).cross(u).normalize(); b.crossVectors(u, a);
  const e = 0.014, at = (v: Vector3) => v.multiplyScalar(R + max(WATER, height(v.normalize())));
  at(pa.copy(u).addScaledVector(a, e)); at(pb.copy(u).addScaledVector(b, e)); at(pc.copy(u));
  return out.crossVectors(pa.sub(pc), pb.sub(pc)).normalize();
}
