// Seven recorded revisits, one virtual destination. Replay only frozen outputs.
// Nothing from the retrospective fit influences the online position or decision.
import data from './return-data.js?v=20261214g';
import { wakeSlider, liquid } from './bencho.js?v=20261214g';

const { route, goal, walks } = data;
const layers = [['old', 'Earlier', 'gray-est'], ['new', 'Revised', 'blue'], ['ref', 'Offline', 'green']];
const methods = ['Earlier', 'Revised', 'Guarded', 'Unanimous'];
const samples = walks.flatMap(w => w.rows).filter(r => r.cue[4] !== 'wait');
const examples = walks.flatMap((w, run) => w.rows.flatMap((r, frame) =>
  r.case ? [{ run, frame, title: r.jump ? 'Loop overlap' : 'Turn boundary', time: r.t.toFixed(2) }] : []));
const cues = {
  left: ['Left', 'M17 18v-7a3 3 0 0 0-3-3H4m5-5L4 8l5 5'],
  right: ['Right', 'M3 18v-7a3 3 0 0 1 3-3h10m-5-5 5 5-5 5'],
  ahead: ['Ahead', 'M10 18V2m-6 6 6-6 6 6'],
  reverse: ['Turn back', 'M16 18V9a6 6 0 0 0-12 0v6m-3-4 3 4 4-4'],
  wait: ['Wait', 'M7 4v12m6-12v12'],
};
const state = { confirmed: 'Two views matched', update: 'Match refreshed', carry: 'Motion only', unknown: 'No position' };

// Rotate the first walk's local grid a quarter turn for a landscape stage. 30 units/m.
const project = ([x, z]) => [+(99 + z * 30).toFixed(2), +(204 - x * 30).toFixed(2)];
const grid = Array.from({ length: 9 }, (_, i) => 'M' + (39 + 60 * i) + ' 12v312').join('') +
  Array.from({ length: 5 }, (_, i) => 'M12 ' + (24 + 60 * i) + 'h536').join('');
const mapBase = `
  <path d="${grid}" stroke="var(--line)" fill="none"/>
  <polyline points="${route.map(project).join(' ')}" stroke="var(--track)" stroke-width="10" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
  <g transform="translate(${project(route[goal])})">
    <path d="M0 0v-32l20 6-20 7" stroke="var(--ink)" stroke-width="2" stroke-linejoin="round" fill="var(--ink)"/>
    <circle r="5" fill="var(--paper)" stroke="var(--ink)" stroke-width="2.5"/>
  </g>
  <path d="M29 304v6h60v-6" fill="none" stroke="var(--ink)" stroke-width="2"/>
  <text x="59" y="295" text-anchor="middle" fill="var(--ink)">2 m</text>`;

// Each missing estimate lifts the pen. A single match between gaps still gets a dot.
function trace(rows, i, key) {
  let d = '', dots = '', drawing = false;
  for (const row of rows.slice(0, i + 1)) {
    if (!row[key]) { drawing = false; continue; }
    const [x, y] = project(row[key]);
    d += (drawing ? 'L' : 'M') + x + ' ' + y;
    if (!drawing) dots += `<circle cx="${x}" cy="${y}" r="2.5"/>`;
    drawing = true;
  }
  return `<g class="rr-line rr-${key}"><path d="${d}"/>${dots}</g>`;
}

function point(row, key) {
  if (!row[key]) return '';
  const [x,y] = project(row[key]);
  const target = row.case && (key === 'new' || key === 'ref') ?
    route[row.case.targets[key === 'new' ? 0 : 1]] : null;
  let ray = '';
  if (target) {
    const [tx,ty] = project(target);
    const angle = Math.atan2(ty - y, tx - x) * 180 / Math.PI;
    ray = `<g class="rr-ray" transform="rotate(${angle})"><path d="M0 0H${Math.hypot(ty-y,tx-x)}l-8-5m8 5-8 5"/></g>`;
  }
  // Nested symbols keep identical earlier and revised positions legible.
  const marker = key === 'old' ? '<rect x="-11" y="-11" width="22" height="22" rx="5"/>' :
    key === 'ref' ? '<circle r="4"/>' : '<circle r="7"/>';
  return `<g transform="translate(${x} ${y})" class="rr-point rr-${key}">${ray}${marker}</g>`;
}

function decision(row) {
  const [ , current, guarded, , ref] = row.cue;
  if (row.case && row.jump) return ['The loop folds back on itself',
    `The blue and green positions are ${Math.round(row.case.gap*100)} cm apart. The planner jumped ${row.jump} m along the route in two seconds, from its end to its start. The guard withheld the right turn.`];
  if (row.case) return ['A fraction of a degree',
    `${Math.abs(row.case.angles[0]).toFixed(2)}° left just cleared the 35° turn threshold. The offline estimate gave ${Math.abs(row.case.angles[1]).toFixed(2)}°. The guard waited.`];
  if (row.reason === 'no fix') return ['No revised position',
    'The system has too little evidence to place the walker. The blue trace resumes only when it finds a match.'];
  if (row.reason === 'off path') return ['Too far from the path',
    'The estimate is over 1.5 m from the first walk. The planner withholds the direction.'];
  if (row.reason === 'motion or target') return ['No direction to give',
    'The planner needs steady movement and a target at least 1.5 m away.'];
  if (current !== guarded) return ['A matching cue was lost', (row.jump ?
    `The closest route point jumped ${row.jump} m. ` : `The bearing came within ${row.margin.toFixed(1)}° of a turn threshold. `) +
    'The guard waited even though the revised direction matched the offline one.'];
  if (ref === 'wait') return ['No offline comparison', 'The offline estimate yielded no direction. This moment is excluded from the scores.'];
  if (row.state === 'carry') return ['Following recent motion',
    'There was no fresh visual match. The revised estimate used movement since the last match to keep its place.'];
  return ['The directions agree', row.state === 'update' ?
    'A new view supported the current position and reset the distance and time limits.' :
    'Two views agreed on the position. The revised direction matches the offline comparison.'];
}

function scoreTable() {
  const totals = methods.map((name, j) => {
    const same = samples.filter(r => r.cue[j] === r.cue[4]).length;
    const wait = samples.filter(r => r.cue[j] === 'wait').length;
    return [same, samples.length - same - wait, wait];
  });
  const best = [Math.max(...totals.map(t => t[0])), Math.min(...totals.map(t => t[1])), Math.min(...totals.map(t => t[2]))];
  return `<div class="table viz"><table aria-label="Simulated directions on all seven return walks">
    <thead><tr><th scope="col">Method</th><th scope="col">Agree<span class="dir">Higher is better</span></th>
    <th scope="col">Differ<span class="dir">Lower is better</span></th><th scope="col">Wait<span class="dir">Fewer cues given</span></th></tr></thead>
    <tbody>${totals.map((scores,j) => `<tr><th scope="row">${methods[j]}</th>${scores.map((n,k) =>
      `<td class="cv${n === best[k] && k !== 2 ? ' best' : k === 1 && n ? ' bad' : ''}"><span>${n}</span><b style="--w:${100*n/samples.length}%" aria-hidden="true"></b></td>`).join('')}</tr>`).join('')}</tbody>
  </table></div>`;
}

function template() {
  return `<div class="rr-tools">
      <select aria-label="Return walk by angle and spacing">${walks.map((w,i) =>
        `<option value="${i}">${w.label}</option>`).join('')}</select>
      <div class="rp-layers" role="group" aria-label="Show positions on the map">${layers.map(([key,label,color]) =>
        `<button type="button" class="rp-layer" data-layer="${key}" aria-pressed="true" style="--c:var(--${color})"><i class="sw ${key}"></i>${label}</button>`).join('')}</div>
    </div>
    <div class="rr-stage rp-stage">
      <div class="rr-figure">
        <svg role="img" class="rr-map" viewBox="0 0 560 336">${mapBase}<g class="rr-plot"></g></svg>
        <div class="rr-caption">The pale gray path is the first walk. The flag marks a simulated goal.</div>
      </div>
      <div class="rr-insight">
        <div class="rr-meta"><span class="chip"></span><span class="rr-snapshot"></span></div>
        <div class="rr-cues"></div>
        <div class="rr-note"><strong></strong><p></p></div>
      </div>
    </div>
    <div class="rp-transport">
      <button type="button" class="rp-play" aria-label="Play replay"><svg viewBox="0 0 20 20" aria-hidden="true"><path class="p" d="M6 4l10 6-10 6z"/><path class="s" d="M5 4h3.5v12H5zM11.5 4H15v12h-3.5z"/></svg></button>
      <div class="rr-scrub"><input type="range" min="0" step="1" aria-label="Recorded moment"></div>
      <span class="rp-time"></span>
    </div>
    <div class="rr-jumps"><span>Inspect a disagreement</span>
      <div class="seg" role="group" aria-label="Jump to a disagreement">${examples.map((ex,i) =>
        `<button type="button" data-jump="${i}" aria-label="${ex.title} at ${ex.time} seconds, ${walks[ex.run].label}" aria-pressed="false">${ex.title}<span> ${ex.time} s</span></button>`).join('')}</div>
    </div>
    <span class="rr-reader" role="status" aria-atomic="true"></span>
    <div class="rr-totals">
      <h4>What changed across seven walks?</h4>
      <p>We fitted each route again after the walk. That offline comparison gave a direction at ${samples.length} of 119 moments. The scores measure agreement with that estimate. No one followed these directions in the building.</p>
      ${scoreTable()}
      <p>The revised method used recent movement for longer. We then added a guard that waits when progress jumps or a turn is ambiguous. We designed it after seeing both disagreements. It caught both and also withheld three matching cues. Only 11 of the 82 remaining matches were left or right turns. A new walk needs to test the rule.</p>
    </div>
    <details class="rr-method"><summary>Technical details</summary>
      <p><b>Comparison.</b> We used Phone B’s first walk at 60° apart, 75 mm as the path and put the goal at its farthest point from the start. We replayed each later walk in time order. The offline comparison ran the same planner with positions fitted after the walks. It shares the recordings and their errors. No courier was directed to that goal.</p>
      <p><b>Position.</b> Both methods start after two matches agree with motion. The earlier one carries a fix up to 6.25 s and 6 m of displacement. The revised one checks motion continuously, allows up to 10 s and 10 m of travel, and accepts a new consistent match to refresh it. Positions increased from 74 to 91 out of 119. Of those 91, 48 had two matching views, 7 had a refresh and 36 relied on motion alone.</p>
      <p><b>Direction.</b> We took forward from the last 1.2 seconds of walking. From the closest path point the planner looks up to 2 m toward the goal. It uses 35° to separate ahead from turning and 145° to separate turning from going back. At each disagreement the arrows on the map show where the two estimates looked next.</p>
      <p><b>Guarded.</b> Wait if progress along the path jumps by more than 2.5 m/s times elapsed seconds plus 1 m, or if the direction is less than 5° from a threshold.</p>
      <p><b>Unanimous.</b> Give a cue only if it stays the same for all nine checks. Those are the revised estimate and eight variations that move the position by 0.5 m along either axis and rotate the heading by 8° in either direction.</p>
    </details>`;
}

export function mountReturn(host) {
  if (host.querySelector('.rr-replay')) return;
  const root = document.createElement('div');
  root.className = 'rr-replay';
  root.innerHTML = template();
  host.append(root);
  const get = s => root.querySelector(s);
  const select = get('select'), slider = get('input'), play = get('.rp-play');
  const switches = [...root.querySelectorAll('[data-layer]')], jumps = [...root.querySelectorAll('[data-jump]')];
  const wake = wakeSlider(slider);
  const visible = new Set(layers.map(([key]) => key));
  let run, frame, timer;

  function drawMap() {
    const { rows, label } = walks[run];
    const keys = layers.map(([key]) => key).filter(k => visible.has(k));
    const row = rows[frame];
    get('.rr-plot').innerHTML = keys.map(key => trace(rows, frame, key)).join('') +
      keys.map(key => point(row, key)).join('');
    get('.rr-map').setAttribute('aria-label', `Local map for ${label} at ${row.t.toFixed(2)} seconds. ` +
      layers.filter(([k]) => visible.has(k)).map(([k, name]) => `${name} ${row[k] ?
        'position in metres ' + row[k].map(n => n.toFixed(2)).join(', ') : 'position unavailable'}.`).join(' '));
  }
  function draw() {
    const { rows } = walks[run];
    const r = rows[frame], ref = r.cue[4], time = r.t.toFixed(2);
    slider.value = frame;
    slider.setAttribute('aria-valuetext', `${time} seconds. Earlier, ${cues[r.cue[0]][0]}. Revised, ${cues[r.cue[1]][0]}. Guarded, ${cues[r.cue[2]][0]}. Offline, ${ref === 'wait' ? 'unscored' : cues[ref][0]}.`);
    wake();
    get('.rp-time').textContent = `${time} / ${rows.at(-1).t.toFixed(2)} s`;
    get('.rr-snapshot').textContent = `${time} s`;
    const chip = get('.rr-meta .chip');
    chip.textContent = state[r.state];
    chip.className = 'chip' + (r.state === 'carry' ? ' warn' : r.state === 'unknown' ? ' na' : ' ok');
    get('.rr-cues').innerHTML = [0, 1, 2, 4].map(j => {
      const cue = r.cue[j], [label, path] = cues[cue];
      const diff = ref !== 'wait' && cue !== 'wait' && cue !== ref;
      const text = j === 4 && cue === 'wait' ? 'Unscored' : label;
      return `<div class="${diff ? 'rr-diff' : cue === 'wait' ? 'rr-wait' : j === 2 ? 'rr-guard' : ''}">
        <span>${methods[j] || 'Offline'}</span>
        <svg viewBox="0 0 20 20" aria-hidden="true"><path d="${path}"/></svg><b>${text}</b></div>`;
    }).join('');
    const [title, body] = decision(r);
    get('.rr-note strong').textContent = title;
    get('.rr-note p').textContent = body;
    jumps.forEach((b,i) => b.setAttribute('aria-pressed', String(run === examples[i].run && frame === examples[i].frame)));
    drawMap();
  }
  function stop() {
    clearTimeout(timer); timer = null;
    play.classList.remove('playing');
    play.setAttribute('aria-label','Play replay');
  }
  function start() {
    const rows = walks[run].rows;
    if (frame === rows.length - 1) { frame = 0; draw(); }
    play.classList.add('playing');
    play.setAttribute('aria-label','Pause replay');
    const step = () => {
      if (frame === rows.length - 1) { stop(); return; }
      timer = setTimeout(() => {
        if (!root.isConnected || !root.getClientRects().length || document.hidden) return stop();
        frame++; draw(); step();
      }, (rows[frame + 1].t - rows[frame].t) * 1000);
    };
    step();
  }
  function choose(index, cursor = 0) {
    stop();
    run = index; frame = cursor;
    select.value = run;
    slider.max = walks[run].rows.length - 1;
    draw();
    get('.rr-reader').textContent = walks[run].label + '. ' + slider.getAttribute('aria-valuetext') + ' ' + get('.rr-note p').textContent;
  }
  play.addEventListener('click', () => timer ? stop() : start());
  select.addEventListener('change', () => choose(+select.value));
  slider.addEventListener('input', () => { stop(); frame = +slider.value; draw(); });
  root.closest('details')?.addEventListener('toggle', e => { if (!e.target.open) stop(); });
  switches.forEach(b => b.addEventListener('click', () => {
    const key = b.dataset.layer;
    if (visible.has(key)) visible.delete(key); else visible.add(key);
    b.setAttribute('aria-pressed', String(visible.has(key)));
    drawMap();
  }));
  jumps.forEach((b,i) => b.addEventListener('click', () => choose(examples[i].run, examples[i].frame)));
  choose(examples[0].run, examples[0].frame);
  liquid(get('.seg'));
}
