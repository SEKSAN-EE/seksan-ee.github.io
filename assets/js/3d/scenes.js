// One 3D scene per publication. Each factory returns { scene, view, update(t, ts), labels(t), still, steps, go(i) }.
// steps: the walkthrough, [{ t: title, d: text, view?: points to frame, still?: step time for reduced motion }].
// go(i) switches the scene to step i (-1 = the free-running loop used on the home page and in the cards).
import * as K from './kit.js';
import { spark } from './engine.js';
const { THREE, V, C, at } = K;

const TAU = Math.PI * 2;
const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ss = (a, b, x) => { const k = cl((x - a) / (b - a)); return k * k * (3 - 2 * k); };
const lerpAng = (a, b, k) => { const d = ((b - a + Math.PI) % TAU + TAU) % TAU - Math.PI; return a + d * k; };
const g1 = (x, w) => Math.exp(-(x * x) / (w * w));
const hn = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
function rng(seed) {
  let s = (seed >>> 0) || 1;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
const put = (o, x, z, ry = 0) => { o.position.x = x; o.position.z = z; o.rotation.y = ry; return o; };
const wpos = (o, x = 0, y = 0, z = 0) => { o.updateWorldMatrix(true, false); return V(x, y, z).applyMatrix4(o.matrixWorld); };
const face = (o, x, z) => Math.atan2(x - o.position.x, z - o.position.z);
const lab = (key, p, v, t, o = {}) => Object.assign({ key, p, v, t }, o);
// corners of an axis-aligned box: frames the camera on part of a scene during a walkthrough step
const bx = (x0, y0, z0, x1, y1, z1) => { const o = []; for (const x of [x0, x1]) for (const y of [y0, y1]) for (const z of [z0, z1]) o.push([x, y, z]); return o; };
const inPoly = (x, z, poly) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, zi] = poly[i], [xj, zj] = poly[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } return c; };

// outline used to frame the camera: slab corners, the tops of the back and left walls, plus any tall props
function roomPts(W, D, H = 2.4, extra = []) {
  const x = W / 2 + .2, z = D / 2 + .2;
  return [[-x, -.2, -z], [x, -.2, -z], [x, -.2, z], [-x, -.2, z], [-x, 0, z], [x, 0, z], [-W / 2, H, -D / 2], [W / 2, H, -D / 2], [-W / 2, H, D / 2]].concat(extra);
}
function groundPts(W, D, extra = []) {
  const x = W / 2 + .15, z = D / 2 + .15;
  return [[-x, -.5, -z], [x, -.5, -z], [x, -.5, z], [-x, -.5, z], [-x, 0, -z], [x, 0, -z], [x, 0, z], [-x, 0, z]].concat(extra);
}

function base(size = 5, sun = [4, 9, 6]) {
  const s = new THREE.Scene();
  s.add(new THREE.HemisphereLight('#ffffff', '#cdd5df', 1.9));
  const d = new THREE.DirectionalLight('#fffaf2', 2.5); d.position.set(...sun); d.castShadow = true;
  d.shadow.mapSize.set(1024, 1024);
  Object.assign(d.shadow.camera, { left: -size, right: size, top: size, bottom: -size, near: 1, far: 60 });
  d.shadow.bias = -.0005; d.shadow.normalBias = .03;
  s.add(d, d.target);
  const f = new THREE.DirectionalLight('#e8f0ff', .8); f.position.set(-sun[0], sun[1] * .7, -sun[2] * .2); s.add(f);
  return s;
}

/* ---------- floating 2-D panels (spectrograms, chirps) ---------- */
function panel(w, h, draw, res = 1024) {
  const cv = document.createElement('canvas'), LW = 512, LH = Math.round(LW * h / w), k = res / LW; cv.width = res; cv.height = Math.round(LH * k);
  const ctx = cv.getContext('2d'), tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const g = new THREE.Group();
  g.add(K.rbox(w + .14, h + .14, .06, C.white, .05));
  const f = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  f.position.z = .032; g.add(f);
  let last = -9;
  g.draw = t => { if (Math.abs(t - last) < 1 / 30) return; last = t; ctx.setTransform(k, 0, 0, k, 0, 0); draw(ctx, LW, LH, t); tex.needsUpdate = true; };
  return g;
}
const STOPS = [[16, 20, 48], [62, 44, 130], [196, 66, 126], [255, 150, 64], [255, 236, 120]];
function cmap(v) { v = cl(v) * 4; const i = Math.min(3, Math.floor(v)), f = v - i, a = STOPS[i], b = STOPS[i + 1]; return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]; }
const HW = 160, HH = 72;
let heatC = null, heatX = null, heatD = null;
function heat(ctx, x, y, w, h, fn) {
  if (!heatC) { heatC = document.createElement('canvas'); heatC.width = HW; heatC.height = HH; heatX = heatC.getContext('2d'); heatD = heatX.createImageData(HW, HH); }
  const d = heatD.data;
  for (let j = 0; j < HH; j++) for (let i = 0; i < HW; i++) { const c = cmap(fn(i / (HW - 1), j / (HH - 1))), k = (j * HW + i) * 4; d[k] = c[0]; d[k + 1] = c[1]; d[k + 2] = c[2]; d[k + 3] = 255; }
  heatX.putImageData(heatD, 0, 0); ctx.save(); ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.clip();
  ctx.imageSmoothingEnabled = true; ctx.drawImage(heatC, x, y, w, h); ctx.restore();
}
function ptxt(ctx, s, x, y, { size = 20, weight = 600, color = '#141517', align = 'left' } = {}) {
  ctx.font = `${weight} ${size}px Outfit, system-ui, sans-serif`; ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'alphabetic'; ctx.fillText(s, x, y);
}
function key(ctx, x, y, color, label, dashed) {
  ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = 4; ctx.lineCap = 'round'; if (dashed) ctx.setLineDash([6, 6]);
  ctx.beginPath(); ctx.moveTo(x, y - 6); ctx.lineTo(x + 26, y - 6); ctx.stroke(); ctx.restore();
  ptxt(ctx, label, x + 34, y, { size: 15, weight: 500, color: '#4A4F57' });
}

/* =====================================================================
   C3 · Fan vs curtain (indoor, 60 GHz)
   ===================================================================== */
function periodic() {
  const s = base(4.5), W = 4.8, D = 3.8;
  s.add(K.room(W, D));
  s.add(put(K.rug(2.0, 1.4, '#F1E4D6'), -.8, .55));
  s.add(at(K.windowPane(1.3, 1.15), -1.15, 1.5, -D / 2 + .02));
  const cur = at(K.curtain(1.5, 1.9, C.lav), -1.15, 1.27, -D / 2 + .2); s.add(cur);
  const f1 = put(K.fan('#4FA8EE'), .35, -.85, .35), f2 = put(K.fan('#2FC495'), 1.45, .35, -.65); f1.scale.setScalar(1.3); f2.scale.setScalar(1.3); s.add(f1, f2);
  s.add(put(K.sofa(), -W / 2 + .47, .55, Math.PI / 2), put(K.table(.9, .55, .4), -.85, .55));
  s.add(put(K.plant(), -W / 2 + .3, -D / 2 + .3), put(K.plant(.85), W / 2 - .32, -D / 2 + .32));
  s.add(put(K.zone(.95, .95, C.green, { opacity: .26 }), .35, -.85), put(K.zone(.95, .95, C.teal, { opacity: .26 }), 1.45, .35),
    put(K.zone(1.75, .75, C.orange, { opacity: .28 }), -1.15, -D / 2 + .45));
  const radar = put(K.mmw({ h: 1.25 }), W / 2 - .35, D / 2 - .35); radar.rotation.y = face(radar, -.4, -.5); s.add(radar);
  const bm = K.beam(4.6, .42, '#FFC83D', .1, .14); s.add(bm);
  const pts = K.cloud(150, .03); s.add(pts);
  const tmp = V(), aimAt = V(-.6, .8, -.7), GRAY = '#8E97A3';
  let si = -1;
  return {
    scene: s, still: 2.2,
    view: { target: [0, .8, -.15], dir: [1, 1.05, 1.32], dist: 10.5, pts: roomPts(4.8, 3.8) },
    steps: [
      { t: 'Things that move at home', d: 'Fans and curtains move all day. A radar picks up their motion too, which can look like a person and set off false alarms.' },
      { t: 'One cloud of points', d: 'Each frame, the 60 GHz radar returns a cloud of moving points. At this stage it does not know which point belongs to which object.' },
      { t: 'Group them with k-means', d: 'k-means splits the cloud into clusters, one for each moving object.', view: bx(-2.0, 0, -1.95, 2.1, 2.2, .75) },
      { t: 'Check the rhythm', d: 'The autocorrelation of each cluster shows how regular its motion is. A fan repeats itself, so its peak is high. A curtain sways irregularly, so its peak is low.', view: bx(-2.0, 0, -1.95, 1.0, 2.2, -.25) },
      { t: 'Fan or curtain', d: 'Clusters with a high peak are marked as periodic (fans) and the rest as non-periodic (curtains). This helps cut false alarms in a smart home.' }
    ],
    go(i) { si = i; pts.visible = bm.visible = i !== 0; },
    update(t) {
      f1.head.rotation.y = .5 * Math.sin(t * .8); f2.head.rotation.y = .5 * Math.sin(t * .8 + 2.2);
      f1.blades.rotation.z = -t * 13; f2.blades.rotation.z = -t * 15;
      cur.update(t, .17);
      bm.aim(wpos(radar.head, 0, 0, .05), aimAt); bm.tick(t);
      s.updateMatrixWorld();
      const mono = si === 1, R = rng(Math.floor(t * 8) * 131 + 7); let i = 0;
      for (const [f, col] of [[f1, C.green], [f2, C.teal]]) for (let k = 0; k < 30; k++) {
        const a = Math.floor(R() * 3) * TAU / 3 + (R() - .5) * .45, rho = .07 + R() * .2;
        tmp.set(-Math.sin(a) * rho, Math.cos(a) * rho, (R() - .5) * .04).applyMatrix4(f.blades.matrixWorld);
        pts.put(i++, tmp.x, tmp.y, tmp.z, .034, mono ? GRAY : col);
      }
      const cm = cur.children[0];
      for (let k = 0; k < 55; k++) {
        const x = (R() - .5) * 1.45, y = .95 - 1.9 * Math.sqrt(R()), d = cur.disp(x, y, t, .17);
        tmp.set(d[0], y, d[1] + .03).applyMatrix4(cm.matrixWorld); pts.put(i++, tmp.x, tmp.y, tmp.z, .034, mono ? GRAY : C.orange);
      }
      for (let k = 0; k < 8; k++) pts.put(i++, (R() - .5) * W * .8, .2 + R() * 1.8, -D / 2 + .15 + R() * .4, .02, '#9AA3AE');
      while (i < 150) pts.put(i++, 0, -99, 0, .001);
      pts.done();
    },
    labels: () => {
      const F1 = wpos(f1.head, 0, .42, 0), F2 = wpos(f2.head, 0, .42, 0), CU = wpos(cur, 0, 1.12, 0);
      const RL = lab('radar', wpos(radar.head, 0, -.15, 0), '60 GHz radar', si === 1 ? 'One cloud, no labels yet' : 'Point cloud, then k-means', { below: true });
      switch (si) {
        case 0: return [lab('f1', F1, 'Fan', 'Spinning blades', { dot: C.green }), lab('f2', F2, 'Fan', 'Head turns side to side', { dot: C.teal }), lab('cur', CU, 'Curtain', 'Moved by the airflow', { dot: C.orange })];
        case 1: return [RL];
        case 2: return [lab('f1', F1, 'Cluster 1', 'k-means', { dot: C.green }), lab('f2', F2, 'Cluster 2', 'k-means', { dot: C.teal }), lab('cur', CU, 'Cluster 3', 'k-means', { dot: C.orange })];
        case 3: return [lab('f1', F1, 'High ACF peak', 'Repeats every turn', { dot: C.green, extra: spark('periodic', C.green) }), lab('cur', CU, 'Low ACF peak', 'Irregular sway', { dot: C.orange, extra: spark('decay', C.orange) })];
        case 4: return [RL, lab('f1', F1, 'Fan', 'Periodic', { dot: C.green }), lab('f2', F2, 'Fan', 'Periodic', { dot: C.teal }), lab('cur', CU, 'Curtain', 'Non-periodic', { dot: C.orange })];
        default: return [RL,
          lab('f1', F1, 'Fan', 'Periodic: high ACF peak', { dot: C.green, extra: spark('periodic', C.green) }),
          lab('f2', F2, 'Fan', 'Periodic', { dot: C.teal }),
          lab('cur', CU, 'Curtain', 'Non-periodic: low ACF peak', { dot: C.orange, extra: spark('decay', C.orange) })];
      }
    }
  };
}

/* =====================================================================
   C4 · Restricted area surveillance (indoor, 60 GHz)
   ===================================================================== */
function zone() {
  const s = base(5), W = 5.2, D = 4.2;
  s.add(K.room(W, D));
  const Z = { x: 1.35, z: -1.1, w: 1.7, d: 1.3 };
  const zf = put(K.zone(Z.w, Z.d, C.red, { opacity: .28 }), Z.x, Z.z), zv = put(K.zone(Z.w, Z.d, C.red, { h: 2.0, opacity: .06 }), Z.x, Z.z);
  s.add(zf, zv);
  s.add(put(K.monitorDesk(), 1.05, -D / 2 + .38));
  s.add(at(K.rbox(.6, 1.9, .55, C.dark, .04), W / 2 - .4, .95, -D / 2 + .35));
  for (let k = 0; k < 6; k++) s.add(at(K.sph(.02, K.glow(k % 3 ? '#30D158' : '#FFB020')), W / 2 - .52 + (k % 2) * .12, .55 + k * .2, -D / 2 + .63));
  s.add(put(K.sofa('#5B8DEF'), -W / 2 + .47, .25, Math.PI / 2), put(K.plant(), -W / 2 + .3, -D / 2 + .3), put(K.plant(.8), -.6, -D / 2 + .3));
  s.add(put(K.rug(1.8, 1.2, '#E6EEF8'), -.35, .55));
  const path = [[-1.2, 1.45], [.3, 1.55], [1.65, .55], [1.55, -.85], [.35, -1.0], [-.8, -.75], [-1.35, .3]].map(([x, z]) => V(x, .03, z));
  const gp = K.glowPath(path, C.yellow, .028, true); s.add(gp);
  const man = K.person(); s.add(man.root);
  const radar = put(K.mmw({ h: 1.7 }), -W / 2 + .35, D / 2 - .35); radar.rotation.y = face(radar, Z.x, Z.z); s.add(radar);
  const bm = K.beam(5.2, .38, '#FFC83D', .09, .14); s.add(bm);
  const pts = K.cloud(60, .03); s.add(pts);
  const T = 16; let inside = false, P = V(), si = -1;
  const alarmOn = () => inside && (si < 0 || si >= 3);
  return {
    scene: s, still: 6.2,
    view: { target: [0, .7, -.1], dir: [1, 1.08, 1.3], dist: 11.2, pts: roomPts(5.2, 4.2) },
    steps: [
      { t: 'A restricted area', d: 'Part of the lab is marked as a restricted control area. The task is to know when someone walks into it, without a camera.' },
      { t: 'A 60 GHz radar watches', d: 'A TI IWR6843AOP radar at 60 to 64 GHz reports a point cloud with Doppler for everything that moves in the room.' },
      { t: 'Follow the person', d: 'The person walks one of four test paths, and the moving points are followed frame by frame.' },
      { t: 'Alarm inside the zone', d: 'When the tracked points cross into the control area, the system raises an alarm.', view: bx(-.1, 0, -2.15, 2.65, 2.4, .5) },
      { t: 'Where it goes wrong', d: 'The best accuracy over the four scenarios was 76.9%. Most errors came from extra points caused by multipath off static objects in the room.' }
    ],
    go(i) { si = i; gp.visible = i < 0 || i >= 2; bm.visible = pts.visible = i !== 0; },
    update(t) {
      const u = (t / T) % 1, p = gp.curve.getPointAt(u), q = gp.curve.getPointAt((u + .003) % 1); P = p;
      man.root.position.set(p.x, 0, p.z); man.root.rotation.y = Math.atan2(q.x - p.x, q.z - p.z); man.pose(K.walkPose(t * 7.2));
      inside = Math.abs(p.x - Z.x) < Z.w / 2 && Math.abs(p.z - Z.z) < Z.d / 2;
      const al = alarmOn();
      zf.mat.opacity = al ? .45 + .2 * Math.sin(t * 12) : .26; zv.mat.opacity = al ? .16 : .05;
      bm.aim(wpos(radar.head, 0, 0, .05), V(p.x, 1.0, p.z)); bm.tick(t);
      const R = rng(Math.floor(t * 10) * 17 + 3); let i = 0;
      for (let k = 0; k < 40; k++) { const a = R() * TAU, r = .1 + .12 * R(); pts.put(i++, p.x + Math.cos(a) * r, .1 + R() * 1.6, p.z + Math.sin(a) * r, .028, al ? C.red : C.blue); }
      const mp = si === 4;
      for (let k = 0; k < (mp ? 18 : 6); k++) pts.put(i++, mp ? .5 + R() * 2.0 : Z.x + (R() - .5) * 1.6, .3 + R() * 1.3, -1.75 + R() * .4, mp ? .032 : .022, mp ? '#6B7684' : '#9AA3AE');
      while (i < 60) pts.put(i++, 0, -99, 0, .001);
      pts.done();
    },
    labels: () => {
      const al = alarmOn(), ZP = V(Z.x, 2.2, Z.z), MP = V(P.x, 2.05, P.z);
      const RL = lab('radar', wpos(radar.head, 0, -.15, 0), 'TI mmWave radar', '60 to 64 GHz point cloud', { below: true });
      const ZL = () => lab('zone', ZP, al ? 'Alarm' : 'Restricted zone', al ? 'Person inside the zone' : 'Clear', { dot: al ? C.red : C.green });
      const ML = tt => lab('man', MP, 'Person', tt, { dot: C.blue, hide: al });
      switch (si) {
        case 0: return [lab('zone', ZP, 'Restricted zone', 'Control area', { dot: C.red })];
        case 1: return [RL, lab('man', MP, 'Moving points', 'Point cloud with Doppler', { dot: C.blue })];
        case 2: return [ML('Tracked frame by frame')];
        case 3: return [ZL(), ML('Tracked frame by frame')];
        case 4: return [lab('mp', V(2.0, 1.15, -1.55), 'Multipath points', 'Echoes off static objects', { dot: '#6B7684', below: true }), ZL()];
        default: return [RL, ZL(), ML('Tracked from the point cloud')];
      }
    }
  };
}

/* =====================================================================
   J4 · Activity recognition: walking, sitting, falling, lying (60 GHz, Raspberry Pi)
   ===================================================================== */
function har() {
  const s = base(4.6), W = 5, D = 4;
  s.add(K.room(W, D));
  s.add(put(K.rug(2.2, 1.6, '#EDE6F7'), .3, .45));
  s.add(put(K.chair(), .8, -1.25), put(K.tvUnit(), 1.65, -D / 2 + .25));
  s.add(put(K.plant(), -W / 2 + .3, -D / 2 + .3), put(K.plant(.8), W / 2 - .3, D / 2 - .5));
  s.add(put(K.zone(.95, .95, C.purple, { opacity: .2 }), .8, -1.15));
  const radar = put(K.mmw({ h: 1.55, mount: 'wall' }), -W / 2 + .1, -.3, Math.PI / 2); s.add(radar);
  s.add(at(K.rbox(.36, .03, .26, C.wood, .01), -W / 2 + .18, 1.0, -.3));
  const pi = put(K.raspberry(), -W / 2 + .16, -.3, Math.PI / 2); pi.position.y = 1.03; s.add(pi);
  const bm = K.beam(5, .3, '#FFC83D', .1, .16); s.add(bm);
  // range rings around the radar, clipped to the room (shown in the "range profile" step)
  const RC = V(-W / 2 + .1, 0, -.3), clip = [new THREE.Plane(V(1, 0, 0), W / 2), new THREE.Plane(V(-1, 0, 0), W / 2), new THREE.Plane(V(0, 0, 1), D / 2), new THREE.Plane(V(0, 0, -1), D / 2)];
  const ring = (r, col, op, y) => { const m = K.rangeRing(r, col, op); m.material.clippingPlanes = clip; m.position.set(RC.x, y, RC.z); m.visible = false; s.add(m); return m; };
  const rings = [1, 2, 3, 4].map(r => ring(r, '#B9A27A', .3, .02)), rr = ring(1, '#FF8A2A', .9, .025);
  const pts = [[-.8, .6], [-.1, .05], [.8, -.45], [1.6, .35], [1.0, 1.35], [-.3, 1.35]].map(([x, z]) => V(x, .03, z));
  const gp = K.glowPath(pts, C.yellow, .025, true); s.add(gp);
  const curve = gp.curve;
  let uB = 0, best = 1e9;
  for (let i = 0; i <= 400; i++) { const d = curve.getPointAt(i / 400).distanceTo(pts[2]); if (d < best) { best = d; uB = i / 400; } }
  const hd = u => { const a = curve.getPointAt(((u % 1) + 1) % 1), b = curve.getPointAt((((u + .003) % 1) + 1) % 1); return Math.atan2(b.x - a.x, b.z - a.z); };
  const F = curve.getPointAt(0), hF = hd(0), B = curve.getPointAt(uB), hB = hd(uB), SEAT = V(.8, 0, -1.1);
  const fz = put(K.zone(1.2, 2.1, C.red, { opacity: 0 }), F.x + Math.sin(hF) * .85, F.z + Math.cos(hF) * .85, hF); s.add(fz);
  const man = K.person(); s.add(man.root);
  const ACT = { walk: ['Walking', C.blue], sit: ['Sitting', C.purple], fall: ['Falling', C.red], lie: ['Lying down', C.orange], up: ['Getting up', '#9AA3AE'] };
  const T = 18.5; let act = ACT.walk, alert = 0, si = -1, foot = V();
  function at3(u) {
    const p = V(), st = K.POSE.stand; let ry = 0, pose = st, a = ACT.walk;
    if (u < 3.5) { const q = curve.getPointAt(u / 3.5 * uB); p.set(q.x, 0, q.z); ry = hd(u / 3.5 * uB); pose = K.walkPose(u * 7.5); }
    else if (u < 4.5) { const k = ss(3.5, 4.5, u); p.lerpVectors(V(B.x, 0, B.z), SEAT, k); ry = lerpAng(hB, 0, k); pose = K.lerpPose(K.walkPose(u * 7.5), st, k); a = ACT.sit; }
    else if (u < 5.5) { p.copy(SEAT); pose = K.lerpPose(st, K.POSE.sit, ss(4.5, 5.5, u)); a = ACT.sit; }
    else if (u < 8.5) { p.copy(SEAT); pose = K.POSE.sit; a = ACT.sit; }
    else if (u < 9.5) { const k = ss(8.5, 9.5, u); p.lerpVectors(SEAT, V(B.x, 0, B.z), k); ry = lerpAng(0, hB, k); pose = K.lerpPose(K.POSE.sit, st, k); a = ACT.up; }
    else if (u < 13) { const w = uB + (1 - uB) * (u - 9.5) / 3.5, q = curve.getPointAt(Math.min(.9999, w)); p.set(q.x, 0, q.z); ry = hd(w); pose = K.walkPose(u * 7.5); }
    else if (u < 13.6) { p.set(F.x, 0, F.z); ry = hF; pose = K.lerpPose(st, K.POSE.fall, ss(13, 13.6, u)); a = ACT.fall; }
    else if (u < 14.3) { p.set(F.x, 0, F.z); ry = hF; pose = K.lerpPose(K.POSE.fall, K.POSE.lieDown, ss(13.6, 14.3, u)); a = ACT.fall; }
    else if (u < 17) { p.set(F.x, 0, F.z); ry = hF; pose = K.POSE.lieDown; a = ACT.lie; }
    else { p.set(F.x, 0, F.z); ry = hF; pose = K.lerpPose(K.POSE.lieDown, st, ss(17, 18.4, u)); a = ACT.up; }
    return { p, ry, pose, a };
  }
  // walking only, round the whole loop
  const walkOnly = t => { const w = (t / 13) % 1, q = curve.getPointAt(w); return { p: V(q.x, 0, q.z), ry: hd(w), pose: K.walkPose(t * 7.5), a: ACT.walk }; };
  const fp = fz.position;
  return {
    scene: s, still: 6.5,
    view: { target: [.1, .75, -.1], dir: [1, 1.0, 1.35], dist: 10.6, pts: roomPts(5, 4) },
    steps: [
      { t: 'Sensing on the device', d: 'A 60 GHz radar and a Raspberry Pi 5 sit on the wall. Raw radar data is too big for a typical IoT uplink, so recognition has to run right here.' },
      { t: 'Range profiles and poles', d: 'Each frame becomes a range profile. Instead of building Doppler-time images, the matrix pencil method extracts the poles of the slow-time signal, which needs a quarter of the data of a CNN.' },
      { t: 'Keep the zero-Doppler part', d: 'Someone sitting still gives almost no Doppler. Keeping the zero-Doppler component lets the model tell held postures apart, such as sitting and lying.', view: bx(-.4, 0, -2.0, 1.9, 2.0, .2), still: 3 },
      { t: 'Recognising a fall', d: 'When the model recognises a fall, the device can raise an alert straight away. The whole pipeline runs on the Raspberry Pi 5 within the real-time budget.', view: bx(fp.x - 1.5, 0, fp.z - 1.5, fp.x + 1.5, 1.9, fp.z + 1.5), still: 5.5 },
      { t: 'Results', d: '95.00% accuracy on 500 recordings, against 82.08% for a CNN baseline. With only 8 chirps per frame it still reaches 92.34%.' }
    ],
    go(i) { si = i; rings.forEach(m => { m.visible = i === 1; }); rr.visible = i === 1; },
    update(t, ts = 0) {
      const u = si === 2 ? 3.5 + ts % 6 : si === 3 ? (9.5 + ts % 12.5) % T : t % T;
      const st = si === 0 || si === 1 ? walkOnly(t) : at3(u);
      man.root.position.copy(st.p); man.root.rotation.y = st.ry; man.pose(st.pose); act = st.a; foot.copy(st.p);
      man.breathe(.5 + .5 * Math.sin(t * 1.6));
      alert = si >= 0 && si < 3 ? 0 : ss(13.8, 14.4, u) * (1 - ss(17, 17.6, u));
      fz.mat.opacity = alert * (.3 + .12 * Math.sin(t * 9)); fz.edge.opacity = alert;
      bm.aim(wpos(radar.head, 0, 0, .05), wpos(man.torso)); bm.tick(t);
      if (si === 1) { const d = Math.max(.1, Math.hypot(st.p.x - RC.x, st.p.z - RC.z)); rr.scale.set(d, d, 1); }
    },
    labels: () => {
      const tp = wpos(man.torso); tp.y = Math.max(tp.y + .8, 1.1);
      const RL = lab('radar', wpos(radar.head, 0, .16, 0), '60 GHz radar + Raspberry Pi 5', si === 0 ? 'Recognition runs on the device' : 'Pole-domain features, classified on the device');
      const AL = tt => lab('act', tp, act[0], tt, { dot: act[1] });
      const FL = lab('fall', V(fp.x, .5, fp.z), 'Fall alert', 'Raised on the device', { dot: C.red, hide: alert < .5 });
      switch (si) {
        case 0: return [RL];
        case 1: return [AL('Moving: poles off zero Doppler'), lab('rng', V(foot.x, .05, foot.z), 'Range profile', 'Distance to the person', { dot: '#FF8A2A', below: true })];
        case 2: return [AL(act === ACT.sit ? 'Zero-Doppler part kept' : 'Recognised activity')];
        case 3: return [AL('Recognised activity'), FL];
        default: return [RL, AL('Recognised activity'), FL];
      }
    }
  };
}

/* =====================================================================
   C1 · Heart rate from 60 GHz radar, Viterbi tracking
   ===================================================================== */
const HR = tau => 1.25 + .12 * Math.sin(tau * .21) + .05 * Math.sin(tau * .7 + 1);
const H2 = tau => 1.02 + .07 * Math.sin(tau * .17 + 2);
const AH = tau => .55 + .45 * Math.sin(tau * .5);
function drawHeart(ctx, W, H, t, full = true) {
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H);
  ptxt(ctx, 'FFT spectrogram, heart-rate band', 18, 32, { size: 20 });
  const x0 = 18, y0 = 46, w = W - 36, h = H - 86, f0 = .7, f1 = 2.2, span = 12;
  heat(ctx, x0, y0, w, h, (u, v) => {
    const tau = t - span + span * u, f = f1 - (f1 - f0) * v;
    return .8 * g1(f - HR(tau), .05) + AH(tau) * g1(f - H2(tau), .055) + .18 * hn(Math.floor(tau * 6), Math.floor(v * 40));
  });
  const yOf = f => y0 + (f1 - f) / (f1 - f0) * h;
  ctx.save(); ctx.lineJoin = 'round';
  if (full) for (const [col, lw] of [['#ffffff', 7], ['#FF4D6D', 3.5]]) {
    ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath();
    for (let i = 0; i <= 90; i++) { const u = i / 90, tau = t - span + span * u, x = x0 + u * w, y = yOf(HR(tau)); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
    ctx.stroke();
  }
  ctx.fillStyle = '#C9CED6';
  for (let i = 0; i <= 24; i++) { const tau = Math.floor(t * 2) / 2 - span + i / 2, u = (tau - (t - span)) / span; if (u < 0 || u > 1) continue; const f = AH(tau) > .8 ? H2(tau) : HR(tau); ctx.beginPath(); ctx.arc(x0 + u * w, yOf(f), 4.5, 0, TAU); ctx.fill(); }
  ctx.restore();
  let lx = x0;
  if (full) { key(ctx, x0, H - 12, '#FF4D6D', 'Viterbi path'); lx = x0 + 184; }
  ctx.fillStyle = '#9AA3AE'; ctx.beginPath(); ctx.arc(lx + 6, H - 18, 5, 0, TAU); ctx.fill();
  ptxt(ctx, 'Plain FFT peak', lx + 18, H - 12, { size: 15, weight: 500, color: '#4A4F57' });
}
function heart() {
  const s = base(4.5), W = 4.6, D = 4;
  s.add(K.room(W, D));
  s.add(put(K.bed(), -.55, -.9), put(K.nightstand(), -1.45, -1.7), put(K.nightstand('#FFB7C8'), .35, -1.72));
  s.add(put(K.plant(), W / 2 - .3, -D / 2 + .3), put(K.rug(1.7, 1.0, '#F6E3E3'), -.55, .8), put(K.plant(.75), -W / 2 + .3, .9));
  const man = K.person(); man.pose(K.POSE.lieUp); man.root.position.set(-.55, .45, .05); s.add(man.root);
  const radar = put(K.mmw({ h: 1.6 }), .62, -.55); s.add(radar);
  const bm = K.beam(1.6, .3, '#FF7A8A', .14); s.add(bm);
  // thin beams standing for MIMO channels (the "pick the best channel" step)
  const ch = [0, 1, 2, 3].map(() => { const b = K.beam(1.6, .035, '#FF5C7A', .1, 0); b.children[0].children.forEach(h => { h.visible = false; }); b.visible = false; s.add(b); return b; });
  const hrt = K.heart(C.red); s.add(hrt);
  let chest = V(), si = -1;
  const pan = panel(2.3, 1.25, (c, w, h, t) => drawHeart(c, w, h, t, si !== 1 && si !== 2)); pan.position.set(1.3, 1.6, -1.3); pan.rotation.y = .61; s.add(pan);
  return {
    scene: s, still: 3.1,
    view: { target: [.1, .8, -.5], dir: [.95, 1.05, 1.35], dist: 9.6, pts: roomPts(4.6, 4, 2.4, [[2.2, 2.25, -.7]]) },
    steps: [
      { t: 'No contact, no wearable', d: 'A 60 GHz MIMO radar beside the bed watches the chest of a person lying down.', view: bx(-1.7, 0, -2.0, 1.0, 1.9, .7) },
      { t: 'Breathing gets in the way', d: 'The chest moves with breathing and, far more weakly, with each heartbeat. A breathing harmonic can land inside the heart-rate band and look like a heart peak.' },
      { t: 'Pick the best channel', d: 'In every window, H-CATS picks the MIMO channel with the cleanest signal.', view: bx(-1.3, .3, -1.5, 1.0, 1.9, .5) },
      { t: 'Follow the smoothest path', d: 'Heart rate is tracked as the lowest-cost path through the FFT spectrogram, with a continuity constraint. No signal decomposition is needed.', view: bx(.15, .9, -2.0, 2.45, 2.35, -.5), dir: [.62, .5, .86] },
      { t: 'Results', d: 'On 206 records from 110 subjects the error drops from 11.46 to 10.15 BPM, and it never gets worse under motion. A causal version needs only 10 s of latency.' }
    ],
    go(i) { si = i; hrt.visible = pan.visible = i !== 0; bm.visible = i !== 2; ch.forEach(b => { b.visible = i === 2; }); },
    update(t, ts = 0) {
      man.breathe(.5 + .5 * Math.sin(t * TAU * .25));
      chest = wpos(man.torso, 0, 0, 0);
      radar.head.lookAt(chest);
      bm.aim(wpos(radar.head, 0, 0, .05), chest); bm.tick(t, .9);
      if (si === 2) {
        const on = Math.floor(ts / 2.2) % ch.length;
        ch.forEach((b, k) => { b.aim(wpos(radar.head, (k - 1.5) * .045, .03, .05), V(chest.x + (k - 1.5) * .16, chest.y, chest.z)); b.children[0].material.opacity = k === on ? .6 : .07; });
      }
      const ph = (t * 1.2) % 1, beat = Math.exp(-Math.pow((ph - .08) / .05, 2)) + .5 * Math.exp(-Math.pow((ph - .28) / .05, 2));
      hrt.position.set(chest.x, chest.y + .62 + .03 * Math.sin(t * 1.3), chest.z); hrt.scale.setScalar(.2 * (1 + .22 * beat)); hrt.rotation.y = .5 + .2 * Math.sin(t * .7);
      pan.draw(t);
    },
    labels: () => {
      const RP = wpos(radar.head, 0, -.12, 0), HP = V(chest.x, chest.y + .95, chest.z), BP = V(chest.x - .75, chest.y + .1, chest.z + .2);
      switch (si) {
        case 0: return [lab('radar', RP, '60 GHz MIMO radar', 'Looking at the chest', { below: true })];
        case 1: return [lab('breath', BP, 'Breathing', 'Strong, slow chest motion', { dot: C.blue }), lab('heart', HP, 'Heartbeat', 'Much weaker', { dot: C.red })];
        case 2: return [lab('radar', RP, 'Best channel', 'Chosen again every window', { below: true })];
        case 3: return [];
        default: return [
          lab('radar', RP, '60 GHz MIMO radar', 'Best channel picked each window', { below: true }),
          lab('heart', HP, 'Heart rate', 'Lowest-cost path, no decomposition', { dot: C.red, extra: spark('ecg', C.red) }),
          lab('breath', BP, 'Breathing', 'Its harmonic can fake a heart peak', { dot: C.blue })];
      }
    }
  };
}

/* =====================================================================
   C2 · Reflective FR-4 metasurface, anomalous reflection around a wall
   ===================================================================== */
function ris() {
  const s = base(5.5), W = 6.4, D = 5;
  s.add(K.room(W, D, { wallH: 2.6 }));
  const MS = V(-.6, 1.2, -D / 2 + .06);
  const ms = K.metasurface(1.3, 14); ms.position.copy(MS); s.add(ms);
  s.add(K.wallSeg(.3, -1.0, .3, D / 2, 2.0, '#EEF1F5'));
  const radar = put(K.xradar(), -2.2, 1.4); radar.rotation.y = face(radar, MS.x, MS.z); s.add(radar);
  const man = K.person(); put(man.root, 2.1, .9); man.root.rotation.y = face(man.root, MS.x, MS.z); s.add(man.root);
  s.add(put(K.sofa('#E9A23B'), 2.2, -1.95), put(K.plant(), -W / 2 + .35, -D / 2 + .35), put(K.plant(.85), 1.0, -D / 2 + .32));
  s.add(put(K.table(1.0, .6, .74, C.white), -2.45, -1.3), put(K.rug(1.6, 1.3, '#DCEFE7'), 2.0, .9));
  const lap = put(K.laptop(), -2.45, -1.3, .4); lap.position.y = .77; s.add(lap);
  s.updateMatrixWorld();
  const src = wpos(radar.head, 0, .6, .1), tgt = V(2.1, 1.25, .9);
  const din = V().subVectors(MS, src), spec = V(din.x, din.y, -din.z).normalize();
  const k = (.24 - MS.x) / spec.x, hit = V().copy(MS).addScaledVector(spec, k);
  const inc = K.beam(src.distanceTo(MS), .1, C.orange, .36); inc.aim(src, MS);
  const ano = K.beam(MS.distanceTo(tgt), .09, C.green, .42); ano.aim(MS, tgt);
  const spc = K.beam(MS.distanceTo(hit), .08, '#9AA3AE', .2); spc.aim(MS, hit);
  s.add(inc, ano, spc);
  const losK = (.24 - src.x) / (tgt.x - src.x), los = V().lerpVectors(src, tgt, losK);
  const losL = K.stick(.012, K.glow(C.red, .55)); losL.set(src, los); s.add(losL);
  const xm = K.xMark(.32, C.red); xm.position.set(.3, 2.35, los.z); xm.rotation.y = .3; s.add(xm);
  const hitDot = K.sph(.06, K.glow('#9AA3AE')); hitDot.position.copy(hit); s.add(hitDot);
  let si = -1;
  return {
    scene: s, still: 1.4,
    view: { target: [0, .9, -.3], dir: [.38, 1.05, 1.45], dist: 12.2, pts: roomPts(6.4, 5, 2.6) },
    steps: [
      { t: 'A target behind a wall', d: 'A person stands behind a partition. The straight line from the radar is blocked, so the radar cannot see them.' },
      { t: 'A plain wall acts like a mirror', d: 'A wave that hits an ordinary wall leaves at the mirror angle, so it misses the person.', view: bx(-3.3, 0, -2.6, .7, 2.5, 2.3) },
      { t: 'The metasurface steers it', d: 'Copper unit cells on an FR-4 board shift the phase of the reflection step by step, so the wave leaves at a chosen angle instead of the mirror angle.', view: bx(-2.3, 0, -2.6, 2.6, 2.4, 1.4) },
      { t: 'Around the corner', d: 'The steered beam reaches the person behind the partition. Ordinary FR-4 board keeps the cost low, a step toward reconfigurable surfaces that extend radar into areas without line of sight.' }
    ],
    go(i) {
      si = i; ms.visible = i !== 1; inc.visible = spc.visible = hitDot.visible = i !== 0; ano.visible = i < 0 || i >= 2;
      losL.visible = xm.visible = i !== 1 && i !== 2; spc.children[0].material.opacity = i === 1 ? .34 : .2;
    },
    update(t) {
      inc.tick(t, .7); ano.tick(t + .5, .7); spc.tick(t + .5, .7);
      man.pose(Object.assign({}, K.POSE.stand, { sp: .03 * Math.sin(t * .9) })); man.breathe(.5 + .5 * Math.sin(t * 1.5));
      xm.scale.setScalar(1 + .1 * Math.sin(t * 4));
    },
    labels: () => {
      const RL = lab('radar', V(src.x, src.y + .7, src.z), 'X-band radar', '10 GHz, horn antennas');
      const MP = V(MS.x, MS.y + .95, MS.z + .1), ML = lab('ms', MP, 'FR-4 metasurface', 'Phase-gradient unit cells', { dot: C.copper });
      const SL = tt => lab('spec', V(hit.x, hit.y - .1, hit.z), 'Mirror reflection', tt, { dot: '#9AA3AE', below: true });
      const TL = (tt, col) => lab('tgt', V(tgt.x, 2.15, tgt.z), 'Hidden target', tt, { dot: col });
      switch (si) {
        case 0: return [RL, TL('No line of sight', C.red)];
        case 1: return [RL, lab('ms', MP, 'Plain wall', 'Reflects like a mirror', { dot: '#9AA3AE' }), SL('Misses the target')];
        case 2: return [ML, TL('Reached by the steered beam', C.green)];
        default: return [RL, ML, SL('A plain wall sends it here'), TL('Reached by the steered beam', C.green)];
      }
    }
  };
}

/* =====================================================================
   City scenes: X-band scanning radar among buildings (J1, J2, J3)
   ===================================================================== */
const HUE = { lav: '#8F7CF0', sky: '#4FA8EE', peach: '#FF9A5C', mint: '#2FC495', lime: '#9ACD4A' };
const CITY_GRAY = '#A7B0BC';
function cityBase({ hulls = true, ghostWall = false } = {}) {
  const s = base(9, [6, 13, 7]), W = 14, D = 10.5, RX = -5, RZ = 3.4;
  s.add(K.ground(W, D));
  s.add(K.road(W, 1.3, 0, 0, .6), K.road(D, 1.2, Math.PI / 2, 3.1, 0));
  for (let i = 0; i < 6; i++) s.add(at(K.rbox(.5, .035, .12, C.white, .01), -5.5 + i * 2.2, .02, .6));
  const B = [
    { x: 1.0, z: -2.6, w: 3.6, d: 2.2, h: 3.4, col: HUE.lav },
    { x: 5.0, z: -2.4, w: 2.2, d: 2.4, h: 2.4, col: HUE.sky },
    { x: -2.6, z: -3.0, w: 2.4, d: 1.8, h: 4.4, col: HUE.peach },
    { x: 5.0, z: 3.0, w: 1.8, d: 1.6, h: 1.6, col: HUE.mint }
  ];
  B.forEach((b, i) => {
    b.mesh = put(K.building(b.w, b.d, b.h), b.x, b.z);
    if (ghostWall && i === 0) b.mesh.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = .2; o.material.depthWrite = false; o.castShadow = false; } });
    s.add(b.mesh);
  });
  const TR = [[-4.6, -1.5, 1.1], [-3.8, -.9, .9], [-4.5, -.5, .8]];
  TR.forEach(([x, z, k]) => s.add(at(K.tree(k * 1.2), x, 0, z)));
  [[-6.3, -4.6, 1], [6.4, -4.5, 1.1], [6.3, .2, .9]].forEach(([x, z, k]) => s.add(at(K.tree(k), x, 0, z)));
  const radar = put(K.xradar(), RX, RZ); s.add(radar);
  for (const r of [3, 6, 9]) {
    const g = new THREE.RingGeometry(r - .025, r + .025, 96, 1, -.1, 1.3); g.rotateX(-Math.PI / 2);
    s.add(at(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#7D8A9A', transparent: true, opacity: .45, depthWrite: false })), RX, .02, RZ));
  }
  const wedge = K.wedge(9.5, .2, '#FFD23F', .5); wedge.position.set(RX, .03, RZ); s.add(wedge);
  wedge.material.clippingPlanes = [new THREE.Plane(V(1, 0, 0), W / 2), new THREE.Plane(V(-1, 0, 0), W / 2), new THREE.Plane(V(0, 0, 1), D / 2), new THREE.Plane(V(0, 0, -1), D / 2)];
  // scattering points: building faces seen by the radar, plus the tree canopies
  const P = [], groups = [];
  const R = rng(42);
  B.forEach((b, bi) => {
    const faces = [[0, 1], [0, -1], [1, 0], [-1, 0]].filter(([nx, nz]) => nx * (RX - (b.x + nx * b.w / 2)) + nz * (RZ - (b.z + nz * b.d / 2)) > 0);
    const xz = [];
    for (let k = 0; k < 30; k++) {
      const [nx, nz] = faces[k % faces.length], u = R() - .5;
      const x = nz ? b.x + u * b.w : b.x + nx * (b.w / 2 + .05), z = nx ? b.z + u * b.d : b.z + nz * (b.d / 2 + .05);
      const y = .2 + R() * b.h * .95;
      P.push({ x, y, z, col: b.col, g: bi }); xz.push([x, z]);
    }
    groups.push({ col: b.col, pts: xz, h: b.h, c: [b.x, b.z], foot: [[b.x - b.w / 2, b.z - b.d / 2], [b.x + b.w / 2, b.z - b.d / 2], [b.x + b.w / 2, b.z + b.d / 2], [b.x - b.w / 2, b.z + b.d / 2]] });
  });
  const txz = [];
  TR.forEach(([x, z, k]) => { for (let i = 0; i < 9; i++) { const a = R() * TAU, r = R() * .45 * k; const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; P.push({ x: px, y: .7 + R() * .8 * k, z: pz, col: HUE.lime, g: 4 }); txz.push([px, pz]); } });
  groups.push({ col: HUE.lime, pts: txz, h: 1.4, foot: TR.map(([x, z, k]) => [x, z]) });
  P.forEach(p => { p.az = Math.atan2(p.x - RX, p.z - RZ); p.c = new THREE.Color(p.col); });
  const hullMeshes = [], polys = [];
  groups.forEach(g => {
    const raw = K.hull2(g.pts.concat(g.foot));
    let cx = 0, cz = 0; raw.forEach(([x, z]) => { cx += x; cz += z; }); cx /= raw.length; cz /= raw.length;
    const poly = raw.map(([x, z]) => [cx + (x - cx) * 1.18 + Math.sign(x - cx) * .15, cz + (z - cz) * 1.18 + Math.sign(z - cz) * .15]);
    polys.push(poly);
    if (hulls) { const m = K.hullPrism(poly, .28, g.col, .22); s.add(m); hullMeshes.push({ m, g, poly, c: [cx, cz] }); }
  });
  const cloud = K.cloud(P.length + 60, .07); s.add(cloud);
  const w0 = -.8, om = TAU / 6, white = new THREE.Color('#ffffff'), gray = new THREE.Color(CITY_GRAY), tc = new THREE.Color();
  const age = (t, az) => { const ry = w0 + om * t; return ((((ry - az) % TAU) + TAU) % TAU) / om; };
  return {
    s, B, radar, RX, RZ, polys, hullMeshes, cloud, P, age, mono: false,
    showHulls(v) { hullMeshes.forEach(h => { h.m.visible = v; }); },
    sweep(t) {
      const ry = w0 + om * t; radar.head.rotation.y = ry; wedge.rotation.y = ry - Math.PI / 2;
      hullMeshes.forEach((h, i) => { h.m.mat.opacity = .18 + .06 * Math.sin(t * 1.4 + i); });
      let i = 0;
      for (const p of P) {
        const a = age(t, p.az), k = Math.exp(-a * 1.1);
        tc.copy(this.mono ? gray : p.c).lerp(white, .35 * k);
        cloud.put(i++, p.x, p.y, p.z, .075 + .06 * k, this.mono ? tc : (p.override || tc));
      }
      return i;
    },
    hide(i) { while (i < P.length + 60) cloud.put(i++, 0, -99, 0, .001); cloud.done(); }
  };
}
const droneLoop = () => new THREE.CatmullRomCurve3([[-1.2, 2.0, 2.4], [.8, 2.4, 3.4], [2.2, 2.2, 2.0], [1.0, 2.0, .9], [-.6, 2.2, 1.2]].map(p => V(...p)), true, 'catmullrom', .5);
const CITY_BLD = bx(-5.3, 0, -4.4, 6.4, 4.6, -.3);
const CITY_VIEW = { target: [.3, 1.1, -.2], dir: [.85, 1.08, 1.25], dist: 19.5, pts: groundPts(14, 10.5, [[-3.8, 4.7, -3.9], [-1.4, 4.7, -2.1], [2.8, 3.7, -3.7], [6.1, 2.7, -3.6], [-5, 1.7, 3.4]]) };

function boundary() {
  const c = cityBase(), s = c.s, dr = K.drone(); dr.scale.setScalar(1.6); s.add(dr);
  const curve = droneLoop(); let dp = V(), si = -1;
  return {
    scene: s, still: 3.1, view: CITY_VIEW,
    steps: [
      { t: 'A radar that turns', d: 'An X-band FMCW radar on a rotating platform scans the city in azimuth. Buildings and trees send back strong, static echoes.' },
      { t: 'A slow drone in the clutter', d: 'A UAV that flies slowly has almost no Doppler shift, so Doppler filtering can lose it among the static echoes.' },
      { t: 'Cluster the static points', d: 'Adaptive DBSCAN groups the scattering points of each azimuth-range map into clusters, one per building or group of trees.', view: CITY_BLD },
      { t: 'Draw the boundary', d: 'A convex hull around each cluster, expanded by a factor β, becomes the environmental boundary.', view: CITY_BLD },
      { t: 'Outside means suspect', d: 'Points outside every boundary are flagged as a possible UAV. This cuts false detections from static clutter, without any Doppler.' }
    ],
    go(i) { si = i; c.mono = i === 0 || i === 1; c.showHulls(i < 0 || i >= 3); dr.visible = i !== 0; },
    update(t) {
      const u = (t / 16) % 1; dp = curve.getPointAt(u); const q = curve.getPointAt((u + .004) % 1);
      dr.position.copy(dp); dr.rotation.y = Math.atan2(q.x - dp.x, q.z - dp.z); dr.spin(t);
      let i = c.sweep(t);
      if (dr.visible) {
        const a = c.age(t, Math.atan2(dp.x - c.RX, dp.z - c.RZ)), k = Math.exp(-a * 1.1), R = rng(Math.floor(t / 6) + 5), col = si >= 1 && si <= 3 ? CITY_GRAY : C.red;
        for (let j = 0; j < 6; j++) c.cloud.put(i++, dp.x + (R() - .5) * .4, dp.y + (R() - .5) * .3, dp.z + (R() - .5) * .4, .07 + .05 * k, col);
      }
      c.hide(i);
    },
    labels: () => {
      const h = c.hullMeshes[0], HP = V(h.c[0], c.B[0].h + .9, h.c[1]), TP = V(-4.3, 2.4, -1.0), UP = V(dp.x, dp.y + .55, dp.z);
      const RL = lab('radar', wpos(c.radar.head, 0, 1.0, 0), 'X-band FMCW radar', 'Rotating azimuth scan');
      switch (si) {
        case 0: return [RL];
        case 1: return [RL, lab('uav', UP, 'Slow UAV', 'Near-zero Doppler', { dot: '#8E97A3' })];
        case 2: return [lab('hull', HP, 'Building cluster', 'Adaptive DBSCAN', { dot: HUE.lav }), lab('trees', TP, 'Tree cluster', 'Adaptive DBSCAN', { dot: HUE.lime })];
        case 3: return [lab('hull', HP, 'Clutter boundary', 'β-expanded convex hull', { dot: HUE.lav }), lab('trees', TP, 'Trees', 'Static clutter too', { dot: HUE.lime })];
        default: return [RL,
          lab('hull', HP, 'Clutter boundary', 'Adaptive DBSCAN, β-expanded hull', { dot: HUE.lav }),
          lab('trees', TP, 'Trees', 'Static clutter too', { dot: HUE.lime }),
          lab('uav', UP, 'Outside every boundary', 'Flagged as a possible UAV', { dot: C.red })];
      }
    }
  };
}

function classify() {
  const c = cityBase(), s = c.s, dr = K.drone(); dr.scale.setScalar(1.6); s.add(dr);
  const curve = droneLoop(), pts = []; for (let i = 0; i <= 40; i++) pts.push(curve.getPointAt(i / 40));
  const track = K.glowPath(pts, C.yellow, .04, false); s.add(track);
  let dp = V(), out = [], si = -1;
  const CAND = '#F2A93B';
  const openSpot = R => { for (let n = 0; n < 40; n++) { const x = -6 + R() * 12, z = -4.6 + R() * 9.2; if (!c.polys.some(p => inPoly(x, z, p)) && Math.hypot(x - c.RX, z - c.RZ) > 1.2 && Math.hypot(x - .5, z - 2.1) > 2.2) return [x, z]; } return [6, 4]; };
  return {
    scene: s, still: 7.4, view: CITY_VIEW,
    steps: [
      { t: 'Clutter hides small drones', d: 'In a city the scanning radar sees buildings, trees and stray points. A slow UAV gives almost no Doppler shift, so Doppler alone cannot find it.' },
      { t: 'Stage 1: clutter zones', d: 'HDBSCAN clusters the static scattering points, and a convex hull marks each clutter zone.', view: CITY_BLD },
      { t: 'What is left outside', d: 'The points outside the zones are either a UAV or random points. Their position alone does not tell which.' },
      { t: 'Stage 2: an LSTM reads the motion', d: 'An LSTM follows how those points move over time. A UAV leaves a smooth track and random points do not.' },
      { t: 'Result', d: 'Together the two stages reach an F1 score of 94.69%, and they still work for UAVs with near-zero Doppler.' }
    ],
    go(i) { si = i; c.mono = i === 0; c.showHulls(i !== 0); track.visible = i < 0 || i >= 3; },
    update(t) {
      const u = (t / 16) % 1; dp = curve.getPointAt(u); const q = curve.getPointAt((u + .004) % 1);
      dr.position.copy(dp); dr.rotation.y = Math.atan2(q.x - dp.x, q.z - dp.z); dr.spin(t); track.progress(u);
      const dc = si === 0 ? CITY_GRAY : si === 2 ? CAND : C.red, oc = si === 0 ? CITY_GRAY : si === 2 ? CAND : '#8E97A3';
      let i = c.sweep(t); const a = c.age(t, Math.atan2(dp.x - c.RX, dp.z - c.RZ)), k = Math.exp(-a * 1.1), R = rng(Math.floor(t / 6) + 9);
      for (let j = 0; j < 6; j++) c.cloud.put(i++, dp.x + (R() - .5) * .4, dp.y + (R() - .5) * .3, dp.z + (R() - .5) * .4, .07 + .05 * k, dc);
      out = [];
      for (let j = 0; j < 9; j++) { const [x, z] = openSpot(R), y = .3 + R() * 2.2, ka = Math.exp(-c.age(t, Math.atan2(x - c.RX, z - c.RZ)) * 1.1); out.push(V(x, y, z)); c.cloud.put(i++, x, y, z, .06 + .04 * ka, oc); }
      c.hide(i);
    },
    labels: () => {
      const h = c.hullMeshes[0], HP = V(h.c[0], c.B[0].h + .9, h.c[1]), UP = V(dp.x, dp.y + .55, dp.z);
      const o = out.slice().sort((a, b) => b.distanceTo(dp) - a.distanceTo(dp))[0], OP = o ? V(o.x, o.y + .4, o.z) : V();
      const RL = lab('radar', wpos(c.radar.head, 0, 1.0, 0), 'X-band FMCW radar', 'Scanning in azimuth');
      const OL = (v, tt, col) => lab('out', OP, v, tt, { dot: col, hide: !o });
      switch (si) {
        case 0: return [RL, lab('uav', UP, 'Slow UAV', 'Near-zero Doppler', { dot: '#8E97A3' })];
        case 1: return [lab('hull', HP, 'Clutter zone', 'HDBSCAN and a convex hull', { dot: HUE.lav })];
        case 2: return [lab('uav', UP, 'Candidate', 'Outside the zones', { dot: CAND }), OL('Candidate', 'Outside the zones', CAND)];
        case 3: return [lab('uav', UP, 'UAV', 'Smooth track', { dot: C.red }), OL('Random points', 'No track', '#8E97A3')];
        default: return [RL,
          lab('hull', HP, 'Stage 1: clutter zones', 'HDBSCAN and a convex hull', { dot: HUE.lav }),
          lab('uav', UP, 'Stage 2: LSTM', 'The trajectory looks like a UAV', { dot: C.red }),
          OL('Random points', 'No UAV-like track', '#8E97A3')];
      }
    }
  };
}

function ghost() {
  const c = cityBase({ hulls: false, ghostWall: true }), s = c.s, dr = K.drone(); dr.scale.setScalar(1.6); s.add(dr);
  const gh = K.ghostOf(dr, C.red); s.add(gh);
  const xm = K.xMark(.6, C.red); xm.rotation.y = .6; s.add(xm);
  const mk = (r, col, op) => { const m = K.stick(r, K.glow(col, op)); s.add(m); return m; };
  const direct = mk(.03, C.yellow, .9), in1 = mk(.03, C.orange, .85), in2 = mk(.03, C.orange, .85), virt = mk(.018, C.red, .35);
  const wallZ = c.B[0].z + c.B[0].d / 2;
  const blue = new THREE.Color(C.blue);
  let dp = V(), gp = V(), ph = 0, si = -1, removed = false;
  const b0 = c.P.filter(p => p.g === 0);
  const NEAR = bx(-1.4, 0, -4.0, 3.4, 3.4, 1.3);
  return {
    scene: s, still: 4.3, view: CITY_VIEW,
    steps: [
      { t: 'A UAV in front of a building', d: 'A third-generation scanning radar watches a UAV flying in front of a building.' },
      { t: 'The wall makes a ghost', d: 'Some echoes bounce off the wall on their way back. The radar places them behind the wall, where it sees a ghost UAV.', view: NEAR },
      { t: 'Find the building points', d: 'A pointwise MLP labels every point as building or not, from 11 features per point. It is trained only on synthetic point clouds made from map footprints, so no local survey is needed.', view: CITY_BLD },
      { t: 'An LSTM removes the ghost', d: 'An LSTM reads short 3-D motion sequences of the points that are left. It separates the real UAV trajectory from the ghost response, and the ghost is removed.', view: NEAR },
      { t: 'Tested at a new site', d: 'At an unseen site, with five radar placements and three UAV flights, UAV localization reaches an F1 score of 0.9264.' }
    ],
    go(i) { si = i; },
    update(t, ts = 0) {
      ph = t % 10;
      dp.set(2.0 + .3 * Math.sin(t * .5), 2.2 + .1 * Math.sin(t * 1.3), .3 + .2 * Math.cos(t * .5));
      dr.position.copy(dp); dr.rotation.y = t * .2; dr.spin(t);
      gp.set(dp.x, dp.y, 2 * wallZ - dp.z);
      gh.position.copy(gp); gh.rotation.y = -dr.rotation.y + Math.PI; gh.scale.copy(dr.scale);
      let fade, blueK, xOn;
      if (si < 0) {
        fade = 1 - ss(5.6, 7.2, ph) * (1 - ss(9.2, 10, ph)); blueK = ss(3, 4.5, ph) * (1 - ss(9.2, 10, ph));
        xOn = ph > 5.5 && ph < 9.5; removed = ph > 5.5 && ph < 9.4;
      } else {
        fade = si === 0 || si === 4 ? 0 : si === 3 ? 1 - ss(1.4, 2.8, ts) : 1;
        blueK = si === 2 ? ss(.4, 1.8, ts) : si >= 3 ? 1 : 0;
        xOn = si === 3 && ts > 1.2 && ts < 4.5; removed = si === 3 && ts > 1.2;
      }
      gh.mat.opacity = .9 * fade; gh.visible = fade > .02;
      xm.position.set(gp.x, gp.y + .1, gp.z + .3); xm.visible = xOn; xm.scale.setScalar(xOn ? .8 + .2 * Math.sin(t * 6) : 1);
      const src = wpos(c.radar.head, 0, .6, 0), k = (src.z - wallZ) / (src.z - gp.z), hit = V().lerpVectors(src, gp, k);
      direct.set(src, dp); in1.set(src, hit); in2.set(hit, dp); virt.set(hit, gp);
      const ind = si < 0 || (si >= 1 && si <= 3);
      in1.visible = in2.visible = ind; virt.visible = ind && fade > .3;
      b0.forEach(p => { p.override = p.c.clone().lerp(blue, blueK); });
      c.P.forEach(p => { if (p.g !== 0) p.override = p.c.clone().lerp(blue, blueK * .8); });
      let i = c.sweep(t); const R = rng(Math.floor(t * 3));
      for (let j = 0; j < 6; j++) c.cloud.put(i++, dp.x + (R() - .5) * .4, dp.y + (R() - .5) * .3, dp.z + (R() - .5) * .4, .09, C.red);
      for (let j = 0; j < 6; j++) c.cloud.put(i++, gp.x + (R() - .5) * .45, gp.y + (R() - .5) * .35, gp.z + (R() - .5) * .45, .09 * fade + .001, C.pink);
      c.hide(i);
    },
    labels: () => {
      const RL = lab('radar', wpos(c.radar.head, 0, 1.0, 0), 'X-band radar', 'Third-generation scanner');
      const BL = (hide = false) => lab('bld', V(c.B[0].x - 1.1, c.B[0].h + .6, c.B[0].z + .6), 'Building points', 'PW-MLP with 11 point features', { dot: C.blue, hide });
      const UL = (v, tt) => lab('uav', V(dp.x + .2, dp.y + .6, dp.z), v, tt, { dot: C.red });
      const GL = (v, tt) => lab('ghost', V(gp.x, gp.y + .75, gp.z), v, tt, { dot: C.pink });
      switch (si) {
        case 0: return [RL, UL('UAV', 'In front of the building')];
        case 1: return [UL('Real UAV', 'Direct echo'), GL('Ghost target', 'Echo that bounced off the wall')];
        case 2: return [BL(), GL('Ghost target', 'Left for the next stage')];
        case 3: return [UL('Real UAV', 'Kept by the LSTM'), removed ? GL('Ghost removed', 'Its trajectory is rejected') : GL('Ghost target', 'Trajectory under test')];
        case 4: return [RL, UL('Real UAV', 'Localized'), BL()];
        default: return [RL, UL('Real UAV', 'Kept by the LSTM'),
          removed ? GL('Ghost removed', 'LSTM rejects its trajectory') : GL('Ghost target', 'Created by the wall bounce'), BL(ph < 3.2 || ph > 9.4)];
      }
    }
  };
}

/* =====================================================================
   C5 · Spectrogram-based positioning of a drone flying away (10 GHz)
   ===================================================================== */
const DX = tau => -2.4 + 6.4 * (.5 - .5 * Math.cos(TAU * tau / 14));
function drawSpectro(ctx, W, H, t, both = true) {
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H);
  const span = 14, x0 = 18, w = W - 36, hh = (H - 96) / 2, top1 = 40, top2 = top1 + hh + 40;
  ptxt(ctx, 'Raw IF spectrogram', x0, 30, { size: 19 });
  ptxt(ctx, 'After envelope and normalization', x0, top2 - 10, { size: 19, color: both ? '#141517' : '#B4BAC3' });
  const Rg = tau => DX(tau) + 4.4, rmax = 13;
  heat(ctx, x0, top1, w, hh, (u, v) => {
    const tau = t - span + span * u, rr = rmax * (1 - v), r = Rg(tau);
    return .85 * g1(rr - r, .35) + .6 * g1(rr - (1.45 * r + .8), .45) + .4 * g1(rr - (1.9 * r + 1.6), .5) + .28 * hn(Math.floor(tau * 5), Math.floor(v * 36));
  });
  if (both) heat(ctx, x0, top2, w, hh, (u, v) => {
    const tau = t - span + span * u, rr = rmax * (1 - v);
    return .95 * g1(rr - Rg(tau), .3) + .05 * hn(Math.floor(tau * 5), Math.floor(v * 36));
  });
  else { ctx.fillStyle = '#F1F3F5'; ctx.beginPath(); ctx.roundRect(x0, top2, w, hh, 10); ctx.fill(); }
  ptxt(ctx, 'time', W - 22, H - 12, { size: 14, weight: 500, color: '#6B7079', align: 'right' });
  ptxt(ctx, 'range', x0, H - 12, { size: 14, weight: 500, color: '#6B7079' });
}
function spectro() {
  const s = base(6, [5, 11, 7]), W = 11, D = 6;
  s.add(K.ground(W, D));
  s.add(K.road(W, .9, 0, 0, 2.2));
  const dish = put(K.dishStand(), -4.4, .4, Math.PI / 2); s.add(dish);
  const op = K.person(); put(op.root, -4.95, 1.45, .4); s.add(op.root);
  s.add(put(K.table(.8, .5, .72, C.white), -5.0, .25)); const lap = put(K.laptop(), -5.0, .25, Math.PI / 2 - .3); lap.position.y = .75; s.add(lap);
  [[-4.8, -2.3, 1.0], [4.8, -2.2, 1.1], [5.0, 1.5, .9], [-2.4, -2.4, .8]].forEach(([x, z, k]) => s.add(at(K.tree(k), x, 0, z)));
  const dr = K.drone(); dr.scale.setScalar(1.9); s.add(dr);
  let dp = V(), G = V(), si = -1;
  const pan = panel(5.0, 2.5, (c, w, h, t) => drawSpectro(c, w, h, t, si !== 1 && si !== 2)); pan.position.set(1.0, 2.75, -2.1); pan.rotation.y = .15; s.add(pan);
  const mk = (r, col, op) => { const m = K.stick(r, K.glow(col, op)); s.add(m); return m; };
  const direct = mk(.03, C.yellow, .9), b1 = mk(.022, C.orange, .7), b2 = mk(.022, C.orange, .7);
  const gDot = K.sph(.07, K.glow(C.orange)); s.add(gDot);
  const PAN = bx(-1.6, 1.4, -2.6, 3.6, 4.1, -1.6);
  return {
    scene: s, still: 5.2,
    view: { target: [0, 1.3, -.2], dir: [.45, .78, 1.5], dist: 13.5, pts: groundPts(11, 6, [[-1.5, 4.05, -2.5], [3.5, 4.05, -1.7]]) },
    steps: [
      { t: 'A drone flies away', d: 'A 10 GHz FMCW radar with a parabolic dish watches a drone fly straight away from it. A GNSS speed meter gives the reference distance.', view: bx(-5.6, 0, -1.3, 4.6, 2.8, 1.6) },
      { t: 'Echoes take extra paths', d: 'Part of the signal bounces off the ground on the way. These extra paths add false range lines to the spectrogram.' },
      { t: 'The raw spectrogram', d: 'In the raw IF spectrogram the drone sits among several echo lines, so its distance is ambiguous.', view: PAN },
      { t: 'Envelope and normalize', d: 'Taking the envelope of the IF signal and normalizing it keeps only the strongest peak, which belongs to the drone.', view: PAN },
      { t: 'One clear line', d: 'The processed spectrogram shows a single range line, which gives an accurate position for the moving drone.' }
    ],
    go(i) { si = i; pan.visible = b1.visible = b2.visible = gDot.visible = i !== 0; },
    update(t) {
      dp.set(DX(t), 1.7 + .08 * Math.sin(t * 1.7), .4); dr.position.copy(dp); dr.rotation.y = Math.PI / 2; dr.spin(t);
      const src = wpos(dish.head, 0, 0, .35), f = src.y / (src.y + dp.y); G = V().lerpVectors(src, V(dp.x, -dp.y, dp.z), f);
      direct.set(src, dp); b1.set(src, G); b2.set(G, dp); gDot.position.copy(G);
      pan.draw(t);
    },
    labels: () => {
      const DL = lab('dish', wpos(dish.head, 0, .85, 0), '10 GHz FMCW radar', 'Parabolic dish');
      const RL = lab('drone', V(dp.x, dp.y + .6, dp.z), 'Drone flying away', 'GNSS speed meter as ground truth', { dot: C.yellow });
      const GL = lab('ground', V(G.x, .45, G.z + .2), 'Ground bounce', 'Adds extra range lines', { dot: C.orange });
      switch (si) {
        case 0: return [DL, RL];
        case 1: return [RL, GL];
        case 2: case 3: return [];
        default: return [DL, RL, GL];
      }
    }
  };
}

/* =====================================================================
   C6 · 10 GHz FMCW radar in the anechoic chamber (plate and drone targets)
   ===================================================================== */
const tri = x => { const u = ((x % 1) + 1) % 1; return u < .5 ? u * 2 : 2 - u * 2; };
function drawChirp(ctx, W, H, t, drone, mode = 2) {
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H);
  const x0 = 18, y0 = 44, w = W * .56, h = H - 92, delay = drone ? .1 : .065;
  ptxt(ctx, mode ? 'Triangle chirp and its echo' : 'Triangle chirp', x0, 30, { size: 18 });
  ctx.strokeStyle = '#E5E7EB'; ctx.lineWidth = 1.5; ctx.strokeRect(x0, y0, w, h);
  const yOf = v => y0 + h - 8 - v * (h - 16), N = 120, sh = (t * .12) % 1;
  if (mode) {
    ctx.fillStyle = 'rgba(56,189,248,.18)'; ctx.beginPath();
    for (let i = 0; i <= N; i++) { const u = i / N, x = x0 + u * w; ctx.lineTo(x, yOf(tri(u * 2 + sh))); }
    for (let i = N; i >= 0; i--) { const u = i / N, x = x0 + u * w; ctx.lineTo(x, yOf(tri(u * 2 + sh - delay))); }
    ctx.fill();
  }
  const curve = (d, col, dash) => { ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = 3.5; ctx.lineJoin = 'round'; if (dash) ctx.setLineDash([9, 7]); ctx.beginPath(); for (let i = 0; i <= N; i++) { const u = i / N; ctx.lineTo(x0 + u * w, yOf(tri(u * 2 + sh - d))); } ctx.stroke(); ctx.restore(); };
  curve(0, '#FF8A2A'); if (mode) curve(delay, '#2F80ED', true);
  key(ctx, x0, H - 14, '#FF8A2A', 'Tx');
  if (mode) { key(ctx, x0 + 80, H - 14, '#2F80ED', 'Echo', true); ptxt(ctx, 'gap = beat frequency', x0 + 190, H - 14, { size: 15, weight: 500, color: '#4A4F57' }); }
  else ptxt(ctx, '300 kHz triangle, 76 MHz sweep', x0 + 80, H - 14, { size: 15, weight: 500, color: '#4A4F57' });
  const sx = x0 + w + 26, sw = W - sx - 18;
  ptxt(ctx, mode === 2 ? (drone ? 'IF spectrum: drone' : 'IF spectrum: metal plate') : 'IF spectrum', sx, 30, { size: 18, color: mode === 2 ? '#141517' : '#B4BAC3' });
  ctx.strokeStyle = '#E5E7EB'; ctx.strokeRect(sx, y0, sw, h);
  if (mode === 2) {
    const bins = 28, peak = drone ? 15 : 10;
    for (let b = 0; b < bins; b++) {
      const v = drone ? .55 * g1(b - peak, 1.1) + .28 * g1(b - peak + 4, .9) + .22 * g1(b - peak - 3, .9) : .95 * g1(b - peak, .9);
      const a = cl(v + .05 + .04 * Math.sin(t * 3 + b)), bw = sw / bins;
      ctx.fillStyle = drone ? '#8B5CF6' : '#14B8A6'; ctx.fillRect(sx + b * bw + 2, y0 + h - 6 - a * (h - 16), bw - 3, a * (h - 16));
    }
  } else { ctx.fillStyle = '#F4F5F7'; ctx.fillRect(sx + 1, y0 + 1, sw - 2, h - 2); }
  ptxt(ctx, 'frequency', sx + sw, H - 14, { size: 14, weight: 500, color: '#6B7079', align: 'right' });
}
function chirp() {
  const s = base(4.8), W = 6.4, D = 4.6;
  s.add(K.room(W, D, { walls: [], floor: '#D3DAE3' }));
  const back = K.absorbers(W, 2.6, .32); back.position.set(0, 0, -D / 2 - .04); s.add(back);
  const left = K.absorbers(D, 2.6, .32); left.position.set(-W / 2 - .04, 0, 0); left.rotation.y = Math.PI / 2; s.add(left);
  const dish = put(K.dishStand(), -2.1, .3, Math.PI / 2); s.add(dish);
  s.add(at(K.cyl(.22, .28, 1.05, '#F3EFE4', 24), 2.0, .525, .3));
  const plate = at(K.rbox(.55, .55, .025, C.steel, .01, { metalness: .8, roughness: .25 }), 2.0, 1.35, .3); plate.rotation.y = Math.PI / 2; s.add(plate);
  const dr = K.drone(); dr.scale.setScalar(1.3); at(dr, 2.0, 1.16, .3); dr.rotation.y = .5; s.add(dr);
  s.add(put(K.table(1.3, .6, .74, C.white), -1.55, -1.55));
  s.add(at(K.rbox(.5, .28, .4, '#3A4048', .03), -1.8, .91, -1.6), at(K.rbox(.4, .16, .36, '#E9EDF2', .03), -1.2, .85, -1.6));
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(.3, .17), K.glow('#7CF2C9')); scr.position.set(-1.85, .92, -1.395); s.add(scr);
  let isDrone = false, si = -1;
  const pan = panel(4.1, 2.0, (c, w, h, t) => drawChirp(c, w, h, t, isDrone, si === 1 ? 0 : si === 2 ? 1 : 2)); pan.position.set(.45, 2.75, -1.55); s.add(pan);
  const src = V(-1.75, 1.2, .3), tgt = V(2.0, 1.3, .3);
  const out = K.beam(src.distanceTo(tgt), .1, C.orange, .24); out.aim(src, tgt);
  const ech = K.beam(src.distanceTo(tgt), .06, C.blue, .12); ech.aim(tgt, src);
  s.add(out, ech);
  return {
    scene: s, still: 3.4,
    view: { target: [0, 1.05, -.1], dir: [.75, .9, 1.4], dist: 11.2, pts: roomPts(6.4, 4.6, 2.6, [[-1.6, 3.8, -1.55], [2.5, 3.8, -1.55]]) },
    steps: [
      { t: 'Built in the lab', d: 'A 10 GHz FMCW radar was designed and built from the ground up, then tested in an anechoic chamber whose foam walls absorb stray reflections.' },
      { t: 'A triangle chirp', d: 'A 300 kHz triangle signal drives a VCO, so the transmitted frequency sweeps up and down across a 76 MHz band. A high-gain parabolic dish sends it toward the target.', view: bx(-2.9, 0, -1.8, 2.7, 3.9, .9) },
      { t: 'Echo and beat frequency', d: 'The echo is a delayed copy of the chirp. A mixer compares the two, and the gap between them, the beat frequency, gives the distance.', view: bx(-2.4, .6, -1.8, 2.7, 3.9, .7) },
      { t: 'Two targets', d: 'A metal plate and a drone were both located correctly, and each one produced its own spectrum.' }
    ],
    go(i) { si = i; pan.visible = out.visible = i !== 0; ech.visible = i < 0 || i >= 2; },
    update(t) {
      const u = si === 1 || si === 2 ? 1 : ((t % 16) + 16) % 16; isDrone = u >= 8;
      const k = isDrone ? ss(8, 8.5, u) : ss(0, .5, u);
      plate.visible = !isDrone; dr.visible = isDrone;
      (isDrone ? dr : plate).scale.setScalar((isDrone ? 1.3 : 1) * (.6 + .4 * k));
      out.tick(t, .8); ech.tick(t + .4, .8);
      pan.draw(t);
    },
    labels: () => {
      const DL = lab('dish', V(-2.1, .75, .3), 'Parabolic dish antenna', '10 GHz FMCW, built in-house', { below: true });
      const TL = lab('tgt', V(2.0, .8, .3), isDrone ? 'Drone target' : 'Metal plate target', si === 2 ? 'Sends back a delayed echo' : 'Each gives its own spectrum', { dot: isDrone ? C.purple : C.teal, below: true });
      return si === 0 || si === 1 ? [DL] : si === 2 ? [TL] : [DL, TL];
    }
  };
}

export const SCENES = { periodic, zone, har, heart, ris, spectro, chirp, boundary, classify, ghost };
