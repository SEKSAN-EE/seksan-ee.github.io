// Building blocks for the 3D research scenes: soft pastel materials, rooms, furniture,
// a posable mannequin, drones, radars, buildings, point clouds, beams and glowing paths.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export { THREE };
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);

export const C = {
  floor: '#E8EDF3', base: '#D3DAE3', wall: '#F6F8FA', person: '#EEF0F4',
  sofa: '#E4893F', wood: '#C98D55', white: '#FAFBFC', leaf: '#2F8F5B', leaf2: '#45A86E', pot: '#1E6E6A', trunk: '#7A5A3A',
  dark: '#2B3038', steel: '#A4ACB6', gold: '#C9A45C', copper: '#D9822B', fr4: '#E7D9A8',
  lav: '#B7ABF2', mint: '#8FE0C8', sky: '#8FCBF0', peach: '#FFC39A', yellow: '#FFE03A', red: '#FF4D5E', pink: '#FF7AA8',
  blue: '#3D7BF5', green: '#22B573', purple: '#8B5CF6', orange: '#FF9A3C', teal: '#14B8A6', cyan: '#38BDF8', magenta: '#E64FD8',
  grass: '#DCEBD6', road: '#E3E7EC', bldg: '#F3F5F8', glass: '#9CCBEF', absorber: '#56708C'
};

/* ---------- materials ---------- */
const cache = new Map();
export function mat(color, o = {}, fresh = false) {
  const k = color + JSON.stringify(o);
  if (!fresh && cache.has(k)) return cache.get(k);
  const m = new THREE.MeshStandardMaterial(Object.assign({ color, roughness: .8, metalness: 0 }, o));
  if (!fresh) cache.set(k, m);
  return m;
}
export function glow(color, opacity = 1, o = {}) {
  return new THREE.MeshBasicMaterial(Object.assign({ color, transparent: opacity < 1, opacity, depthWrite: opacity >= 1 }, o));
}
let gradTex = null, radialTex = null;
function gradient() {
  if (gradTex) return gradTex;
  const c = document.createElement('canvas'); c.width = 4; c.height = 128; const g = c.getContext('2d');
  const lg = g.createLinearGradient(0, 0, 0, 128); lg.addColorStop(0, '#fff'); lg.addColorStop(1, '#000');
  g.fillStyle = lg; g.fillRect(0, 0, 4, 128); gradTex = new THREE.CanvasTexture(c); return gradTex;
}
function radial() {
  if (radialTex) return radialTex;
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const rg = g.createRadialGradient(64, 64, 0, 64, 64, 64); rg.addColorStop(0, '#fff'); rg.addColorStop(.75, '#888'); rg.addColorStop(1, '#000');
  g.fillStyle = rg; g.fillRect(0, 0, 128, 128); radialTex = new THREE.CanvasTexture(c); return radialTex;
}

/* ---------- primitives ---------- */
function shadow(m, cast = true, recv = true) { m.castShadow = cast; m.receiveShadow = recv; return m; }
export function at(o, x, y, z) { o.position.set(x, y, z); return o; }
export function rbox(w, h, d, color, r = .04, o) {
  const rr = Math.max(.002, Math.min(r, w / 2 - .001, h / 2 - .001, d / 2 - .001));
  return shadow(new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, rr), typeof color === 'string' ? mat(color, o) : color));
}
export function cyl(rt, rb, h, color, seg = 20, o) {
  return shadow(new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), typeof color === 'string' ? mat(color, o) : color));
}
export function sph(r, color, o, seg = 16) {
  return shadow(new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.round(seg * .75)), typeof color === 'string' ? mat(color, o) : color));
}
export function cap(r, len, color, o) {
  return shadow(new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 4, 12), typeof color === 'string' ? mat(color, o) : color));
}
export function group(...kids) { const g = new THREE.Group(); kids.forEach(k => k && g.add(k)); return g; }

/* ---------- environments ---------- */
export function room(w, d, { wallH = 2.4, walls = ['back', 'left'], floor = C.floor, wall = C.wall, t = .12 } = {}) {
  const g = new THREE.Group();
  g.add(at(rbox(w + t * 2 + .16, .2, d + t * 2 + .16, C.base, .08), 0, -.1, 0));
  g.add(at(rbox(w + t * 2, .04, d + t * 2, floor, .02), 0, -.015, 0));
  if (walls.includes('back')) g.add(at(rbox(w + t * 2, wallH, t, wall, .04), 0, wallH / 2, -d / 2 - t / 2));
  if (walls.includes('left')) g.add(at(rbox(t, wallH, d, wall, .04), -w / 2 - t / 2, wallH / 2, 0));
  if (walls.includes('right')) g.add(at(rbox(t, wallH, d, wall, .04), w / 2 + t / 2, wallH / 2, 0));
  return g;
}
export function ground(w, d, color = C.grass) {
  const g = new THREE.Group();
  g.add(at(rbox(w + .3, .5, d + .3, C.base, .2), 0, -.27, 0));
  g.add(at(rbox(w, .06, d, color, .03), 0, -.03, 0));
  return g;
}
export function road(len, wid, rotY = 0, x = 0, z = 0) { const r = rbox(len, .03, wid, C.road, .01); r.rotation.y = rotY; return at(r, x, .005, z); }
export function wallSeg(x1, z1, x2, z2, h, color = C.wall, t = .12) {
  const len = Math.hypot(x2 - x1, z2 - z1), m = rbox(len + t, h, t, color, .04);
  m.position.set((x1 + x2) / 2, h / 2, (z1 + z2) / 2); m.rotation.y = -Math.atan2(z2 - z1, x2 - x1); return m;
}

/* ---------- furniture ---------- */
export function sofa(color = C.sofa) {
  const g = new THREE.Group();
  g.add(at(rbox(2.0, .14, .84, '#9C5A26', .03), 0, .19, 0));
  g.add(at(rbox(1.62, .2, .78, color, .08), 0, .36, .02));
  g.add(at(rbox(1.9, .52, .24, color, .1), 0, .6, -.3));
  g.add(at(rbox(.22, .46, .86, color, .09), -.9, .46, 0), at(rbox(.22, .46, .86, color, .09), .9, .46, 0));
  for (const x of [-.85, .85]) for (const z of [-.32, .32]) g.add(at(cyl(.025, .02, .12, C.dark), x, .06, z));
  return g;
}
export function table(w = 1.2, d = .7, h = .74, top = C.wood) {
  const g = new THREE.Group(); g.add(at(rbox(w, .05, d, top, .015), 0, h, 0));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(at(cyl(.025, .025, h, C.white, 10), sx * (w / 2 - .07), h / 2, sz * (d / 2 - .07)));
  return g;
}
export function chair(color = C.wood) {
  const g = new THREE.Group(); g.add(at(rbox(.46, .05, .46, color, .02), 0, .42, 0), at(rbox(.46, .46, .05, color, .02), 0, .68, -.21));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(at(cyl(.018, .018, .42, C.white, 8), sx * .19, .21, sz * .19));
  return g;
}
export function plant(s = 1) {
  const g = new THREE.Group();
  g.add(at(cyl(.17, .13, .32, C.pot), 0, .16, 0), at(cyl(.15, .15, .02, '#5B4636'), 0, .31, 0), at(cyl(.018, .025, .75, C.trunk, 8), 0, .66, 0));
  const pos = [[0, 1.18, 0, .24], [.16, 1.02, .08, .18], [-.15, 1.0, -.05, .19], [.05, .9, -.16, .16], [-.08, 1.3, .1, .16], [.12, 1.25, -.1, .15], [-.1, .82, .12, .14]];
  pos.forEach(([x, y, z, r], i) => { const m = shadow(new THREE.Mesh(new THREE.IcosahedronGeometry(r, 0), mat(i % 2 ? C.leaf : C.leaf2, { flatShading: true }))); m.rotation.set(i, i * 2, i * .5); g.add(at(m, x, y, z)); });
  g.scale.setScalar(s); return g;
}
export function tvUnit() {
  const g = new THREE.Group(); g.add(at(rbox(1.4, .48, .42, C.wood, .03), 0, .24, 0));
  g.add(at(rbox(1.12, .64, .05, C.dark, .02), 0, .86, -.05), at(cyl(.05, .08, .1, C.dark), 0, .52, -.05));
  ['#FF4D5E', '#22B573', '#3D7BF5'].forEach((c, i) => g.add(at(new THREE.Mesh(new THREE.PlaneGeometry(.32, .52), glow(c)), -.34 + i * .34, .86, -.02)));
  return g;
}
export function bed() {
  const g = new THREE.Group();
  g.add(at(rbox(1.1, .3, 2.05, C.white, .05), 0, .15, 0), at(rbox(1.04, .18, 1.98, '#F2F4F7', .07), 0, .38, 0));
  g.add(at(rbox(1.08, .07, 1.2, C.sky, .03), 0, .5, .36), at(rbox(.62, .12, .34, C.white, .06), 0, .53, -.74));
  g.add(at(rbox(1.14, .95, .08, C.wood, .03), 0, .47, -1.05));
  return g;
}
export function nightstand(lampColor = '#FFD27A') {
  const g = new THREE.Group(); g.add(at(rbox(.45, .5, .4, C.wood, .03), 0, .25, 0), at(cyl(.08, .1, .04, C.white), 0, .52, 0), at(cyl(.012, .012, .3, C.steel, 8), 0, .68, 0));
  g.add(at(cyl(.1, .16, .2, glow(lampColor)), 0, .88, 0)); return g;
}
export function rug(w, d, color) { return at(rbox(w, .015, d, color, .007), 0, .008, 0); }
export function monitorDesk() {
  const g = table(1.4, .7, .74, C.white); g.add(at(rbox(.62, .38, .04, C.dark, .015), 0, 1.05, -.2), at(cyl(.02, .02, .2, C.dark), 0, .85, -.2));
  g.add(at(new THREE.Mesh(new THREE.PlaneGeometry(.56, .32), glow('#BFE3FF')), 0, 1.05, -.177)); return g;
}
export function windowPane(w, h) {
  const g = new THREE.Group(); g.add(rbox(w + .1, h + .1, .05, C.white, .02));
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat('#CFE8FA', { roughness: .2 })); pane.position.z = .03; g.add(pane);
  g.add(at(rbox(.04, h, .03, C.white, .01), 0, 0, .04)); return g;
}
export function curtain(w, h, color = C.lav) {
  const geo = new THREE.PlaneGeometry(w, h, 28, 16), base = geo.attributes.position.array.slice();
  const m = shadow(new THREE.Mesh(geo, mat(color, { side: THREE.DoubleSide, roughness: .9 }, true)));
  const rod = at(cyl(.015, .015, w + .2, C.steel, 8), 0, h / 2 + .03, 0); rod.rotation.z = Math.PI / 2;
  const g = group(m, rod);
  g.disp = (x, y, t, amp = .12) => {
    const k = (h / 2 - y) / h;
    return [x + amp * .25 * k * Math.sin(t * 1.1 + y * 2), .045 * Math.sin(x * 22) + amp * k * k * (Math.sin(t * 1.6 + x * 2.6) + .6 * Math.sin(t * .83 + x * 5.3))];
  };
  g.update = (t, amp = .12) => {
    const p = geo.attributes.position.array;
    for (let i = 0; i < p.length; i += 3) { const d = g.disp(base[i], base[i + 1], t, amp); p[i] = d[0]; p[i + 2] = d[1]; }
    geo.attributes.position.needsUpdate = true; geo.computeVertexNormals();
  };
  return g;
}
export function fan(bladeColor = C.sky) {
  const g = new THREE.Group();
  g.add(at(cyl(.17, .2, .04, C.white), 0, .02, 0), at(cyl(.02, .02, 1.05, C.steel, 10), 0, .56, 0));
  const head = new THREE.Group(); head.position.y = 1.12; g.add(head);
  const motor = cap(.07, .1, C.white); motor.rotation.x = Math.PI / 2; head.add(at(motor, 0, 0, -.06));
  const ring = shadow(new THREE.Mesh(new THREE.TorusGeometry(.25, .008, 6, 40), mat(C.steel))); head.add(at(ring, 0, 0, .06));
  const ring2 = ring.clone(); head.add(at(ring2, 0, 0, -.01));
  for (let i = 0; i < 6; i++) { const s = shadow(new THREE.Mesh(new THREE.BoxGeometry(.006, .5, .006), mat(C.steel))); s.rotation.z = i * Math.PI / 6; head.add(at(s, 0, 0, .065)); }
  const blades = new THREE.Group(); blades.position.z = .03; head.add(blades);
  for (let i = 0; i < 3; i++) {
    const b = sph(1, bladeColor, { roughness: .5 }); b.scale.set(.08, .115, .012); b.position.set(0, .13, 0);
    const piv = new THREE.Group(); piv.rotation.z = i * Math.PI * 2 / 3; piv.add(b); blades.add(piv);
  }
  blades.add(sph(.04, C.white));
  g.blades = blades; g.head = head; return g;
}

/* ---------- people ---------- */
export const POSE = {
  stand: { y: .95, tilt: 0, lift: 0, sp: 0, nk: 0, sLx: 0, sLz: .1, sRx: 0, sRz: -.1, eL: -.12, eR: -.12, hLx: 0, hRx: 0, kL: 0, kR: 0 },
  sit: { y: .55, tilt: 0, lift: 0, sp: -.05, nk: .05, sLx: -.45, sLz: .08, sRx: -.45, sRz: -.08, eL: -.85, eR: -.85, hLx: -1.5, hRx: -1.5, kL: 1.5, kR: 1.5 },
  lieUp: { y: .95, tilt: -Math.PI / 2, lift: .14, sp: 0, nk: 0, sLx: 0, sLz: .22, sRx: 0, sRz: -.22, eL: -.1, eR: -.1, hLx: 0, hRx: 0, kL: .05, kR: .05 },
  fall: { y: .95, tilt: .95, lift: 0, sp: .25, nk: -.3, sLx: -1.7, sLz: .3, sRx: -1.5, sRz: -.3, eL: -.3, eR: -.4, hLx: .25, hRx: -.15, kL: .5, kR: .3 },
  lieDown: { y: .95, tilt: Math.PI / 2, lift: .13, sp: 0, nk: -.4, sLx: -2.6, sLz: .4, sRx: -.3, sRz: -.25, eL: -.2, eR: -.2, hLx: .05, hRx: -.05, kL: .25, kR: .1 },
  wave: { y: .95, tilt: 0, lift: 0, sp: 0, nk: 0, sLx: 0, sLz: .1, sRx: -.2, sRz: -2.5, eR: -.9, eL: -.12, hLx: 0, hRx: 0, kL: 0, kR: 0 }
};
export function walkPose(ph) {
  const s = Math.sin(ph), c = Math.cos(ph);
  return Object.assign({}, POSE.stand, { y: .95 + .012 * Math.cos(2 * ph), hLx: -.45 * s, hRx: .45 * s, kL: .12 + .5 * Math.max(0, -c), kR: .12 + .5 * Math.max(0, c), sLx: .38 * s, sRx: -.38 * s, eL: -.32, eR: -.32 });
}
export function lerpPose(a, b, k) { const o = {}; for (const key in a) o[key] = a[key] + ((b[key] ?? a[key]) - a[key]) * k; return o; }
export function person(color = C.person) {
  const m = mat(color, { roughness: .5 });
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const hips = new THREE.Group(); hips.position.y = .95; body.add(hips);
  const pelvis = cap(.12, .1, m); pelvis.rotation.z = Math.PI / 2; pelvis.scale.set(1, 1, .8); hips.add(pelvis);
  const spine = new THREE.Group(); hips.add(spine);
  const torso = cap(.15, .26, m); torso.position.y = .3; torso.scale.set(1.12, 1, .74); spine.add(torso);
  const neck = new THREE.Group(); neck.position.y = .55; spine.add(neck);
  neck.add(at(cyl(.045, .05, .1, m, 10), 0, .03, 0));
  const head = sph(.105, m); head.scale.set(.9, 1.08, .96); neck.add(at(head, 0, .16, .01));
  const arm = side => {
    const sh = new THREE.Group(); sh.position.set(side * .2, .47, 0); spine.add(sh);
    sh.add(at(cap(.048, .2, m), 0, -.14, 0));
    const el = new THREE.Group(); el.position.y = -.29; sh.add(el);
    el.add(at(cap(.042, .19, m), 0, -.13, 0));
    const hand = sph(.048, m); hand.scale.set(.8, 1.2, .6); el.add(at(hand, 0, -.28, 0));
    return { sh, el };
  };
  const leg = side => {
    const hp = new THREE.Group(); hp.position.set(side * .09, -.03, 0); hips.add(hp);
    hp.add(at(cap(.07, .3, m), 0, -.21, 0));
    const kn = new THREE.Group(); kn.position.y = -.44; hp.add(kn);
    kn.add(at(cap(.056, .3, m), 0, -.2, 0), at(rbox(.09, .06, .22, m, .025), 0, -.42, .05));
    return { hp, kn };
  };
  const rig = { root, body, hips, spine, neck, torso, aL: arm(1), aR: arm(-1), lL: leg(1), lR: leg(-1) };
  rig.pose = p => {
    body.rotation.x = p.tilt; body.position.y = p.lift; hips.position.y = p.y; spine.rotation.x = p.sp; neck.rotation.x = p.nk;
    rig.aL.sh.rotation.set(p.sLx, 0, p.sLz); rig.aR.sh.rotation.set(p.sRx, 0, p.sRz); rig.aL.el.rotation.x = p.eL; rig.aR.el.rotation.x = p.eR;
    rig.lL.hp.rotation.x = p.hLx; rig.lR.hp.rotation.x = p.hRx; rig.lL.kn.rotation.x = p.kL; rig.lR.kn.rotation.x = p.kR;
  };
  rig.breathe = k => { torso.scale.set(1.12 + .03 * k, 1, .74 + .06 * k); };
  rig.pose(POSE.stand);
  return rig;
}
export function heading(a, b) { return Math.atan2(b.x - a.x, b.z - a.z); }

/* ---------- vehicles & devices ---------- */
export function drone(color = C.dark) {
  const g = new THREE.Group();
  g.add(rbox(.26, .07, .26, color, .03), at(rbox(.16, .045, .16, '#F2F4F7', .02), 0, .05, 0));
  for (const a of [Math.PI / 4, -Math.PI / 4]) { const arm = rbox(.66, .025, .03, color, .01); arm.rotation.y = a; g.add(arm); }
  const rotors = [];
  for (const [x, z] of [[.23, .23], [-.23, .23], [.23, -.23], [-.23, -.23]]) {
    g.add(at(cyl(.03, .03, .05, color, 10), x, .03, z));
    const r = new THREE.Group(); r.position.set(x, .065, z); g.add(r);
    r.add(new THREE.Mesh(new THREE.CylinderGeometry(.15, .15, .004, 24), glow('#C7CDD6', .35)));
    const bl = rbox(.28, .006, .03, '#E9EDF2', .003); r.add(bl); rotors.push(r);
  }
  g.add(at(sph(.02, glow('#FF3B30')), .12, 0, .13), at(sph(.02, glow('#30D158')), -.12, 0, .13));
  for (const x of [-.08, .08]) g.add(at(rbox(.015, .08, .2, color, .005), x, -.07, 0));
  g.spin = t => rotors.forEach((r, i) => { r.rotation.y = t * 40 * (i % 2 ? 1 : -1); });
  return g;
}
export function ghostOf(obj, color = C.red) {
  const g = obj.clone(true), m = new THREE.MeshBasicMaterial({ color, wireframe: true, transparent: true, opacity: .55, depthWrite: false });
  g.traverse(o => { if (o.isMesh) { o.material = m; o.castShadow = false; o.receiveShadow = false; } });
  g.mat = m; return g;
}
export function mmw({ h = 1.8, mount = 'tripod', face = C.red } = {}) {
  const g = new THREE.Group(), head = new THREE.Group(); head.position.y = h; g.add(head);
  head.add(rbox(.2, .2, .06, C.dark, .02), at(rbox(.15, .15, .012, face, .004), 0, 0, .033));
  for (let i = 0; i < 3; i++) head.add(at(rbox(.018, .018, .006, C.gold, .002), -.04 + i * .02, .03, .042));
  for (let i = 0; i < 4; i++) head.add(at(rbox(.018, .018, .006, C.gold, .002), -.03 + i * .02, -.03, .042));
  head.add(at(sph(.012, glow('#30D158')), .055, -.055, .04));
  if (mount === 'tripod') {
    g.add(at(cyl(.02, .02, h, C.steel, 8), 0, h / 2, 0));
    for (let i = 0; i < 3; i++) { const l = cyl(.012, .012, .7, C.steel, 6), a = i * Math.PI * 2 / 3; l.position.set(Math.sin(a) * .17, .3, Math.cos(a) * .17); l.rotation.set(Math.cos(a) * .55, 0, -Math.sin(a) * .55); g.add(l); }
  } else { head.add(at(rbox(.08, .08, .12, C.steel, .02), 0, 0, -.08)); }
  g.head = head; return g;
}
export function raspberry() {
  const g = new THREE.Group(); g.add(rbox(.2, .03, .14, '#1F8A4C', .01), at(rbox(.05, .02, .05, '#C8CDD3', .005), .04, .025, 0), at(rbox(.04, .025, .03, '#B8BEC6', .004), -.07, .025, .04));
  return g;
}
export function hornAntenna(len = .34, ap = .17) {
  const geo = new THREE.CylinderGeometry(ap, .035, len, 4, 1, true); geo.rotateY(Math.PI / 4); geo.rotateX(Math.PI / 2);
  return shadow(new THREE.Mesh(geo, mat(C.gold, { metalness: .55, roughness: .35, side: THREE.DoubleSide })));
}
export function xradar({ dish = false, color = C.white } = {}) {
  const g = new THREE.Group();
  g.add(at(rbox(1.0, .1, .7, C.steel, .03), 0, .36, 0));
  for (const x of [-.4, .4]) for (const z of [-.3, .3]) { const w = cyl(.12, .12, .07, C.dark, 18); w.rotation.z = Math.PI / 2; g.add(at(w, x, .12, z)); g.add(at(cyl(.015, .015, .2, C.steel, 6), x, .25, z)); }
  g.add(at(rbox(.5, .28, .4, '#E9EDF2', .04), -.2, .55, 0), at(cyl(.22, .25, .08, C.dark), .15, .45, 0));
  const head = new THREE.Group(); head.position.set(.15, .5, 0); g.add(head);
  head.add(at(rbox(.42, .32, .36, color, .04), 0, .2, 0), at(rbox(.3, .06, .3, C.dark, .02), 0, .39, 0));
  if (dish) {
    const geo = new THREE.SphereGeometry(.55, 36, 14, 0, Math.PI * 2, 0, .62); geo.rotateX(-Math.PI / 2);
    const d = shadow(new THREE.Mesh(geo, mat('#F4F6F9', { side: THREE.DoubleSide, roughness: .5 }))); d.position.set(0, .82, .62); head.add(d);
    head.add(at(cyl(.03, .03, .4, C.steel, 8), 0, .62, .1));
    const feed = hornAntenna(.12, .05); feed.rotation.y = Math.PI; head.add(at(feed, 0, .82, .3));
  } else {
    const h1 = hornAntenna(), h2 = hornAntenna(); head.add(at(h1, -.13, .6, .05), at(h2, .13, .6, .05));
    head.add(at(rbox(.42, .04, .2, C.steel, .01), 0, .43, 0));
  }
  g.head = head; return g;
}
export function dishStand() {
  const g = new THREE.Group(), head = new THREE.Group(); head.position.y = 1.2; g.add(head);
  g.add(at(cyl(.04, .05, 1.2, C.steel, 10), 0, .6, 0));
  for (let i = 0; i < 3; i++) { const l = cyl(.02, .02, .8, C.steel, 6), a = i * Math.PI * 2 / 3; l.position.set(Math.sin(a) * .22, .32, Math.cos(a) * .22); l.rotation.set(Math.cos(a) * .6, 0, -Math.sin(a) * .6); g.add(l); }
  const geo = new THREE.SphereGeometry(.6, 36, 14, 0, Math.PI * 2, 0, .62); geo.rotateX(-Math.PI / 2);
  head.add(at(shadow(new THREE.Mesh(geo, mat('#F4F6F9', { side: THREE.DoubleSide, roughness: .45 }))), 0, 0, .66));
  head.add(at(rbox(.3, .22, .2, C.dark, .03), 0, 0, -.2));
  const feed = hornAntenna(.12, .05); feed.rotation.y = Math.PI; head.add(at(feed, 0, 0, .32));
  const strut = cyl(.01, .01, .3, C.steel, 6); strut.rotation.x = Math.PI / 2; head.add(at(strut, 0, 0, .18));
  g.head = head; return g;
}
export function laptop() {
  const g = new THREE.Group(); g.add(rbox(.34, .02, .24, '#C9CED6', .01));
  const sc = rbox(.34, .22, .015, '#C9CED6', .01); sc.position.set(0, .11, -.12); sc.rotation.x = -.25; g.add(sc);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(.3, .18), glow('#9AD0FF')); scr.position.set(0, .112, -.11); scr.rotation.x = -.25; g.add(scr);
  return g;
}

/* ---------- city ---------- */
export function building(w, d, h, { color = C.bldg, glass = C.glass, floor = .36 } = {}) {
  const g = new THREE.Group(); g.add(at(rbox(w, h, d, color, .06), 0, h / 2, 0));
  const gm = mat(glass, { roughness: .25, metalness: .1 });
  for (let y = floor * .9; y < h - floor * .4; y += floor) g.add(at(rbox(w + .02, floor * .42, d + .02, gm, .01), 0, y, 0));
  g.add(at(rbox(w * .4, .22, d * .35, '#DDE2E8', .03), w * .15, h + .11, -d * .1));
  return g;
}
export function tree(s = 1) {
  const g = new THREE.Group(); g.add(at(cyl(.05, .08, .6, C.trunk, 7), 0, .3, 0));
  const a = shadow(new THREE.Mesh(new THREE.IcosahedronGeometry(.42, 0), mat(C.leaf2, { flatShading: true }))); g.add(at(a, 0, .85, 0));
  const b = shadow(new THREE.Mesh(new THREE.IcosahedronGeometry(.3, 0), mat(C.leaf, { flatShading: true }))); g.add(at(b, .15, 1.15, .05));
  g.scale.setScalar(s); return g;
}

/* ---------- anechoic chamber ---------- */
export function absorbers(w, h, sp = .3, color = C.absorber) {
  const nx = Math.round(w / sp), ny = Math.round(h / sp), geo = new THREE.ConeGeometry(sp * .5, sp * 1.5, 4);
  geo.rotateY(Math.PI / 4); geo.rotateX(Math.PI / 2);
  const m = new THREE.InstancedMesh(geo, mat('#ffffff', { flatShading: true, roughness: .95 }), nx * ny), d = new THREE.Object3D(), col = new THREE.Color();
  let i = 0; for (let x = 0; x < nx; x++) for (let y = 0; y < ny; y++) {
    d.position.set(-w / 2 + (x + .5) * sp, (y + .5) * sp, sp * .75); d.updateMatrix(); m.setMatrixAt(i, d.matrix);
    col.set(color).offsetHSL(0, 0, ((x + y) % 2) * .04); m.setColorAt(i++, col);
  }
  m.castShadow = m.receiveShadow = true; m.frustumCulled = false;
  return group(at(rbox(w, h, .06, '#3D4E61', .01), 0, h / 2, 0), m);
}

/* ---------- metasurface ---------- */
export function metasurface(size = 1.2, n = 14) {
  const g = new THREE.Group(); g.add(rbox(size, size, .03, C.fr4, .01));
  const cell = size / n, geo = new THREE.BoxGeometry(1, 1, .012), m = new THREE.InstancedMesh(geo, mat(C.copper, { metalness: .55, roughness: .3 }), n * n);
  const d = new THREE.Object3D(); let i = 0;
  for (let x = 0; x < n; x++) for (let y = 0; y < n; y++) {
    const s = cell * (.35 + .5 * ((x % 5) / 4));
    d.position.set(-size / 2 + (x + .5) * cell, -size / 2 + (y + .5) * cell, .02); d.scale.set(s, s * .9, 1); d.updateMatrix(); m.setMatrixAt(i++, d.matrix);
  }
  m.castShadow = true; m.frustumCulled = false; g.add(m); return g;
}

/* ---------- data overlays ---------- */
export function cloud(n, r, color = '#ffffff') {
  const m = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshBasicMaterial({ color: '#ffffff' }), n);
  m.frustumCulled = false; m.castShadow = false;
  const d = new THREE.Object3D(), c = new THREE.Color(color);
  for (let i = 0; i < n; i++) { d.position.set(0, -99, 0); d.scale.setScalar(r); d.updateMatrix(); m.setMatrixAt(i, d.matrix); m.setColorAt(i, c); }
  m.put = (i, x, y, z, s = r, col) => { d.position.set(x, y, z); d.scale.setScalar(s); d.updateMatrix(); m.setMatrixAt(i, d.matrix); if (col) { c.set(col); m.setColorAt(i, c); } };
  m.done = () => { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; };
  return m;
}
export function zone(w, d, color, { h = .04, opacity = .4 } = {}) {
  const mm = new THREE.MeshStandardMaterial({ color, transparent: true, opacity, depthWrite: false, roughness: .6 });
  const box = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(.02, h / 2 - .001)), mm); box.position.y = h / 2;
  const edge = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(w, h, d)), new THREE.LineBasicMaterial({ color, transparent: true, opacity: .9 })); edge.position.y = h / 2;
  const g = group(box, edge); g.mat = mm; g.edge = edge.material; return g;
}
export function hullPrism(pts, h, color, opacity = .22) {
  // pts: [[x,z],...] convex hull in ground plane; returns group centred on the centroid (so it can be scaled)
  let cx = 0, cz = 0; pts.forEach(p => { cx += p[0]; cz += p[1]; }); cx /= pts.length; cz /= pts.length;
  const shape = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0] - cx, -(p[1] - cz))));
  const geo = new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false }); geo.rotateX(-Math.PI / 2);
  const mm = new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide });
  const g = group(new THREE.Mesh(geo, mm), new THREE.LineSegments(new THREE.EdgesGeometry(geo, 20), new THREE.LineBasicMaterial({ color, transparent: true, opacity: .85 })));
  g.position.set(cx, .02, cz); g.mat = mm; return g;
}
export function hull2(pts) {
  const p = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]); if (p.length < 3) return p;
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); const lo = [], up = [];
  for (const q of p) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
  up.pop(); lo.pop(); return lo.concat(up);
}
export function glowPath(points, color = C.yellow, r = .05, closed = false) {
  const curve = new THREE.CatmullRomCurve3(points, closed, 'catmullrom', .2), seg = Math.max(40, points.length * 24);
  const core = new THREE.Mesh(new THREE.TubeGeometry(curve, seg, r, 10, closed), new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: .55, roughness: .4 }));
  const halo = new THREE.Mesh(new THREE.TubeGeometry(curve, seg, r * 2.4, 10, closed), glow(color, .18));
  core.castShadow = true; const g = group(core, halo); g.curve = curve;
  g.progress = k => { const n = Math.floor(clamp01(k) * seg) * 10 * 6; core.geometry.setDrawRange(0, n); halo.geometry.setDrawRange(0, n); };
  return g;
}
const clamp01 = k => Math.max(0, Math.min(1, k));
export function stick(r, material) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1, 10, 1, true), material), dir = V();
  m.set = (a, b) => { dir.subVectors(b, a); const L = dir.length(); m.position.addVectors(a, b).multiplyScalar(.5); m.quaternion.setFromUnitVectors(UP, dir.normalize()); m.scale.set(1, Math.max(L, .001), 1); };
  return m;
}
export function beam(len, half, color, opacity = .32, ring = .4) {
  // translucent cone with its apex at the origin, opening along -Y; aim with .aim(from, to)
  const geo = new THREE.ConeGeometry(Math.tan(half) * len, len, 40, 1, true); geo.translate(0, -len / 2, 0);
  const cone = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, alphaMap: gradient(), depthWrite: false, side: THREE.DoubleSide }));
  const rings = [], rm = [];
  for (let i = 0; i < 4; i++) {
    const mm = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .5, depthWrite: false, side: THREE.DoubleSide });
    const ring = new THREE.Mesh(new THREE.RingGeometry(.9, 1, 48), mm); ring.rotation.x = Math.PI / 2; rings.push(ring); rm.push(mm);
    const holder = new THREE.Group(); holder.add(ring); cone.add(holder); ring.holder = holder;
  }
  const g = group(cone); g.len = len;
  g.aim = (from, to) => { g.position.copy(from); g.quaternion.setFromUnitVectors(V(0, -1, 0), V().subVectors(to, from).normalize()); };
  g.tick = (t, speed = .6) => rings.forEach((r, i) => {
    const k = (t * speed + i / rings.length) % 1, d = k * len;
    r.holder.position.y = -d; const s = Math.max(.001, Math.tan(half) * d); r.scale.set(s, s, 1); rm[i].opacity = ring * Math.sin(Math.PI * k);
  });
  g.cone = cone; return g;
}
export function wedge(R, width, color, opacity = .35) {
  const geo = new THREE.CircleGeometry(R, 32, -width / 2, width); geo.rotateX(-Math.PI / 2);
  return new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, alphaMap: radial(), depthWrite: false, side: THREE.DoubleSide }));
}
export function rangeRing(r, color = '#9AA7B6', opacity = .5) {
  const m = new THREE.Mesh(new THREE.RingGeometry(r - .02, r + .02, 96), new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide }));
  m.rotation.x = -Math.PI / 2; m.position.y = .015; return m;
}
export function heart(color = C.red) {
  const s = new THREE.Shape(); s.moveTo(0, -.5); s.bezierCurveTo(-.1, -.35, -.6, -.1, -.5, .2); s.bezierCurveTo(-.42, .5, -.05, .5, 0, .25);
  s.bezierCurveTo(.05, .5, .42, .5, .5, .2); s.bezierCurveTo(.6, -.1, .1, -.35, 0, -.5);
  const geo = new THREE.ExtrudeGeometry(s, { depth: .18, bevelEnabled: true, bevelSize: .06, bevelThickness: .06, bevelSegments: 3 }); geo.center();
  return shadow(new THREE.Mesh(geo, mat(color, { roughness: .35, emissive: color, emissiveIntensity: .25 })));
}
export function xMark(size, color = C.red) {
  const g = new THREE.Group(), m = glow(color);
  for (const a of [Math.PI / 4, -Math.PI / 4]) { const b = new THREE.Mesh(new THREE.BoxGeometry(size, size * .2, size * .2), m); b.rotation.z = a; g.add(b); }
  return g;
}
