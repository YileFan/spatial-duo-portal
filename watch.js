// The Nov 29 test walk. Links with data-play start it at a moment in the walk.
import { mountReplay } from './replay.js?v=20261213f';
const root = document.querySelector('#watch-replay');
const base = 'll2-assets/', walk = 'outdoor-20261129';
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const get = async path => { const r = await fetch(base + path); if (!r.ok) throw Error(path); return r.json(); };

const ready = Promise.all([get(walk + '/version-comparison.json'), get(walk + '/perimeter-gps.json')])
  .then(([dataset, gps]) => {
    root.replaceChildren();
    return mountReplay(root, { out: true, dataset, base, gps, only: ['gps', 'prior', 'new'], title: 'Where the software thought we were',
      video: { src: base + walk + '/walk.mp4?v=1', label: 'Phone A’s camera' } });
  })
  .catch(() => { root.innerHTML = '<p class="viz-cap">The replay could not load. Refresh to try again.</p>'; });

for (const link of document.querySelectorAll('[data-play]')) link.addEventListener('click', async event => {
  event.preventDefault();
  if (location.hash !== '#watch') { history.replaceState({ ...history.state, y: Math.round(scrollY) }, ''); history.pushState(null, '', '#watch'); }
  const replay = await ready;
  if (window.portalGlide) window.portalGlide(root); else root.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' });
  if (!replay) return;
  if (link.hasAttribute('data-wall')) return replay.inspectWall();
  const from = Number(link.dataset.play), to = Number(link.dataset.to) || replay.duration;
  // fast for a long stretch, slower for a single moment
  replay.play(from, to, calm ? Infinity : to - from > 120 ? 16 : 4);
});
