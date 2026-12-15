/* Home page: renders every section from data.js. The 3D walkthroughs live on the paper pages. */
(function () {
  'use strict';
  const { $, $$, esc, ICON, authorsHTML, rightsTag, profileLinks, initChrome } = window.Site;
  const P = window.PROFILE, PUBS = window.PUBS;
  const byId = Object.fromEntries(PUBS.map(p => [p.id, p]));
  const href = p => `work.html?id=${encodeURIComponent(p.id)}`;

  /* links */
  $('#links').innerHTML = profileLinks(P, { dark: true });
  $('#contactBtns').innerHTML =
    `<a class="btn light" href="mailto:${esc(P.email)}">${ICON.mail}${esc(P.email)}</a>` +
    `<a class="btn" href="${esc(P.cv)}" target="_blank" rel="noopener">${ICON.doc}Download CV</a>`;

  /* education and experience */
  $('#timeline').innerHTML = window.TIMELINE.map(x => `
      <div class="row"><span class="when">${esc(x.when)}</span><div><b>${esc(x.what)}</b><span>${esc(x.where)}</span>${x.note ? `<small>${esc(x.note)}</small>` : ''}</div></div>`).join('');

  /* research areas, each with links to its papers */
  $('#areas').innerHTML = window.AREAS.map((a, i) => `
      <article class="area card fu">
        <span class="num n">${String(i + 1).padStart(2, '0')}</span>
        <h3>${esc(a.title)}</h3>
        <p>${esc(a.text)}</p>
        <div class="rel">${a.papers.map(id => byId[id]).filter(Boolean).map(p => `<a href="${href(p)}">${esc(p.short)}</a>`).join('')}</div>
      </article>`).join('');

  /* projects */
  $('#projList').innerHTML = window.PROJECTS.map(p => `
      <div class="row"><span class="when n">${p.year} · ${esc(p.funder)}</span><div><b>${esc(p.title)}</b></div></div>`).join('');

  /* publications: one key figure from each paper, newest first, journals before conferences */
  const sorted = PUBS.slice().sort((a, b) => b.year - a.year || (a.type === 'journal' ? -1 : 1) - (b.type === 'journal' ? -1 : 1));
  const list = $('#pubs');
  list.innerHTML = sorted.map(p => {
    const f = p.figs && p.figs[0], tag = rightsTag(p);
    const venue = `<i>${esc(p.venue)}</i>${p.detail && p.detail !== p.status ? ', ' + esc(p.detail) : ''}`;
    return `
      <article class="pub card fu" data-type="${p.type}" data-href="${href(p)}">
        <a class="thumb" href="${href(p)}" tabindex="-1" aria-hidden="true">${f ? `<img src="${esc(f.src)}" alt="" loading="lazy">` : ''}${tag ? `<span class="cr">${esc(tag)}</span>` : ''}</a>
        <div class="body">
          <p class="kind n">${p.year} / ${p.type === 'journal' ? 'Journal' : 'Conference'}${p.status ? `<span class="chip">${esc(p.status)}</span>` : ''}</p>
          <h3><a href="${href(p)}">${esc(p.title)}</a></h3>
          <p class="authors">${authorsHTML(p.authors)}</p>
          <p class="venue">${venue}</p>
          <p class="one">${esc(p.oneLine)}</p>
          <div class="acts">
            <a class="explore" href="${href(p)}">How it works ${ICON.arrow}</a>
            ${p.doi ? `<a class="doi" href="https://doi.org/${esc(p.doi)}" target="_blank" rel="noopener">Publisher ${ICON.ext}</a>` : ''}
            ${p.award ? `<span class="chip">${esc(p.award)}</span>` : ''}
          </div>
        </div>
      </article>`;
  }).join('');
  list.addEventListener('click', e => {
    const card = e.target.closest('.pub'); if (!card || e.target.closest('a')) return;
    location.href = card.dataset.href;
  });

  const counts = { all: PUBS.length, journal: PUBS.filter(p => p.type === 'journal').length, conference: PUBS.filter(p => p.type === 'conference').length };
  $$('#pubFilter button').forEach(b => { $('.c', b).textContent = counts[b.dataset.f]; });
  $('#pubFilter').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const f = b.dataset.f;
    $$('#pubFilter button').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-selected', x === b); });
    $$('.pub', list).forEach(c => { const show = f === 'all' || c.dataset.type === f; c.hidden = !show; if (show) c.classList.add('in'); });
  });

  /* honors */
  $('#honors').innerHTML = window.HONORS.map(x => `
      <div class="row"><span class="when n">${x.year}</span><div><b>${esc(x.title)}</b><span>${esc(x.note)}</span></div></div>`).join('');

  /* nav scroll-spy */
  const links = $$('#nav a'); const ids = links.map(a => a.getAttribute('href').slice(1));
  const spy = () => {
    let cur = ids[0]; const y = window.scrollY + Math.max(200, window.innerHeight * .35);
    ids.forEach(id => { const el = document.getElementById(id); if (el && el.getBoundingClientRect().top + window.scrollY <= y) cur = id; });
    if (window.innerHeight + window.scrollY >= document.body.scrollHeight - 4) cur = ids[ids.length - 1];
    links.forEach(a => a.classList.toggle('on', a.getAttribute('href') === '#' + cur));
  };
  window.addEventListener('scroll', spy, { passive: true }); spy();

  initChrome();
})();
