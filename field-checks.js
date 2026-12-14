// Timeline studies. Each view reads only aggregated or simulated data.
import { liquid, wakeSlider } from './bencho.js?v=20261214j';
import { chip } from './viz.js?v=20261214j';
import { rig, cutoffs, masks, watch, echo } from './field-data.js?v=20261214j';

const num = n => n.toLocaleString('en-US');
const pct = n => (100 * n).toFixed(1) + '%';
const label = (text, cls) => '<span><i class="' + cls + '"></i>' + text + '</span>';

function toggle(root, title, labels, index, onChange) {
  const group = root.querySelector('.seg');
  group.setAttribute('role', 'group');
  group.setAttribute('aria-label', title);
  group.innerHTML = labels.map((s, i) =>
    '<button type="button" aria-pressed="' + (i === index) + '">' + s + '</button>').join('');
  const buttons = [...group.children];
  buttons.forEach((b, i) => b.addEventListener('click', () => {
    buttons.forEach(c => c.setAttribute('aria-pressed', c === b));
    onChange(i);
  }));
  liquid(group);
  onChange(index);
}

function rigChart(root) {
  const names = ['Walking loop', 'Short walk', 'Turn in place 1', 'Turn in place 2'];
  root.innerHTML = '<div class="fc-toolbar"><select aria-label="Prototype recording">' +
    rig.map((trial, i) => '<option>' + names[i] + ' (' + trial.strips[0].length + ' s)</option>').join('') +
    '</select><div class="fc-setting">Score cutoff <div class="seg"></div></div></div>' +
    '<div class="fc-legend">' + label('Pass', 'fc-pass') + label('Below cutoff', 'fc-weak') +
    label('Too few surfaces', 'fc-sparse') + '</div>' +
    '<div class="fc-read" aria-live="polite"></div>' +
    '<div class="stage-note">Each mark covers one second. More passes mean the LiDAR saw surfaces facing different ways more often. The score does not measure position error.</div>';
  const select = root.querySelector('select');
  let threshold;
  function redraw() {
    const {strips, wins, n} = rig[select.selectedIndex];
    const pass = c => Number(c) >= threshold;
    const scores = strips.map(s => [...s].filter(pass).length);
    const best = Math.max(...scores);
    const seconds = strips[0].length;
    let start = 0, end = 0, edge = 0;
    for (let i = 0; i < seconds; i++) {
      if (pass(strips[2][i])) edge = i + 1;
      else if (i + 1 - edge > end - start) { start = edge; end = i + 1; }
    }
    const rows = strips.map((s, k) => {
      const top = best > 0 && scores[k] === best && scores.indexOf(best) === scores.lastIndexOf(best);
      const blocks = [...s].map((c, i) => {
        const state = c === '-' ? 'sparse' : pass(c) ? 'pass' : 'weak';
        const desc = {sparse:'too few surfaces', pass:'pass', weak:'below cutoff'}[state];
        return '<i class="fc-' + state + '" title="' + i + '–' + (i + 1) + ' s, ' + desc + '"></i>';
      }).join('');
      return '<div class="fc-strip"><span>' + ['Front', 'Side', 'Both'][k] + '</span>' +
        '<div class="fc-seconds" aria-hidden="true">' + blocks + '</div><b class="' + (top ? 'fc-best' : '') + '">' +
        scores[k] + ' / ' + seconds + '</b></div>';
    }).join('');
    root.querySelector('.fc-read').innerHTML = rows +
      '<div class="fc-strip fc-axis"><span></span><div><span>0 s</span><span>' + seconds + ' s</span></div></div>' +
      '<div class="fc-copy"><strong>' + (end - start) + ' s without a pass.</strong> Both sensors together fell short from ' +
      start + ' to ' + end + ' s. With equal sample counts, the combined view scored higher than the front view in ' +
      wins + ' of ' + n + ' eligible seconds.</div>';
  }
  select.onchange = redraw;
  toggle(root, 'Minimum surface score', cutoffs.map(c => c.toFixed(2)), 1, i => { threshold = i + 1; redraw(); });
}

// A schematic in camera coordinates. The two retained regions have the same total area.
function corridor(sides) {
  const rects = sides ? '<rect width="80" height="132"/><rect x="240" width="80" height="132"/>' :
    '<rect x="80" width="160" height="132"/>';
  const clip = sides ? 'fc-outer' : 'fc-inner';
  const room = '<path d="M0 0L126 47H194L320 0 M0 132L126 83H194L320 132 M126 47V83 M194 47V83' +
    ' M10 128V27L58 40V109 M23 123V32L58 42 M58 95L65 97V39L10 24V27 M48 71V80' +
    ' M83 99V48L105 52V91 M89 97V51L105 54 M150 83V56H170V83 M155 83V58H170' +
    ' M219 93V47L245 42V103 M225 95V50L245 45 M263 110V36L307 23V127 M273 114V38L307 28 M280 73V80"/>' +
    '<path stroke-width="1" d="M13 118L126 81 M194 81L320 122 M0 7L126 49 M194 49L320 8' +
    ' M104 24H216L208 31H112Z M136 40H184L182 42H138Z M53 112H267 M100 93H220 M134 132L150 83 M186 132L170 83"/>';
  return '<svg aria-hidden="true" viewBox="0 0 320 132"><clipPath id="' + clip + '">' + rects +
    '</clipPath><g fill="none" stroke-width="1.6" stroke-linejoin="round" style="stroke:var(--track)">' + room +
    '</g><g clip-path="url(#' + clip + ')"><g style="fill:var(--blue-soft)">' + rects +
    '</g><g fill="none" stroke-width="1.6" stroke-linejoin="round" style="stroke:var(--blue)">' + room + '</g></g></svg>';
}

function crowdChart(root) {
  const levels = Object.keys(masks);
  root.innerHTML = '<div class="fc-toolbar"><strong>Which half of the view helped more?</strong>' +
    '<label>Minimum full-view score <select>' + levels.map(v => '<option>' + v + '</option>').join('') +
    '</select></label></div><div class="fc-pair">' +
    ['Sides visible', 'Center visible'].map((name, k) =>
      '<div class="fc-mask">' + corridor(k === 0) + '<strong>' + name + '</strong>' +
      ['A','B'].map(phone => '<div class="fc-bar"><span>Phone ' + phone + '</span><b></b>' +
      '<div class="fc-meter"><i></i></div></div>').join('') + '</div>').join('') +
    '</div><div class="fc-copy" aria-live="polite"></div>' +
    '<div class="stage-note">Blue shows the half we kept on each recorded frame. The bars show the median share of depth evidence left for the hardest direction to measure. Higher is better. The hallway is a diagram.</div>';
  const select = root.querySelector('select');
  select.value = '10';
  select.onchange = () => {
    const {A, B} = masks[select.value];
    root.querySelectorAll('.fc-bar').forEach((row, i) => {
      const data = [A,B][i%2], v = i < 2 ? data.sides : data.center;
      row.classList.toggle('fc-best', v > (i < 2 ? data.center : data.sides));
      row.querySelector('b').textContent = v.toFixed(1) + '%';
      row.querySelector('i').style.width = v + '%';
    });
    root.querySelector('.fc-copy').innerHTML = '<strong>The sides won in ' + (A.wins + B.wins) + ' of ' +
      (A.n + B.n) + ' views.</strong> That includes ' + A.wins + ' of ' + A.n +
      ' from Phone A and ' + B.wins + ' of ' + B.n + ' from Phone B. A higher cutoff keeps only views with stronger depth evidence to begin with.';
  };
  select.onchange();
}

function watchChart(root) {
  const modes = ['stairs', 'lift'];
  const tests = ['Original', 'Early', 'Guarded'];
  root.innerHTML = '<div class="fc-toolbar"><strong>When did we detect up or down?</strong><div class="seg"></div></div>' +
    '<div class="fc-pair">' + ['Stairs','Elevator'].map(name =>
      '<div class="fc-activity"><div><strong>' + name + '</strong><b></b></div>' +
      '<svg viewBox="0 0 300 100" preserveAspectRatio="none" aria-hidden="true">' +
      '<path class="fc-grid" d="M0 5H300 M0 50H300 M0 95H300"/><path class="fc-line"/>' +
      '<line y1="5" y2="95"/><circle r="4"/></svg><div class="fc-axis"><span>0 s</span><span>40 s</span></div></div>').join('') +
    '</div><label class="fc-time">By <output></output><span><input type="range" aria-label="Seconds since activity start" min="0" max="40" value="10"></span></label>' +
    '<div class="fc-copy" aria-live="polite"></div><div class="stage-note">Drag the time bar to see what share of trips had a correct signal by then. Both plots run from 0 to 100%. Higher is better. The timer starts at the activity label, which can include waiting. No floor numbers were recorded.</div>' +
    '<div class="stage-note">Adapted watch results from <a href="https://github.com/iiMox/project_work_stairs_lift_detection">iiMox and contributors</a>. We grouped activities and tested detectors. Data and derived results under <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>.</div>';
  const input = root.querySelector('input');
  const charts = [...root.querySelectorAll('.fc-activity')];
  const y = (mode, n) => 95 - n * 90 / watch.ref[mode];
  let test;
  function scrub() {
    const t = Number(input.value);
    input.setAttribute('aria-valuetext', t + ' seconds, stairs ' + test.stairs[t] + ' of ' + watch.ref.stairs +
      ', elevator ' + test.lift[t] + ' of ' + watch.ref.lift);
    root.querySelector('output').textContent = t + ' s';
    modes.forEach((mode,i) => {
      const hits = test[mode][t], box = charts[i], x = 300 * t / 40;
      box.querySelector('b').textContent = hits + ' / ' + watch.ref[mode];
      const line = box.querySelector('line'), point = box.querySelector('circle');
      line.setAttribute('x1', x); line.setAttribute('x2', x);
      point.setAttribute('cx', x); point.setAttribute('cy', y(mode, hits));
    });
  }
  wakeSlider(input);
  input.oninput = scrub;
  toggle(root,'Direction detector', tests, 2, i => {
    test = watch.methods[i];
    modes.forEach((mode,k) => {
      const d = test[mode].map((n,t) => (t ? 'H' + 300*t/40 + 'V' : 'M0 ') + y(mode,n)).join('');
      charts[k].querySelector('.fc-line').setAttribute('d',d);
    });
    root.querySelector('.fc-copy').innerHTML = '<strong>We detected the right direction on ' + test.hits + ' of ' +
      (watch.ref.stairs + watch.ref.lift) + ' full trips.</strong> We also counted ' +
      test.wrong_direction + ' wrong-way ' + (test.wrong_direction === 1 ? 'signal' : 'signals') + ', ' + test.duplicates +
      ' repeats and ' + test.outside + ' signals outside the activities. Fewer is better.';
    scrub();
  });
}

function echoesChart(root) {
  const trials = [
    ['same_drawing','Same drawing, clean echoes'],
    ['clutter','Missing and extra echoes'],
    ['redraw','Also vary map lines and position'],
    ['none_in_pool','True position missing from the list']
  ];
  const outcomes = [['source','Correct','fc-right'],['other','Wrong','fc-wrong'],['hold','No choice','fc-hold']];
  root.innerHTML = '<div class="fc-toolbar"><strong>Predicted echoes on LL2</strong>' + chip('Simulation only','warn') + '</div>' +
    '<div class="fc-pair">' + echo.examples.map((rows,i) => '<div class="fc-peaks"><strong>' +
      ['60° apart, 75 mm at 11.92 s','30° apart, 130 mm at 6.20 s'][i] + '</strong>' +
      rows.map((points,k) => '<div><span>Rank ' + (k+1) + '</span><div class="fc-rule" role="img" aria-label="Predicted delays in milliseconds, ' +
      points.join(', ') + '">' + points.map(ms => '<i title="' + ms + ' ms" style="left:' + ms*4 + '%"></i>').join('') +
      '</div></div>').join('') + '<div class="fc-axis"><span>0 ms</span><span>25 ms</span></div></div>').join('') +
    '</div><div class="stage-note">Each spike marks a simulated return. At 11.92 s, ranks 2 and 3 both predict echoes near 2.5 and 14.5 milliseconds. At 6.20 s, one location predicts two late returns and the other predicts one early return.</div>' +
    '<div class="fc-toolbar fc-divider"><strong>Required matches</strong><div class="seg"></div></div>' +
    '<div class="fc-legend">' + outcomes.map(([,name,cls]) => label(name,cls)).join('') + '</div>' +
    '<div class="fc-results">' + trials.map(([,name]) =>
      '<div class="fc-test"><div><strong>' + name + '</strong><span></span></div><div class="fc-stack">' +
      outcomes.map(([,,cls]) => '<i class="' + cls + '"></i>').join('') + '</div><div class="fc-rates"></div></div>').join('') + '</div>' +
    '<div class="fc-copy" aria-live="polite"></div><div class="stage-note">Rates cover all 32 candidate lists, including the two shown above. More correct choices and fewer wrong ones are better. If the true position is missing, withholding is the only right response.</div>';
  toggle(root,'Minimum echoes matched',['One echo','Two echoes'],1,i => {
    trials.forEach(([id], k) => {
      const d = echo.summary[id][i+1], row = root.querySelectorAll('.fc-test')[k];
      row.querySelector('span').textContent = num(d.n) + ' trials';
      row.querySelectorAll('i').forEach((block,j) => block.style.width = (100*d[outcomes[j][0]]/d.n) + '%');
      row.querySelector('.fc-rates').innerHTML = outcomes.map(([key,name]) =>
        '<span title="' + num(d[key]) + ' of ' + num(d.n) + '">' + name + ' <b>' + pct(d[key]/d.n) + '</b></span>').join('');
    });
    const miss = echo.summary.none_in_pool[i+1];
    root.querySelector('.fc-copy').innerHTML = '<strong>' + pct(miss.other/miss.n) +
      ' false choices when no candidate was right.</strong> The matcher picked a wrong position ' +
      num(miss.other) + ' times in ' + num(miss.n) + ' trials. No audio was recorded.';
  });
}

const studies = {
  'rig-direction':rigChart, 'crowd-views':crowdChart,
  'vertical-motion':watchChart, 'echo-check':echoesChart
};

export function mountField(host, key) {
  if (!Object.hasOwn(studies,key) || host.querySelector('.fc-study')) return;
  const root = document.createElement('div');
  root.className = 'stage fc-study';
  host.append(root);
  studies[key](root);
}
