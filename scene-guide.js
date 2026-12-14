import { liquid } from './bencho.js?v=20261214j';

// Four design studies. The scenes are sections through an imagined building.
// They never request a sensor, play a sound or read a recording.
const scenes = [
  {
    name: 'Crowd', draw: crowd, link: '#crowd-views', source: 'See the blocked-view test',
    title: 'What if people hide the door?',
    phases: [
      ['The camera could flag moving people. The scanner could still use the wall on the left, but the space behind the queue would stay unknown.', 'Clear the queue'],
      ['Once the queue clears, a second view of the door frame could confirm the opening. A turn would still wait until the possible routes agree.', 'Bring back the queue']
    ]
  },
  {
    name: 'Stairs', draw: stairs, link: '#vertical-motion', source: 'See the watch study',
    title: 'Is this a new floor?',
    phases: [
      ['A drop in air pressure and the rhythm of footsteps could suggest a climb. A pause on an intermediate landing could look like an arrival.', 'Climb the next flight'],
      ['At the top, the system could compare the height gained and the hallway shape with each floor plan. A match would support a floor change.', 'Return to the landing']
    ]
  },
  {
    name: 'Lift', draw: lift, link: '#vertical-motion', source: 'Compare lift rides and stairs',
    title: 'Can the cabin tell us which floor?',
    phases: [
      ['The cabin walls stay still relative to the courier. Air pressure could track the climb while the system keeps several floors in play.', 'Step out of the lift'],
      ['After crossing the threshold, the courier can see the building again. The system could check the lobby against the possible floors before giving a turn.', 'Return to the cabin']
    ]
  },
  {
    name: 'Echoes', draw: echoes, link: '#echo-check', source: 'See the echo simulation',
    title: 'Could sound settle a tie?',
    phases: [
      ['In this simulation, a sound pulse travels to the wall and back. Two places equally far from a wall give the same echo time. Both stay possible.', 'Move closer to the wall'],
      ['Half the distance means half the delay. A second reflection could help distinguish two locations. We have only simulated echoes so far.', 'Move back']
    ]
  }
];

// Same axes as the system map. Plan coordinates are in meters, z points up.
// Draw in depth order, with cut edges in ink and sensing or movement in blue.
const series = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
const num = n => +n.toFixed(1);
function sketch(ox = 280, oy = 128, scale = 44) {
  const pt = ([x, y, z = 0]) => [num(ox + (x - y) * .8660254 * scale), num(oy + (.5 * (x + y) - z) * scale)];
  const path = (points, cls = '', close = false) =>
    `<path class="${cls}" d="M${points.map(pt).join('L')}${close ? 'Z' : ''}"${cls === 'sg-track' ? ' pathLength="1"' : ''}/>`;
  const face = (points, cls = 'sg-face') => path(points, cls, true);
  function block(x0, x1, y0, y1, base, z, slab = false) {
    const a = [x0, y1, z], b = [x1, y1, z], c = [x1, y0, z];
    return face([[x0, y1, base], [x1, y1, base], b, a], slab ? 'sg-cut' : 'sg-face')
      + face([[x1, y1, base], [x1, y0, base], c, b], slab ? 'sg-cut' : 'sg-side')
      + face([[x0, y0, z], a, b, c]);
  }
  function person(p, walking = true, size = 1, left = false) {
    const [x, y] = pt(p);
    return `<g transform="translate(${x} ${y}) scale(${scale * size / 44}) scale(${left ? -1 : 1} 1)" class="sg-person ${walking ? 'sg-courier' : ''}">
      <ellipse cy="-1" rx="14" ry="5"/><circle cy="-67" r="9"/>
      <path d="M-8 -2l4 -27M10 -2l-6 -27" stroke-width="7" stroke="currentColor"/>
      <rect x="-10" y="-55" width="20" height="34" rx="9"/>
      ${walking ? '<rect x="-21" y="-52" width="13" height="21" rx="2" class="sg-pack"/><rect x="6" y="-50" width="10" height="15" rx="2" class="sg-sensor"/>' : ''}
    </g>`;
  }
  function note(point, x, y, text, blue = false) {
    const right = x > 280;
    const [u, v] = pt(point);
    // Below a feature, keep the leader clear of the label's full width.
    const reach = y > v ? text.length * 11 + 12 : 60;
    const elbow = right ? Math.max(u + 18, x - reach) : Math.min(u - 18, x + reach);
    return `<g class="sg-note ${blue ? 'sg-key' : ''}"><path d="M${x} ${y + 8}H${elbow}L${u} ${v}"/>
      <circle cx="${u}" cy="${v}" r="3.4"/><text x="${x}" y="${y}" text-anchor="${right ? 'end' : 'start'}">${text}</text></g>`;
  }
  return { pt, path, face, block, person, note };
}

function lobby({ block, path }) {
  return block(0, 5, 0, 5, -.12, 0, true)
    + series(4, i => path([[i + 1, 0], [i + 1, 5]], 'sg-faint') + path([[0, i + 1], [5, i + 1]], 'sg-faint'))
    + block(-.15, 0, 0, 5, 0, 2.45)
    + block(-.15, 1.65, -.15, 0, 0, 2.45)
    + block(3.2, 5, -.15, 0, 0, 2.45)
    + block(1.65, 3.2, -.15, 0, 2.1, 2.45)
    + path([[1.56, 0], [1.56, 0, 2.19], [3.29, 0, 2.19], [3.29, 0]], 'sg-detail')
    + path([[0, 0, .13], [0, 5, .13]], 'sg-detail')
    + series(3, i => path([[0, i + 1.2, .13], [0, i + 1.2, 2.45]], 'sg-faint'));
}

function crowd(clear) {
  const view = sketch();
  const { path, face, person, note } = view;
  const phone = [2, 3.8, 1];
  const edges = [[0, 1.75, 1], [0, 3.25, 1]];
  const doorway = [[1.65, 0, 1], [3.2, 0, 1]];
  function sight([a, b]) {
    return face([phone, a, b], 'sg-cone') + path([a, phone, b], 'sg-ray')
      + path([a, b], 'sg-track');
  }
  return lobby(view)
    + sight(edges)
    + (clear
      ? sight(doorway) + path([[1.65, 0], [1.65, 0, 2.1], [3.2, 0, 2.1], [3.2, 0]], 'sg-track')
      : path([phone, [2.25, 2.2, 1]], 'sg-hidden')
        + person([1.72, 1.12], false, .95) + person([2.54, 1.25], false)
        + person([1.9, 1.86], false, 1.04) + person([3.49, 1.55], false, 1.1)
        + person([3.26, 2.5], false, .93) + person([2.45, 2.96], false))
    + person([1.86, 3.94])
    + note([0, 2.5, 1], 28, 47, 'Visible wall', true)
    + (clear ? note([3.2, 0, 1.45], 532, 47, 'Door frame', true)
      : note([2.54, 1.25, 1.5], 532, 47, 'Blocked view'));
}

function stairs(upper) {
  const { path, block, person, note } = sketch(342, 181, 36);
  const level = n => n * 1.36;
  const run = 2.32;
  const flight = n => {
    const z = level(n), far = n === 0 ? 3.52 : 0, near = far + run;
    const rail = x => path([[x, near, z + .88], [x, far, z + 2.24]])
      + series(3, i => path([[x, near - i * run / 2, z + i * .68], [x, near - i * run / 2, z + i * .68 + .88]], 'sg-detail'));
    return rail(.16)
      + series(8, i => block(0, 2.25, far + .29 * i, far + .29 * (i + 1), z + (6 - i) * .17, z + (8 - i) * .17))
      + rail(2.13);
  };
  const middle = [1.08, 2.94, level(1)], top = [1.08, -.58, level(2)];
  return block(0, 3.6, -1.3, 0, 2.58, level(2), true)
    + flight(1)
    + block(0, 2.25, 2.32, 3.52, 1.22, level(1), true)
    + series(2, i => path([[.16 + i * 1.97, 2.32, 2.24], [.16 + i * 1.97, 3.52, 2.24]]))
    + flight(0)
    + block(0, 2.25, 5.84, 6.94, -.14, 0, true)
    + path([[1.08, 6.7], [1.08, 5.84], [1.08, 3.52, level(1)], middle], 'sg-track')
    + path([middle, [1.08, 2.32, level(1)], [1.08, 0, level(2)], top], upper ? 'sg-track' : 'sg-ray')
    + person(upper ? top : middle)
    + note([1.08, 2.94, 1.36], 28, 107, 'Landing', !upper)
    + note([2.4, -.5, level(2)], 532, 167, 'Hallway', upper);
}

function lift(out) {
  const { block, path, person, note } = sketch(264, 192, 33);
  const z = out ? 3.1 : 1.49;
  function hall(h) {
    return block(2.4, 6.5, 0, 2.55, h - .12, h, true)
      + series(3, i => path([[3.4 + i, 0, h], [3.4 + i, 2.55, h]], 'sg-faint'))
      + block(2.4, 6.5, -.1, 0, h, h + 1.9)
      + path([[3.6, 0, h], [3.6, 0, h + 1.75], [4.75, 0, h + 1.75], [4.75, 0, h]], 'sg-detail');
  }
  return hall(0)
    + block(0, 2.4, 0, 2.55, -.12, 0, true)
    + series(2, i => path([[i * 2.4, 2.55], [i * 2.4, 2.55, 5.3], [i * 2.4, 0, 5.3], [i * 2.4, 0]], 'sg-hidden'))
    + block(.08, 2.4, .08, 2.46, z - .12, z, true)
    + block(.04, .17, .08, 2.46, z, z + 2.12)
    + block(.04, 2.4, .04, .17, z, z + 2.12)
    + path([[.17, 2.46, z + 1], [.17, .17, z + 1], [2.4, .17, z + 1]], 'sg-detail')
    + (!out ? person([1.1, 1.9, z]) : '')
    + hall(3.1)
    + (out ? path([[1.2, 1.3, z], [4, 1.3, z]], 'sg-track')
      + person([4, 1.3, z])
      : path([[2.4, .08, z], [2.4, 2.46, z], [2.4, 2.46, z + 2.12], [2.4, .08, z + 2.12], [2.4, .08, z]], 'sg-glass')
        + path([[2.4, 1.27, z], [2.4, 1.27, z + 2.12]], 'sg-detail'))
    + path([[-.45, 2.9, .15], [-.45, 2.9, 3.1]], 'sg-track')
    + path([[-.72, 2.9, 2.62], [-.45, 2.9, 3.1], [-.18, 2.9, 2.89]], 'sg-track')
    + note([.17, 1.35, z + 1.1], 28, 48, 'Cabin wall', !out)
    + note([5, 0, 4.44], 532, 50, 'Lobby', out);
}

function echoes(near) {
  const view = sketch();
  const { path, note, person, pt } = view;
  const d = near ? 1.2 : 2.4, y = 3, roundTrip = Math.round(2000 * d / 343);
  const [u, v] = pt([0, y, 1]);
  return lobby(view)
    + path([[0, y, .35], [0, y, 1.65]], 'sg-track')
    + path([[d, y, .93], [0, y, .93], [0, y, 1.07], [d, y, 1.07]], 'sg-track')
    + series(3, i => {
      const r = 13 + 9 * i;
      return `<path class="sg-key" d="M${u + r} ${v}q0 ${r * .76} ${-r * .53} ${r}"/>`;
    })
    + person([d + .14, y - .14], true, 1, true)
    + note([0, y, 1], 28, 51, `${d} m to wall`, true)
    + note([d, y, 1], 532, 302, `${roundTrip} ms round trip`, true);
}

export function mountScenes(host) {
  if (!host || host.classList.contains('scene-guide')) return;
  host.classList.add('scene-guide');
  host.innerHTML = `<div class="sg-head"><h3>Which clues can a courier trust?</h3><span class="chip">Proposed strategies</span></div>
    <div class="sg-layout">
      <div class="seg" role="group" aria-label="Change the scene">
        ${scenes.map((s, i) => `<button type="button" aria-pressed="${i === 0}">${s.name}</button>`).join('')}
      </div>
      <div class="stage sg-stage"><svg viewBox="0 0 560 362" role="img"></svg></div>
      <div class="sg-copy" aria-live="polite" aria-atomic="true"><h4></h4><p></p></div>
      <div class="sg-footer"><button type="button"></button><a></a></div>
    </div>`;
  const group = host.querySelector('.seg'), buttons = [...group.querySelectorAll('button')];
  const graphic = host.querySelector('svg'), link = host.querySelector('a'), toggle = host.querySelector('.sg-footer button');
  let current = 0, phase = 0;
  function show(index, next, animate = true) {
    current = index;
    phase = next;
    const scene = scenes[index], [message, label] = scene.phases[phase];
    buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
    graphic.innerHTML = `<g${animate ? ' class="sg-enter"' : ''}>${scene.draw(phase)}</g>`;
    graphic.setAttribute('aria-label', scene.name + '. ' + [...graphic.querySelectorAll('text')].map(el => el.textContent).join('. '));
    host.querySelector('h4').textContent = scene.title;
    host.querySelector('p').textContent = message;
    link.href = scene.link;
    link.textContent = scene.source;
    toggle.textContent = label;
  }
  buttons.forEach((button, i) => button.addEventListener('click', () => { if (current !== i) show(i, 0); }));
  toggle.addEventListener('click', () => show(current, 1 - phase));
  show(0, 0, false);
  liquid(group);
}

// A proposed navigation sequence, distinct from the two measured replays.
// The same cutaway and coordinates persist as the viewpoint moves indoors.
export function walkFrame(i, withoutPlan = false) {
  const {path,person,block,face,note,pt} = sketch(280,114,32);
  const y=[6.1,4.35,3.35,2.25,1.35][i];
  const foot=[3.5,y], eye=[3.5,y,1.12];
  const door=[3.5,5];
  const ring=(p,r,c)=>{const [x,y]=pt(p);return `<ellipse class="${c}" cx="${x}" cy="${y}" rx="${r}" ry="${.577*r}"/>`;};
  let svg=block(0,7,0,5,-.16,0,true)
    + series(6,k=>path([[k+1,0],[k+1,5]],'sg-faint'))
    + series(4,k=>path([[0,k+1],[7,k+1]],'sg-faint'))
    + block(0,7,-.1,0,0,2.3)
    + path([[0,0,.15],[7,0,.15]],'sg-detail')
    + series(6,k=>path([[k+1,0,.15],[k+1,0,2.3]],'sg-faint'))
    + block(-.12,2.38,2.35,5,0,1.48)
    + block(4.62,7,2.35,5,0,.46)
    + block(2.38,2.68,4.9,5,0,2.3)
    + block(4.32,4.62,4.9,5,0,2.3)
    + path([[2.68,5,2.3],[4.32,5,2.3],[4.32,5,2.1],[2.68,5,2.1]],'sg-detail')
    + path([[.3,5.4],[.3,7],[6.7,7],[6.7,5.4]],'sg-faint')
    + path([[2.68,5],[4.32,5]],i===1?'sg-track':'sg-hidden');
  if (i===0) {
    if (withoutPlan) {
      svg+=path([[.6,1.3],[3.2,1.3],[5.1,1.1],[6.55,1.1]],'sg-hidden')
        +ring([6.55,1.1],9,'sg-hidden')+ring(foot,42,'sg-cone')+ring(foot,13,'sg-track')
        +note([6.55,1.1],534,85,'Earlier walk')
        +note([3.5,6.1],25,317,'New start',true);
    } else {
      svg+=ring(foot,69,'sg-cone')+ring(foot,69,'sg-ray')+ring(door,12,'sg-track')
        +note([2.68,5,2.25],28,55,'Possible door',true)
        +note([4.8,6.48],532,320,'GPS range');
    }
  } else {
    svg+=path([[3.5,6.9],[3.5,5],foot],'sg-track');
    if(i===1 && withoutPlan) {
      svg+=ring(door,11,'sg-track')+path([[3.5,1.35],[6.6,1.35]],'sg-hidden')
        +note(door,26,95,'Entrance',true)
        +note([6.6,1.35],534,75,'Unexplored');
    } else if(i===1) {
      svg+=note([2.68,5,.02],26,54,'Threshold',true)
        +note([4.32,5,2.2],534,92,'Door frame');
    }
    if(i===2 && withoutPlan) {
      const earlier=[3.5,4.7,1.12], detail=[5.8,0,1.15];
      svg+=face([earlier,eye,detail],'sg-cone')+path([earlier,detail,eye],'sg-ray')
        +ring(earlier,9,'sg-track')+ring(detail,9,'sg-track')
        +note(earlier,26,139,'Earlier view',true)
        +note(detail,534,58,'Shared detail',true);
    } else if(i===2) {
      const a=[2.38,2.35,1.2], b=[4.62,2.35,1.2];
      svg+=face([eye,a,[2.38,3.4,1.2]],'sg-cone')+face([eye,b,[4.62,3.4,1.2]],'sg-cone')
        +path([a,eye,b],'sg-ray')+path([[2.38,3.45,1.2],a,[2.38,2.35,.08]],'sg-track')
        +path([[4.62,3.45,1.2],b,[4.62,2.35,.08]],'sg-track')
        +note(a,25,57,'Wall end',true)+note(b,535,83,'Side view',true);
    }
    if(i===3 && withoutPlan) {
      const a=[2,0,1.1], b=[4,0,1.1];
      svg+=path([[.6,1.35],[6.6,1.35]],'sg-hidden')
        +path([a,eye,b],'sg-ray')+ring(a,8,'sg-track')+ring(b,8,'sg-track')
        +note(a,27,52,'Saved detail',true)+note(b,533,60,'Second detail',true);
    } else if(i===3) {
      svg+=face([[.45,.35],[6.65,.35],[6.65,2.1],[4.25,2.1],[4.25,4.6],[2.82,4.6],[2.82,2.1],[.45,2.1]],'sg-cone')
        +path([foot,[3.5,1.35],[6.15,1.35]],'sg-track')
        +path([foot,[3.5,1.8],[4.25,1.1],[5.6,1.1],[6.15,1.35]],'sg-ray')
        +ring([6.15,1.35],10,'sg-track')
        +note([1.25,1.2],26,55,'Walking area',true)
        +note([6.15,1.35],534,76,'Destination',true);
    }
    if(i===4 && withoutPlan) {
      svg+=path([foot,[1.12,y]],'sg-hidden')
        +path([foot,[6.1,y]],'sg-track')+ring([6.1,y],10,'sg-track')
        +note([1.15,y],27,59,'Unknown branch')+note([6.1,y],534,80,'Saved path',true);
    } else if(i===4) {
      svg+=path([foot,[1.12,y]],'sg-hidden')
        +path([foot,[6.6,y]],'sg-track')
        +path([[6.18,y-.38],[6.6,y],[6.18,y+.38]],'sg-track')
        +note([1.15,y],27,59,'Other branch')+note([6.6,y],534,80,'Agreed route',true);
    }
  }
  return svg+person(foot,true,1.14);
}
