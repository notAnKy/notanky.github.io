import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const INK = 0x1a1036;
type C = number | string;
type P3 = [number, number, number];
export type Opt = { rx?: number; ry?: number; rz?: number; glow?: boolean; line?: boolean };

/* The look: three flat steps of light, and an ink line around everything. */
const ramp = new THREE.DataTexture(Uint8Array.from({ length: 32 }, (_, i) => (i < 19 ? 0 : i < 23 ? 170 : 255)), 32, 1, THREE.RedFormat);
ramp.minFilter = ramp.magFilter = THREE.NearestFilter; ramp.needsUpdate = true;
export const toon = (extra: THREE.MeshToonMaterialParameters = {}) => new THREE.MeshToonMaterial({ gradientMap: ramp, vertexColors: true, ...extra });
export const solid = toon();
export const glow = new THREE.MeshBasicMaterial({ vertexColors: true });
export const screen = { value: new THREE.Vector2(1, 1) };
export const ink = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  uniforms: { res: screen, color: { value: new THREE.Color(INK) }, size: { value: 2.3 } },
  vertexShader: `
    attribute vec3 out3; uniform vec2 res; uniform float size;
    void main() {
      vec4 local = vec4(position, 1.); vec3 dir = out3;
      #ifdef USE_INSTANCING
        local = instanceMatrix * local; dir = mat3(instanceMatrix) * dir;
      #endif
      vec4 p = projectionMatrix * modelViewMatrix * local;
      vec3 n = normalize(normalMatrix * dir);
      vec2 d = (projectionMatrix * vec4(n, 0.)).xy * vec2(res.x / res.y, 1.);
      d = d / max(1e-4, length(d)) * length(n.xy);
      p.xy += d * vec2(res.y / res.x, 1.) * size * 2. / 900. * p.w * clamp(22. / p.w, .22, 1.25);
      gl_Position = p;
    }`,
  fragmentShader: `uniform vec3 color; void main() { gl_FragColor = vec4(color, 1.);\n#include <colorspace_fragment>\n }`,
});

/** Collects simple shapes and turns them into a few cheap meshes. */
export class Kit {
  private solids: THREE.BufferGeometry[] = [];
  private lines: THREE.BufferGeometry[] = [];
  private lights: THREE.BufferGeometry[] = [];

  add(source: THREE.BufferGeometry, color: C, at: P3, o: Opt = {}) {
    const g = source.index ? source.toNonIndexed() : source.clone();
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0)), new THREE.Vector3(1, 1, 1)));
    const n = g.attributes.position.count, c = new THREE.Color(color), colors = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.toArray(colors, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    if (o.glow) { this.lights.push(g); return this; }
    this.solids.push(g);
    if (o.line !== false) this.lines.push(outline(g));
    return this;
  }
  /** Boxes, cylinders and cones stand on y. */
  box(x: number, y: number, z: number, w: number, h: number, d: number, color: C, o: Opt & { r?: number } = {}) {
    const r = Math.min(o.r ?? 0.14, w / 2.01, h / 2.01, d / 2.01);
    return this.add(r > 0.03 && !o.glow ? new RoundedBoxGeometry(w, h, d, 2, r) : new THREE.BoxGeometry(w, h, d), color, [x, y + h / 2, z], o);
  }
  cyl(x: number, y: number, z: number, top: number, bottom: number, h: number, color: C, o: Opt & { n?: number } = {}) {
    return this.add(new THREE.CylinderGeometry(top, bottom, h, o.n ?? 20), color, [x, y + h / 2, z], o);
  }
  cone(x: number, y: number, z: number, r: number, h: number, color: C, o: Opt & { n?: number } = {}) {
    return this.add(new THREE.ConeGeometry(r, h, o.n ?? 16), color, [x, y + h / 2, z], o);
  }
  ball(x: number, y: number, z: number, r: number, color: C, o: Opt & { sx?: number; sy?: number; sz?: number; n?: number } = {}) {
    const g = new THREE.SphereGeometry(r, o.n ?? 16, Math.round((o.n ?? 16) * 0.7)); g.scale(o.sx ?? 1, o.sy ?? 1, o.sz ?? 1);
    return this.add(g, color, [x, y, z], o);
  }
  ring(x: number, y: number, z: number, r: number, thick: number, color: C, o: Opt & { arc?: number; n?: number } = {}) {
    return this.add(new THREE.TorusGeometry(r, thick, 8, o.n ?? 32, o.arc ?? Math.PI * 2), color, [x, y, z], o);
  }
  tube(points: P3[], r: number, color: C, o: Opt & { n?: number } = {}) {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
    this.add(new THREE.TubeGeometry(curve, o.n ?? points.length * 5, r, 8), color, [0, 0, 0], o);
    for (const p of [points[0], points[points.length - 1]]) this.ball(p[0], p[1], p[2], r, color, { ...o, rx: 0, ry: 0, rz: 0, n: 8 });
    return this;
  }
  /** A flat outline pushed forward: arrows, cards, hearts. */
  slab(points: [number, number][], depth: number, color: C, at: P3, o: Opt = {}) {
    const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
    const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 1 });
    g.translate(0, 0, -depth / 2);
    return this.add(g, color, at, o);
  }

  /** The same thing many times, for almost the price of one. */
  many(matrices: THREE.Matrix4[], shadow = true): THREE.Group {
    const group = this.build(shadow);
    for (const mesh of [...group.children] as THREE.Mesh[]) {
      const copy = new THREE.InstancedMesh(mesh.geometry, mesh.material, matrices.length);
      matrices.forEach((m, i) => copy.setMatrixAt(i, m));
      copy.castShadow = mesh.castShadow; copy.receiveShadow = mesh.receiveShadow; copy.frustumCulled = false;
      group.remove(mesh); group.add(copy);
    }
    return group;
  }

  build(shadow = true): THREE.Group {
    const group = new THREE.Group();
    const put = (list: THREE.BufferGeometry[], material: THREE.Material, isSolid: boolean) => {
      if (!list.length) return;
      const mesh = new THREE.Mesh(mergeGeometries(list), material);
      mesh.castShadow = isSolid && shadow; mesh.receiveShadow = isSolid;
      list.forEach((g) => g.dispose()); group.add(mesh);
    };
    put(this.solids, solid, true); put(this.lines, ink, false); put(this.lights, glow, false);
    return group;
  }
}

/** Same shape, with one shared direction per corner so the ink line has no gaps. */
export function outline(g: THREE.BufferGeometry) {
  const p = g.attributes.position, n = g.attributes.normal, sums = new Map<string, THREE.Vector3>();
  const key = (i: number) => `${Math.round(p.getX(i) * 200)},${Math.round(p.getY(i) * 200)},${Math.round(p.getZ(i) * 200)}`;
  const v = new THREE.Vector3(), seen = new Set<string>(), keys: string[] = [];
  for (let i = 0; i < p.count; i++) {
    const k = key(i); keys.push(k); v.fromBufferAttribute(n, i);
    const face = `${k}|${v.x.toFixed(1)},${v.y.toFixed(1)},${v.z.toFixed(1)}`;
    if (seen.has(face)) continue;
    seen.add(face); const s = sums.get(k); if (s) s.add(v); else sums.set(k, v.clone());
  }
  const out = new Float32Array(p.count * 3);
  sums.forEach((s) => s.normalize());
  keys.forEach((k, i) => sums.get(k)!.toArray(out, i * 3));
  const line = new THREE.BufferGeometry();
  line.setAttribute('position', p.clone()); line.setAttribute('out3', new THREE.BufferAttribute(out, 3));
  return line;
}
