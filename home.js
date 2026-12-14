// Puts the interactive blocks from bencho.js to work on the page, and explains technical words.
import { scan, stepPlayer, compare, liquid, stackedBars, rollNumber, wakeSlider, dropdowns } from './bencho.js?v=20261214h';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* hero: a real scan, drawn by the first walk, then used by the next one */
{
  const steps = $$('#hero-steps button'), says = $$('.hero-say > span');
  const onStep = n => { steps.forEach((b, i) => b.setAttribute('aria-pressed', String(i === n - 1))); says.forEach((s, i) => s.classList.toggle('on', i === n - 1)); };
  scan($('#hero-scan'), 'hero-scan.bin?v=1', { onStep }).then(hero => steps.forEach((b, i) => b.addEventListener('click', () => hero.play(i + 1)))).catch(() => {
    const img = new Image(); img.src = 'cover-scan.png'; img.alt = 'A scan of one building floor with the walked path.'; img.style.width = '100%';
    $('#hero-scan').replaceWith(img); $('#hero-steps').remove();
  });
}

/* the problem: the list, the picture and the step player always show the same step */
{
  const items = $$('.why-item'), pictures = $$('.why-stage > img');
  const player = stepPlayer($('#why-steps'), {
    steps: items.length, pace: 6, auto: true, labels: items.map(i => $('h3', i).textContent),
    onStep: n => {
      items.forEach((item, i) => { item.classList.toggle('on', i === n); $('button', item).setAttribute('aria-expanded', String(i === n)); });
      pictures.forEach((p, i) => p.classList.toggle('on', i === n));
    }
  });
  items.forEach((item, i) => $('button', item).addEventListener('click', () => player.set(i)));
}

/* delivery pulse: about 100 DoorDash orders a second (3.17 billion in 2025).
   The grid is one second of orders: it fills once, in a diagonal wave. The counter moves once a second. */
{
  const grid = $('#pulse-grid'), roll = rollNumber($('#pulse-count')), t0 = performance.now();
  const cells = Array.from({ length: 100 }, (_, i) => {
    const c = grid.appendChild(document.createElement('i'));
    if (!calm) c.style.transitionDelay = `${(i % 20 + Math.floor(i / 20) * 2) * 35}ms`;
    return c;
  });
  const update = () => roll(Math.floor((performance.now() - t0) / 1000) * 100);
  update(); setInterval(update, 1000);
  new IntersectionObserver(([e], io) => { if (e.isIntersecting) { io.disconnect(); cells.forEach(c => c.classList.add('lit')); } }, { threshold: .35 }).observe(grid);
}

/* one phone against two */
compare($('#two-phones'));

/* the droplet behind the current choice: the nav and every segmented control, also those drawn later */
liquid($('.nav nav'));
const drops = () => $$('.seg').forEach(s => liquid(s));
drops();
for (const host of ['#rig', '#sysmap'].map(s => $(s))) if (host) new MutationObserver(drops).observe(host, { childList: true, subtree: true });

/* every dropdown opens our own list instead of the browser's */
dropdowns();

/* timeline: every experiment as one block, read from the list below it */
{
  const columns = $$('.log-day').map(day => ({
    label: $('time', day).textContent,
    items: $$('.exp', day).map(d => {
      const chip = $('.chip', d), title = $('.sum-t', d).firstChild.textContent;
      return { id: d.id, title, result: chip.textContent, group: d.dataset.q, tone: ['ok', 'warn', 'bad'].find(t => chip.classList.contains(t)) || 'none' };
    })
  })).filter(c => c.items.length).reverse();
  const rank = { ok: 0, warn: 1, bad: 2, none: 3 };
  columns.forEach(c => c.items.sort((a, b) => rank[a.tone] - rank[b.tone]));
  const chart = stackedBars($('#tries'), { columns, onPick: id => { if (window.portalGo) window.portalGo(id); else location.hash = '#' + id; } });
  $$('[data-filter]').forEach(b => b.addEventListener('click', () => chart.filter(b.dataset.filter)));
}

/* technical words: underlined the first time they come up in a block, explained on hover, focus or tap */
const WORDS = {
  'Geometry': 'The positions and shapes of floors, walls and openings.',
  'Topology': 'Which places are connected, and where a route can branch.',
  'RootSIFT': 'A compact description of the pattern around a distinctive point in an image.',
  'FLANN': 'A fast way to look up the stored points that most resemble a new one.',
  'PnP': 'Estimates where a camera was from known 3D points and their locations in a picture.',
  'RANSAC': 'Tests many small groups of matches and keeps a fit that other observations support.',
  'barometer': 'Measures air pressure. A change in pressure can suggest a change in height.',
  'YOLOv8s': 'An image model used here to outline possible people in recorded views.',
  'LL2': 'Lower Level 2 of Harvard’s Science and Engineering Complex, where most of our test walks took place.',
  'LiDAR': 'A sensor that measures distance with light. Recent iPhone Pros have one.',
  'ARKit': 'Apple’s software on the phone. It tracks how the phone moves and recognizes walls, doors and windows.',
  'RGB-D': 'A color picture plus a measured distance for its pixels.',
  'RGB': 'An ordinary color picture.',
  'IMUs?': 'A motion sensor. It measures turning and acceleration.',
  'ICP': 'A standard way to slide one scan onto another until they fit.',
  'Phone A': 'One of the two iPhones on the chest strap. Drawn in orange.',
  'Phone B': 'The other iPhone on the chest strap, turned to the other side. Drawn in pink.',
  'offline reference': 'The path worked out afterwards, with the whole recording at hand. Live estimates are compared with it. Nobody surveyed it on site.',
  'held[- ]out': 'Kept aside while the method was built, so the test is fair.',
  'occupied cells': 'Space is divided into small cubes. A cube is occupied when the scan found a surface in it.',
  'right hall': 'The part of the building where the walk really took place.',
  'reference hall': 'The part of the building where the walk really took place.',
  'odometry': 'Working out how far you moved, step by step, from the sensors.',
  'yaw': 'Turning left or right, like shaking your head.',
  'pitch': 'Tilting up or down, like nodding.',
  'registered|registration': 'Lining up two scans so the same wall lands in the same place.',
  'YOLOE': 'An image model that finds objects in a picture.',
  'VLM1?|Qwen3?(?:-VL)?': 'An image model that answers questions about a picture.',
  'VRF': 'A published method for lining up depth sensors, made for sensors along a road.',
  'neural networks?': 'Software that learns from examples, such as many video clips, instead of following fixed rules.',
  'DéjàView': 'A published method that stores a new scan as changes to an earlier one.',
  'Draco': 'A widely used format for compressing 3D scans.',
  'time-of-flight': 'Measuring distance by timing how long light takes to come back.',
  'gyro': 'A sensor that measures turning.',
  'aViT': 'An image model that looks for the same place in other pictures.'
};
const anyWord = new RegExp('(?<![\\w-])(' + Object.keys(WORDS).join('|') + ')(?![\\w-])');
const meaning = word => WORDS[Object.keys(WORDS).find(k => new RegExp('^(?:' + k + ')$').test(word))];
function explain(block) {
  const seen = new Set(), walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT), texts = [];
  while (walker.nextNode()) texts.push(walker.currentNode);
  for (let node of texts) {
    if (node.parentElement.closest('a,button,summary,svg,code,script,select,h2,h3,h4,.term,.chip,.who')) continue;
    for (let m; (m = anyWord.exec(node.data));) {
      const word = m[0], about = meaning(word);
      const rest = node.splitText(m.index); node = rest.splitText(word.length);
      if (seen.has(about)) continue;
      seen.add(about);
      const term = document.createElement('dfn'); term.className = 'term'; term.tabIndex = 0; term.dataset.about = about;
      rest.replaceWith(term); term.append(rest);
    }
  }
}
const explainOnce = block => { if (!block.dataset.explained) { block.dataset.explained = ''; explain(block); } };
addEventListener('load', () => $$('#progress .finding-text, #qa .finding-text, #qa .peers dl, #evidence .bench-table, #evidence > .ev-block > p').forEach(explainOnce));
document.addEventListener('toggle', e => { if (e.target.open && e.target.matches?.('.exp, .notebook > details')) explainOnce(e.target); }, true);
$$('.exp[open]').forEach(explainOnce);

const tip = document.body.appendChild(Object.assign(document.createElement('div'), { className: 'term-tip', role: 'tooltip', id: 'term-tip' }));
const tell = term => {
  tip.classList.toggle('on', !!term);
  if (!term) return;
  tip.textContent = term.dataset.about; term.setAttribute('aria-describedby', 'term-tip');
  const r = term.getClientRects()[0], w = tip.offsetWidth, h = tip.offsetHeight;
  tip.style.left = Math.max(16, Math.min(innerWidth - w - 16, r.left + r.width / 2 - w / 2)) + 'px';
  tip.style.top = scrollY + (r.top - h - 8 > 72 ? r.top - h - 8 : r.bottom + 8) + 'px';
};
for (const [on, off] of [['pointerover', 'pointerout'], ['focusin', 'focusout']]) {
  document.addEventListener(on, e => { const t = e.target.closest?.('.term'); if (t) tell(t); });
  document.addEventListener(off, e => { if (e.target.closest?.('.term')) tell(null); });
}

/* Q&A: storing every scan against storing changes, from the one batch we measured (November 17, 5 cm detail) */
const grow = $('#grow');
if (grow) {
  const FULL = .554721, CHANGE = .446116, BASE = 6.17; // MB per new batch in full, as changes, and the base map they need
  const input = $('#grow-n'), [full, less] = grow.querySelectorAll('.wt > div'), top = FULL * input.max;
  const bar = (row, mb) => { row.style.setProperty('--w', 100 * mb / top + '%'); row.querySelector('b').textContent = mb.toFixed(1) + ' MB'; };
  const show = () => {
    const n = Number(input.value), a = FULL * n, b = BASE + CHANGE * n, saved = Math.round(100 * (1 - b / a));
    grow.querySelector('output').value = n; bar(full, a); bar(less, b);
    grow.querySelector('.grow-say').textContent = a < b - .05 ? 'Too early: the first map still costs more than the changes save.' : saved < 1 ? 'Break-even. From here on, saving changes wins.' : `Saving only the changes is now ${saved}% smaller.`;
  };
  wakeSlider(input); input.addEventListener('input', show); show();
}

/* Q&A: what one picture gives away as things are removed from it */
const clues = $('#clues');
if (clues) {
  const SAY = {
    photo: 'Five things in this one picture say where it was taken.',
    gps: 'Still five. Deleting the GPS changes nothing you can see.',
    blur: 'One is left. Raven says it can read buildings and materials too, so hiding the words isn’t enough.',
    shape: 'None of the five is left. The pillar, the stand and the clear floor are still there, and that is what a courier needs.'
  };
  const pick = step => {
    clues.dataset.step = step; clues.querySelector('.clue-say').textContent = SAY[step];
    clues.querySelectorAll('.seg button').forEach(b => b.setAttribute('aria-pressed', b.dataset.step === step));
  };
  clues.querySelector('.seg').addEventListener('click', e => { const b = e.target.closest('button'); if (b) pick(b.dataset.step); });
  pick('photo');
}
