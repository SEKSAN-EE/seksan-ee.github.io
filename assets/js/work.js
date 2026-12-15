/* Publication page: work.html?id=<publication id> */
(function () {
  'use strict';
  const { $, esc, ICON, authorsHTML, citation, credit, initChrome, figsHTML, initLightbox } = window.Site;
  const { VIZ, mount } = window.RadarViz;
  const order = window.PUBS.slice().sort((a, b) => b.year - a.year || (a.type === 'journal' ? -1 : 1) - (b.type === 'journal' ? -1 : 1));
  const id = new URLSearchParams(location.search).get('id');
  const i = Math.max(0, order.findIndex(p => p.id === id));
  const p = order[i];

  document.title = `${p.title} | Seksan Eiadkaew`;
  $('#wEyebrow').textContent = `${p.type === 'journal' ? 'Journal article' : 'Conference paper'} · ${p.venueShort} · ${p.year}${p.status ? ' · ' + p.status : ''}`;
  $('#wTitle').textContent = p.title;
  $('#wAuthors').innerHTML = authorsHTML(p.authors);
  $('#wVenue').textContent = `${p.venue}, ${p.detail}`;
  $('#wLinks').innerHTML =
    (p.doi ? `<a class="btn dark" href="https://doi.org/${esc(p.doi)}" target="_blank" rel="noopener">Read the paper ${ICON.ext}</a>` : `<span class="chip">${esc(p.status || 'Presented')} · link coming soon</span>`) +
    `<a class="btn" href="index.html#publications">${ICON.back}All publications</a>`;
  $('#wOne').textContent = p.oneLine;
  $('#wMetrics').innerHTML = p.metrics.map(m => `<div class="card kpi fu"><div class="v n">${esc(m.v)}</div><div class="l">${esc(m.l)}</div></div>`).join('');
  // the paper's own figures: the key figure beside the title, a result figure beside the numbers
  const figs = p.figs || [], cr = credit(p);
  if (figs[0]) $('#wKey').innerHTML = figsHTML([figs[0]], { cr, cls: 'key', lazy: false });
  if (figs[1]) $('#wFig2').innerHTML = figsHTML([figs[1]], { cr, cls: 'wide' });
  else { $('#wFig2').hidden = true; $('#wMetrics').classList.add('flat'); }
  initLightbox(document.getElementById('work'));
  $('#wAbs').textContent = p.abstract;
  $('#wTags').innerHTML = p.tags.map(t => `<span class="chip">${esc(t)}</span>`).join('');
  $('#wCite').textContent = citation(p);
  const copy = $('#wCopy'); copy.innerHTML = `${ICON.copy}Copy citation`;
  copy.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(citation(p)); copy.innerHTML = `${ICON.copy}Copied`; }
    catch (e) { copy.innerHTML = `${ICON.copy}Select the text above to copy`; }
    setTimeout(() => { copy.innerHTML = `${ICON.copy}Copy citation`; }, 2200);
  });

  const prev = order[(i - 1 + order.length) % order.length], next = order[(i + 1) % order.length];
  $('#wPN').innerHTML =
    `<a class="card" href="work.html?id=${encodeURIComponent(prev.id)}"><small>← Previous</small><span>${esc(prev.title)}</span></a>` +
    `<a class="card next" href="work.html?id=${encodeURIComponent(next.id)}"><small>Next →</small><span>${esc(next.title)}</span></a>`;

  // the stage: a 3D scene when the module loaded, the 2-D canvas preview otherwise
  const stage = $('#wStage');
  function start() {
    if (window.Scene3D) { steps(window.Scene3D.stage(stage, p.viz, { labels: true, controls: true, compact: 600, shift: { top: 56, bottom: 0 } })); return; }
    const hint = stage.querySelector('.hint'); if (hint) hint.hidden = true;
    mount(stage, (c, w, h, t, st) => {
      const top = 58, bottom = 18, side = w > 700 ? 40 : 14;
      c.save(); c.translate(side, top);
      const out = VIZ[p.viz](c, w - side * 2, h - top - bottom, t, st) || {};
      c.restore();
      (out.labels || []).forEach(l => { l.x += side; l.y += top; });
      return out;
    }, { labels: true, still: 3 });
  }
  // the walkthrough beside the 3D scene: click a step, or let it play through
  function steps(ctl) {
    const list = ctl.steps(); if (!list.length) return;
    const play = $('#wPlay'), reduced = window.Scene3D.reduced;
    $('#wWalk').classList.add('has-steps'); $('#wSteps').hidden = false;
    $('#wStepList').innerHTML = list.map((s, k) => `<li><button class="step" type="button" data-i="${k}"><span class="sh"><span class="sn">${String(k + 1).padStart(2, '0')}</span><b>${esc(s.t)}</b></span><p>${esc(s.d)}</p><span class="pg"><i></i></span></button></li>`).join('');
    const btns = [...document.querySelectorAll('#wStepList .step')], bars = btns.map(b => b.querySelector('.pg i'));
    const dur = s => Math.max(7000, 3000 + s.d.length * 45);
    const PAUSE = '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>';
    const PLAY = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10-6.5a1 1 0 0 0 0-1.72l-10-6.5A1 1 0 0 0 8 5.5z"/></svg>';
    let cur = 0, el = 0, last = 0, playing = false, vis = false, raf = 0;
    function go(k) {
      cur = (k + list.length) % list.length; el = 0; ctl.step(cur);
      btns.forEach((b, j) => { b.classList.toggle('on', j === cur); if (j === cur) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); });
      bars.forEach(b => { b.style.width = '0'; });
      $('#wCount').textContent = `${cur + 1} / ${list.length}`;
    }
    function loop(now) {
      raf = 0; if (!playing) return;
      if (vis && !document.hidden && last) el += Math.min(100, now - last);
      last = now;
      const D = dur(list[cur]); bars[cur].style.width = (Math.min(1, el / D) * 100).toFixed(1) + '%';
      if (el >= D) go(cur + 1);
      raf = requestAnimationFrame(loop);
    }
    function setPlay(v) {
      playing = v; last = 0; play.innerHTML = v ? PAUSE : PLAY;
      play.setAttribute('aria-label', v ? 'Pause the walkthrough' : 'Play the walkthrough');
      if (v && !raf) raf = requestAnimationFrame(loop);
    }
    btns.forEach(b => b.addEventListener('click', () => { go(+b.dataset.i); setPlay(false); }));
    $('#wPrev').addEventListener('click', () => { go(cur - 1); setPlay(false); });
    $('#wNext').addEventListener('click', () => { go(cur + 1); setPlay(false); });
    play.addEventListener('click', () => setPlay(!playing));
    new IntersectionObserver(es => { vis = es[0].isIntersecting; }, { threshold: .35 }).observe(stage);
    go(0); setPlay(!reduced);
  }

  if (window.Scene3D !== undefined) start(); else document.addEventListener('DOMContentLoaded', start, { once: true });

  initChrome();
})();
