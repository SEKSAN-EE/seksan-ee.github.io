/* Monochrome canvas visuals: one small explainer loop per publication, plus the three research scenes.
   Every draw function has the signature (ctx, w, h, t, st) and may return { labels:[{key,x,y,v,t}] }.
   `st` is a per-canvas scratch object that is reset whenever the canvas is resized. */
(function () {
  'use strict';
  const INK = '#141517', INK2 = '#3B3F45', MID = '#6E737A', SOFT = '#A6ABB1';
  const LINE = 'rgba(20,21,23,.16)', HAIR = 'rgba(20,21,23,.075)';
  const FONT = 'Outfit, "IBM Plex Sans Thai", system-ui, sans-serif';
  const TAU = Math.PI * 2, D2R = Math.PI / 180;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const lerp = (a, b, k) => a + (b - a) * k;
  const ease = k => (k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
  const rgba = a => `rgba(20,21,23,${clamp(a, 0, 1).toFixed(3)})`;

  function rand(seed) { let s = seed % 2147483647; if (s <= 0) s += 2147483646; return () => (s = s * 16807 % 2147483647) / 2147483647; }
  function gauss(r) { let u = 0, v = 0; while (!u) u = r(); while (!v) v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * v); }
  function hash(x, y) { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); }

  function txt(c, s, x, y, o = {}) {
    c.font = `${o.w || 500} ${o.size || 11}px ${FONT}`; c.fillStyle = o.color || MID;
    c.textAlign = o.align || 'left'; c.textBaseline = o.base || 'alphabetic'; c.fillText(s, x, y);
  }
  function circ(c, x, y, r, fill, stroke, lw = 1, dash) {
    c.beginPath(); c.arc(x, y, Math.max(.1, r), 0, TAU);
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.setLineDash(dash || []); c.lineWidth = lw; c.strokeStyle = stroke; c.stroke(); c.setLineDash([]); }
  }
  function line(c, x1, y1, x2, y2, stroke, lw = 1, dash) {
    c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.setLineDash(dash || []); c.lineWidth = lw; c.strokeStyle = stroke; c.stroke(); c.setLineDash([]);
  }
  function rrect(c, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2)); c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
  }
  function pill(c, s, x, y, o = {}) {
    const size = o.size || 11; c.font = `600 ${size}px ${FONT}`;
    const tw = c.measureText(s).width, ph = size + 10, pw = tw + 18;
    const X = o.align === 'center' ? x - pw / 2 : o.align === 'right' ? x - pw : x;
    rrect(c, X, y - ph / 2, pw, ph, ph / 2); c.fillStyle = o.dark ? INK : 'rgba(255,255,255,.9)'; c.fill();
    if (!o.dark) { c.lineWidth = 1; c.strokeStyle = 'rgba(20,21,23,.1)'; c.stroke(); }
    txt(c, s, X + pw / 2, y + .5, { size, w: 600, color: o.dark ? '#fff' : INK, align: 'center', base: 'middle' });
  }
  function poly(c, pts, close = true) { c.beginPath(); pts.forEach((q, i) => (i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]))); if (close) c.closePath(); }
  function hull(pts) {
    const p = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]); if (p.length < 3) return p;
    const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); const lo = [], up = [];
    for (const q of p) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
    for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
    up.pop(); lo.pop(); return lo.concat(up);
  }
  function centroid(pts) { let x = 0, y = 0; pts.forEach(q => { x += q[0]; y += q[1]; }); return [x / pts.length, y / pts.length]; }
  function grow(pts, k) { const [cx, cy] = centroid(pts); return pts.map(q => [cx + (q[0] - cx) * k, cy + (q[1] - cy) * k]); }
  function drone(c, x, y, s, col = INK) {
    c.save(); c.translate(x, y); const lw = Math.max(1, s * .18);
    line(c, -s, -s, s, s, col, lw); line(c, -s, s, s, -s, col, lw);
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) circ(c, a * s, b * s, s * .55, null, col, Math.max(1, s * .15));
    rrect(c, -s * .42, -s * .42, s * .84, s * .84, s * .22); c.fillStyle = col; c.fill(); c.restore();
  }
  function radarIcon(c, x, y, s, ang = 0) {
    c.save(); c.translate(x, y); c.rotate(ang);
    rrect(c, -s * .5, -s * .7, s, s * 1.4, s * .25); c.fillStyle = INK; c.fill();
    circ(c, 0, 0, s * .22, '#fff'); c.restore();
  }
  function waves(c, x, y, dir, t, n, len, spread = .5) {
    for (let i = 0; i < n; i++) {
      const k = ((t * .9 + i / n) % 1); const r = len * k;
      c.beginPath(); c.arc(x, y, r, dir - spread, dir + spread); c.lineWidth = 1.2; c.strokeStyle = rgba(.45 * (1 - k)); c.stroke();
    }
  }
  function sub(c, x, y, w, h, fn) {
    c.save(); c.translate(x, y); const out = fn(w, h) || {}; c.restore();
    if (out.labels) out.labels.forEach(l => { l.x += x; l.y += y; });
    return out;
  }

  /* ---------------- PPI scope (azimuth-range map from a scanning radar) ---------------- */
  function ppi(c, w, h, t, st, o) {
    const { cx, cy, R } = o, full = !!o.full;
    const a0 = full ? 0 : o.span[0], a1 = full ? 360 : o.span[1], span = a1 - a0;
    const P = (az, r) => [cx + r * R * Math.sin(az * D2R), cy - r * R * Math.cos(az * D2R)];
    const labels = [];

    // grid
    for (let k = 1; k <= 4; k++) {
      c.beginPath();
      if (full) c.arc(cx, cy, R * k / 4, 0, TAU); else c.arc(cx, cy, R * k / 4, (a0 - 90) * D2R, (a1 - 90) * D2R);
      c.lineWidth = 1; c.strokeStyle = k === 4 ? LINE : HAIR; c.stroke();
    }
    const step = full ? 30 : 20;
    for (let a = a0; a <= a1 + .01; a += step) { const [x, y] = P(a, 1); line(c, cx, cy, x, y, a === a0 || a === a1 ? LINE : HAIR, 1); }
    if (o.ticks) {
      for (let a = 0; a < 360; a += 5) { const [x1, y1] = P(a, 1), [x2, y2] = P(a, a % 30 ? 1.02 : 1.04); line(c, x1, y1, x2, y2, a % 30 ? HAIR : LINE, 1); }
      for (let a = 0; a < 360; a += 30) { const [x, y] = P(a, 1.1); txt(c, a + '°', x, y, { size: 10.5, color: SOFT, align: 'center', base: 'middle' }); }
      if (R > 170) for (let k = 1; k <= 4; k++) { const [x, y] = P(90, k / 4); txt(c, (k * 250) + ' m', x + 4, y - 4, { size: 10, color: SOFT }); }
    }

    // sweep with afterglow
    const sweep = full ? (t * 360 / o.rev) % 360 : a0 + ((t / o.rev) % 1) * span;
    const N = 30, da = full ? 1.6 : 1.2;
    for (let i = 0; i < N; i++) {
      const a = sweep - i * da; if (!full && a - da < a0) break;
      c.beginPath(); c.moveTo(cx, cy); c.arc(cx, cy, R, (a - da - 90) * D2R, (a - 90) * D2R); c.closePath();
      c.fillStyle = rgba(.12 * (1 - i / N)); c.fill();
    }
    const [sx, sy] = P(sweep, 1); line(c, cx, cy, sx, sy, rgba(.6), 1.2);
    const age = az => { let d = sweep - az; if (full) { d = ((d % 360) + 360) % 360; return d / 360; } if (d < 0) d += span; return clamp(d / span, 0, 1); };

    // static clutter: clustered scattering points + (β-expanded) convex hull
    if (!st.cl) {
      const r = rand(o.seed || 11);
      st.cl = o.clusters.map(k => {
        const pts = []; for (let i = 0; i < k.n; i++) pts.push([k.az + gauss(r) * k.saz, clamp(k.r + gauss(r) * k.sr, .06, .97)]);
        const scr = pts.map(q => P(q[0], q[1])); return { pts, scr, h: hull(scr) };
      });
    }
    const beta = o.beta ? 1.1 + .1 * (.5 + .5 * Math.sin(t * 1.3)) : 1.14;
    st.cl.forEach((k, j) => {
      if (o.hull !== false) {
        const hp = grow(k.h, beta); poly(c, hp); c.fillStyle = 'rgba(20,21,23,.05)'; c.fill();
        c.setLineDash([4, 4]); c.strokeStyle = rgba(.4); c.lineWidth = 1; c.stroke(); c.setLineDash([]);
        if (o.labelCluster === j) { const [x, y] = centroid(hp); labels.push({ key: 'clutter', x, y: Math.min(...hp.map(q => q[1])), v: 'Static clutter', t: o.beta ? 'β-expanded convex hull' : 'cluster boundary' }); }
      }
      k.pts.forEach((q, i) => { const a = 1 - .75 * age(q[0]); const [x, y] = k.scr[i]; c.fillStyle = `rgba(105,110,117,${a.toFixed(3)})`; c.fillRect(x - 1.4, y - 1.4, 2.8, 2.8); });
    });

    // ghost target (multipath): appears, then is suppressed
    if (o.ghost) {
      const [gaz, gr] = o.ghost(t), [gx, gy] = P(gaz, gr), g = (t % 8) / 8, s = Math.max(3.5, R * .028);
      const a = g < .55 ? .85 : .85 * (1 - (g - .55) / .45);
      circ(c, gx, gy, s * 1.5, null, rgba(a * .7), 1.2, [3, 3]);
      if (g >= .55) { line(c, gx - s, gy - s, gx + s, gy + s, rgba(a), 1.4); line(c, gx - s, gy + s, gx + s, gy - s, rgba(a), 1.4); }
      if (o.ghostLabel !== false) labels.push({ key: 'ghost', x: gx, y: gy - s * 1.6, v: g < .55 ? 'Ghost?' : 'Ghost', t: g < .55 ? 'wall multipath' : 'suppressed', hide: a < .2 });
    }

    // the UAV and its detection history
    if (o.uav) {
      const hist = [];
      for (let k = 14; k >= 0; k--) { const [az, r] = o.uav(t - k * .35); hist.push(P(az, r)); }
      c.beginPath(); hist.forEach((q, i) => (i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])));
      c.strokeStyle = rgba(.25); c.lineWidth = 1.2; c.setLineDash([2, 3]); c.stroke(); c.setLineDash([]);
      hist.forEach((q, i) => { if (i < hist.length - 1 && i % 2 === 0) circ(c, q[0], q[1], 1.8, rgba(.15 + .5 * i / hist.length)); });
      const [az, r] = o.uav(t), [ux, uy] = P(az, r), s = clamp(R * .03, 3.2, 8.5);
      const ag = age(az); if (ag < .12) circ(c, ux, uy, s * (1.6 + ag * 22), null, rgba(.5 * (1 - ag / .12)), 1.2);
      drone(c, ux, uy, s);
      labels.push({ key: 'uav', x: ux, y: uy - s * 1.6, v: `${Math.round(r * 1000)}<small>m</small>`, t: `UAV · ${Math.round(((az % 360) + 360) % 360)}°` });
    }
    radarIcon(c, cx, cy, Math.max(6, R * .04));
    return { labels, sweep };
  }

  const SECTOR_CLUSTERS = [
    { az: -40, r: .64, saz: 6, sr: .06, n: 30 }, { az: 6, r: .82, saz: 5, sr: .04, n: 26 }, { az: 42, r: .56, saz: 7, sr: .06, n: 30 }
  ];
  const sectorUAV = t => [-8 + 20 * Math.sin(t * .35), .4 + .07 * Math.sin(t * .5)];

  const VIZ = {};

  /* J2: boundary estimation: β-expanded hull around clutter, UAV outside it */
  VIZ.boundary = (c, w, h, t, st) => {
    const R = Math.min(h * .84, w * .58);
    const o = ppi(c, w, h, t, st, { cx: w * .5, cy: h * .93, R, span: [-66, 66], rev: 4.2, clusters: SECTOR_CLUSTERS, uav: sectorUAV, beta: true, labelCluster: 2, seed: 5 });
    if (w > 420) txt(c, 'β', w * .5 + R * .56 * Math.sin(42 * D2R) + 30, h * .93 - R * .56 * Math.cos(42 * D2R) - 4, { size: 15, w: 600, color: INK2 });
    return o;
  };

  /* J1: detection + classification: clutter hull, then an LSTM reads the trajectory */
  VIZ.classify = (c, w, h, t, st) => {
    const lw = w * .64, R = Math.min(h * .84, lw * .6);
    const cx = lw * .52, cy = h * .93;
    const out = ppi(c, w, h, t, st, { cx, cy, R, span: [-66, 66], rev: 4.2, clusters: SECTOR_CLUSTERS, uav: sectorUAV, labelCluster: -1, seed: 9 });
    // the sequence window feeding the LSTM
    const P = (az, r) => [cx + r * R * Math.sin(az * D2R), cy - r * R * Math.cos(az * D2R)];
    const seq = [3, 2, 1, 0].map(k => P(...sectorUAV(t - k * .7)));
    const bx = w * .8, cw = clamp(w * .075, 14, 46), gap = (h * .62) / 4, by0 = h * .16;
    const pulse = (t * .9) % 1;
    for (let i = 0; i < 4; i++) {
      const y = by0 + i * gap; const [px, py] = seq[i];
      line(c, px, py, bx - cw / 2, y + cw * .35, rgba(.12), 1, [2, 3]);
      rrect(c, bx - cw / 2, y, cw, cw * .7, cw * .2); c.fillStyle = 'rgba(255,255,255,.92)'; c.fill(); c.strokeStyle = rgba(.55); c.lineWidth = 1.2; c.stroke();
      const on = Math.abs(pulse * 4 - i - .5) < .5; if (on) { rrect(c, bx - cw / 2 + 3, y + 3, cw - 6, cw * .7 - 6, cw * .14); c.fillStyle = INK; c.fill(); }
      if (i < 3) line(c, bx, y + cw * .7, bx, y + gap, rgba(.45), 1.2);
      if (w > 420) txt(c, 'LSTM', bx + cw * .75, y + cw * .45, { size: 11, color: SOFT, base: 'middle' });
    }
    const oy = by0 + 4 * gap - gap * .15;
    line(c, bx, by0 + 3 * gap + cw * .7, bx, oy - 10, rgba(.45), 1.2);
    pill(c, 'UAV', bx, oy, { dark: pulse > .8 || pulse < .05, align: 'center', size: w > 420 ? 13 : 10 });
    out.labels = out.labels.filter(l => l.key === 'uav');
    return out;
  };

  /* J3: ghost-target suppression: side view, wall multipath creates a ghost behind the building */
  VIZ.ghost = (c, w, h, t, st) => {
    const gy = h * .84, wx = w * .66, bw = w * .2, bt = h * .22, s = clamp(h * .035, 3.5, 9);
    const rx = w * .09, ry = gy - h * .1;
    // ground and building (point cloud on the façade, as the PW-MLP sees it)
    line(c, 0, gy, w, gy, LINE, 1);
    for (let x = 0; x < w; x += 14) line(c, x, gy, x - 8, gy + 8, HAIR, 1);
    c.fillStyle = 'rgba(20,21,23,.06)'; c.fillRect(wx, bt, bw, gy - bt);
    const rows = Math.round((gy - bt) / 10), cols = Math.round(bw / 10);
    for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) {
      const k = (Math.sin(t * 1.4 - i * .3) + 1) / 2;
      c.fillStyle = `rgba(105,110,117,${(.25 + .45 * k * (j === 0 ? 1 : .5)).toFixed(3)})`;
      c.fillRect(wx + j * (bw / cols) - 1, bt + i * ((gy - bt) / rows) - 1, 2, 2);
    }
    radarIcon(c, rx, ry, clamp(h * .05, 6, 12));
    // UAV and its mirror image across the wall
    const ux = w * (.4 + .09 * Math.sin(t * .6)), uy = h * (.3 + .06 * Math.sin(t * .9));
    const gx = 2 * wx - ux, gyy = uy;
    const g = (t % 7) / 7, ghostA = g < .55 ? .9 : .9 * (1 - (g - .55) / .45);
    // multipath: radar -> wall -> UAV
    const k = (wx - rx) / (gx - rx), mx = wx, my = ry + (gyy - ry) * k;
    line(c, rx, ry, mx, my, rgba(.3 * ghostA + .05), 1, [3, 4]);
    line(c, mx, my, ux, uy, rgba(.3 * ghostA + .05), 1, [3, 4]);
    line(c, rx, ry, ux, uy, rgba(.35), 1);
    circ(c, mx, my, 2.5, rgba(.5));
    // trail of the real UAV (kept by the LSTM)
    for (let i = 10; i > 0; i--) { const tt = t - i * .3; circ(c, w * (.4 + .09 * Math.sin(tt * .6)), h * (.3 + .06 * Math.sin(tt * .9)), 1.6, rgba(.08 + .04 * (10 - i))); }
    drone(c, ux, uy, s);
    circ(c, gx, gyy, s * 1.5, null, rgba(ghostA * .7), 1.2, [3, 3]);
    if (g >= .55) { line(c, gx - s, gyy - s, gx + s, gyy + s, rgba(ghostA), 1.5); line(c, gx - s, gyy + s, gx + s, gyy - s, rgba(ghostA), 1.5); }
    if (w > 300) {
      txt(c, 'building', wx + bw / 2, gy - 8, { size: 10.5, color: MID, align: 'center' });
    }
    return { labels: [
      { key: 'uav', x: ux, y: uy - s * 1.7, v: 'UAV', t: 'real target' },
      { key: 'ghost', x: gx, y: gyy - s * 1.7, v: g < .55 ? 'Ghost' : 'Removed', t: g < .55 ? 'mirror image' : 'by PW-MLP + LSTM', hide: ghostA < .2 }
    ] };
  };

  /* J4: human activity recognition: posture changes, poles of the slow-time signal move */
  const POSE = {
    sit: { hd: [-.02, .84], nk: [-.04, .73], hp: [-.1, .42], kl: [.13, .44], fl: [.15, 0], kr: [.17, .43], fr: [.19, 0], el: [-.02, .56], hl: [.12, .48], er: [.01, .56], hr: [.14, .47] },
    lie: { hd: [.47, .08], nk: [.36, .07], hp: [.02, .07], kl: [-.2, .07], fl: [-.42, .05], kr: [-.21, .06], fr: [-.43, .04], el: [.22, .1], hl: [.1, .13], er: [.24, .04], hr: [.12, .02] },
    fall: { hd: [.3, .5], nk: [.22, .43], hp: [.02, .3], kl: [-.12, .2], fl: [-.24, .02], kr: [.08, .15], fr: [-.05, 0], el: [.33, .52], hl: [.42, .62], er: [.12, .54], hr: [.2, .66] }
  };
  function walkPose(ph) {
    const s = Math.sin(ph), cz = Math.cos(ph);
    return { hd: [0, .93], nk: [0, .82], hp: [0, .5 + .01 * cz], kl: [.09 * s + .02, .26], fl: [.17 * s, Math.max(0, -cz) * .03], kr: [-.09 * s + .02, .26], fr: [-.17 * s, Math.max(0, cz) * .03], el: [-.06 * s, .66], hl: [-.13 * s, .52], er: [.06 * s, .66], hr: [.13 * s, .52] };
  }
  const HAR_KEYS = [[0, 'walk'], [2.4, 'walk'], [3, 'sit'], [4.6, 'sit'], [5.2, 'walk'], [6.4, 'walk'], [6.78, 'fall'], [7.15, 'lie'], [9.3, 'lie'], [10, 'walk']];
  const POLES = {
    walk: [[0, .97], [.55, .92], [-.55, .92], [1.15, .86], [-1.15, .86]],
    sit: [[0, .99], [.14, .95], [-.14, .95], [.32, .9], [-.32, .9]],
    lie: [[0, .995], [.05, .97], [-.05, .97], [.16, .94], [-.16, .94]],
    fall: [[0, .9], [1.45, .84], [-1.45, .84], [2.25, .78], [-2.25, .78]]
  };
  function harState(t) {
    const tt = t % 10; let i = 0; while (i < HAR_KEYS.length - 2 && tt >= HAR_KEYS[i + 1][0]) i++;
    const [t0, a] = HAR_KEYS[i], [t1, b] = HAR_KEYS[i + 1], m = ease(clamp((tt - t0) / (t1 - t0), 0, 1));
    const pa = a === 'walk' ? walkPose(t * 4.6) : POSE[a], pb = b === 'walk' ? walkPose(t * 4.6) : POSE[b];
    const pose = {}; for (const j in pa) pose[j] = [lerp(pa[j][0], pb[j][0], m), lerp(pa[j][1], pb[j][1], m)];
    let act = m < .5 ? a : b; if (tt >= 6.55 && tt < 7.9) act = 'fall';
    const sitW = (a === 'sit' ? 1 - m : 0) + (b === 'sit' ? m : 0);
    return { pose, act, sitW };
  }
  const ACT_NAME = { walk: 'Walking', sit: 'Sitting', lie: 'Lying down', fall: 'Fall detected' };
  VIZ.har = (c, w, h, t, st) => {
    const { pose, act, sitW } = harState(t);
    const wide = w > 300 && h > 200;
    const ox = w * .3, oy = h * .8, H = Math.min(h * .6, w * .42);
    const X = p => ox + p[0] * H, Y = p => oy - p[1] * H;
    line(c, w * .04, oy, w * .56, oy, LINE, 1);
    // radar on the wall, illuminating the person
    const rx = w * .05, ry = oy - H * .7; radarIcon(c, rx, ry, clamp(H * .07, 5, 11)); waves(c, rx, ry, 0, t, 3, ox - rx - H * .15, .45);
    // stool while sitting
    if (sitW > .02) {
      c.globalAlpha = sitW; const sx = ox - .2 * H, sw = .3 * H, sy = oy - .4 * H;
      line(c, sx, sy, sx + sw, sy, rgba(.35), 2); line(c, sx + 4, sy, sx + 4, oy, rgba(.25), 1.5); line(c, sx + sw - 4, sy, sx + sw - 4, oy, rgba(.25), 1.5); c.globalAlpha = 1;
    }
    const lw = clamp(H * .035, 1.8, 5); c.lineCap = 'round'; c.lineJoin = 'round';
    const limb = (...js) => { c.beginPath(); js.forEach((j, i) => (i ? c.lineTo(X(pose[j]), Y(pose[j])) : c.moveTo(X(pose[j]), Y(pose[j])))); c.lineWidth = lw; c.strokeStyle = INK; c.stroke(); };
    limb('hp', 'kr', 'fr'); limb('nk', 'er', 'hr'); limb('nk', 'hp'); limb('hp', 'kl', 'fl'); limb('nk', 'el', 'hl');
    circ(c, X(pose.hd), Y(pose.hd), H * .07, INK); c.lineCap = 'butt';
    // pole plot (z-plane)
    const zx = w * .77, zy = h * .44, zr = Math.min(w * .17, h * .33);
    circ(c, zx, zy, zr, 'rgba(255,255,255,.6)', LINE, 1);
    line(c, zx - zr * 1.15, zy, zx + zr * 1.15, zy, HAIR, 1); line(c, zx, zy - zr * 1.15, zx, zy + zr * 1.15, HAIR, 1);
    circ(c, zx + zr, zy, 3.5, null, INK, 1.2);
    const target = POLES[act]; st.poles = st.poles || target.map(p => p.slice());
    st.poles.forEach((p, i) => { p[0] = lerp(p[0], target[i][0] + (act === 'walk' ? .12 * Math.sin(t * 4 + i) : 0), .08); p[1] = lerp(p[1], target[i][1], .08); });
    const ps = clamp(zr * .07, 2.5, 5);
    st.poles.forEach(([a, r]) => { const px = zx + r * zr * Math.cos(a), py = zy - r * zr * Math.sin(a); line(c, px - ps, py - ps, px + ps, py + ps, INK, 1.6); line(c, px - ps, py + ps, px + ps, py - ps, INK, 1.6); });
    if (wide) { txt(c, 'pole domain', zx, zy + zr + 22, { size: 12, color: MID, align: 'center' }); txt(c, '0 Hz', zx + zr + 8, zy - 8, { size: 11, color: MID }); }
    else txt(c, 'poles', zx, zy + zr + 13, { size: 9.5, color: SOFT, align: 'center' });
    if (!wide) pill(c, ACT_NAME[act], ox, oy + 13, { align: 'center', size: 9.5, dark: act === 'fall' });
    return { labels: [{ key: 'act', x: ox + (act === 'lie' ? H * .1 : 0), y: Y(pose.hd) - H * .1, v: ACT_NAME[act], t: '60 GHz · on-device' }], act };
  };

  /* C1: heart rate: spectrogram with a breathing harmonic; Viterbi path follows the heartbeat */
  const hrF = tau => .42 + .07 * Math.sin(tau * .07) + .03 * Math.sin(tau * .23);
  const hhF = tau => .66 + .025 * Math.sin(tau * .11);
  const hhA = tau => .5 + .5 * Math.sin(tau * .21);
  const vnoise = (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, sx = xf * xf * (3 - 2 * xf), sy = yf * yf * (3 - 2 * yf);
    return lerp(lerp(hash(xi, yi), hash(xi + 1, yi), sx), lerp(hash(xi, yi + 1), hash(xi + 1, yi + 1), sx), sy);
  };
  VIZ.heart = (c, w, h, t, st) => {
    const wide = w > 240 && h > 170, padL = wide ? 40 : 8, padB = wide ? 44 : 8, padT = wide ? 10 : 8, padR = 8;
    const W = w - padL - padR, Hh = h - padT - padB, cols = wide ? Math.round(W / 6) : 40, rows = wide ? Math.round(Hh / 6) : 24;
    const cw = W / cols, ch = Hh / rows, speed = 5, shift = t * speed, f0 = Math.floor(shift), fr = shift - f0;
    for (let i = -1; i <= cols; i++) {
      const tau = f0 + i, x = padL + (i - fr) * cw;
      if (x + cw < padL || x > padL + W) continue;
      const fc = hrF(tau), fh = hhF(tau), ah = hhA(tau);
      for (let j = 0; j < rows; j++) {
        const f = (j + .5) / rows;
        let v = .85 * Math.exp(-Math.pow((f - fc) / .035, 2)) + (.35 + .6 * ah) * Math.exp(-Math.pow((f - fh) / .03, 2)) + .3 * Math.pow(vnoise(tau / 3, f * 9), 2) * (1 - f * .4) + .05 * hash(tau, j);
        v = clamp(v, 0, 1);
        c.fillStyle = `rgba(20,21,23,${(v * .72).toFixed(3)})`;
        const xx = Math.max(padL, x), ww = Math.min(x + cw, padL + W) - xx;
        if (ww > 0) c.fillRect(xx, padT + Hh - (j + 1) * ch, ww + .3, ch + .3);
      }
    }
    const fy = f => padT + Hh - f * Hh, fx = i => padL + (i - fr) * cw + cw / 2;
    // naive FFT peak: jumps to the harmonic when it is strong
    for (let i = 0; i < cols; i += wide ? 3 : 2) {
      const tau = f0 + i, wrong = hhA(tau) > .62; const f = wrong ? hhF(tau) : hrF(tau);
      circ(c, fx(i), fy(f), wide ? 3.4 : 2.2, 'rgba(255,255,255,.9)', wrong ? INK : rgba(.45), 1.1);
    }
    // continuity-constrained (Viterbi) track
    c.beginPath(); for (let i = 0; i < cols; i++) { const x = fx(i), y = fy(hrF(f0 + i)); i ? c.lineTo(x, y) : c.moveTo(x, y); }
    c.lineWidth = wide ? 5 : 3.5; c.strokeStyle = 'rgba(255,255,255,.95)'; c.stroke(); c.lineWidth = wide ? 2.2 : 1.6; c.strokeStyle = INK; c.stroke();
    const lx = fx(cols - 1), ly = fy(hrF(f0 + cols - 1)); circ(c, lx, ly, wide ? 4.5 : 3, INK);
    if (wide) {
      for (const [f, s] of [[.2, '60'], [.42, '75'], [.66, '95'], [.88, '115']]) txt(c, s, padL - 8, fy(f) + 4, { size: 10.5, color: SOFT, align: 'right' });
      txt(c, 'BPM', padL - 8, padT + 6, { size: 10, color: SOFT, align: 'right' });
      txt(c, 'time →', padL + W, padT + Hh + 14, { size: 11, color: SOFT, align: 'right' });
      c.fillStyle = INK; c.fillRect(padL, h - 22, 16, 2.4); txt(c, 'H-CATS track', padL + 22, h - 17, { size: 11.5, color: INK2 });
      const lx2 = padL + Math.min(130, W * .42); circ(c, lx2, h - 21, 3.4, '#fff', INK, 1.1); txt(c, W > 420 ? 'FFT peak (jumps to breathing harmonic)' : 'FFT peak', lx2 + 10, h - 17, { size: 11.5, color: INK2 });
    }
    const bpm = Math.round(60 + (hrF(f0 + cols - 1) - .2) * 68);
    return { labels: [{ key: 'hr', x: lx, y: ly - 8, v: `${bpm}<small>BPM</small>`, t: 'heart rate · contactless' }] };
  };

  /* C2: reflective metasurface: incident wave is redirected to an anomalous angle, around a wall */
  VIZ.ris = (c, w, h, t, st) => {
    const wide = w > 420;
    const sy = h * .84, x0 = w * .18, x1 = w * .64, n = wide ? 20 : 12, cw = (x1 - x0) / n;
    const src = [w * .11, h * .14], mid = [(x0 + x1) / 2, sy];
    const tgt = [w * .91, h * .52], wall = { x: w * .74, y0: 0, y1: h * .46, wd: Math.max(8, w * .05) };
    // wall + blocked direct path
    c.fillStyle = 'rgba(20,21,23,.1)'; c.fillRect(wall.x, wall.y0, wall.wd, wall.y1);
    const kx = (wall.x - src[0]) / (tgt[0] - src[0]), by = src[1] + (tgt[1] - src[1]) * kx;
    line(c, src[0], src[1], wall.x, by, rgba(.3), 1, [3, 4]);
    const xs = 5; line(c, wall.x - xs - 4, by - xs, wall.x + xs - 4, by + xs, INK, 1.6); line(c, wall.x - xs - 4, by + xs, wall.x + xs - 4, by - xs, INK, 1.6);
    // specular direction (for comparison)
    const spec = [mid[0] + (mid[0] - src[0]), src[1]];
    line(c, mid[0], mid[1], spec[0], spec[1], rgba(.18), 1, [2, 4]);
    if (wide) { txt(c, 'mirror (specular)', spec[0] + 8, spec[1] + 4, { size: 11, color: SOFT }); txt(c, 'building', wall.x + wall.wd / 2, wall.y1 - 10, { size: 10.5, color: MID, align: 'center' }); }
    // beams
    const beam = (a, b, alpha, spread) => {
      const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L, nx = -uy, ny = ux;
      const g = c.createLinearGradient(a[0], a[1], b[0], b[1]); g.addColorStop(0, rgba(alpha)); g.addColorStop(1, rgba(alpha * .25));
      c.beginPath(); c.moveTo(a[0] + nx * spread * .25, a[1] + ny * spread * .25); c.lineTo(b[0] + nx * spread, b[1] + ny * spread);
      c.lineTo(b[0] - nx * spread, b[1] - ny * spread); c.lineTo(a[0] - nx * spread * .25, a[1] - ny * spread * .25); c.closePath(); c.fillStyle = g; c.fill();
      // travelling wavefronts
      for (let i = 0; i < 6; i++) {
        const k = ((t * .55 + i / 6) % 1), px = a[0] + dx * k, py = a[1] + dy * k, sp = spread * (.25 + .75 * k);
        line(c, px + nx * sp, py + ny * sp, px - nx * sp, py - ny * sp, rgba(.55 * Math.sin(Math.PI * k)), 1.4);
      }
    };
    beam(src, mid, .14, h * .1);
    beam(mid, tgt, .16, h * .08);
    // metasurface cells: phase gradient shown as gray levels
    for (let i = 0; i < n; i++) {
      const ph = ((i / 4 - t * .15) % 1 + 1) % 1;
      rrect(c, x0 + i * cw + 1, sy, cw - 2, cw - 2, 2); c.fillStyle = `rgba(20,21,23,${(.12 + .7 * ph).toFixed(3)})`; c.fill();
    }
    line(c, x0 - 6, sy + cw + 2, x1 + 6, sy + cw + 2, LINE, 1);
    radarIcon(c, src[0], src[1], clamp(h * .05, 6, 12), Math.atan2(mid[1] - src[1], mid[0] - src[0]) - Math.PI / 2);
    drone(c, tgt[0], tgt[1], clamp(h * .03, 3.5, 8));
    if (!wide) txt(c, 'NLOS', tgt[0], tgt[1] + 18, { size: 9.5, color: MID, align: 'center' });
    else { txt(c, 'Radar', src[0] + 18, src[1] - 2, { size: 13, w: 600, color: INK }); txt(c, '10 GHz', src[0] + 18, src[1] + 13, { size: 11, color: MID }); }
    return { labels: [
      { key: 'ms', x: mid[0], y: sy - 8, v: 'Metasurface', t: 'low-cost FR-4' },
      { key: 'tgt', x: tgt[0], y: tgt[1] - 16, v: 'Target', t: 'no line of sight' }
    ] };
  };

  /* C3: fan vs curtain: periodic vs non-periodic motion via autocorrelation peak strength */
  VIZ.periodic = (c, w, h, t, st) => {
    const wide = w > 420, top = h * .1, plotH = h * .3;
    const fx = w * .27, fy = h * .34, fr = Math.min(w * .13, h * .22);
    const cxr = w * .73;
    // fan: points on three rotating blades
    circ(c, fx, fy, fr * 1.08, null, HAIR, 1);
    for (let b = 0; b < 3; b++) for (let k = 1; k <= 7; k++) {
      const a = t * 3.2 + b * TAU / 3 + k * .05, r = fr * k / 7;
      c.fillStyle = rgba(.25 + .6 * k / 7); c.fillRect(fx + r * Math.cos(a) - 1.5, fy + r * Math.sin(a) - 1.5, 3, 3);
    }
    circ(c, fx, fy, 3, INK);
    // curtain: points along a swaying cloth edge
    for (let k = 0; k < 18; k++) {
      const y = fy - fr + k * (fr * 2 / 17);
      const sway = Math.sin(t * 1.3 + k * .35) * fr * .18 + Math.sin(t * .47 + k * .9) * fr * .12 * (k / 17);
      c.fillStyle = rgba(.35 + .4 * (k % 3) / 2); c.fillRect(cxr + sway - 1.5, y - 1.5, 3, 3);
      c.fillStyle = rgba(.18); c.fillRect(cxr - fr * .35 + sway * .6 - 1.2, y - 1.2, 2.4, 2.4);
    }
    line(c, cxr - fr * .6, fy - fr - 6, cxr + fr * .4, fy - fr - 6, LINE, 2);
    // autocorrelation traces
    const py = h * .9, ph = Math.min(plotH, h * .32), prog = (t * .25) % 1.3;
    const trace = (x0, x1, fn) => {
      line(c, x0, py, x1, py, LINE, 1);
      c.beginPath(); const N = 80, lim = Math.min(1, prog) * N;
      for (let i = 0; i <= lim; i++) { const k = i / N, x = lerp(x0, x1, k), y = py - fn(k) * ph; i ? c.lineTo(x, y) : c.moveTo(x, y); }
      c.lineWidth = 1.6; c.strokeStyle = INK; c.stroke();
    };
    const fan = k => Math.max(0, Math.cos(k * TAU * 4)) * (1 - k * .35);
    const cur = k => Math.max(0, (1 - k * 6)) + .12 * Math.max(0, Math.sin(k * 37) * Math.sin(k * 13));
    trace(w * .08, w * .46, fan); trace(w * .54, w * .92, cur);
    if (prog > 1) {
      [.25, .5, .75].forEach(k => circ(c, lerp(w * .08, w * .46, k), py - fan(k) * ph, 2.8, '#fff', INK, 1.2));
    }
    if (wide) {
      txt(c, 'autocorrelation', w * .08, py + 18, { size: 11, color: SOFT });
      txt(c, 'autocorrelation', w * .54, py + 18, { size: 11, color: SOFT });
    } else {
      txt(c, 'fan', fx, top + 2, { size: 10, color: MID, align: 'center', w: 600 });
      txt(c, 'curtain', cxr, top + 2, { size: 10, color: MID, align: 'center', w: 600 });
    }
    return { labels: [
      { key: 'fan', x: fx, y: fy - fr * 1.15, v: 'Fan', t: 'periodic · strong peaks' },
      { key: 'cur', x: cxr, y: fy - fr - 10, v: 'Curtain', t: 'non-periodic · weak peaks' }
    ] };
  };

  /* C4: restricted area: person walks a loop through a guarded zone */
  VIZ.zone = (c, w, h, t, st) => {
    const wide = w > 420, m = Math.min(w, h) * .08;
    const room = { x: m, y: m * .8, w: w - 2 * m, h: h - 1.6 * m };
    rrect(c, room.x, room.y, room.w, room.h, 10); c.strokeStyle = LINE; c.lineWidth = 1; c.stroke();
    const rx = room.x + room.w / 2, ry = room.y + 2;
    // field of view
    c.beginPath(); c.moveTo(rx, ry); c.arc(rx, ry, room.h * 1.05, (90 - 58) * D2R, (90 + 58) * D2R); c.closePath(); c.fillStyle = 'rgba(20,21,23,.035)'; c.fill();
    radarIcon(c, rx, ry + 4, clamp(h * .045, 5, 10), Math.PI / 2);
    // zone
    const z = { x: room.x + room.w * .58, y: room.y + room.h * .45, w: room.w * .3, h: room.h * .42 };
    const p = [room.x + room.w * (.45 + .3 * Math.sin(t * .55)), room.y + room.h * (.55 + .28 * Math.sin(t * 1.1 + .6))];
    const inside = p[0] > z.x && p[0] < z.x + z.w && p[1] > z.y && p[1] < z.y + z.h;
    rrect(c, z.x, z.y, z.w, z.h, 8); c.fillStyle = inside ? 'rgba(20,21,23,.16)' : 'rgba(20,21,23,.03)'; c.fill();
    c.setLineDash([5, 4]); c.strokeStyle = inside ? INK : rgba(.45); c.lineWidth = inside ? 1.6 : 1.1; c.stroke(); c.setLineDash([]);
    if (wide) txt(c, 'restricted area', z.x + 10, z.y + 18, { size: 11.5, color: inside ? INK : MID, w: 600 });
    // trail + point cloud
    for (let i = 16; i > 0; i--) { const tt = t - i * .18; circ(c, room.x + room.w * (.45 + .3 * Math.sin(tt * .55)), room.y + room.h * (.55 + .28 * Math.sin(tt * 1.1 + .6)), 1.5, rgba(.04 + .02 * (16 - i))); }
    const r = rand(Math.floor(t * 8) + 3), sp = Math.min(w, h) * .035;
    for (let i = 0; i < 9; i++) { c.fillStyle = rgba(.35); c.fillRect(p[0] + gauss(r) * sp - 1.2, p[1] + gauss(r) * sp - 1.2, 2.4, 2.4); }
    circ(c, p[0], p[1], clamp(h * .025, 3, 6), INK);
    if (!wide) pill(c, inside ? 'ALERT' : 'clear', z.x + z.w / 2, z.y + z.h + 12 > h - 6 ? z.y - 10 : z.y + z.h + 11, { align: 'center', size: 9.5, dark: inside });
    return { labels: [{ key: 'p', x: p[0], y: p[1] - 12, v: inside ? 'Intrusion' : 'Person', t: inside ? 'alarm raised' : 'tracked by point cloud' }], inside };
  };

  /* C5: spectrogram mapping: multipath ghosts before, one clean range line after */
  VIZ.spectro = (c, w, h, t, st) => {
    const wide = w > 420, pad = wide ? 30 : 8, gap = wide ? 26 : 10, top = wide ? 34 : 18;
    const pw = (w - 2 * pad - gap) / 2, ph = h - top - pad;
    const cols = wide ? 34 : 22, rows = wide ? 26 : 18, cw = pw / cols, ch = ph / rows;
    const prog = ((t * .22) % 1.25), shown = Math.min(cols, Math.floor(prog * cols));
    const rng = k => .15 + .6 * k; // drone flying away: range grows with time
    for (const side of [0, 1]) {
      const x0 = pad + side * (pw + gap);
      rrect(c, x0, top, pw, ph, 8); c.fillStyle = 'rgba(255,255,255,.55)'; c.fill(); c.strokeStyle = HAIR; c.stroke();
      for (let i = 0; i < shown; i++) {
        const k = i / cols, r0 = rng(k);
        for (let j = 0; j < rows; j++) {
          const f = (j + .5) / rows; let v;
          if (side === 0) v = .9 * Math.exp(-Math.pow((f - r0) / .04, 2)) + .55 * Math.exp(-Math.pow((f - r0 * 1.45) / .05, 2)) + .4 * Math.exp(-Math.pow((f - .3) / .05, 2)) + .35 * hash(i * 3.1, j * 1.7);
          else v = Math.exp(-Math.pow((f - r0) / .03, 2)) + .04 * hash(i, j);
          c.fillStyle = `rgba(20,21,23,${(clamp(v, 0, 1) * .8).toFixed(3)})`;
          c.fillRect(x0 + i * cw, top + ph - (j + 1) * ch, cw + .3, ch + .3);
        }
      }
      if (shown < cols) line(c, x0 + shown * cw, top, x0 + shown * cw, top + ph, rgba(.5), 1);
      if (side === 1 && shown > 1) {
        c.beginPath(); for (let i = 0; i < shown; i++) { const x = x0 + (i + .5) * cw, y = top + ph - rng(i / cols) * ph; i ? c.lineTo(x, y) : c.moveTo(x, y); }
        c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 3; c.stroke(); c.strokeStyle = INK; c.lineWidth = 1.4; c.stroke();
      }
      txt(c, side ? (wide ? 'after: envelope + normalization' : 'after') : (wide ? 'before: raw IF (multipath)' : 'before'), x0 + 2, top - (wide ? 12 : 6), { size: wide ? 12 : 9.5, color: side ? INK : MID, w: 600 });
    }
    const k = shown / cols, x = pad + pw + gap + Math.max(.5, shown - .5) * cw, y = top + ph - rng(Math.max(0, (shown - 1) / cols)) * ph;
    return { labels: [{ key: 'r', x, y: y - 6, v: `${Math.round(40 + k * 260)}<small>m</small>`, t: 'drone range', hide: shown < 2 }] };
  };

  /* C6: FMCW basics: triangle chirp out, delayed echo back, the frequency gap is the range */
  VIZ.chirp = (c, w, h, t, st) => {
    const wide = w > 420, pl = wide ? 46 : 10, pr = wide ? 20 : 10, pt = wide ? 24 : 12;
    const ifH = h * .2, pb = ifH + (wide ? 36 : 14), W = w - pl - pr, H = h - pt - pb;
    const P = 1, span = 2.2, off = (t * .18) % P, delay = .1 + .05 * Math.sin(t * .7);
    const tri = x => { const u = ((x % P) + P) % P / P; return u < .5 ? u * 2 : 2 - u * 2; };
    const X = s => pl + (s / span) * W, Y = f => pt + H - (.08 + .84 * f) * H;
    line(c, pl, pt + H, pl + W, pt + H, LINE, 1); line(c, pl, pt, pl, pt + H, LINE, 1);
    const curve = (d, col, lw, dash) => { c.beginPath(); for (let i = 0; i <= 200; i++) { const s = i / 200 * span; const y = Y(tri(s + off - d)); i ? c.lineTo(X(s), y) : c.moveTo(X(s), y); } c.setLineDash(dash || []); c.strokeStyle = col; c.lineWidth = lw; c.stroke(); c.setLineDash([]); };
    curve(0, INK, wide ? 2.2 : 1.6); curve(delay, rgba(.5), wide ? 2 : 1.4, [5, 4]);
    // beat frequency marker on a rising segment
    let s0 = .2; for (let s = .1; s < span - .2; s += .01) { const u = (((s + off) % P) + P) % P / P; if (u > .18 && u < .32) { s0 = s; break; } }
    const yT = Y(tri(s0 + off)), yR = Y(tri(s0 + off - delay));
    line(c, X(s0), yT, X(s0), yR, INK, 1.4);
    for (const [y, d] of [[yT, 1], [yR, -1]]) { c.beginPath(); c.moveTo(X(s0), y); c.lineTo(X(s0) - 4, y + 6 * d); c.lineTo(X(s0) + 4, y + 6 * d); c.closePath(); c.fillStyle = INK; c.fill(); }
    // IF (beat) signal
    const iy = h - ifH / 2 - (wide ? 14 : 4), fb = 6 + delay * 60;
    c.beginPath(); for (let i = 0; i <= 240; i++) { const s = i / 240; const y = iy + Math.sin((s * fb - t * 3) * TAU) * ifH * .38; i ? c.lineTo(pl + s * W, y) : c.moveTo(pl + s * W, y); }
    c.strokeStyle = rgba(.7); c.lineWidth = 1.2; c.stroke();
    if (wide) {
      txt(c, 'f', pl - 14, pt + 10, { size: 12, color: MID, w: 600, align: 'right' });
      txt(c, 'time', pl + W, pt + H + 16, { size: 11, color: SOFT, align: 'right' });
      txt(c, 'IF / beat signal', pl, h - 8, { size: 11, color: SOFT });
      c.fillStyle = INK; c.fillRect(pl + W - 210, pt - 14, 16, 2.4); txt(c, 'TX', pl + W - 188, pt - 9, { size: 11.5, color: INK2 });
      line(c, pl + W - 150, pt - 13, pl + W - 134, pt - 13, rgba(.5), 2, [4, 3]); txt(c, 'RX echo (delayed)', pl + W - 128, pt - 9, { size: 11.5, color: INK2 });
    } else txt(c, 'f_b', X(s0) + 6, (yT + yR) / 2 + 4, { size: 10, color: INK, w: 600 });
    return { labels: [{ key: 'fb', x: X(s0), y: Math.min(yT, yR) - 6, v: `f<small>b</small> ∝ R`, t: `range ≈ ${Math.round(delay * 4000)} m` }] };
  };

  /* -------- research scenes (index page) -------- */
  const SCENES = {
    uav(c, w, h, t, st, inset) {
      const top = inset.top, bot = inset.bottom, H = h - top - bot;
      const R = Math.min(w * .4, H * .43);
      return ppi(c, w, h, t, st, {
        full: true, cx: w * .5, cy: top + H / 2, R, rev: 6, ticks: true, seed: 21, labelCluster: w < 560 ? -1 : 1, ghostLabel: w >= 560,
        clusters: [
          { az: -55, r: .62, saz: 7, sr: .05, n: 46 }, { az: 18, r: .8, saz: 6, sr: .04, n: 40 }, { az: 118, r: .58, saz: 9, sr: .06, n: 50 },
          { az: 200, r: .7, saz: 8, sr: .05, n: 44 }, { az: 262, r: .42, saz: 10, sr: .05, n: 36 }
        ],
        uav: tt => [58 + 26 * Math.sin(tt * .12), .44 + .11 * Math.sin(tt * .21)],
        ghost: tt => [200 + 8 * Math.sin(tt * .12), .88]
      });
    },
    human(c, w, h, t, st, inset) {
      const top = inset.top, H = h - top - inset.bottom;
      const narrow = w < 560;
      st.a = st.a || {}; st.b = st.b || {};
      if (narrow) {
        const a = sub(c, 0, top, w, H * .55, (ww, hh) => VIZ.har(c, ww, hh, t, st.a));
        const b = sub(c, 10, top + H * .58, w - 20, H * .42, (ww, hh) => VIZ.heart(c, ww, hh, t, st.b));
        return { labels: a.labels.concat(b.labels) };
      }
      const a = sub(c, 0, top, w * .54, H, (ww, hh) => VIZ.har(c, ww, hh, t, st.a));
      const b = sub(c, w * .55, top + H * .1, w * .42, H * .8, (ww, hh) => VIZ.heart(c, ww, hh, t, st.b));
      return { labels: a.labels.concat(b.labels) };
    },
    rf(c, w, h, t, st, inset) {
      return sub(c, 0, inset.top, w, h - inset.top - inset.bottom, (ww, hh) => VIZ.ris(c, ww, hh, t, st));
    }
  };

  /* -------- runner: DPR-aware canvas, pauses off-screen, honours reduced motion -------- */
  const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function mount(host, draw, opt = {}) {
    let canvas = host.querySelector('canvas'); if (!canvas) { canvas = document.createElement('canvas'); host.prepend(canvas); }
    const ctx = canvas.getContext('2d');
    const overlay = opt.labels ? host : null; const labEls = {};
    let w = 0, h = 0, st = {}, visible = false, raf = 0, last = 0, elapsed = opt.start || 0, paused = false, fn = draw;
    function size() {
      const r = host.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
      w = Math.max(1, r.width); h = Math.max(1, r.height);
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); st = {}; frame();
    }
    function placeLabels(list) {
      const seen = {};
      (list || []).forEach(l => {
        seen[l.key] = 1; let el = labEls[l.key];
        if (!el) { el = document.createElement('div'); el.className = 'lab anchor'; el.innerHTML = '<div class="v"></div><div class="t"></div>'; overlay.appendChild(el); labEls[l.key] = el; }
        const v = el.firstChild, tt = el.lastChild; if (v.innerHTML !== l.v) v.innerHTML = l.v; if (tt.textContent !== (l.t || '')) tt.textContent = l.t || '';
        const half = (el.offsetWidth || 0) / 2 + 8, x = clamp(l.x, half, Math.max(half, w - half));
        el.style.left = x.toFixed(1) + 'px'; el.style.top = Math.max((el.offsetHeight || 0) + 18, l.y).toFixed(1) + 'px'; el.style.opacity = l.hide ? 0 : 1;
      });
      for (const k in labEls) if (!seen[k]) { labEls[k].remove(); delete labEls[k]; }
    }
    function frame() {
      ctx.clearRect(0, 0, w, h);
      const t = reduced ? (opt.still || 3.2) : elapsed;
      const out = fn(ctx, w, h, t, st, opt.inset || { top: 0, bottom: 0 }) || {};
      if (overlay) placeLabels(out.labels);
      if (opt.onFrame) opt.onFrame(t, out);
    }
    function loop(now) {
      raf = 0; if (!visible || reduced) return;
      const dt = last ? Math.min(.05, (now - last) / 1000) : 0; last = now; if (!paused) elapsed += dt;
      frame(); raf = requestAnimationFrame(loop);
    }
    function start() { if (!raf && visible && !reduced) { last = 0; raf = requestAnimationFrame(loop); } }
    new ResizeObserver(size).observe(host);
    new IntersectionObserver(es => { visible = es[0].isIntersecting; if (visible) start(); }, { rootMargin: '80px' }).observe(host);
    size();
    return {
      setDraw(d, keepTime) { fn = d; st = {}; for (const k in labEls) { labEls[k].remove(); delete labEls[k]; } if (!keepTime) elapsed = 0; frame(); },
      toggle() { paused = !paused; return paused; },
      get paused() { return paused; },
      get time() { return elapsed; }
    };
  }

  window.RadarViz = { VIZ, SCENES, mount, reduced };
})();
