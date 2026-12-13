// Page interactions: scroll progress, section nav, the mount explorer, and the
// timeline (links that open an experiment, filter by question, expand all).
// Data loading stays in portal.js and benchmark.js; the Bencho blocks in home.js.
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* scroll progress, sticky nav border */
  const bar = $('.scrollbar'), nav = $('.nav');
  let ticking = false;
  const onScroll = () => {
    ticking = false;
    const max = document.documentElement.scrollHeight - innerHeight;
    bar.style.setProperty('--p', max > 0 ? Math.min(1, scrollY / max) : 0);
    nav.classList.toggle('scrolled', scrollY > 8);
  };
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  onScroll();

  /* active section in the nav */
  const links = new Map($$('.nav nav a').map(a => [a.getAttribute('href').slice(1), a]));
  const spy = new IntersectionObserver(entries => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      links.forEach(a => a.classList.remove('active'));
      const link = links.get(e.target.id);
      link?.classList.add('active');
      // on a phone the nav scrolls sideways: keep the current section in sight
      const strip = link?.parentElement;
      if (strip && strip.scrollWidth > strip.clientWidth) strip.scrollTo({ left: link.offsetLeft - (strip.clientWidth - link.offsetWidth) / 2, behavior: calm ? 'auto' : 'smooth' });
    }
  }, { rootMargin: '-45% 0px -50% 0px' });
  links.forEach((_, id) => { const s = document.getElementById(id); if (s) spy.observe(s); });

  /* a link to an experiment opens it, wherever it is folded away */
  const log = $('#log');
  const filterTo = q => {
    $$('[data-filter]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.filter === q)));
    log.classList.toggle('filtered', q !== 'all');
    $$('[data-q]', log).forEach(el => { el.hidden = q !== 'all' && el.dataset.q !== q; });
    $$('.log-day', log).forEach(day => {
      day.hidden = q !== 'all' && !$$('[data-q]', day).some(el => !el.hidden);
    });
  };
  const openAt = (id, smooth) => {
    const target = id && document.getElementById(id);
    if (!target) return;
    if (log.contains(target) && target.closest('[hidden]')) filterTo('all');
    for (let d = target.closest('details'); d; d = d.parentElement.closest('details')) d.open = true;
    if (smooth && !calm) glide(target, () => hold(target));
    else { glideStop?.(); target.scrollIntoView({ behavior: 'instant', block: 'start' }); hold(target); }
  };
  /* every move inside the page is one glide: slow start, slow landing, about a second at most.
     The landing spot is measured again on every frame, because charts load on the way and push it down.
     Scrolling, touching or pressing a key hands the page back at once. */
  let glideStop;
  const glide = (target, done) => {
    glideStop?.(); holding?.();
    const root = document.documentElement, from = scrollY, t0 = performance.now(), pad = parseFloat(getComputedStyle(root).scrollPaddingTop) || 0;
    const goal = () => Math.max(0, Math.min(root.scrollHeight - innerHeight, typeof target === 'number' ? target : target.getBoundingClientRect().top + scrollY - pad));
    const dur = Math.min(1100, Math.max(520, 380 + Math.abs(goal() - from) * .14));
    const types = ['wheel', 'touchstart', 'keydown', 'pointerdown'];
    let frame;
    const stop = () => { cancelAnimationFrame(frame); types.forEach(type => removeEventListener(type, stop)); root.style.scrollBehavior = ''; glideStop = null; };
    const step = now => {
      const u = Math.min(1, (now - t0) / dur), e = u < .5 ? 4 * u ** 3 : 1 - (-2 * u + 2) ** 3 / 2;
      scrollTo(0, from + (goal() - from) * e);
      if (u < 1) frame = requestAnimationFrame(step); else { stop(); done?.(); }
    };
    root.style.scrollBehavior = 'auto'; // the tween sets every position itself
    types.forEach(type => addEventListener(type, stop, { passive: true }));
    glideStop = stop; frame = requestAnimationFrame(step);
  };
  // charts and images load late and push the target down: keep it in place for a few seconds, until the reader moves
  let holding;
  const hold = target => {
    holding?.();
    let checks = 0;
    const timer = setInterval(() => {
      if (++checks < 2) return;
      target.scrollIntoView({ behavior: 'instant', block: 'start' });
      if (checks > 20) stop();
    }, 250);
    const types = ['wheel', 'touchstart', 'keydown', 'pointerdown'];
    const stop = () => { clearInterval(timer); types.forEach(type => removeEventListener(type, stop)); holding = null; };
    types.forEach(type => addEventListener(type, stop, { passive: true }));
    holding = stop;
  };
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]');
    if (!a || a.dataset.play !== undefined || e.metaKey || e.ctrlKey || e.shiftKey) return;
    const id = decodeURIComponent(a.getAttribute('href').slice(1));
    if (!document.getElementById(id)) return;
    e.preventDefault();
    go(id);
  });
  // each step in the history remembers where the reader was, so Back glides there too
  const here = () => history.replaceState({ ...history.state, y: Math.round(scrollY) }, '');
  const go = id => { if (location.hash !== '#' + id) { here(); history.pushState(null, '', '#' + id); } openAt(id, true); };
  const openHash = () => openAt(decodeURIComponent(location.hash.slice(1)), true);
  let stepped = false;
  addEventListener('popstate', e => {
    stepped = true; setTimeout(() => { stepped = false; });
    const y = e.state?.y;
    if (y == null) openHash(); else if (calm) scrollTo(0, y); else glide(y);
  });
  addEventListener('hashchange', () => { if (!stepped) openHash(); });
  // the browser would jump on Back, so this page puts the reader back itself, also after a refresh
  history.scrollRestoration = 'manual';
  const spot = 'portal-y' + location.pathname;
  addEventListener('pagehide', () => { try { sessionStorage.setItem(spot, Math.round(scrollY)); } catch {} });
  if (location.hash) openAt(decodeURIComponent(location.hash.slice(1)), false); // arriving on a link: be there already
  else if (performance.getEntriesByType('navigation')[0]?.type !== 'navigate') { try { scrollTo({ top: Number(sessionStorage.getItem(spot)) || 0, behavior: 'instant' }); } catch {} }
  // for the other scripts: the test walk's links and the blocks of the timeline chart
  window.portalGo = go;
  window.portalGlide = target => calm ? target.scrollIntoView({ block: 'start' }) : glide(target);

  /* timeline: filter by question, expand / collapse all */
  $$('[data-filter]').forEach(b => b.addEventListener('click', () => filterTo(b.dataset.filter)));
  const toggle = $('#toggle-all');
  toggle?.addEventListener('click', () => {
    const all = $$('.exp', log).filter(d => !d.hidden);
    const open = all.some(d => !d.open);
    all.forEach(d => { d.open = open; });
    toggle.textContent = open ? 'Close all' : 'Open all';
  });
})();

// ---------- mount explorer ----------
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  /* pick how far the phones are turned apart and their distance, see what that walk measured */
  const rig = $('#rig');
  if (rig) Promise.all(['results.json', 'mount-bench.json?v=20261213b'].map((file, i) =>
    fetch('ll2-assets/' + file).then(r => r.ok ? r.json() : Promise.reject()).catch(error => {
      if (!i) throw error;
      return []; // Keep the original nominal drawing if the angle reanalysis is unavailable.
    })
  )).then(([rows, audit]) => {
    const data = {};
    for (const r of rows) {
      const angle = r.mm > 3000 ? 30 : 60, mm = r.mm % 3000;
      const yaw = audit.find(a => a.angle === angle && a.spacing_mm === mm)?.estimated_yaw_deg;
      data[angle + '/' + mm] = { angle, mm, yaw, gain: r.gain, err: r.audit?.after, speed: (r.speed[0] + r.speed[1]) / 2 };
    }
    const angles = [30, 60], spacings = [75, 90, 110, 130, 170];
    let angle = 60, mm = 75;
    rig.innerHTML = `
      <div class="rig-controls">
        <span class="rig-label" id="rig-angle">Target angle</span><div class="seg" data-k="angle" role="group" aria-labelledby="rig-angle">${angles.map(a => `<button type="button" data-v="${a}">${a}°</button>`).join('')}</div>
        <span class="rig-label" id="rig-spacing">Spacing in mm</span><div class="seg" data-k="mm" role="group" aria-labelledby="rig-spacing">${spacings.map(s => `<button type="button" data-v="${s}">${s}</button>`).join('')}</div>
      </div>
      <svg viewBox="0 0 400 190" role="img" aria-label="The two phones seen from above">
        <defs><marker id="ah" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L10 5L0 10z" fill="#9a9aa0"/></marker></defs>
        <line x1="14" y1="150" x2="14" y2="40" stroke="#9a9aa0" stroke-width="1.5" marker-end="url(#ah)"/>
        <text x="6" y="170" font-size="11" fill="#6b6b70">walking this way</text>
        ${['zoe', 'lisa'].map((who, i) => `
        <g class="phone" data-who="${who}">
          <path class="cone" d="M0 0 L-46 -96 A104 104 0 0 1 46 -96 Z" style="fill:var(${i ? '--lisa' : '--zoe'});stroke:var(${i ? '--lisa' : '--zoe'})" fill-opacity=".12" stroke-opacity=".5" stroke-dasharray="3 4"/>
          <rect x="-8" y="-4" width="16" height="26" rx="4" fill="#0b0b0c"/>
          <text font-size="12" font-weight="500" text-anchor="${i ? 'start' : 'end'}" x="${i ? 18 : -18}" y="16" fill="#0b0b0c">${i ? 'Phone B' : 'Phone A'}</text>
        </g>`).join('')}
        <text class="rig-estimate" x="220" y="51" font-size="21" font-weight="500" text-anchor="middle" fill="var(--ink)"></text>
        <text class="rig-estimate-label" x="220" y="68" font-size="11" text-anchor="middle" fill="var(--muted)"></text>
        <g class="dim"><line y1="150" y2="150" stroke="#0b0b0c"/><text y="168" font-size="12" text-anchor="middle" fill="#0b0b0c"></text></g>
      </svg>
      <dl class="rig-read" aria-live="polite" aria-atomic="true">
        <div><dt>Extra cells from Phone B</dt><dd data-r="gain"></dd></div>
        <div><dt>Gap between the two scans</dt><dd data-r="err"></dd></div>
        <div><dt>Walking speed</dt><dd data-r="speed"></dd></div>
      </dl>
      <p class="rig-note">Top view. The fans show the angle between cameras, drawn symmetrically. Each setup had one walk. A smaller gap means the scans agree more closely. Misalignment can count the same wall twice.</p>`;
    const set = (k, v) => {
      if (k === 'angle') { angle = v; if (!data[angle + '/' + mm]) mm = spacings.find(s => data[angle + '/' + s]); }
      else mm = v;
      render();
    };
    $$('.seg', rig).forEach(seg => seg.addEventListener('click', e => {
      const b = e.target.closest('button'); if (b && !b.disabled) set(seg.dataset.k, Number(b.dataset.v));
    }));
    function render() {
      const d = data[angle + '/' + mm];
      $$('.seg[data-k=angle] button', rig).forEach(b => b.setAttribute('aria-pressed', Number(b.dataset.v) === angle));
      $$('.seg[data-k=mm] button', rig).forEach(b => {
        b.disabled = !data[angle + '/' + b.dataset.v];
        b.setAttribute('aria-pressed', Number(b.dataset.v) === mm);
      });
      const half = mm * 0.55, cx = 220, spread = d.yaw ?? angle;
      const label = d.yaw == null ? 'Target angle' : 'Estimated angle';
      $('.rig-estimate', rig).textContent = spread + '°';
      $('.rig-estimate-label', rig).textContent = label;
      $('svg', rig).setAttribute('aria-label', `Phone A and Phone B from above. ${angle}° target, ${mm} mm spacing. ${label} ${spread}°.`);
      $$('.phone', rig).forEach((g, i) => {
        const x = cx + (i ? half : -half), rot = (i ? 1 : -1) * spread / 2;
        g.style.transform = `translate(${x}px, 112px) rotate(${rot}deg)`;
        g.querySelector('text').style.transform = `rotate(${-rot}deg)`;
      });
      const dim = $('.dim', rig);
      dim.querySelector('line').setAttribute('x1', cx - half); dim.querySelector('line').setAttribute('x2', cx + half);
      const t = dim.querySelector('text'); t.setAttribute('x', cx); t.textContent = mm + ' mm apart';
      const put = (k, v, na) => { const dd = $(`[data-r=${k}]`, rig); dd.textContent = v ?? 'Not measured'; dd.classList.toggle('na', v == null); };
      put('gain', '+' + d.gain + '%');
      put('err', Number.isFinite(d.err) ? d.err + ' cm' : null);
      put('speed', d.speed.toFixed(2) + ' m/s');
    }
    render();
  }).catch(() => {});

})();

// ---------- hardware prototype: open / closed loop ----------
(() => {
  const fig = document.querySelector('.rig-loop');
  if (!fig) return;
  const pick = name => {
    fig.querySelectorAll('button[data-loop]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.loop === name)));
    fig.querySelectorAll('img[data-loop]').forEach(img => { img.hidden = img.dataset.loop !== name; });
  };
  fig.querySelectorAll('button[data-loop]').forEach(b => b.addEventListener('click', () => pick(b.dataset.loop)));
})();
