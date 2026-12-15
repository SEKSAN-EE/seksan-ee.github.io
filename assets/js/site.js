/* Shared helpers for every page: icons, escaping, nav menu, scroll reveal, profile links. */
(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const sv = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const ICON = {
    arrow: sv('<path d="M5 12h14M13 6l6 6-6 6"/>'),
    back: sv('<path d="M19 12H5M11 18l-6-6 6-6"/>'),
    ext: sv('<path d="M14 5h5v5M19 5l-8 8M18 14v4a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h4"/>'),
    mail: sv('<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m4 7 8 6 8-6"/>'),
    doc: sv('<path d="M12 4v11m0 0-4-4m4 4 4-4M5 20h14"/>'),
    copy: sv('<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/>'),
    award: sv('<circle cx="12" cy="9" r="5"/><path d="m8.5 13-1.5 7 5-2.5 5 2.5-1.5-7"/>'),
    grad: sv('<path d="m2 9 10-5 10 5-10 5z"/><path d="M6 11v5c3 2 9 2 12 0v-5"/>'),
    play: '<svg viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z"/></svg>',
    pause: '<svg viewBox="0 0 24 24"><path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z"/></svg>'
  };

  const authorsHTML = list => list.map(a => (/Eiadkaew/.test(a) ? `<b>${esc(a)}</b>` : esc(a))).join(', ');
  const citation = p => {
    const a = p.authors.length > 1 ? p.authors.slice(0, -1).join(', ') + ' and ' + p.authors[p.authors.length - 1] : p.authors[0];
    const where = p.type === 'journal' ? `in ${p.venue}` : `in Proc. ${p.venue}`;
    return `${a}, “${p.title},” ${where}, ${p.detail}${p.doi ? `, doi: ${p.doi}` : ''}.`;
  };

  // credit line for a figure taken from a paper: the publisher holds the copyright once it is published
  const credit = p => {
    if (!p.doi) return 'From the authors’ manuscript';
    const who = p.publisher === 'AGU' ? 'American Geophysical Union' : 'IEEE';
    const first = p.authors[0] + (p.authors.length > 1 ? ' et al.' : '');
    return `© ${p.year} ${who}. Reprinted from ${first}, ${p.venueShort}${p.type === 'journal' ? ', ' + p.year : ''}.`;
  };
  const rightsTag = p => (p.doi ? `© ${p.year} ${p.publisher === 'AGU' ? 'AGU' : 'IEEE'}` : '');

  function profileLinks(P, opts = {}) {
    const out = [];
    out.push(`<a class="btn ${opts.dark ? 'dark' : ''}" href="mailto:${esc(P.email)}">${ICON.mail}${opts.short ? 'Email' : esc(P.email)}</a>`);
    out.push(`<a class="btn" href="${esc(P.cv)}" target="_blank" rel="noopener">${ICON.doc}Download CV</a>`);
    const names = { scholar: 'Google Scholar', orcid: 'ORCID', linkedin: 'LinkedIn', github: 'GitHub' };
    for (const k in names) if (P.links && P.links[k]) out.push(`<a class="btn" href="${esc(P.links[k])}" target="_blank" rel="noopener">${names[k]} ${ICON.ext}</a>`);
    return out.join('');
  }

  function initChrome() {
    const btn = $('#menuBtn'), nav = $('#nav');
    if (btn && nav) {
      btn.addEventListener('click', () => { const o = nav.classList.toggle('open'); btn.setAttribute('aria-expanded', o); });
      $$('a', nav).forEach(a => a.addEventListener('click', () => { nav.classList.remove('open'); btn.setAttribute('aria-expanded', false); }));
    }
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -40px 0px' });
    $$('.fu').forEach(el => io.observe(el));
  }

  function figsHTML(list, { cr = '', cls = '', lazy = true } = {}) {
    return list.map(f => `
      <figure class="fig card fu ${cls}" tabindex="0" data-src="${esc(f.src)}" data-cap="${esc(f.cap + (cr ? '. ' + cr : ''))}">
        <div class="im"><img src="${esc(f.src)}" alt="${esc(f.cap)}"${lazy ? ' loading="lazy"' : ''}></div>
        <figcaption><span>${esc(f.cap)}</span>${cr ? `<small>${esc(cr)}</small>` : ''}</figcaption>
      </figure>`).join('');
  }
  function initLightbox(root) {
    const dlg = document.getElementById('lightbox'); if (!dlg || !root) return;
    const open = fig => { dlg.querySelector('img').src = fig.dataset.src; dlg.querySelector('img').alt = fig.dataset.cap; dlg.querySelector('p').textContent = fig.dataset.cap; dlg.showModal(); };
    root.addEventListener('click', e => { const f = e.target.closest('.fig'); if (f) open(f); });
    root.addEventListener('keydown', e => { const f = e.target.closest('.fig'); if (f && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); open(f); } });
    dlg.addEventListener('click', e => { if (e.target === dlg || e.target.closest('.x')) dlg.close(); });
  }

  window.Site = { figsHTML, initLightbox, $, $$, esc, ICON, authorsHTML, citation, credit, rightsTag, profileLinks, initChrome };
})();
