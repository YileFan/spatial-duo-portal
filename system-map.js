/* System map, drawn as an architect's sheet.

   The body is an exploded axonometric of one semi-indoor building: the street and arcade, the side
   gate, the courtyard, the lobby and lift, a fourth-floor corridor, and our shared map floating above
   it. The loop runs around the stack; callouts, detail bubbles and schedules extend from it.

   One portrait sheet (1040 x 1470, A-series proportions) serves this page, the plotter print and the
   deck. Words live in DATA; building geometry is in plan metres and projected by proj().

   On the page: tap a step or a callout to see what it gives and gets; filter by flow; play the loop. */
(() => {
  const host = document.getElementById('sysmap');
  if (!host) return;
  const W = 1040, H = 1470;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

  /* ================================================================== data */
  // status: ok = tested in our field work, warn = partly works, na = not built or not tested yet
  const STEPS = [
    { id: 'walk', n: 1, title: 'Walk and record', status: ['ok', 'Tested on 10 walks'],
      what: 'A courier walks from the curb to the door, as they already do. A phone or our wearable two-view rig records camera, depth and motion on the way.',
      research: 'Which sensors, arranged how? So far two iPhones with a LiDAR each, in eight arrangements, ten field recordings in LL2, and a first prototype with our own sensors.',
      links: [['Sensors', '#rq1'], ['Hardware prototype', '#sensor-rig']] },
    { id: 'door', n: 2, title: 'Right door, confirmed', status: ['na', 'Not tested'],
      what: 'The order reaches the right door. The drop-off photo or the customer confirms it, so the walk that got there can be trusted.',
      research: 'Not tested yet. Next: give a courier a destination and score correct, false and early cues.',
      links: [['Next tests', '#up-next']] },
    { id: 'clean', n: 3, title: 'Clean on the phone', status: ['warn', 'Partly'],
      what: 'The phone tracks its own motion and turns depth into walls, openings and free space. Faces, badges and address labels are blurred before anything leaves the device.',
      research: 'Motion tracking and the local shape work in field replays. On-device blurring is proposed and not yet verified.',
      links: [['Evidence for each step', '#algorithm'], ['Privacy', '#privacy']] },
    { id: 'merge', n: 4, title: 'Merge into the map', status: ['warn', 'Partly'],
      what: 'The walk is placed on the public base map and on earlier walks through the same building. New entrances, doors and corridors are added; parts that changed are marked.',
      research: 'Placing a walk on the floor plan works for the phone the matcher was built on and only partly for the second phone. The updated Phone B replay matched all seven returns to one earlier walk. The shared starting area helped.',
      links: [['Matching the floor plan', '#plan-tracking'], ['Return visits', '#rq3']] },
    { id: 'serve', n: 5, title: 'Serve to apps', status: ['na', 'Not built'],
      what: 'A delivery app sends an address and unit number. The map answers with the entrance to use, the door and the route. Apps pay per delivery, the way they pay for street maps today.',
      research: 'Not built. This is the business model we are proposing, not something we have tested.',
      links: [] },
    { id: 'guide', n: 6, title: 'Guide the next courier', status: ['warn', 'Partly'],
      what: 'Inside the courier’s own delivery app: which entrance, then each turn to the door. When the map is unsure, it says nothing rather than guess. That courier’s walk starts the loop again.',
      research: 'On the November 29 walk the system picked the south entrance 1.2–2.7 s after the courier crossed it. The first confirmed visual match came after arrival at the stairs. On LL2 we tested directions with a virtual goal.',
      links: [['First visit', '#rq2'], ['Direction replay', '#turn-check']] },
  ];

  const ACTORS = {
    buildings: { name: 'Buildings', sheet: 'Property manager · front desk', role: 'Grants access',
      gives: ['Floor plans and entrance rules', 'Permission to record common areas', 'Entry for couriers: gate and door codes'],
      gets: ['Fewer lost couriers in the lobby', 'Fewer misdelivered parcels', 'An up-to-date map of their own building'],
      ask: 'Who owns a scan of their building, and can they take it down?' },
    public: { name: 'Public map data', sheet: 'Public map data', role: 'Starting layer',
      gives: ['Street network to the curb', 'Building footprints and address points', 'Existing floor plans, where published'],
      gets: ['Corrections where entrances are wrong, if licences allow'],
      ask: 'Which sources can be licensed for commercial use?' },
    others: { name: 'Other map users', sheet: 'Other map users', role: 'Later customers',
      gives: ['Licence fees'],
      gets: ['Door-level routes: the unit, not the street', 'Step-free and lift routes', 'A map delivery robots can read'],
      ask: 'Which of them would pay first?' },
    couriers: { name: 'Couriers', sheet: 'Couriers · any delivery app', role: 'Contributes and uses',
      gives: ['Walks they already make, recorded on the way', 'A pause button: nothing is kept from private spaces'],
      gets: ['The right entrance and door on a first visit', 'Fewer unpaid minutes at the door'],
      ask: 'Will couriers accept recording if it pays back in time saved?' },
    platforms: { name: 'Delivery apps', sheet: 'Delivery apps', role: 'Pays and distributes',
      gives: ['Address and unit for each order', 'A fee per delivery', 'Their courier app, where our cues appear'],
      gets: ['Door-level location and route', 'Fewer failed and late deliveries', 'Fewer support tickets'],
      ask: 'Will competing apps share one map, the way they all use the same street maps?' },
    merchants: { name: 'Restaurants, stores', sheet: 'Restaurants · food hall', role: 'Contributes',
      gives: ['Pickup walks: couriers map their buildings too'],
      gets: ['Couriers find the pickup counter faster'],
      ask: 'Do food halls and malls want their pickup points on the map?' },
    customers: { name: 'Customers, residents', sheet: 'Customers · residents', role: 'Receives',
      gives: ['Delivery notes and unit number', 'Confirmation, and consent for a drop-off photo', 'The order and the delivery fee'],
      gets: ['Food and parcels at the right door, on time'],
      ask: 'What do residents accept being recorded near their door?' },
  };

  const FLOWS = { data: 'Data in', guide: 'Guidance out', money: 'Money', access: 'Access and permission' };
  // from, to, type, label
  const EDGES = [
    ['couriers', 'walk', 'data', 'Walks they already make'],
    ['merchants', 'walk', 'data', 'Pickup walks'],
    ['buildings', 'couriers', 'access', 'Gate and door codes'],
    ['buildings', 'clean', 'access', 'Permission to record common areas'],
    ['buildings', 'merge', 'data', 'Floor plans, entrance rules'],
    ['public', 'merge', 'data', 'Streets, footprints, addresses'],
    ['customers', 'door', 'data', 'Notes, confirmation, photo consent'],
    ['door', 'customers', 'guide', 'Order at the right door'],
    ['serve', 'others', 'guide', 'Licensed map access'],
    ['others', 'serve', 'money', 'Licence fees'],
    ['platforms', 'serve', 'data', 'Address and unit'],
    ['platforms', 'serve', 'money', 'Fee per delivery'],
    ['serve', 'platforms', 'guide', 'Entrance, door, route'],
    ['guide', 'couriers', 'guide', 'Cues inside the courier’s app'],
    ['platforms', 'couriers', 'money', 'Orders and pay'],
    ['customers', 'platforms', 'money', 'Order and delivery fee'],
  ];

  /* ============================================================ projection */
  // plan metres: x runs down-right, y runs down-left, z is up. Three plates share one footprint.
  const S = 11, C = 0.8660254, OX = 482;
  const LV = { map: 72, f4: 382, g: 692 };
  const proj = oy => (x, y, z = 0) => [OX + (x - y) * C * S, oy + ((x + y) / 2 - z) * S];
  const PM = proj(LV.map), P4 = proj(LV.f4), PG = proj(LV.g);
  const f = v => (Math.round(v * 10) / 10).toString();
  const q = p => f(p[0]) + ',' + f(p[1]);
  const Q = (P, x, y, z) => q(P(x, y, z));
  const poly = (P, pts, cls, z = 0) => `<polygon class="${cls}" points="${pts.map(p => Q(P, p[0], p[1], p[2] ?? z)).join(' ')}"/>`;
  const pline = (P, pts, cls, z = 0) => `<polyline class="${cls}" points="${pts.map(p => Q(P, p[0], p[1], p[2] ?? z)).join(' ')}"/>`;
  const rect = (P, x0, y0, x1, y1, cls, z = 0) => poly(P, [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], cls, z);
  const circ = (P, cx, cy, r, cls, z = 0, n = 28) => poly(P, Array.from({ length: n }, (_, i) => [cx + r * Math.cos(i / n * 2 * Math.PI), cy + r * Math.sin(i / n * 2 * Math.PI), z]), cls);
  const lineS = (a, b, cls) => `<line class="${cls}" x1="${f(a[0])}" y1="${f(a[1])}" x2="${f(b[0])}" y2="${f(b[1])}"/>`;

  // text lying on a plate: along +x (reads down-right) or along -y (reads up-right)
  function floorText(P, x, y, z, str, cls, dir = 'x') {
    const [X, Y] = P(x, y, z);
    const m = dir === 'x' ? `${C} 0.5 ${-C} 0.5` : `${C} -0.5 ${C} 0.5`;
    return `<text class="${cls}" transform="matrix(${m} ${f(X)} ${f(Y)})">${esc(str)}</text>`;
  }

  /* ---------------------------------------------- boxes, sorted back to front */
  function boxSvg(P, b) {
    const { x0, y0, x1, y1, z0 = 0, z1 } = b;
    return poly(P, [[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], b.sl || 'a-sl')
      + poly(P, [[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]], b.sr || 'a-sr')
      + poly(P, [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], b.top || 'a-cut');
  }
  function depthSort(items) {
    const n = items.length, after = items.map(() => []), indeg = new Array(n).fill(0), e = 1e-6;
    items.forEach(b => { b.z0 = b.z0 ?? 0; });
    const behind = (A, B) => A.x1 <= B.x0 + e || A.y1 <= B.y0 + e || A.z1 <= B.z0 + e;
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      const ab = behind(items[i], items[j]), ba = behind(items[j], items[i]);
      if (ab && !ba) { after[i].push(j); indeg[j]++; } else if (ba && !ab) { after[j].push(i); indeg[i]++; }
    }
    const out = [], ready = [];
    indeg.forEach((d, i) => { if (!d) ready.push(i); });
    while (ready.length) {
      ready.sort((a, b) => a - b);
      const i = ready.shift(); out.push(items[i]);
      after[i].forEach(j => { if (!--indeg[j]) ready.push(j); });
    }
    items.forEach(it => { if (!out.includes(it)) out.push(it); });
    return out;
  }
  const drawItems = (P, items) => depthSort(items).map(it => it.svg ? it.svg() : boxSvg(P, it)).join('');

  const HW = 1.6, T = 0.3; // cut height and wall thickness
  const cut = (a, b, gaps = []) => { const o = []; let s = a; gaps.forEach(([g0, g1]) => { if (g0 > s) o.push([s, g0]); s = g1; }); if (b > s) o.push([s, b]); return o; };
  const wx = (xa, xb, y, gaps, o = {}) => cut(xa, xb, gaps).map(([a, b]) => ({ x0: a, x1: b, y0: y, y1: y + T, z1: HW, ...o }));
  const wy = (ya, yb, x, gaps, o = {}) => cut(ya, yb, gaps).map(([a, b]) => ({ x0: x, x1: x + T, y0: a, y1: b, z1: HW, ...o }));
  const glassX = (y, gaps) => gaps.map(([a, b]) => ({ x0: a, x1: b, y0: y + .1, y1: y + T - .1, z1: .9, top: 'a-glass' }));
  const glassY = (x, gaps) => gaps.map(([a, b]) => ({ x0: x + .1, x1: x + T - .1, y0: a, y1: b, z1: .9, top: 'a-glass' }));
  const lid = (x0, y0, x1, y1, z1, extra = {}) => ({ x0, y0, x1, y1, z1, top: 'a-lid', ...extra });

  function inside(pts, x, y) {
    let c = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, yi] = pts[i], [xj, yj] = pts[j];
      if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;
    }
    return c;
  }
  function hatchFace(P, a, b, t, sp = .75) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / L, dy = (b[1] - a[1]) / L;
    let d = '';
    for (let u = sp / 2; u < L + t; u += sp) {
      const s0 = Math.max(0, u - L), s1 = Math.min(t, u);
      if (s1 <= s0) continue;
      d += `M${Q(P, a[0] + dx * (u - s0), a[1] + dy * (u - s0), -s0)}L${Q(P, a[0] + dx * (u - s1), a[1] + dy * (u - s1), -s1)}`;
    }
    return `<path class="a-hatch" d="${d}"/>`;
  }
  // a plate: visible side faces (outward normal +x or +y), then the top
  function slab(P, pts, t, topCls, sideCls, hatch) {
    const faces = [];
    pts.forEach((a, i) => {
      const b = pts[(i + 1) % pts.length], mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
      const vert = a[0] === b[0];
      if (!inside(pts, mx + (vert ? .01 : 0), my + (vert ? 0 : .01))) faces.push([a, b]);
    });
    faces.sort((u, v) => (u[0][0] + u[0][1] + u[1][0] + u[1][1]) - (v[0][0] + v[0][1] + v[1][0] + v[1][1]));
    let s = '';
    faces.forEach(([a, b]) => {
      s += poly(P, [[a[0], a[1], 0], [b[0], b[1], 0], [b[0], b[1], -t], [a[0], a[1], -t]], sideCls);
      if (hatch) s += hatchFace(P, a, b, t);
    });
    return s + poly(P, pts, topCls, 0);
  }
  function swing(P, hx, hy, L, a0, a1, z = .03) {
    const pts = [];
    for (let i = 0; i <= 10; i++) { const a = (a0 + (a1 - a0) * i / 10) * Math.PI / 180; pts.push([hx + L * Math.cos(a), hy + L * Math.sin(a), z]); }
    return pline(P, pts, 'a-swing') + pline(P, [[hx, hy, z], pts[10]], 'a-leaf');
  }

  /* ------------------------------------------------------------- entourage */
  function person(P, x, y, kind = 'p') {
    const [X, Y] = P(x, y, 0), h = kind === 'sit' ? 13 : 20;
    const cls = kind === 'courier' || kind === 'ink' ? 'f-ink' : 'f-gray';
    let s = `<rect class="${cls}" x="${f(X - 2.7)}" y="${f(Y - h * .74)}" width="5.4" height="${f(h * .74)}" rx="2.7"/><circle class="${cls}" cx="${f(X)}" cy="${f(Y - h * .9)}" r="2.8"/>`;
    if (kind === 'courier') s += `<rect class="f-bag" x="${f(X - 9.5)}" y="${f(Y - h * .7)}" width="6.5" height="7" rx="1.2"/><rect class="f-phone" x="${f(X + 1.6)}" y="${f(Y - h * .72)}" width="3.6" height="5.6" rx=".9"/>`;
    return s;
  }
  const fig = (P, x, y, kind) => ({ x0: x - .25, x1: x + .25, y0: y - .25, y1: y + .25, z1: 1.8, svg: () => person(P, x, y, kind) });
  function wheelchair(P, x, y) {
    const [X, Y] = P(x, y, 0);
    return { x0: x - .4, x1: x + .4, y0: y - .4, y1: y + .4, z1: 1.3, svg: () => `<circle class="f-wheel" cx="${f(X - 1)}" cy="${f(Y - 4.5)}" r="4.5"/><rect class="f-gray" x="${f(X - .5)}" y="${f(Y - 15)}" width="5" height="9" rx="2.5"/><circle class="f-gray" cx="${f(X + 2)}" cy="${f(Y - 18)}" r="2.7"/>` };
  }
  function tree(P, x, y, r = 1.25) {
    const base = P(x, y, 0), top = P(x, y, 3.4);
    return { x0: x - .15, x1: x + .15, y0: y - .15, y1: y + .15, z1: 4.4,
      svg: () => lineS(base, [top[0], top[1] + r * S * .7], 't-trunk') + `<circle class="t-crown" cx="${f(top[0])}" cy="${f(top[1])}" r="${f(r * S * .72)}"/>` };
  }
  function robot(P, x, y) {
    const b = { x0: x - .35, x1: x + .35, y0: y - .45, y1: y + .45, z0: .15, z1: .8, top: 'a-lidg', sl: 'a-slg', sr: 'a-srg' };
    return { ...b, svg: () => boxSvg(P, b) + `<circle class="f-wheel" cx="${f(P(x + .35, y + .45, .1)[0])}" cy="${f(P(x + .35, y + .45, .1)[1])}" r="1.8"/>` + `<circle class="f-dot" cx="${f(P(x, y, 1.1)[0])}" cy="${f(P(x, y, 1.1)[1])}" r="1.6"/>` + lineS(P(x, y, .8), P(x, y, 1.1), 'f-mast') };
  }

  /* ================================================== the route, in plan */
  const ROUTE_G = [[30.2, 8.4], [28.4, 3.6], [24.6, 3.6], [16.2, 3.6], [12.6, 6.4], [10.6, 11.4], [10.6, 13.6], [7.6, 16.1], [4.6, 15.8]];
  const ROUTE_4 = [[4.6, 15.8], [8.3, 15.8], [8.3, 18.3], [24.1, 18.3], [24.1, 19.2]];
  const WRONG = [[30.2, 8.4], [28.6, 12.2], [24.9, 14.1]];

  /* ================================================== plate 1: ground floor */
  function groundPlate() {
    const P = PG;
    let flat = '', over = '';
    const items = [];
    flat += slab(P, [[0, 0], [34, 0], [34, 26], [0, 26]], 1.3, 'a-site', 'a-earth', true);
    // street, curb, lane, crossing
    flat += rect(P, 30.5, 0, 34, 26, 'g-road');
    flat += pline(P, [[30.5, 0], [30.5, 26]], 'a-edge');
    for (let y = .4; y < 25.5; y += 2.4) flat += pline(P, [[32.25, y], [32.25, y + 1.2]], 'g-lane');
    for (let k = 0; k < 5; k++) flat += rect(P, 30.75 + k * .66, .5, 31.1 + k * .66, 2.6, 'g-zebra');
    // sidewalk joints
    for (let y = 1.5; y < 26; y += 1.5) flat += pline(P, [[27.5, y], [30.5, y]], 'g-joint');
    // courtyard paving
    for (let x = 4; x < 15; x += 2) flat += pline(P, [[x, 2.3], [x, 12]], 'g-joint');
    for (let y = 4; y < 12; y += 2) flat += pline(P, [[2.3, y], [15, y]], 'g-joint');
    // the arcade roof and passage roof edges above (dashed: overhead)
    flat += pline(P, [[24.8, 2], [27.5, 2], [27.5, 24], [24.8, 24]], 'a-over');
    flat += pline(P, [[15, 2.15], [15, 5.2]], 'a-over');
    // GPS drift around the courier at the curb
    flat += circ(P, 30.2, 8.4, 4.2, 'g-gps', .02, 40);
    // door swings and lifts
    flat += swing(P, 10, 12.3, 1.3, 0, 90);
    flat += swing(P, 24.5, 13, 1.05, 90, 180) + swing(P, 24.5, 15.2, 1.05, 270, 180);
    flat += swing(P, 24.5, 19.6, 1.9, 90, 180);
    flat += swing(P, 24.8, 2.35, 1.15, 90, 30) + swing(P, 24.8, 4.65, 1.15, 270, 330);
    flat += swing(P, 18, 12.3, 1.1, 0, 90);
    flat += pline(P, [[2.5, 12.5], [6.8, 14.4]], 'a-shaft') + pline(P, [[2.5, 14.4], [6.8, 12.5]], 'a-shaft');
    flat += pline(P, [[2.5, 14.8], [6.8, 16.8]], 'a-shaft') + pline(P, [[2.5, 16.8], [6.8, 14.8]], 'a-shaft');
    // canopy outlines on the ground
    [[29.1, 11.4], [29.1, 21.6], [5, 5.4], [11.8, 4.8], [6.6, 9.6]].forEach(([x, y]) => { flat += circ(P, x, y, 1.6, 'g-canopy', .02); });

    // walls (cut at 1.6 m), facade with openings
    items.push(...wx(2, 24.5, 2, []));
    items.push(...wy(2.3, 24, 2, []));
    items.push(...wx(2.3, 24.5, 23.7, [[4, 7], [9.5, 12.5], [14.5, 17.5], [19.5, 22.5]]), ...glassX(23.7, [[4, 7], [9.5, 12.5], [14.5, 17.5], [19.5, 22.5]]));
    items.push(...wy(2.3, 24, 24.5, [[2.35, 4.65], [13, 15.2], [19.6, 21.6]]));
    [2, 6, 10, 14, 18, 23.5].forEach(y => items.push({ x0: 27, x1: 27.5, y0: y, y1: y + .5, z1: HW }));
    items.push(...wx(15, 24.5, 5.2, []));
    items.push(...wy(5.5, 12, 15, []));
    items.push(...wx(2.3, 24.5, 12, [[10, 11.3], [18, 19.1]]));
    items.push(...wy(12.3, 17, 6.8, [[12.9, 13.9], [15.6, 16.6]]));
    items.push(...wx(2.3, 6.8, 14.3, []));
    items.push(...wx(2.3, 24.5, 17, []));
    items.push(...wy(17.3, 23.7, 8, [[19, 20.2]]));
    // furniture
    items.push(lid(11.4, 15.3, 14.2, 15.9, 1.1));                                   // front desk
    items.push(lid(15.6, 12.3, 18, 12.9, 1.45), lid(19.1, 12.3, 21.4, 12.9, 1.45)); // parcel lockers
    items.push(lid(18.6, 18.2, 23.4, 18.8, 1.05));                                  // pickup counter
    items.push(lid(2.3, 17.6, 3.1, 23.4, .95), lid(3.1, 22.7, 7.6, 23.4, .95));     // kitchen
    [[10.6, 20.2], [13.2, 20.2], [15.8, 20.2], [10.6, 22.1], [13.2, 22.1], [15.8, 22.1]].forEach(([x, y]) => items.push(lid(x, y, x + .9, y + .9, .75)));
    items.push(lid(8.2, 9.8, 10.2, 10.3, .45), lid(4.2, 2.4, 7.4, 3, .5));         // courtyard bench, planter
    items.push(lid(15.8, 6.2, 16.6, 11.2, 1.2), lid(17.4, 11.2, 23.8, 11.7, 1.2));  // parcel room shelves
    items.push({ x0: 31.05, x1: 31.75, y0: 6.6, y1: 8.4, z0: .3, z1: 1.0, top: 'a-lidg', sl: 'a-slg', sr: 'a-srg' }); // scooter
    // people, trees, robot
    items.push(tree(P, 29.1, 11.4), tree(P, 29.1, 21.6), tree(P, 5, 5.4), tree(P, 11.8, 4.8), tree(P, 6.6, 9.6, 1.3));
    items.push(fig(P, 30.0, 8.6, 'courier'), fig(P, 19.4, 3.7, 'courier'), fig(P, 12.8, 16.5, 'ink'));
    items.push(fig(P, 21.6, 14.4, 'p'), fig(P, 26, 9.3, 'p'), fig(P, 21, 17.7, 'p'), fig(P, 5.2, 20.3, 'p'));
    items.push(fig(P, 11.6, 21.0, 'sit'), fig(P, 14.2, 20.9, 'sit'), fig(P, 16.7, 22.9, 'sit'));
    items.push(wheelchair(P, 22.6, 16.1), robot(P, 28.9, 17.2));

    // the route (ours) and the wrong guess
    over += pline(P, WRONG, 'r-wrong', .05);
    const [wx1, wy1] = P(24.9, 14.1, .05);
    over += `<path class="r-x" d="M${f(wx1 - 4)} ${f(wy1 - 4)}l8 8m0 -8l-8 8"/>`;
    over += pline(P, ROUTE_G, 'r-halo', .05) + pline(P, ROUTE_G, 'r-route', .05);
    // room names on the floor
    over += floorText(P, 4.3, 7.6, .03, 'COURTYARD', 'ft ft-s');
    over += floorText(P, 17.2, 4.25, .03, 'PASSAGE', 'ft ft-s');
    over += floorText(P, 25.2, 21.6, .03, 'ARCADE', 'ft ft-s', 'y');
    over += floorText(P, 15.3, 14.6, .03, 'LOBBY', 'ft');
    over += floorText(P, 9.4, 19.0, .03, 'FOOD HALL', 'ft');
    over += floorText(P, 18.4, 9.4, .03, 'PARCELS', 'ft ft-s');
    over += floorText(P, 2.7, 16.1, .03, 'LIFT B', 'ft ft-s');
    over += floorText(P, 33.2, 23.5, .03, 'STREET', 'ft ft-g', 'y');
    return flat + drawItems(P, items) + over;
  }

  /* ================================================== plate 2: fourth floor */
  function floorPlate() {
    const P = P4;
    const L = [[2, 12], [15, 12], [15, 2], [27.5, 2], [27.5, 24], [2, 24]];
    let flat = '', over = '';
    const items = [];
    flat += slab(P, L, .5, 'a-floor', 'a-slab');
    flat += poly(P, [[2.3, 17.3], [18.7, 17.3], [18.7, 2.3], [21.3, 2.3], [21.3, 17.3], [27.2, 17.3], [27.2, 19.3], [2.3, 19.3]], 'a-corr', .01);
    flat += poly(P, [[7.1, 12.3], [9.5, 12.3], [9.5, 17.3], [7.1, 17.3]], 'a-corr', .01);
    flat += pline(P, [[2.5, 12.5], [6.8, 14.3]], 'a-shaft') + pline(P, [[2.5, 14.3], [6.8, 12.5]], 'a-shaft');
    flat += pline(P, [[2.5, 14.6], [6.8, 16.8]], 'a-shaft') + pline(P, [[2.5, 16.8], [6.8, 14.6]], 'a-shaft');
    [[6.6, 'S'], [12.6, 'S'], [18.6, 'S'], [23.6, 'S'], [12.6, 'N'], [16.6, 'N'], [24, 'N']].forEach(([x, side]) => {
      flat += side === 'S' ? swing(P, x, 19.6, 1, 0, 90) : swing(P, x, 17, 1, 0, -90);
    });
    [[5, 'W'], [10, 'W'], [5.5, 'E'], [12.6, 'E']].forEach(([y, side]) => {
      flat += side === 'W' ? swing(P, 18.7, y, 1, 90, 180) : swing(P, 21.3, y, 1, 90, 0);
    });
    const win = (list) => list;
    items.push(...wx(15, 27.5, 2, win([[17, 18.5], [22.4, 23.9], [25, 26.5]])), ...glassX(2, [[17, 18.5], [22.4, 23.9], [25, 26.5]]));
    items.push(...wy(2.3, 12.3, 15, [[3.8, 5.3], [8.2, 9.7]]), ...glassY(15, [[3.8, 5.3], [8.2, 9.7]]));
    items.push(...wx(2, 15, 12, [[9.9, 11.4], [12.4, 13.9]]), ...glassX(12, [[9.9, 11.4], [12.4, 13.9]]));
    const eastWin = [[3.4, 4.9], [6.4, 7.9], [10, 11.5], [13.4, 14.9], [19.8, 21.3], [22, 23.4]];
    items.push(...wy(2.3, 24, 27.2, eastWin), ...glassY(27.2, eastWin));
    const southWin = [[3.4, 4.9], [5.9, 7.4], [10.6, 12.1], [12.8, 14.3], [17.2, 18.7], [19.4, 20.9], [23, 24.5], [25.3, 26.8]];
    items.push(...wx(2, 27.2, 23.7, southWin), ...glassX(23.7, southWin));
    items.push(...wy(12.3, 23.7, 2, [[19.8, 21.3]]), ...glassY(2, [[19.8, 21.3]]));
    items.push(...wy(12.3, 17, 6.8, [[12.9, 13.9], [15.4, 16.4]]), ...wx(2.3, 6.8, 14.3, []), ...wx(2.3, 7.1, 17, []));
    items.push(...wx(9.5, 18.7, 17, [[12.6, 13.6], [16.6, 17.6]]), ...wx(21.3, 27.2, 17, [[24, 25]]));
    items.push(...wx(2.3, 27.2, 19.3, [[6.6, 7.6], [12.6, 13.6], [18.6, 19.6], [23.6, 24.6]]));
    items.push(...wy(19.6, 23.7, 9, []), ...wy(19.6, 23.7, 15.5, []), ...wy(19.6, 23.7, 21.5, []));
    items.push(...wy(12.3, 17, 9.5, []), ...wy(12.3, 17, 14.2, []));
    items.push(...wy(2.3, 17, 18.7, [[5, 6], [10, 11]]), ...wy(2.3, 17, 21, [[5.5, 6.5], [12.6, 13.6]]));
    items.push(...wx(15.3, 18.7, 7.4, []), ...wx(21.3, 27.2, 9.2, []));
    items.push(lid(24.8, 21.2, 26.6, 22.6, .75), lid(22, 22.6, 23.4, 23.5, .45));
    items.push(lid(10, 21.5, 12.2, 23.2, .5), lid(16.3, 21.6, 18.2, 23.3, .5), lid(4.2, 21.4, 6.2, 23.2, .5));
    items.push(lid(23.75, 18.75, 24.35, 19.15, .35)); // the parcel at 4B
    items.push(fig(P, 24.0, 18.2, 'courier'), fig(P, 24.4, 20.3, 'ink'));
    over += pline(P, ROUTE_4, 'r-halo', .05) + pline(P, ROUTE_4, 'r-route', .05);
    over += floorText(P, 23.0, 22.6, .03, '4B', 'ft ft-b');
    [['4H', 4.2, 22.6], ['4F', 10.4, 22.4], ['4D', 16.4, 22.4], ['4G', 10.2, 14.8], ['4E', 15, 14.8], ['4C', 22.6, 14.9], ['4A', 22.6, 5.7]]
      .forEach(([t, x, y]) => { over += floorText(P, x, y, .03, t, 'ft ft-u'); });
    over += floorText(P, 10.2, 18.6, .03, 'CORRIDOR', 'ft ft-s');
    return flat + drawItems(P, items) + over;
  }

  /* ============================================= plate 3: the shared map */
  const KEYS = [ // keynotes on the map, explained in the schedule
    ['E', 'Entrance for deliveries', 'Side gate, not the main doors', 24.6, 3.6],
    ['W', 'Way in', 'Passage, courtyard, back door', 10.6, 11.6],
    ['L', 'Lifts and stairs', 'Lift B to floor 4', 4.6, 15.8],
    ['U', 'Unit door', '4B, end of the hall on the right', 24.1, 19.2],
    ['N', 'Access note', 'Gate code from the front desk', 24.5, 14.1],
    ['T', 'Last confirmed', 'On the latest delivery', 17, 3.6],
  ];
  function mapPlate() {
    const P = PM;
    let s = '';
    s += slab(P, [[0, 0], [34, 0], [34, 26], [0, 26]], .4, 'm-top', 'm-side');
    const GX = [2, 8.5, 15, 21.5, 27.5], GY = [2, 7, 12, 18, 24];
    GX.forEach(x => { s += pline(P, [[x, -1.3], [x, 26]], 'm-grid', .02); });
    GY.forEach(y => { s += pline(P, [[-1.3, y], [34, y]], 'm-grid', .02); });
    s += rect(P, 30.5, 0, 34, 26, 'm-road', .02);
    for (let y = .4; y < 25.5; y += 2.4) s += pline(P, [[32.25, y], [32.25, y + 1.2]], 'm-lane', .02);
    s += rect(P, 2, 2, 27.5, 24, 'm-foot', .02);
    s += pline(P, [[32.25, 26], [32.25, 13.4], [29.4, 13.4]], 'm-pubroute', .03);
    const pin = PM(29.2, 13.4, .03);
    s += `<path class="m-pin" d="M${f(pin[0])} ${f(pin[1])} c-5 -7 -7 -10 -7 -14 a7 7 0 1 1 14 0 c0 4 -2 7 -7 14z"/><circle class="m-pinhole" cx="${f(pin[0])}" cy="${f(pin[1] - 14)}" r="2.6"/>`;
    [[[15, 5.2], [24.5, 5.2]], [[15, 5.2], [15, 12]], [[2.3, 12], [24.5, 12]], [[6.8, 12.3], [6.8, 17]], [[2.3, 17], [24.5, 17]], [[24.5, 2.3], [24.5, 24]]]
      .forEach(l => { s += pline(P, l, 'm-wall', .03); });
    s += poly(P, [[2.3, 17.3], [27.2, 17.3], [27.2, 19.3], [2.3, 19.3]], 'm-f4', .03);
    [6.6, 12.6, 18.6, 23.6].forEach(x => { s += pline(P, [[x, 19.3], [x + 1, 19.3]], x === 23.6 ? 'm-door' : 'm-door4', .04); });
    s += floorText(P, 3, 18.75, .04, 'LEVEL 4 CORRIDOR', 'ft ft-blue ft-s');
    s += pline(P, ROUTE_4.slice(1), 'm-route4', .04);
    s += pline(P, ROUTE_G, 'm-route', .04);
    [[24.6, 2.4, 24.6, 4.8], [9.9, 12, 11.4, 12], [6.8, 15.5, 6.8, 16.7]].forEach(([a, b, c, d]) => { s += pline(P, [[a, b], [c, d]], 'm-door', .05); });
    s += pline(P, [[24.5, 13], [24.5, 15.2]], 'm-nodoor', .05);
    s += floorText(P, 1, 25.4, .03, 'PUBLIC LAYER: STREETS, FOOTPRINTS, ADDRESS PINS', 'ft ft-g ft-s');
    s += floorText(P, 33.6, 25, .03, 'OUR LAYER: ENTRANCES, DOORS, ROUTES', 'ft ft-blue ft-s', 'y');
    KEYS.forEach(([k, , , x, y]) => {
      const [X, Y] = P(x, y, .05);
      s += `<g class="key"><line class="key-l" x1="${f(X)}" y1="${f(Y)}" x2="${f(X)}" y2="${f(Y - 12)}"/><path class="key-b" d="M${f(X)} ${f(Y - 30)} l8 4.5 v9 l-8 4.5 l-8 -4.5 v-9z"/><text class="key-t" x="${f(X)}" y="${f(Y - 17.5)}">${k}</text></g>`;
    });
    GX.forEach((x, i) => { const [X, Y] = P(x, -2.2, 0); s += `<circle class="gb" cx="${f(X)}" cy="${f(Y)}" r="8"/><text class="gb-t" x="${f(X)}" y="${f(Y + 3.8)}">${i + 1}</text>`; });
    GY.forEach((y, i) => { const [X, Y] = P(-2.2, y, 0); s += `<circle class="gb" cx="${f(X)}" cy="${f(Y)}" r="8"/><text class="gb-t" x="${f(X)}" y="${f(Y + 3.8)}">${'ABCDE'[i]}</text>`; });
    return s;
  }

  /* ====================================================== sheet furniture */
  const tl = (x, y, arr, cls, lh = 15, anchor) => `<text class="${cls}" x="${x}" y="${y}"${anchor ? ` text-anchor="${anchor}"` : ''}>${arr.map((t, i) => `<tspan x="${x}" dy="${i ? lh : 0}">${esc(t)}</tspan>`).join('')}</text>`;
  const marker = (id, cls, size = 12) => `<marker id="${id}" viewBox="0 0 10 10" refX="7" refY="5" markerUnits="userSpaceOnUse" markerWidth="${size}" markerHeight="${size}" orient="auto-start-reverse"><path class="${cls}" d="M1.5 1.5 L8 5 L1.5 8.5"/></marker>`;
  const dot = ([x, y], cls = 'ld-dot', r = 2.4) => `<circle class="${cls}" cx="${f(x)}" cy="${f(y)}" r="${r}"/>`;
  const stDot = (x, y, tone) => `<circle class="st st-${tone}" cx="${f(x)}" cy="${f(y)}" r="4.2"/>`;
  const stepOf = id => STEPS.find(s => s.id === id);

  // anchors on the drawing (screen)
  const A = {
    liftG: PG(4.6, 15.8, .05), lift4: P4(4.6, 15.8, .05),
    door: P4(24.1, 19.4, .05), courierCurb: PG(30.0, 8.6, 2.1), gate: PG(24.6, 3.6, .05),
    desk: PG(12.8, 16.5, 1.4), counter: PG(21, 18.5, 1.1), footprint: PM(5, 21, .02),
    mapIn: PM(7.42, 26, -.4), mapOut: PM(34, 3.77, -.4), pin: PM(29.2, 13.4, 1.4),
    others: PM(30, 2, .02), robot: PG(28.9, 17.2, .9),
  };
  const B2 = [298, 690, 54], B3 = [305, 365, 54], B6 = [912, 640, 56];
  const APPS = [850, 334, 140, 116];

  // a numbered step tag; its label sits beside it
  function tag(id, x, y, lx, ly, anchor = 'start') {
    const st = stepOf(id);
    const w = st.status[1].length * 6.1 + 12;
    const sx = anchor === 'start' ? lx + 5 : lx - w + 4;
    return `<g class="node step" data-id="${id}" tabindex="0" role="button" aria-label="Step ${st.n}: ${esc(st.title)}">
      <circle class="tag-hit" cx="${x}" cy="${y}" r="17"/><circle class="tag" cx="${x}" cy="${y}" r="13"/><text class="tag-t" x="${x}" y="${y + 5}">${st.n}</text>
      <text class="step-t hx" x="${lx}" y="${ly}" text-anchor="${anchor}">${esc(st.title)}</text>
      ${stDot(sx, ly + 13, st.status[0])}<text class="step-s hx" x="${f(sx + 9)}" y="${ly + 17.5}">${esc(st.status[1])}</text>
    </g>`;
  }
  // a detail bubble: a dashed ring on the drawing, a leader, and the enlarged circle
  function bubble(n, [cx, cy, r], target, inner) {
    let s = '';
    if (target) {
      const [tx, ty, tr] = target, a = Math.atan2(ty - cy, tx - cx);
      s += `<circle class="bb-ring" cx="${f(tx)}" cy="${f(ty)}" r="${tr}"/>`;
      s += lineS([cx + r * Math.cos(a), cy + r * Math.sin(a)], [tx - tr * Math.cos(a), ty - tr * Math.sin(a)], 'bb-lead');
    }
    return s + `<clipPath id="bb-${n}"><circle cx="${cx}" cy="${cy}" r="${r - 1.5}"/></clipPath><circle class="bb" cx="${cx}" cy="${cy}" r="${r}"/><g clip-path="url(#bb-${n})"><g transform="translate(${cx} ${cy})">${inner}</g></g>`;
  }
  const phoneBody = (w = 44, h = 82) => `<rect class="ph" x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="7"/><rect class="ph-scr" x="${-w / 2 + 3}" y="${-h / 2 + 7}" width="${w - 6}" height="${h - 14}" rx="2"/>`;

  const DETAIL = {
    // 2 · the door: unit plate, customer, parcel, confirmed
    door: `<rect class="d-wall" x="-70" y="-70" width="140" height="102"/><line class="d-floor" x1="-70" y1="32" x2="70" y2="32"/>
      <rect class="d-frame" x="-19" y="-38" width="38" height="70"/><rect class="d-open" x="-15" y="-34" width="30" height="66"/>
      <rect class="f-gray" x="-6" y="-14" width="12" height="40" rx="6"/><circle class="f-gray" cx="0" cy="-20" r="6"/>
      <path class="d-leaf" d="M15 -34 L31 -40 L31 38 L15 32z"/><circle class="d-knob" cx="27" cy="0" r="1.6"/>
      <rect class="d-plate" x="-12" y="-54" width="24" height="12" rx="1.5"/><text class="d-plate-t" x="0" y="-44.6">4B</text>
      <path class="d-box" d="M-46 32 l12 -6 l12 6 l-12 6z M-46 32 v-12 l12 -6 l12 6 v12 M-34 26 v-12"/>
      <circle class="d-ok" cx="-34" cy="-30" r="9"/><path class="d-tick" d="M-38.5 -30 l3 3.2 l5.5 -6.2"/>`,
    // 3 · the phone: camera view with a blurred face; walls and openings traced in blue
    clean: `${phoneBody()}<g class="d-scr"><path class="d-persp" d="M-19 -34 L-7 -8 M19 -34 L7 -8 M-19 34 L-7 10 M19 34 L7 10 M-7 -8 H7 V10 H-7Z"/>
      <path class="d-trace" d="M-19 -30 L-7 -8 L-7 10 L-19 30 M19 -30 L7 -8 L7 10 L19 30"/><rect class="d-trace-door" x="-3" y="-4" width="6" height="14"/>
      <rect class="f-gray" x="8" y="2" width="7" height="22" rx="3.5"/><rect class="d-blur" x="6" y="-12" width="12" height="12" rx="2"/></g>`,
    // 6 · the next courier's screen: the cue and the route
    guide: `${phoneBody(52, 86)}<rect class="d-cue" x="-23" y="-36" width="46" height="17" rx="2"/><path class="d-cue-a" d="M-19 -23 v-5 h5 M-16 -30.5 l2.4 2.5 l-2.4 2.5"/><text class="d-cue-t" x="-10" y="-24.8">Side gate</text>
      <path class="d-plan" d="M-15 -10 H15 V28 H-15Z M-15 9 H6 M6 -10 V9"/><path class="d-route" d="M13 27 L13 -4 L1 -4 L-6 4 L-6 16 L-11 18"/><circle class="d-you" cx="13" cy="27" r="2.6"/>`,
  };

  function callout(id, x, y, lines, lead, anchor = 'start') {
    const a = ACTORS[id];
    const tx = x;
    let s = `<g class="node actor" data-id="${id}" tabindex="0" role="button" aria-label="${esc(a.name)}">`;
    if (lead) s += `<path class="co-lead" d="${lead}"/>` + dot(lead.match(/(-?[\d.]+)[ ,](-?[\d.]+)\s*$/).slice(1).map(Number), 'co-dot');
    s += `<text class="co-t hx" x="${tx}" y="${y}" text-anchor="${anchor}">${esc(a.sheet.toUpperCase())}</text>`;
    s += tl(tx, y + 16, lines, 'co-s hx', 15, anchor);
    return s + `<rect class="co-hit" x="${anchor === 'end' ? x - 190 : x - 6}" y="${y - 16}" width="196" height="${22 + lines.length * 15}"/></g>`;
  }
  const edge = (from, to, type, d, label, lx, ly, anchor = 'start') =>
    `<g class="edge t-${type}" data-from="${from}" data-to="${to}" data-type="${type}"><path class="e-hit" d="${d}"/><path class="e-line" d="${d}" marker-end="url(#mk-${type})"/>${label ? `<text class="e-t hx" x="${lx}" y="${ly}" text-anchor="${anchor}">${esc(label)}</text>` : ''}</g>`;
  const arc = (from, to, d, cls = '') => `<g class="arc" data-from="${from}" data-to="${to}"><path class="loop-halo" d="${d}"/><path class="loop ${cls}" d="${d}" marker-end="url(#mk-loop)"/></g>`;
  const P2 = p => f(p[0]) + ' ' + f(p[1]);

  function sheet() {
    let s = '';
    /* frame and zone marks */
    s += `<rect class="sh-frame" x="14" y="14" width="${W - 28}" height="${H - 28}"/><rect class="sh-inner" x="26" y="26" width="${W - 52}" height="${H - 52}"/>`;
    for (let i = 0; i < 8; i++) { const x = 26 + (W - 52) * (i + .5) / 8; s += `<text class="sh-zone" x="${f(x)}" y="23.5">${i + 1}</text>`; if (i) s += lineS([26 + (W - 52) * i / 8, 14], [26 + (W - 52) * i / 8, 26], 'sh-tick'); }
    for (let i = 0; i < 6; i++) { const y = 26 + (H - 52) * (i + .5) / 6; s += `<text class="sh-zone" x="20" y="${f(y + 3.5)}">${'ABCDEF'[i]}</text>`; if (i) s += lineS([14, 26 + (H - 52) * i / 6], [26, 26 + (H - 52) * i / 6], 'sh-tick'); }

    /* the exploded drawing */
    [[0, 26], [34, 0]].forEach(([x, y]) => { s += lineS(PM(x, y, -.4), PG(x, y, 0), 'proj'); });
    s += `<g class="plate plate-g">${groundPlate()}</g>`;
    s += `<g class="plate plate-4">${floorPlate()}</g>`;
    s += `<g class="plate plate-m">${mapPlate()}</g>`;
    s += `<g class="arc" data-from="walk" data-to="door">${lineS([A.liftG[0], A.liftG[1] - 4], [A.lift4[0], A.lift4[1] + 4], 'r-lift')}</g>`;
    s += `<text class="lab-blue hx" transform="translate(${f(A.lift4[0] - 5)} 712) rotate(-90)" text-anchor="middle">Lift B to level 4</text>`;
    // access in place: the front desk gives the gate code
    s += edge('buildings', 'couriers', 'access', `M${P2(A.desk)} C ${f(A.desk[0] + 90)} ${f(A.desk[1] - 40)}, ${f(A.gate[0] - 80)} ${f(A.gate[1] - 40)}, ${f(A.gate[0] - 4)} ${f(A.gate[1] - 6)}`, 'Gate code', 565, 803, 'middle');

    /* notes on the drawing */
    const note = (p, t, dx, dy, anchor = 'start') => `<g class="note">${lineS(p, [p[0] + dx * .8, p[1] + dy * .8], 'nt-lead')}<text class="nt hx" x="${f(p[0] + dx)}" y="${f(p[1] + dy + 4)}" text-anchor="${anchor}">${esc(t)}</text></g>`;
    s += note(PG(24.9, 14.1, .05), 'Main doors: residents only', 34, 26);
    s += note(PG(33.4, 10.6, .05), 'GPS drifts about 5 m', 40, 26);

    /* plate titles */
    s += `<g class="ptitle"><circle class="pt-c" cx="600" cy="49.5" r="10"/><text class="pt-n" x="600" y="54">A</text><text class="pt-t" x="618" y="54">SHARED LAST-MILE MAP</text><text class="pt-s" x="618" y="70">Public base map, plus what couriers’ walks add</text></g>`;
    s += `<g class="ptitle"><circle class="pt-c" cx="744" cy="481.5" r="10"/><text class="pt-n" x="744" y="486">B</text><text class="pt-t" x="762" y="486">LEVEL 4</text><text class="pt-s" x="762" y="502">Corridor and unit doors</text></g>`;
    s += `<g class="ptitle"><circle class="pt-c" cx="236" cy="999.5" r="10"/><text class="pt-n" x="236" y="1004">C</text><text class="pt-t" x="254" y="1004">GROUND · CURB TO LIFT</text><text class="pt-s" x="254" y="1020">Arcade, side gate, courtyard, lobby</text></g>`;

    /* the loop */
    const [d2x, d2y, d2r] = B2, [d3x, d3y, d3r] = B3, [d6x, d6y, d6r] = B6;
    const a2 = Math.atan2(A.door[1] - d2y, A.door[0] - d2x);
    s += arc('door', 'clean', `M${P2(A.door)} L ${f(d2x + d2r * Math.cos(a2))} ${f(d2y + d2r * Math.sin(a2))}`, 'loop-thin');
    s += arc('door', 'clean', `M${f(d2x - 22)} ${f(d2y - d2r + 4)} C ${f(d2x - 80)} ${f(d2y - 70)}, ${f(d3x - 80)} ${f(d3y + 110)}, ${f(d3x - 18)} ${f(d3y + d3r - 3)}`);
    s += arc('clean', 'merge', `M${f(d3x)} ${f(d3y - d3r)} L ${f(A.mapIn[0])} ${f(A.mapIn[1] + 5)}`);
    s += arc('merge', 'serve', `M${P2(A.mapOut)} C ${f(A.mapOut[0] + 30)} ${f(A.mapOut[1] + 8)}, ${f(APPS[0] - 30)} ${f(APPS[1] + 30)}, ${f(APPS[0] - 2)} ${f(APPS[1] + 40)}`);
    s += arc('serve', 'guide', `M${f(APPS[0] + 70)} ${f(APPS[1] + APPS[3] + 2)} L ${f(d6x + 2)} ${f(d6y - d6r - 2)}`);
    s += arc('guide', 'walk', `M${f(d6x)} ${f(d6y + d6r)} C ${f(d6x - 4)} ${f(d6y + 150)}, ${f(A.courierCurb[0] + 110)} ${f(A.courierCurb[1] + 6)}, ${f(A.courierCurb[0] + 14)} ${f(A.courierCurb[1] + 2)}`);

    /* detail bubbles (each belongs to its step) */
    s += `<g class="node step bubble-node" data-id="door" tabindex="-1">${bubble(2, B2, null, DETAIL.door)}</g>`;
    s += `<g class="node step bubble-node" data-id="clean" tabindex="-1">${bubble(3, B3, null, DETAIL.clean)}</g>`;
    s += `<g class="node step bubble-node" data-id="guide" tabindex="-1">${bubble(6, B6, null, DETAIL.guide)}</g>`;

    /* the apps panel (step 5 lands here) */
    const [ax, ay, aw, ah] = APPS;
    s += `<g class="node actor" data-id="platforms" tabindex="0" role="button" aria-label="Delivery apps">
      <rect class="apps" x="${ax}" y="${ay}" width="${aw}" height="${ah}" rx="10"/>
      <text class="co-t" x="${ax + 14}" y="${ay + 24}">DELIVERY APPS</text>
      ${['DoorDash', 'Uber Eats', 'Amazon Flex'].map((t, i) => `<rect class="app-row" x="${ax + 14}" y="${ay + 34 + i * 22}" width="${aw - 28}" height="17" rx="4"/><text class="app-t" x="${ax + 22}" y="${ay + 46.5 + i * 22}">${t}</text>`).join('')}
    </g>`;

    /* step tags */
    s += tag('walk', 690, 772, 711, 768);
    s += `<g class="lead-only">${lineS([690, 786], [A.gate[0] - 6, A.gate[1] - 10], 'co-lead')}${dot([A.gate[0] - 6, A.gate[1] - 10], 'co-dot')}</g>`;
    s += tag('door', d2x - d2r * .72, d2y - d2r * .72, 236, 668, 'end');
    s += tag('clean', d3x - d3r, d3y, 228, 360, 'end');
    s += tag('merge', 272, 284, 250, 282, 'end');
    s += tag('serve', ax - 2, ay + 2, ax + 18, ay - 30);
    s += tag('guide', d6x - d6r * .72, d6y - d6r * .72, 846, 640, 'end');

    /* callouts: who takes part */
    s += callout('public', 44, 92, ['Streets, footprints, address pins.', 'Its route stops at the curb', '(the gray pin on plate A).'], null);
    s += callout('others', 1000, 112, ['Responders, wheelchair users,', 'delivery robots: door-level', 'routes, for a licence fee'], null, 'end');
    s += callout('customers', 236, 726, ['Opens the door, confirms;', 'gives notes and photo consent'], null, 'end');
    s += callout('buildings', 44, 862, ['Gives: gate code, permission to', 'record, floor plans', 'Gets: fewer lost couriers'], `M228 868 L ${P2(A.desk)}`);
    s += callout('merchants', 44, 958, ['Gives: pickup walks', 'Gets: couriers who find', 'the counter'], `M228 964 L ${P2(A.counter)}`);
    s += callout('couriers', 1000, 990, ['Gives: walks they already make', 'Gets: the right entrance', 'on a first visit'], `M${f(1000 - 196)} 984 L ${f(A.courierCurb[0] + 6)} ${f(A.courierCurb[1] + 10)}`, 'end');

    /* flows in the margins */
    s += edge('buildings', 'clean', 'access', `M38 846 L 38 ${f(d3y + 40)}`, '', 0, 0);
    s += `<text class="e-t e-rot" transform="translate(34 ${f((846 + d3y + 40) / 2)}) rotate(-90)" text-anchor="middle">Permission to record common areas</text>`;
    const feeEnd = PM(34, 9.5, -.4);
    s += edge('platforms', 'serve', 'money', `M${f(ax)} ${f(ay + ah - 22)} C ${f(ax - 60)} ${f(ay + ah - 22)}, ${f(feeEnd[0] + 20)} ${f(feeEnd[1] + 40)}, ${f(feeEnd[0] + 2)} ${f(feeEnd[1] + 8)}`, 'Fee per delivery', ax - 8, ay + ah + 2, 'end');
    const accStart = PM(32, .4, .02);
    s += edge('serve', 'others', 'guide', `M${P2(accStart)} C ${f(accStart[0] + 40)} ${f(accStart[1] - 30)}, 880 186, 916 170`, 'Licensed access', 1000, 192, 'end');
    s += edge('platforms', 'couriers', 'money', `M${f(ax + aw - 8)} ${f(ay + ah)} C ${f(ax + aw + 6)} 520, ${f(ax + aw + 8)} 820, ${f(ax + aw - 2)} 940`, '', 0, 0);
    s += `<text class="e-t e-rot hx" transform="translate(${f(ax + aw + 14)} 800) rotate(90)" text-anchor="middle">Orders and pay</text>`;
    s += edge('public', 'merge', 'data', `M112 148 C 140 184, 220 214, ${f(A.footprint[0] - 6)} ${f(A.footprint[1] - 2)}`, '', 0, 0);

    s += `<g class="howto"><text class="co-t" x="44" y="452">HOW TO READ THIS SHEET</text>${tl(44, 470, ['Plates A, B and C are one', 'building pulled apart:', 'the map on top, level 4,', 'then the ground floor.', 'Follow the blue loop 1 to 6.'], 'co-s', 15)}</g>`;
    s += legendAndSchedules();
    s += titleBlock();
    return s;
  }

  /* ============================================== schedules under the drawing */
  function legendAndSchedules() {
    let s = '';
    const y0 = 1062;
    s += `<g class="dtitle"><circle class="dt-c" cx="52" cy="${y0 - 6}" r="14"/><line class="dt-c" x1="38" y1="${y0 - 6}" x2="66" y2="${y0 - 6}"/><text class="dt-n" x="52" y="${y0 - 10}">1</text><text class="dt-sh" x="52" y="${y0 + 4.5}">SM-01</text>
      <text class="dt-t" x="78" y="${y0 - 4}">EXPLODED AXONOMETRIC</text><text class="dt-s" x="282" y="${y0 - 4}">One delivery, from the curb to the door, and back into the map</text>
      <line class="dt-rule" x1="78" y1="${y0 + 4}" x2="1000" y2="${y0 + 4}"/><text class="dt-s" x="1000" y="${y0 - 4}" text-anchor="end">Illustrative · curb to door about 60 m</text></g>`;
    const top = y0 + 34;
    // legend
    const L = [
      ['loop', 'Our loop'], ['route', 'Courier route, guided and recorded'], ['wrong', 'First guess without our map'],
      ['data', 'Data in'], ['guide', 'Guidance out'], ['money', 'Money'], ['access', 'Access and permission'],
      ['cut', 'Wall, cut at 1.6 m'], ['over', 'Roof or slab overhead'], ['proj', 'Projection between levels'],
    ];
    s += `<text class="sc-h" x="44" y="${top}">LEGEND</text>`;
    L.forEach(([k, t], i) => {
      const y = top + 20 + i * 19, x = 44;
      const sw = {
        loop: `<path class="loop" d="M${x} ${y} h30" marker-end="url(#mk-loop)"/>`,
        route: `<path class="r-route" d="M${x} ${y} h34"/>`,
        wrong: `<path class="r-wrong" d="M${x} ${y} h26"/><path class="r-x" d="M${x + 27} ${y - 3}l6 6m0 -6l-6 6"/>`,
        data: `<path class="e-line t-data-l" d="M${x} ${y} h30" marker-end="url(#mk-data)"/>`,
        guide: `<path class="e-line t-guide-l" d="M${x} ${y} h30" marker-end="url(#mk-guide)"/>`,
        money: `<path class="e-line t-money-l" d="M${x} ${y} h30" marker-end="url(#mk-money)"/>`,
        access: `<path class="e-line t-access-l" d="M${x} ${y} h30" marker-end="url(#mk-access)"/>`,
        cut: `<rect class="a-cut" x="${x}" y="${y - 3}" width="34" height="6"/>`,
        over: `<path class="a-over" d="M${x} ${y} h34"/>`,
        proj: `<path class="proj" d="M${x} ${y} h34"/>`,
      }[k];
      s += sw + `<text class="sc-t" x="${x + 46}" y="${y + 4}">${esc(t)}</text>`;
    });
    const ys = top + 20 + L.length * 19 + 4;
    s += stDot(48, ys, 'ok') + `<text class="sc-t" x="58" y="${ys + 4}">Tested</text>` + stDot(118, ys, 'warn') + `<text class="sc-t" x="128" y="${ys + 4}">Partly</text>` + stDot(184, ys, 'na') + `<text class="sc-t" x="194" y="${ys + 4}">Not yet</text>`;

    // map keynotes
    const kx = 330;
    s += `<text class="sc-h" x="${kx}" y="${top}">WHAT THE MAP HOLDS · PLATE A KEYNOTES</text>`;
    s += `<line class="sc-rule" x1="${kx}" y1="${top + 8}" x2="${kx + 330}" y2="${top + 8}"/>`;
    KEYS.forEach(([k, what, here], i) => {
      const y = top + 26 + i * 22;
      s += `<path class="key-b" d="M${kx + 8} ${y - 11} l7 4 v8 l-7 4 l-7 -4 v-8z"/><text class="key-t" x="${kx + 8}" y="${y + 3.5}">${k}</text>`;
      s += `<text class="sc-t sc-b" x="${kx + 24}" y="${y + 4}">${esc(what)}</text><text class="sc-t" x="${kx + 166}" y="${y + 4}">${esc(here)}</text>`;
      s += `<line class="sc-rule2" x1="${kx}" y1="${y + 11}" x2="${kx + 330}" y2="${y + 11}"/>`;
    });
    // who pays whom
    const my = top + 26 + KEYS.length * 22 + 20;
    s += `<text class="sc-h" x="${kx}" y="${my}">WHO PAYS WHOM</text>`;
    const nodes = { cu: [kx, my + 30, 'Customers'], ap: [kx + 118, my + 30, 'Delivery apps'], us: [kx + 262, my + 30, 'Shared map'], co: [kx + 118, my + 64, 'Couriers'], ot: [kx + 262, my + 64, 'Other users'] };
    Object.values(nodes).forEach(([x, y, t]) => { s += `<text class="sc-t sc-b" x="${x}" y="${y}">${t}</text>`; });
    s += edge('customers', 'platforms', 'money', `M${kx + 66} ${my + 26} H ${kx + 112}`, '', 0, 0);
    s += edge('platforms', 'serve', 'money', `M${kx + 206} ${my + 26} H ${kx + 256}`, '', 0, 0);
    s += edge('platforms', 'couriers', 'money', `M${kx + 140} ${my + 36} V ${my + 52}`, '', 0, 0);
    s += edge('others', 'serve', 'money', `M${kx + 290} ${my + 54} V ${my + 38}`, '', 0, 0);

    // loop status
    const lx = 690;
    s += `<text class="sc-h" x="${lx}" y="${top}">THE LOOP · WHERE THE RESEARCH IS</text>`;
    s += `<line class="sc-rule" x1="${lx}" y1="${top + 8}" x2="1000" y2="${top + 8}"/>`;
    STEPS.forEach((st, i) => {
      const y = top + 26 + i * 22;
      s += `<g class="node step srow" data-id="${st.id}"><circle class="tag tag-s" cx="${lx + 9}" cy="${y}" r="9"/><text class="tag-t tag-ts" x="${lx + 9}" y="${y + 3.6}">${st.n}</text>
        <text class="sc-t sc-b" x="${lx + 26}" y="${y + 4}">${esc(st.title)}</text>${stDot(lx + 186, y, st.status[0])}<text class="sc-t" x="${lx + 196}" y="${y + 4}">${esc(st.status[1])}</text>
        <line class="sc-rule2" x1="${lx}" y1="${y + 11}" x2="1000" y2="${y + 11}"/></g>`;
    });
    s += `<text class="sc-h" x="${lx}" y="${my}">WHY IT GROWS</text>`;
    s += tl(lx, my + 20, ['More deliveries make a building’s map fresher.', 'A fresher map is worth more to delivery apps,', 'which bring more couriers, whose walks', 'keep it fresh.'], 'sc-t', 15);
    return s;
  }

  function titleBlock() {
    const y = 1350, b = 1444;
    let s = `<line class="tb-line" x1="26" y1="${y}" x2="1014" y2="${y}"/>`;
    [300, 610, 770, 870, 950].forEach(x => { s += `<line class="tb-line2" x1="${x}" y1="${y}" x2="${x}" y2="${b}"/>`; });
    s += `<text class="tb-big" x="44" y="${y + 40}">Spatial Duo</text><text class="tb-s" x="44" y="${y + 62}">Last Mile Semi-indoor Navigation</text><text class="tb-s" x="44" y="${y + 78}">Crowdsourced map. Harvard MDE</text>`;
    s += `<text class="tb-l" x="316" y="${y + 20}">DRAWING</text><text class="tb-m" x="316" y="${y + 46}">System map</text><text class="tb-s" x="316" y="${y + 66}">Every delivery feeds the next.</text>`;
    s += `<text class="tb-l" x="626" y="${y + 20}">SITE</text><text class="tb-s tb-ink" x="626" y="${y + 40}">Illustrative</text><text class="tb-s tb-ink" x="626" y="${y + 56}">semi-indoor building</text>`;
    s += `<text class="tb-l" x="786" y="${y + 20}">SCALE</text><text class="tb-s tb-ink" x="786" y="${y + 40}">Not to scale</text><text class="tb-l" x="786" y="${y + 66}">DATE</text><text class="tb-s tb-ink" x="786" y="${y + 84}">Dec 2026</text>`;
    s += `<text class="tb-l" x="886" y="${y + 20}">SHEET</text><text class="tb-m" x="886" y="${y + 48}">SM-01</text><text class="tb-s" x="886" y="${y + 68}">1 of 1</text>`;
    // north arrow, rotated to the plan: plan north is -y
    const n0 = PG(0, 0), n1 = PG(0, -1), ang = Math.atan2(n1[1] - n0[1], n1[0] - n0[0]) * 180 / Math.PI + 90;
    s += `<g transform="translate(982 ${y + 48}) rotate(${f(ang)})"><circle class="na-c" r="20"/><path class="na-a" d="M0 -16 L7 10 L0 5 L-7 10Z"/></g><text class="tb-l" x="982" y="${y + 86}" text-anchor="middle">N</text>`;
    return s;
  }

  const svg = `<svg class="sm-svg" viewBox="0 0 ${W} ${H}" role="group" aria-label="System map: an exploded drawing of one building from the curb to the door, the shared map above it, and the six-step loop around them">
    <defs>${marker('mk-loop', 'mk-loop', 14)}${marker('mk-data', 'mk-data')}${marker('mk-guide', 'mk-guide')}${marker('mk-money', 'mk-money')}${marker('mk-access', 'mk-access')}</defs>
    ${sheet()}
  </svg>`;

  host.innerHTML = `
    <div class="sm-tools">
      <div class="seg" role="group" aria-label="Show flows">
        <button type="button" data-flow="all" aria-pressed="true">All flows</button>
        ${Object.entries(FLOWS).map(([k, v]) => `<button type="button" data-flow="${k}" aria-pressed="false"><i class="sw sw-${k}"></i>${v}</button>`).join('')}
      </div>
      <button type="button" class="ghost sm-play" aria-pressed="false"><span class="ico" aria-hidden="true">▶</span> <span class="lbl">Play the loop</span></button>
    </div>
    <div class="sm-grid">
      <div class="sm-canvas">${svg}</div>
      <aside class="sm-panel" aria-live="polite"></aside>
    </div>`;

  /* =========================================================== interaction */
  const root = host.querySelector('.sm-svg');
  const panel = host.querySelector('.sm-panel');
  const nodes = [...root.querySelectorAll('.node')];
  const edges = [...root.querySelectorAll('.edge')];
  const arcs = [...root.querySelectorAll('.arc')];
  const stepIds = STEPS.map(s => s.id);

  const chipFor = ([tone, label]) => `<span class="chip ${tone === 'ok' ? 'ok' : tone === 'warn' ? 'warn' : 'na'}">${esc(label)}</span>`;
  const flowsOf = id => EDGES.filter(e => e[0] === id || e[1] === id);
  const nameOf = id => ACTORS[id]?.name || ('Step ' + stepOf(id).n + ' · ' + stepOf(id).title);
  const flowList = id => {
    const rows = flowsOf(id).map(([fr, to, type, label]) => {
      const out = fr === id;
      return `<li class="t-${type}"><i class="sw sw-${type}"></i><span>${out ? 'To' : 'From'} <b>${esc(nameOf(out ? to : fr))}</b>: ${esc(label)}</span></li>`;
    });
    return rows.length ? `<h5>Connections</h5><ul class="sm-flows">${rows.join('')}</ul>` : '';
  };

  function overview() {
    panel.innerHTML = `
      <span class="kicker">How to read it</span>
      <h4>Every delivery feeds the next.</h4>
      <p>One building, drawn apart in three layers: the ground floor from the curb to the lift (C), the fourth-floor corridor (B), and our shared map floating above them (A).</p>
      <p>The blue line is our loop. A courier walks in and records the way (1), reaches the right door (2), the phone cleans the recording (3), it merges into the map (4), the map is served to delivery apps (5), and the next courier is guided from the curb (6).</p>
      <p class="sm-why"><b>Why it grows.</b> More deliveries through a building make its map fresher. A fresher map is worth more to delivery apps, which put it in front of more couriers, whose walks keep it fresh.</p>
      <p class="sm-hint">Tap a number, a bubble or a callout, or play the loop.</p>`;
  }
  function showStep(st) {
    panel.innerHTML = `
      <span class="kicker">Step ${st.n} of 6</span>
      <h4>${esc(st.title)}</h4>
      <p>${esc(st.what)}</p>
      <div class="sm-status">${chipFor(st.status)}<p>${esc(st.research)}</p></div>
      ${st.links.length ? `<p class="sm-links">${st.links.map(([t, h]) => `<a href="${h}">${esc(t)} →</a>`).join('')}</p>` : ''}
      ${flowList(st.id)}`;
  }
  function showActor(id) {
    const a = ACTORS[id];
    panel.innerHTML = `
      <span class="kicker">${esc(a.role)}</span>
      <h4>${esc(a.name)}</h4>
      <div class="sm-gg">
        <div><h5>Gives</h5><ul>${a.gives.map(t => `<li>${esc(t)}</li>`).join('')}</ul></div>
        <div><h5>Gets</h5><ul>${a.gets.map(t => `<li>${esc(t)}</li>`).join('')}</ul></div>
      </div>
      <p class="sm-ask"><b>Open question.</b> ${esc(a.ask)}</p>
      ${flowList(id)}`;
  }

  let current = null, flow = 'all', timer = null;
  function apply() {
    root.classList.toggle('focus', !!current);
    const touched = new Set([current]);
    edges.forEach(e => {
      const hit = !!current && (e.dataset.from === current || e.dataset.to === current);
      e.classList.toggle('on', hit);
      if (hit) { touched.add(e.dataset.from); touched.add(e.dataset.to); }
    });
    nodes.forEach(n => {
      n.classList.toggle('on', n.dataset.id === current);
      n.classList.toggle('near', !!current && n.dataset.id !== current && touched.has(n.dataset.id));
      if (n.getAttribute('role') === 'button') n.setAttribute('aria-pressed', n.dataset.id === current ? 'true' : 'false');
    });
    arcs.forEach(a => a.classList.toggle('on', !!current && (a.dataset.from === current || a.dataset.to === current)));
    root.dataset.flow = flow;
    if (!current) overview();
    else if (ACTORS[current]) showActor(current);
    else showStep(stepOf(current));
  }
  function select(id) { current = current === id ? null : id; apply(); }
  function stopPlay() {
    if (!timer) return;
    clearInterval(timer); timer = null;
    const b = host.querySelector('.sm-play');
    b.setAttribute('aria-pressed', 'false'); b.querySelector('.ico').textContent = '▶'; b.querySelector('.lbl').textContent = 'Play the loop';
  }
  nodes.forEach(n => {
    n.addEventListener('click', ev => { ev.stopPropagation(); stopPlay(); select(n.dataset.id); });
    n.addEventListener('keydown', ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); stopPlay(); select(n.dataset.id); } });
  });
  edges.forEach(e => e.addEventListener('click', ev => { ev.stopPropagation(); stopPlay(); current = e.dataset.from === current ? e.dataset.to : e.dataset.from; apply(); }));
  root.addEventListener('click', () => { stopPlay(); current = null; apply(); });
  host.querySelectorAll('[data-flow]').forEach(b => b.addEventListener('click', () => {
    flow = b.dataset.flow;
    host.querySelectorAll('[data-flow]').forEach(x => x.setAttribute('aria-pressed', x === b ? 'true' : 'false'));
    apply();
  }));
  host.querySelector('.sm-play').addEventListener('click', ev => {
    const b = ev.currentTarget;
    if (timer) { stopPlay(); return; }
    b.setAttribute('aria-pressed', 'true'); b.querySelector('.ico').textContent = '❚❚'; b.querySelector('.lbl').textContent = 'Pause';
    let i = stepIds.indexOf(current);
    i = i >= 0 ? (i + 1) % stepIds.length : 0;
    current = stepIds[i]; apply();
    timer = setInterval(() => {
      i += 1;
      if (i >= stepIds.length) { stopPlay(); current = null; apply(); return; }
      current = stepIds[i]; apply();
    }, calm ? 5200 : 3800);
  });
  apply();

  window.SystemMap = { DATA: { STEPS, ACTORS, EDGES, FLOWS }, svg: () => root.outerHTML };
})();
