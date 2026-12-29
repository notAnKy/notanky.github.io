import './style.css';
import * as THREE from 'three';
import { places } from './data';
import { Taxi, type Drive } from './taxi';
import { chime, engine, horn, knock, setSound } from './sound';
import { UI } from './ui';
import { screen } from './world/kit';
import { buildPlaces } from './world/places';
import { buildPlanet, halfHeight, sky } from './world/planet';
import { R, STOPS, SUN, clamp, height, mix, smooth, spots } from './world/sphere';
import { buildThings } from './world/things';

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const touch = matchMedia('(pointer: coarse)').matches;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const colors = (list: string) => list.split(' ').map((c) => new THREE.Color(c));

/* Sky and light, one value per stop. Noon is at stop 1 and midnight at stop 7. */
const TOP = colors('#1e9bff #1593ff #1e9bff #3f7cf5 #7a3fd0 #2f1d92 #170e55 #120b48 #1c1166 #3d2ba4 #8a62e8 #45a8ff');
const LOW = colors('#b5f0ff #a6ecff #c2f0ff #ffdca0 #ff8a4a #c0409a #4a2fb0 #3a2aa8 #5a35c0 #c04fb0 #ffb0a0 #ffe0d8');
const KEY = colors('#fff3d6 #fff6e0 #fff3d6 #ffe6bc #ffc48e #d8c4ff #c4ccff #c4ccff #ccccff #e4ccff #ffd8c8 #ffeedd');
const SHADE = colors('#b2beff #b8c4ff #b2beff #bcaaf6 #b892e4 #a48cf0 #9088f6 #8c86f8 #9488f6 #ac90ee #ccacec #b8b8ff');
const POWER = [2.4, 2.4, 2.4, 2.3, 2, 1.5, 1.35, 1.3, 1.35, 1.5, 1.9, 2.2];
/** How high each name floats. */
const TAGS = [9.6, 11.4, 12.4, 10.2, 9.4, 10.2, 11.4, 11.6, 19.4, 13.6, 14, 14.8];

function tag(name: string, color: string) {
  const c = document.createElement('canvas'), x = c.getContext('2d')!; x.font = '92px Lalezar'; const w = x.measureText(name).width + 84;
  c.width = Math.ceil(w); c.height = 150; x.font = '92px Lalezar'; x.lineWidth = 10; x.strokeStyle = '#1a1036'; x.fillStyle = color;
  x.beginPath(); x.roundRect(6, 6, w - 12, 112, 28); x.fill(); x.stroke();
  x.beginPath(); x.moveTo(w / 2 - 20, 114); x.lineTo(w / 2, 142); x.lineTo(w / 2 + 20, 114); x.fill(); x.stroke();
  x.fillStyle = '#1a1036'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(name, w / 2, 70);
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, depthWrite: false })); s.center.set(0.5, 0); s.scale.set((w / 150) * 2.1, 2.1, 1); s.renderOrder = 5;
  return s;
}

async function start() {
  const ui = new UI(touch);
  let renderer: THREE.WebGLRenderer;
  try { renderer = new THREE.WebGLRenderer({ canvas: ui.canvas, antialias: true, powerPreference: 'high-performance' }); }
  catch { ui.plain(); return; }
  await Promise.race([document.fonts.load('40px Lalezar'), new Promise((r) => setTimeout(r, 2500))]);

  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(46, 1, 0.5, 420);
  const dome = sky(), skyU = (dome.material as THREE.ShaderMaterial).uniforms; scene.add(dome);
  const key = new THREE.DirectionalLight('#fff', 2), shade = new THREE.AmbientLight('#fff', 1.7);
  key.castShadow = true; key.shadow.mapSize.setScalar(touch ? 1024 : 2048); key.shadow.bias = -0.0008; key.shadow.normalBias = 0.05;
  Object.assign(key.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 10, far: 150 }); scene.add(key, key.target, shade);

  const planet = buildPlanet(), sites = buildPlaces(planet.solids), taxi = new Taxi(planet.solids), things = buildThings((p) => knock(p, 'thing'));
  scene.add(planet.group, sites.group, taxi.view.root, things.group);
  const tags = places.map((p, i) => { const s = tag(p.name, p.color); s.position.set(0, TAGS[i], -1).applyMatrix4(spots[i].matrix); scene.add(s); return s; });

  /* Where the taxi is, and what the page shows about it. */
  let open = -1, closed = -2, focus = false, focusK = 0, focusOn = 0, moved = false;
  const arrive = (stop: number) => { open = stop; closed = -2; focus = true; focusOn = stop; ui.card(stop); ui.seen(stop); chime(); history.replaceState(null, '', stop ? `#${places[stop].id}` : location.pathname); };
  const go = (stop: number) => { focus = false; tap = null; closed = -2; ui.riding(stop); if (calm) { ui.blink(); } taxi.go(stop, calm); };
  taxi.arrived = (s) => { ui.riding(-1); arrive(s); };
  taxi.bump = (p, what) => { knock(p, what); shake = Math.min(1, shake + p * (what === 'splash' ? 0.2 : 0.5)); };
  ui.go = go; ui.close = () => { closed = open; open = -1; focus = false; ui.card(-1); };
  ui.sound = setSound; ui.jump = () => taxi.jump();

  /* Controls. Key positions, not letters: WASD and ZQSD both work. */
  const keys = new Set<string>(), drive: Drive = { gas: 0, turn: 0, boost: false, to: null };
  const used = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'ShiftLeft', 'ShiftRight'];
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || ui.listOpen) return;
    const on = e.target as HTMLElement; if (e.code === 'Space' && on.closest?.('a, button')) return;
    if (used.includes(e.code)) { keys.add(e.code); e.preventDefault(); if (!e.code.startsWith('Shift')) moving(); }
    if (e.repeat) return;
    if (e.code === 'Space') taxi.jump(); if (e.code === 'KeyH') horn(); if (e.code === 'Escape') ui.close();
    if (e.code === 'KeyR') { taxi.place(Math.round(taxi.roadAt.t * 4) / 4 + 0.1); ui.riding(-1); }
  });
  addEventListener('keyup', (e) => keys.delete(e.code)); addEventListener('blur', () => { keys.clear(); finger = null; });
  const moving = () => { focus = false; tap = null; if (!moved) { moved = true; ui.moved(); } };
  let finger: { x: number; y: number; at: number; far: boolean } | null = null, tap: THREE.Vector3 | null = null;
  const ray = new THREE.Raycaster(), ground = new THREE.Sphere(V(), R + 0.3), hit = V(), ndc = new THREE.Vector2();
  const aim = (x: number, y: number) => {
    ndc.set((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2); ray.setFromCamera(ndc, camera);
    if (!ray.ray.intersectSphere(ground, hit)) ray.ray.closestPointToPoint(ground.center, hit);
    return hit.clone().normalize();
  };
  ui.canvas.addEventListener('pointerdown', (e) => { if (e.button) return; ui.canvas.setPointerCapture(e.pointerId); finger = { x: e.clientX, y: e.clientY, at: performance.now(), far: false }; });
  ui.canvas.addEventListener('pointermove', (e) => { if (finger) { if (Math.hypot(e.clientX - finger.x, e.clientY - finger.y) > 12) finger.far = true; if (finger.far) { finger.x = e.clientX; finger.y = e.clientY; } } });
  const lift = () => {
    if (finger && !finger.far && performance.now() - finger.at < 260) {
      const p = aim(finger.x, finger.y), near = spots.findIndex((s) => R * s.u.angleTo(p) < 8);
      ray.setFromCamera(ndc, camera); const label = ray.intersectObjects(tags)[0], stop = label ? tags.indexOf(label.object as THREE.Sprite) : near;
      if (!moved) { moved = true; ui.moved(); }
      if (stop >= 0 && stop !== open) go(stop); else if (stop < 0) { focus = false; tap = p; }
    }
    finger = null;
  };
  ui.canvas.addEventListener('pointerup', lift); ui.canvas.addEventListener('pointercancel', () => (finger = null));

  let quality = Math.min(devicePixelRatio, touch ? 1.75 : 2);
  const resize = () => {
    renderer.setPixelRatio(quality); renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight;
    camera.fov = camera.aspect < 0.8 ? 60 : 46; screen.value.set(innerWidth, innerHeight); halfHeight.value = (innerHeight * quality) / 2; camera.updateProjectionMatrix();
  };
  addEventListener('resize', resize); resize();

  /* Camera */
  const camF = taxi.f.clone(), pos = V(), look = V(), up = V(), pos2 = V(), look2 = V(), tmp = V(), c = new THREE.Color();
  let shake = 0, intro = 0, back = 13, offX = 0, offY = 0;
  const first = Math.max(0, places.findIndex((p) => `#${p.id}` === location.hash));
  taxi.place(first ? first : -0.0); arrive(first); focusK = 1; if (calm || first) { intro = 1; ui.intro(1); }
  const outer = spots[first].u.clone().add(V(0.35, 0.3, 0)).normalize().multiplyScalar(165);

  function frameCamera(dt: number) {
    const fly = taxi.ride?.kind === 'fly', wide = camera.aspect < 0.8 ? 1.12 : 1;
    camF.lerp(taxi.f, Math.min(1, dt * (fly ? 2.5 : 3.4))).addScaledVector(taxi.u, -camF.dot(taxi.u)).normalize();
    back += ((fly ? 17 : 12.5 + Math.abs(taxi.speed) * 0.09) - back) * Math.min(1, dt * 3);
    pos.copy(taxi.p).addScaledVector(taxi.u, 8.8 * wide + (fly ? taxi.y * 0.25 : 0)).addScaledVector(camF, -back * wide);
    tmp.copy(pos).normalize(); const low = R + height(tmp) + 2.4; if (pos.length() < low) pos.setLength(low);
    look.copy(taxi.p).addScaledVector(camF, 7).addScaledVector(taxi.u, fly ? -2 : 1.2);
    focusK += ((focus ? 1 : 0) - focusK) * (1 - Math.exp(-dt * (focus ? 2.2 : 4)));
    if (focusK > 0.001) {
      const m = spots[focusOn].matrix, tall = TAGS[focusOn] > 16 ? 1.3 : 1, far = camera.aspect < 0.8 ? 1.42 : 1;
      pos2.set((touch ? 3 : 6 + Math.sin(performance.now() / 5200) * 1.6) * far, 9 * tall * far, 28 * tall * far).applyMatrix4(m); look2.set(0, TAGS[focusOn] * 0.26, 4).applyMatrix4(m);
      pos.lerp(pos2, smooth(0, 1, focusK)); look.lerp(look2, smooth(0, 1, focusK));
      const min = R + 6; if (pos.length() < min) pos.setLength(min);
    }
    up.copy(taxi.u);
    if (intro < 1) { intro = Math.min(1, intro + dt / 3.4); const k = smooth(0.3, 1, intro); pos.lerpVectors(outer, pos, k); look.multiplyScalar(k); ui.intro(intro); }
    if (shake > 0.01 && !calm) { pos.addScaledVector(taxi.u, Math.sin(performance.now() / 17) * shake * 0.16); shake *= Math.exp(-dt * 8); }
    camera.position.copy(pos); camera.up.copy(up); camera.lookAt(look); skyU.bend.value = smooth(0.4, 1, intro);
    const [x, y] = ui.offset(); offX += (x * intro - offX) * Math.min(1, dt * 4); offY += (y * intro - offY) * Math.min(1, dt * 4);
    camera.setViewOffset(innerWidth, innerHeight, offX, offY, innerWidth, innerHeight);
  }
  function light() {
    const u = tmp.copy(camera.position).normalize().lerp(taxi.u, 0.5).normalize(), t = ((Math.atan2(u.x, u.z) / (2 * Math.PI)) * STOPS + STOPS) % STOPS, i = Math.floor(t) % STOPS, j = (i + 1) % STOPS, k = t - Math.floor(t);
    (skyU.top.value as THREE.Color).copy(TOP[i]).lerp(TOP[j], k); (skyU.low.value as THREE.Color).copy(LOW[i]).lerp(LOW[j], k); (skyU.up.value as THREE.Vector3).copy(u);
    const day = u.dot(SUN), sun = day > -0.1; skyU.stars.value = 1 - smooth(-0.3, 0.15, day);
    key.color.copy(KEY[i]).lerp(KEY[j], k); shade.color.copy(SHADE[i]).lerp(SHADE[j], k); key.intensity = mix(POWER[i], POWER[j], k) * smooth(0, 0.14, Math.abs(day + 0.1)); shade.intensity = 1.75;
    key.target.position.copy(taxi.p); key.position.copy(taxi.p).addScaledVector(c.isColor && sun ? SUN : up.copy(SUN).negate().addScaledVector(u, 0.5).normalize(), 85);
    if (sun && day < 0.35) key.position.addScaledVector(u, 85 * (0.35 - day) * 0.7);
  }

  let before = performance.now(), slow = 0, count = 0;
  function step(dt: number, now: number) {
    const h = (a: string, b: string) => (keys.has(a) || keys.has(b) ? 1 : 0);
    drive.gas = h('KeyW', 'ArrowUp') - h('KeyS', 'ArrowDown'); drive.turn = h('KeyA', 'ArrowLeft') - h('KeyD', 'ArrowRight'); drive.boost = keys.has('ShiftLeft') || keys.has('ShiftRight');
    drive.to = null;
    if (finger && (finger.far || now - finger.at > 260)) { if (!drive.to) moving(); drive.to = aim(finger.x, finger.y); }
    else if (tap) { if (R * taxi.u.angleTo(tap) < 2.4) tap = null; else drive.to = tap; }
    if (taxi.ride?.kind === 'road' && (drive.gas || drive.turn || drive.to)) ui.riding(-1);
    for (let left = Math.min(dt, 0.1); left > 0; left -= 1 / 60) taxi.update(Math.min(left, 1 / 60), drive);
    engine(taxi.speed, taxi.air); planet.update(dt); sites.update(now / 1000, dt, taxi.p); things.update(Math.min(dt, 1 / 30), taxi);
    // Open the card of the place next to the taxi.
    if (!taxi.ride) {
      let near = -1; spots.forEach((s, i) => { if (R * s.u.angleTo(taxi.u) < 14.5) near = i; });
      if (near !== closed) closed = -2;
      if (near !== open && near !== closed) { open = near; ui.card(near); if (near >= 0) ui.seen(near); }
    } else if (open >= 0) { open = -1; ui.card(-1); }
    ui.taxiAt(taxi.roadAt.t); taxi.headlights(1 - smooth(-0.25, 0.1, taxi.u.dot(SUN)));
    frameCamera(dt); light(); dome.position.copy(camera.position);
    for (const [i, s] of tags.entries()) s.visible = !(focus && focusK > 0.6 && i === open) && intro > 0.75;
  }
  function loop(now: number) {
    const dt = Math.min(0.1, (now - before) / 1000); before = now;
    if (!ui.listOpen) { step(dt, now); renderer.render(scene, camera); }
    // Fewer pixels when the device cannot keep up.
    if (dt < 0.1 && ++count > 60) { slow += dt > 1 / 42 ? 1 : -0.5; slow = clamp(slow, 0, 60); if (slow >= 45 && quality > 0.8) { quality = Math.max(0.8, quality * 0.8); slow = 0; count = 0; resize(); if (quality < 1.1) { key.shadow.mapSize.setScalar(1024); key.shadow.map?.dispose(); key.shadow.map = null; } } }
    requestAnimationFrame(loop);
  }
  frameCamera(0.016); light(); renderer.compile(scene, camera); ui.ready(); before = performance.now(); requestAnimationFrame(loop);
  if (import.meta.env.DEV) Object.assign(window, { world: { taxi, renderer, camera, go, step, state: () => ({ open, focus, focusK, quality, intro }) } });
}
void start();
