// Rendering: a live Stage (one WebGL canvas, glass labels, drag to rotate) and a ThumbPool
// (one shared renderer that paints many small cards, animating only the hovered one).
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const mq = q => window.matchMedia && window.matchMedia(q).matches;
export const reduced = mq('(prefers-reduced-motion: reduce)');
const coarse = mq('(pointer: coarse)');

function setup(r) {
  r.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
  r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1;
  r.outputColorSpace = THREE.SRGBColorSpace; r.setClearColor(0x000000, 0); r.localClippingEnabled = true;
}

const pv = new THREE.Vector3();
// Places the camera along view.dir. With view.box, the distance and a screen offset are solved so that the
// box fills the free area (between `top` and `bottom` pixels) and sits centred in it.
export function fit(cam, view, w, h, zoom = 1, top = 0, bottom = 0, margin = .9) {
  const he = Math.max(1, h - top - bottom);
  cam.fov = view.fov || 30; cam.aspect = w / h; cam.clearViewOffset();
  const t = new THREE.Vector3(...view.target), dir = new THREE.Vector3(...view.dir).normalize();
  let dist = view.dist, ox = 0, oy = 0;
  const place = () => { cam.position.copy(t).addScaledVector(dir, dist); cam.near = dist * .04; cam.far = dist * 8; cam.lookAt(t); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); };
  if (view.pts || view.box) {
    const corners = [];
    if (view.pts) view.pts.forEach(q => corners.push(new THREE.Vector3(...q)));
    else { const [a, b] = view.box; for (const x of [a[0], b[0]]) for (const y of [a[1], b[1]]) for (const z of [a[2], b[2]]) corners.push(new THREE.Vector3(x, y, z)); }
    for (let it = 0; it < 4; it++) {
      place();
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (const c of corners) { pv.copy(c).project(cam); x0 = Math.min(x0, pv.x); x1 = Math.max(x1, pv.x); y0 = Math.min(y0, pv.y); y1 = Math.max(y1, pv.y); }
      ox = (x0 + x1) / 4 * w; oy = (y0 + y1) / 4 * h;
      if (it < 3) dist *= Math.max((x1 - x0) / 2 * w / (w * margin), (y1 - y0) / 2 * h / (he * margin));
    }
    dist *= zoom; place();
  } else {
    const va = view.aspect || 1.7;
    dist *= Math.pow(Math.max(1, h / he, va * h / w), .9) * zoom; place();
    oy = 0; ox = 0;
  }
  cam.setViewOffset(w, h, ox / zoom, -((top - bottom) / 2 + oy / zoom), w, h);
  cam.updateProjectionMatrix();
  return t;
}

class Labels {
  constructor(host, compact = 760) { this.host = host; this.els = {}; this.compact = compact; }
  clear() { for (const k in this.els) this.els[k].remove(); this.els = {}; }
  update(list, cam, w, h, minTop = 0) {
    const seen = {}, placed = [];
    for (const l of list || []) {
      seen[l.key] = 1; let el = this.els[l.key];
      if (!el) { el = document.createElement('div'); el.className = 'lab anchor'; el._h = ''; this.host.appendChild(el); this.els[l.key] = el; }
      el.classList.toggle('below', !!l.below);
      const compact = w < this.compact, html = `<div class="v">${l.dot ? `<i class="ld" style="background:${l.dot}"></i>` : ''}${l.v}</div>${l.t && !compact ? `<div class="t">${l.t}</div>` : ''}${compact ? '' : l.extra || ''}`;
      if (el._h !== html) { el.innerHTML = html; el._h = html; }
      pv.copy(l.p).project(cam);
      const ew = el.offsetWidth, eh = el.offsetHeight, half = ew / 2 + 8;
      const x = Math.min(Math.max((pv.x + 1) / 2 * w, half), Math.max(half, w - half));
      let y = (1 - pv.y) / 2 * h;
      y = l.below ? Math.min(y, h - eh - 16) : Math.max(eh + 16 + minTop, y);
      const off = l.hide || pv.z > 1;
      el.style.opacity = off ? 0 : 1;
      if (!off) placed.push({ el, x, y, ew, eh, below: !!l.below }); else { el.style.left = x.toFixed(1) + 'px'; el.style.top = y.toFixed(1) + 'px'; }
    }
    // keep labels apart: labels under their point stay put; the rest settle from the lowest upward,
    // lifting (or, with no room above, sliding sideways) any label that overlaps one already placed
    const box = p => { const top = p.below ? p.y + 12 : p.y - 12 - p.eh; return [top, top + p.eh]; };
    const hits = (p, q) => { const [a0, a1] = box(p), [b0, b1] = box(q); return Math.abs(p.x - q.x) < (p.ew + q.ew) / 2 + 6 && a0 < b1 + 5 && a1 > b0 - 5; };
    const lim = p => p.eh + 16 + minTop * .5;
    placed.sort((a, b) => (b.below - a.below) || (b.y - a.y));
    const done = [];
    for (const p of placed) {
      for (let pass = 0; pass < 4; pass++) {
        const q = done.find(q => hits(p, q)); if (!q) break;
        const up = box(q)[0] - 5 + 12, down = box(q)[1] + 5 - 12;
        if (!p.below && up >= lim(p)) p.y = up;
        else if (p.below && down + 12 + p.eh < h - 4) p.y = down;
        else {
          const dx = (p.ew + q.ew) / 2 + 10, right = q.x + dx, left = q.x - dx;
          p.x = (p.x >= q.x && right + p.ew / 2 < w) || left - p.ew / 2 < 0 ? right : left;
        }
      }
      if (!p.below) p.y = Math.max(lim(p), p.y);
      p.x = Math.min(Math.max(p.x, p.ew / 2 + 8), w - p.ew / 2 - 8);
      p.el.style.left = p.x.toFixed(1) + 'px'; p.el.style.top = p.y.toFixed(1) + 'px';
      done.push(p);
    }
    for (const k in this.els) if (!seen[k]) { this.els[k].remove(); delete this.els[k]; }
  }
}

const ease = k => k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
const sway = t => Math.sin(t * .17) * .14;
const yrot = (v, a) => { const c = Math.cos(a), s = Math.sin(a); return v.set(v.x * c + v.z * s, v.y, -v.x * s + v.z * c); };

export class Stage {
  constructor(host, factory, opts = {}) {
    this.host = host; this.opts = opts;
    const canvas = document.createElement('canvas'); canvas.className = 'gl'; host.prepend(canvas); this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); setup(this.renderer);
    this.cam = new THREE.PerspectiveCamera(30, 1, .1, 1000); this.cam2 = new THREE.PerspectiveCamera(30, 1, .1, 1000);
    this.labels = opts.labels ? new Labels(host, opts.compact) : null;
    this.paused = false; this.visible = false; this.raf = 0; this.last = 0; this.w = 1; this.h = 1;
    if (opts.controls && !coarse) {
      const c = this.controls = new OrbitControls(this.cam, canvas);
      Object.assign(c, { enableZoom: false, enablePan: false, enableDamping: true, dampingFactor: .08, rotateSpeed: .55 });
      c.addEventListener('start', () => { this.moved = true; this.anim = null; host.classList.add('dragging'); this.kick(); });
      c.addEventListener('end', () => host.classList.remove('dragging'));
      c.addEventListener('change', () => { if (!this.raf && !this.drawing) this.draw(); });
    }
    this.set(factory);
    new ResizeObserver(() => this.resize()).observe(host);
    new IntersectionObserver(es => { this.visible = es[0].isIntersecting; if (this.visible) this.kick(); }, { rootMargin: '120px' }).observe(host);
  }
  set(factory) {
    this.inst = factory(); this.t = this.opts.start || 0; this.t0 = this.t; this.moved = false; this.si = -1; this.anim = null;
    if (this.inst.go) this.inst.go(-1);
    if (this.labels) this.labels.clear();
    this.resize();
  }
  // the camera framing for the current step: { t: look-at point, b: offset from it to the camera, view offset, near, far }
  solve() {
    const st = this.si >= 0 && this.inst.steps && this.inst.steps[this.si], view = st && st.view ? Object.assign({}, this.inst.view, { pts: st.view }, st.dir ? { dir: st.dir } : {}) : this.inst.view;
    const sh = typeof this.opts.shift === 'function' ? this.opts.shift(this.w, this.h) : (this.opts.shift || {});
    const c = this.cam2, t = fit(c, view, this.w, this.h, this.opts.zoom || 1, sh.top || 0, sh.bottom || 0);
    return { t: t.clone(), b: c.position.clone().sub(t), ox: c.view.offsetX, oy: c.view.offsetY, near: c.near, far: c.far, fov: c.fov };
  }
  frame(f) {
    const c = this.cam; c.fov = f.fov; c.aspect = this.w / this.h; c.near = f.near; c.far = f.far;
    c.setViewOffset(this.w, this.h, f.ox, f.oy, this.w, this.h); c.updateProjectionMatrix();
  }
  limits(f) {
    if (!this.controls) return;
    const c = this.controls, az = Math.atan2(f.b.x, f.b.z), pol = Math.acos(f.b.y / f.b.length());
    c.minAzimuthAngle = az - 1.0; c.maxAzimuthAngle = az + 1.0;
    c.minPolarAngle = Math.max(.15, pol - .55); c.maxPolarAngle = Math.min(1.45, pol + .4);
  }
  resize() {
    const r = this.host.getBoundingClientRect(); this.w = Math.max(1, r.width); this.h = Math.max(1, r.height);
    this.renderer.setSize(this.w, this.h, false);
    const sh = typeof this.opts.shift === 'function' ? this.opts.shift(this.w, this.h) : (this.opts.shift || {});
    this.minTop = sh.top ? sh.top * .7 : 0;
    this.anim = null; this.cur = this.solve(); this.frame(this.cur); this.limits(this.cur);
    this.cam.position.copy(this.cur.t).add(this.cur.b); this.cam.lookAt(this.cur.t);
    if (this.controls) { this.controls.target.copy(this.cur.t); this.controls.update(); }
    this.draw();
  }
  // walkthrough: switch the scene to step i and fly the camera to that step's framing
  step(i) {
    if (!this.inst.steps) return;
    this.si = i; this.t0 = this.t; if (this.inst.go) this.inst.go(i);
    const goal = this.solve(), from = Object.assign({}, this.cur);
    // start from where the camera really is (it may have been dragged), with the idle sway taken out
    from.t = (this.controls ? this.controls.target : this.cur.t).clone();
    from.b = yrot(this.cam.position.clone().sub(from.t), reduced ? 0 : -sway(this.t));
    this.moved = false; this.limits(goal);
    if (reduced) { this.cur = goal; this.frame(goal); } else this.anim = { from, goal, s: performance.now() };
    this.kick(); this.draw();
  }
  draw() {
    if (this.drawing) return; this.drawing = true;
    try { this.paint(); } finally { this.drawing = false; }
  }
  paint() {
    const t = reduced ? (this.inst.still ?? 3) : this.t, st = this.si >= 0 && this.inst.steps && this.inst.steps[this.si];
    this.inst.update(t, reduced ? (st && st.still != null ? st.still : 99) : this.t - this.t0);
    if (this.anim) {
      const { from: A, goal: B } = this.anim, k = Math.min(1, (performance.now() - this.anim.s) / 1200), e = ease(k), l = (a, b) => a + (b - a) * e;
      this.cur = { t: A.t.clone().lerp(B.t, e), b: A.b.clone().lerp(B.b, e), ox: l(A.ox, B.ox), oy: l(A.oy, B.oy), near: l(A.near, B.near), far: l(A.far, B.far), fov: B.fov };
      this.frame(this.cur);
      if (k >= 1) { this.anim = null; this.cur = B; }
    }
    if (!this.moved) {
      this.cam.position.copy(this.cur.t).add(yrot(this.cur.b.clone(), reduced ? 0 : sway(t)));
      this.cam.lookAt(this.cur.t);
      if (this.controls) this.controls.target.copy(this.cur.t);
    }
    if (this.controls) this.controls.update();
    this.renderer.render(this.inst.scene, this.cam);
    if (this.labels) this.labels.update(this.inst.labels ? this.inst.labels(t) : [], this.cam, this.w, this.h, this.minTop || 0);
    if (this.opts.onFrame) this.opts.onFrame(t);
  }
  kick() { if (!this.raf && this.visible && !reduced) { this.last = 0; this.raf = requestAnimationFrame(n => this.loop(n)); } }
  loop(now) {
    this.raf = 0; if (!this.visible) return;
    const dt = this.last ? Math.min(.05, (now - this.last) / 1000) : 0; this.last = now;
    if (!this.paused) this.t += dt;
    this.draw(); this.raf = requestAnimationFrame(n => this.loop(n));
  }
  toggle() { this.paused = !this.paused; return this.paused; }
}

export class ThumbPool {
  constructor() {
    this.r = new THREE.WebGLRenderer({ antialias: true, alpha: true }); setup(this.r);
    this.cam = new THREE.PerspectiveCamera(30, 1, .1, 1000); this.items = []; this.running = false; this.last = 0; this.size = new THREE.Vector2();
  }
  add(host, factory, { still = 3, hover } = {}) {
    const c = document.createElement('canvas'); host.prepend(c);
    const it = { host, c, ctx: c.getContext('2d'), factory, inst: null, t: still, still, vis: false, hover: false, w: 0, h: 0 };
    this.items.push(it);
    new ResizeObserver(() => { const r = host.getBoundingClientRect(); it.w = r.width; it.h = r.height; if (it.vis) this.draw(it); }).observe(host);
    new IntersectionObserver(es => { it.vis = es[0].isIntersecting; if (it.vis) this.draw(it); }, { rootMargin: '250px' }).observe(host);
    const hv = hover || host;
    hv.addEventListener('pointerenter', () => { it.hover = true; this.start(); });
    hv.addEventListener('pointerleave', () => { it.hover = false; });
  }
  draw(it) {
    if (it.w < 2 || it.h < 2) return;
    if (!it.inst) it.inst = it.factory();
    const dpr = Math.min(2, window.devicePixelRatio || 1), W = Math.round(it.w * dpr), H = Math.round(it.h * dpr);
    if (it.c.width !== W || it.c.height !== H) { it.c.width = W; it.c.height = H; }
    this.r.getSize(this.size); if (this.size.x !== it.w || this.size.y !== it.h) this.r.setSize(it.w, it.h, false);
    fit(this.cam, it.inst.view, it.w, it.h, it.inst.thumbZoom || .94, 0, 0, .98);
    it.inst.update(reduced ? it.still : it.t);
    this.r.render(it.inst.scene, this.cam);
    it.ctx.clearRect(0, 0, W, H); it.ctx.drawImage(this.r.domElement, 0, 0, W, H);
  }
  start() { if (!this.running && !reduced) { this.running = true; this.last = 0; requestAnimationFrame(n => this.loop(n)); } }
  loop(now) {
    const dt = this.last ? Math.min(.05, (now - this.last) / 1000) : 0; this.last = now; let any = false;
    for (const it of this.items) if (it.hover && it.vis) { it.t += dt; this.draw(it); any = true; }
    if (any) requestAnimationFrame(n => this.loop(n)); else this.running = false;
  }
}

/* tiny inline charts for glass labels */
export function spark(kind, color = '#141517') {
  const N = 48, pts = [];
  const f = {
    periodic: x => Math.max(0, Math.cos(x * Math.PI * 8)) * (1 - .3 * x),
    decay: x => Math.max(0, 1 - x * 5) + .14 * Math.abs(Math.sin(x * 37) * Math.sin(x * 11)),
    ecg: x => { const u = (x * 4) % 1; return .25 + (u > .3 && u < .34 ? (u - .3) * 18 : u >= .34 && u < .38 ? .72 - (u - .34) * 24 : u > .55 && u < .7 ? .12 * Math.sin((u - .55) / .15 * Math.PI) : 0); },
    multi: x => .9 * Math.exp(-Math.pow((x - .3) / .04, 2)) + .6 * Math.exp(-Math.pow((x - .55) / .05, 2)) + .5 * Math.exp(-Math.pow((x - .75) / .04, 2)) + .08 * Math.abs(Math.sin(x * 40)),
    single: x => Math.exp(-Math.pow((x - .55) / .035, 2)),
    chirp: x => { const u = (x * 2) % 1; return .1 + .8 * (u < .5 ? u * 2 : 2 - u * 2); },
    echo: x => { const u = ((x - .06) * 2 % 1 + 1) % 1; return .1 + .8 * (u < .5 ? u * 2 : 2 - u * 2); },
    track: x => .5 + .25 * Math.sin(x * 5) + .1 * Math.sin(x * 13)
  }[kind];
  for (let i = 0; i <= N; i++) { const x = i / N; pts.push(`${(x * 96).toFixed(1)},${(22 - f(x) * 18).toFixed(1)}`); }
  let extra = '';
  if (kind === 'chirp') { const e = []; for (let i = 0; i <= N; i++) { const x = i / N; e.push(`${(x * 96).toFixed(1)},${(22 - spark.f2(x) * 18).toFixed(1)}`); } extra = `<polyline points="${e.join(' ')}" fill="none" stroke="#9AA3AE" stroke-width="1.4" stroke-dasharray="3 2"/>`; }
  return `<svg class="spark" viewBox="0 0 96 24"><polyline points="${pts.join(' ')}" fill="none" stroke="${color}" stroke-width="1.6" stroke-linejoin="round"/>${extra}</svg>`;
}
spark.f2 = x => { const u = ((x - .07) * 2 % 1 + 1) % 1; return .1 + .8 * (u < .5 ? u * 2 : 2 - u * 2); };
