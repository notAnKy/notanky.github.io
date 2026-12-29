import { me, places, type Place } from './data';

const $ = <T extends HTMLElement>(q: string) => document.querySelector<T>(q)!;
function el<K extends keyof HTMLElementTagNameMap>(name: K, cls = '', text = ''): HTMLElementTagNameMap[K] { const e = document.createElement(name); if (cls) e.className = cls; if (text) e.textContent = text; return e; }
const outside = (a: HTMLAnchorElement) => { if (a.href.startsWith('http')) { a.target = '_blank'; a.rel = 'noopener'; } return a; };
function links(p: Place) { const box = el('div', 'links'); for (const l of p.links) { const a = el('a', '', l.label); a.href = l.href; box.append(outside(a)); } return box; }

export class UI {
  canvas = $<HTMLCanvasElement>('#world');
  go: (stop: number) => void = () => {};
  close: () => void = () => {};
  sound: (on: boolean) => void = () => {};
  jump: () => void = () => {};
  listOpen = false;
  private route = $('#route'); private box = $('#card'); private hint = $('#hint'); private stops: HTMLButtonElement[] = [];
  private marker = el('span', 'marker'); private been = new Set<string>(); private shown = -1; private spot = -1; private changing = 0;

  constructor(touch: boolean) {
    document.body.classList.toggle('touch', touch);
    try { this.been = new Set(JSON.parse(localStorage.getItem('been') ?? '[]') as string[]); } catch { /* storage is off */ }
    const ol = $('#route ol');
    places.forEach((p, i) => {
      const li = el('li'), b = el('button'); b.type = 'button'; b.style.setProperty('--c', p.color); b.append(el('i'), el('span', '', p.name));
      b.onclick = () => { this.menu(false); this.go(i); }; b.classList.toggle('been', this.been.has(p.id)); li.append(b); ol.append(li); this.stops.push(b);
    });
    ol.append(this.marker);
    $('#where').onclick = () => this.menu(!this.route.classList.contains('open'));
    $('#jump').onclick = () => this.jump();
    const s = $('#sound'); s.onclick = () => { const on = s.getAttribute('aria-pressed') !== 'true'; s.setAttribute('aria-pressed', String(on)); s.textContent = on ? 'Sound on' : 'Sound off'; this.sound(on); };
    $('#all').onclick = () => this.list(true); $('#back').onclick = () => this.list(false);
    addEventListener('keydown', (e) => { if (e.key === 'Escape') { this.menu(false); if (this.listOpen && !document.body.classList.contains('plain')) this.list(false); } });
    this.canvas.addEventListener('pointerdown', () => this.menu(false));
    this.hint.textContent = touch ? 'Hold your finger where you want to drive.' : 'Drive with the arrow keys, or click where you want to go. Space jumps, Shift goes faster.';
    this.fillList();
  }
  private menu(on: boolean) { this.route.classList.toggle('open', on); $('#where').setAttribute('aria-expanded', String(on)); }

  /** The same projects as a normal page. */
  private fillList() {
    const box = $('#projects'); let group = '';
    for (const p of places) {
      if (p.group === 'Start') continue;
      if (p.group !== group) { group = p.group; box.append(el('h2', '', group)); }
      const a = el('article'); a.style.setProperty('--c', p.color);
      if (p.shots[0]) { const img = el('img'); img.loading = 'lazy'; img.src = `/shots/${p.shots[0][0]}.webp`; img.alt = p.shots[0][1]; img.width = 1280; img.height = 800; a.append(img); }
      const text = el('div'); if (p.name !== group) text.append(el('h3', '', p.name)); text.append(el('p', '', p.line), links(p)); a.append(text); box.append(a);
    }
  }
  list(on: boolean) { this.listOpen = on; $('#list').hidden = !on; document.body.classList.toggle('reading', on); (on ? $('#back') : $('#all')).focus(); }
  plain() { document.body.classList.add('plain'); this.list(true); this.ready(); }

  ready() { document.body.classList.add('ready'); }
  intro(k: number) { document.body.classList.toggle('landed', k > 0.72); }
  moved() { this.hint.classList.add('gone'); }
  blink() { this.canvas.animate([{ opacity: 0 }, { opacity: 1 }], 500); }
  riding(stop: number) { this.stops.forEach((b, i) => b.classList.toggle('next', i === stop)); }
  seen(stop: number) {
    const id = places[stop].id; if (this.been.has(id)) return; this.been.add(id); this.stops[stop].classList.add('been');
    try { localStorage.setItem('been', JSON.stringify([...this.been])); } catch { /* storage is off */ }
  }
  taxiAt(t: number) {
    const v = ((t + 0.5) % places.length) - 0.5; this.marker.style.setProperty('--at', v.toFixed(3));
    const at = Math.round(t) % places.length; if (at !== this.spot) { this.spot = at; this.stops.forEach((b, i) => { if (i === at) b.setAttribute('aria-current', 'location'); else b.removeAttribute('aria-current'); }); }
  }

  card(stop: number) {
    if (stop === this.shown) return; this.shown = stop; clearTimeout(this.changing);
    const wasOpen = this.box.classList.contains('open'); this.box.classList.remove('open'); if (stop < 0) { this.box.inert = true; return; }
    this.changing = window.setTimeout(() => { this.fillCard(places[stop]); this.box.inert = false; this.box.classList.add('open'); }, wasOpen ? 180 : 30);
  }
  private fillCard(p: Place) {
    this.box.replaceChildren(); this.box.style.setProperty('--c', p.color); this.box.classList.toggle('home', !p.shots.length);
    const x = el('button', 'x'); x.type = 'button'; x.setAttribute('aria-label', 'Close'); x.onclick = () => this.close();
    if (p.shots.length) {
      const pic = el('button', 'pic'); pic.type = 'button'; pic.setAttribute('aria-label', 'Next picture'); const img = el('img'); img.width = 1280; img.height = 800; pic.append(img); let i = 0;
      const dots = el('span', 'dots'); p.shots.forEach(() => dots.append(el('i'))); pic.append(dots);
      const show = () => { img.src = `/shots/${p.shots[i][0]}.webp`; img.alt = p.shots[i][1]; [...dots.children].forEach((d, n) => d.classList.toggle('on', n === i)); }; show();
      pic.onclick = () => { i = (i + 1) % p.shots.length; show(); }; this.box.append(pic);
    }
    const text = el('div', 'text'); text.append(el('h2', '', p.id === 'home' ? me.name : p.name), el('p', '', p.line)); if (p.fact) text.append(el('p', 'fact', p.fact)); text.append(links(p)); this.box.append(text, x);
  }
  /** How far to move the picture so nothing important is under the panels. */
  offset(): [number, number] {
    const open = this.shown >= 0;
    if (innerWidth < 900) return [0, open ? this.box.offsetHeight * 0.5 : 0];
    return [((open ? this.box.offsetWidth + 24 : 0) - this.route.offsetWidth) / 2, 0];
  }
}
