import {depthClock} from './depth-clock.js?v=20261214e';
// Location replay: the estimated position over time on the floor plan,
// earlier vs revised estimate, with the offline reference where one exists.
import { ll2Trial, pieces } from './ll2-replay.js?v=20261214e';
import { wakeSlider, liquid } from './bencho.js?v=20261214e';
import wallTrack, { wallSample } from './ll2-assets/outdoor-20261129/wall-track.js?v=20261214e';
const css = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
// Colors come from tokens.css so the replay matches the rest of the site.
const COLORS = { gps: '#a85419', old: css('--gray-est') || '#8a8f99', new: css('--blue') || '#0066dd', ref: css('--green') || '#14945a' };
COLORS.prior = COLORS.old;
const WALL_LABELS = { prior: 'Earlier path', new: 'Revised path', old: 'Original app' };
const INSPECT = 545.8;
const AUDITORIUM = [[547.5,306],[713.5,306],[731,371],[735,395],[674.5,427],[598,468],[537,463.5],[542,390],[544,370],[547.5,306]];
// The outline is used only to grade the two positions. The filter used the plan's coloured fill.
function edgeOffset({ x, y }, pxPerM) {
  let distance = Infinity, inside = false;
  for (let i = 1; i < AUDITORIUM.length; i++) {
    const [a, b] = AUDITORIUM[i - 1], [c, d] = AUDITORIUM[i];
    const dx = c - a, dy = d - b;
    const u = Math.min(1, Math.max(0, ((x-a)*dx + (y-b)*dy)/(dx*dx + dy*dy)));
    distance = Math.min(distance, Math.hypot(x-a-u*dx, y-b-u*dy));
    if ((b>y) !== (d>y) && x < a + (y-b)*dx/dy) inside = !inside;
  }
  return (distance / pxPerM).toFixed(2) + (inside ? ' m inside' : ' m outside');
}
const LABELS = { gps: 'GPS', old: 'Our earlier estimate', new: 'Our estimate now', ref: 'Offline reference' };
const RATES = [1, 4, 16]; // 16 is the fastest a browser plays video
const fmt = t => t.toFixed(1) + ' s';
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function normalize(out, data, base, method) {
  if (out) {
    const v = data.versions, pick = k => (v[k]?.positions || []).map(p => ({ t: p.t, x: p.x, y: p.y }));
    const positions = pick('new');
    // The archived app never released an indoor track on Nov 29. Its entry log stays
    // available, while the two comparable paths both start at the same south entrance.
    const wall = data.date === '11/29' && positions.length === wallTrack.length &&
      wallTrack.every(([t], i) => positions[i].t === t);
    return {
      out, wall, duration: data.duration, pxPerM: data.mapPxPerM, doors: data.doors || {},
      map: { href: base + 'outdoor/fl1.jpg', w: 1700, h: 1253 },
      tracks: wall
        ? { prior: positions, new: wallTrack.map(([t,x,y,spread]) => ({t,x,y,spread})) }
        : { old: pick('old'), new: positions },
      entries: { old: v.old?.entries || [], new: v.new?.entries || [] },
      hints: { old: v.old?.hints || [], new: v.new?.hints || [] }
    };
  }
  if(data.relative||data.placement){
    const trial=data.placement?data.placement(method):data.relative;
    return {out,trial,duration:trial.duration,doors:{},pxPerM:trial.pxPerM,map:trial.local?{w:640,h:400}:{href:base+'window-plan.jpg',w:1700,h:1177},
      tracks:trial.tracks,entries:{old:[],new:[]},hints:{old:[],new:[]}};
  }
  if (data.update) {
    const trial = ll2Trial(data,method);
    return {out,trial,duration:data.frames.at(-1).t,doors:{},metrics:trial.metrics,pxPerM:trial.pxPerM,
      map:{href:base+'window-plan.jpg',w:1700,h:1177},tracks:trial.tracks,entries:{old:[],new:[]},hints:{old:[],new:[]}};
  }
  const f = data.frames, pick = key => f.filter(p => p[key]).map(p => ({ t: p.t, x: p[key][0], y: p[key][1] }));
  return {
    out, duration: f.at(-1).t, doors: {}, metrics: data.metrics,
    map: { href: base + 'window-plan.jpg', w: 1700, h: 1177 },
    tracks: { old: pick('old'), new: pick('dual'), ref: pick('reference') },
    entries: { old: [], new: [] }, hints: { old: [], new: [] }
  };
}

function at(track, t, hold = false) {
  if (!track.length || t < track[0].t) return null;
  let i = 0;
  while (i < track.length - 1 && track[i + 1].t <= t) i++;
  const a = track[i], b = track[i + 1];
  if (hold || !b) return { x: a.x, y: a.y, i, spread: a.spread };
  const k = (t - a.t) / (b.t - a.t || 1);
  return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, i };
}

function fitBox(d) {
  if(d.trial?.local)return [0,0,640,400];
  const pts = Object.values(d.tracks).flat();
  if (!pts.length) return [0, 0, d.map.w, d.map.h];
  let x0 = Math.min(...pts.map(p => p.x)), x1 = Math.max(...pts.map(p => p.x));
  let y0 = Math.min(...pts.map(p => p.y)), y1 = Math.max(...pts.map(p => p.y));
  const pad = Math.max(d.trial?32:70, .14 * Math.max(x1 - x0, y1 - y0));
  x0 -= pad; x1 += pad; y0 -= pad; y1 += pad;
  // widen toward a 16:10 frame, but stay inside the drawing
  const aspect = 1.6;
  if ((x1 - x0) / (y1 - y0) < aspect) { const w = (y1 - y0) * aspect, cx = (x0 + x1) / 2; x0 = cx - w / 2; x1 = cx + w / 2; }
  else { const h = (x1 - x0) / aspect, cy = (y0 + y1) / 2; y0 = cy - h / 2; y1 = cy + h / 2; }
  if (d.tracks.gps) return [x0,y0,x1-x0,y1-y0];
  const w = Math.min(d.map.w, Math.max(d.trial?210:420, x1 - x0)), h = Math.min(d.map.h, w / aspect);
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const x = Math.max(0, Math.min(d.map.w - w, cx - w / 2)), y = Math.max(0, Math.min(d.map.h - h, cy - h / 2));
  return [x, y, w, h];
}

const entryText = e => !e || e.state === 'none' ? 'Still outside, looking for an entrance'
  : e.state === 'confirmed' ? `Came in through door ${e.door}` : `Possible door: ${e.door || (e.candidates || []).join(' or ') || 'none'}`;
const hintText = h => !h ? 'No junction cue yet' : h.state === 'issue' ? `Possible junction at ${fmt(h.t)}` : `Junction cue withdrawn at ${fmt(h.t)}, not sure enough`;

// `only` limits the layers; `title` replaces the heading.
// `video: { src, label }` puts the recording in the corner of the map. While it plays it is the clock, so the map always
// shows the moment of the picture on screen. Returns { play(from, to, rate), duration, inspectWall } and keeps the
// same object on root.replayApi, so a link elsewhere on the page can start the replay that is mounted now.
export function mountReplay(root, { out, dataset, base, gps, only, title, names, video, method, initialTime, enabled, timed, afterMount }) {
  root.disposeReplay?.();
  const d = normalize(out, dataset, base,method);
  const trial=d.trial;
  if(trial)names=trial.names;
  const nameOf = k => names?.[k] || (d.wall && WALL_LABELS[k]) || LABELS[k];
  if (gps?.length) d.tracks.gps = gps;
  const shown = k => !only || only.includes(k);
  const layers = Object.keys(d.tracks).filter(k => shown(k) && (d.tracks[k].length || k !== 'ref'));
  const on = Object.fromEntries(layers.map(k => [k, enabled?.[k] ?? !(video && k === 'prior')]));
  const [vx, vy, vw, vh] = fitBox(d);
  let sw = vw / 230, r = vw / 110;
  let close = false, savedLayers;
  const rates=timed&&!out?[1,2,4]:RATES;
  const speedInit=4; // every replay starts at four times walking pace
  const mute = 'rp-mute-recording';

  /* timeline events */
  const events = trial?.first!=null?[{k:'new',t:trial.first,kind:'cand',text:'First match'}]:[];
  for (const k of ['old', 'new'].filter(shown)) {
    for (const e of d.entries[k]) if (e.state !== 'none' && e.t > 0) events.push({ k, t: e.t, kind: e.state === 'confirmed' ? 'door' : 'cand', text: entryText(e) });
    for (const h of d.hints[k]) events.push({ k, t: h.t, kind: h.state === 'issue' ? 'cue' : 'drop', text: h.state === 'issue' ? 'Possible junction' : 'Junction cue withdrawn' });
  }

  root.innerHTML = `
  <div class="rp">
    <div class="rp-head">
      <h3>${title || 'Where the system thought we were'}</h3>
      <div class="rp-layers" role="group" aria-label="Layers">
        ${layers.map(k => `<button type="button" class="rp-layer" data-k="${k}" aria-pressed="${on[k]}" style="--c:${COLORS[k]}"><i class="sw ${k === 'prior' ? 'old' : k}"></i>${nameOf(k)}${d.tracks[k].length ? '' : ' (no result)'}</button>`).join('')}
      </div>
    </div>
    ${trial?.header||''}
    <div class="rp-stage${video ? ' has-video' : ''}">
      ${video ? `<button type="button" class="rp-video" aria-pressed="false" aria-label="${esc(video.label)}. Press to make it larger"><video src="${video.src}" muted playsinline disablepictureinpicture preload="metadata" tabindex="-1"></video><span>${esc(video.label)}</span></button>` : ''}
      <svg class="rp-map" viewBox="${vx} ${vy} ${vw} ${vh}"${video ? ' preserveAspectRatio="xMaxYMid meet"' : ''} role="img" aria-label="Floor plan with the estimated position over time">
        <defs><filter id="${mute}"><feColorMatrix type="saturate" values="0"/><feComponentTransfer><feFuncA type="linear" slope=".5"/></feComponentTransfer></filter></defs>
        <rect x="${vx}" y="${vy}" width="${vw}" height="${vh}" fill="#fafafa"/>
        ${trial?.local ? `<defs><pattern id="local-grid" width="${d.pxPerM}" height="${d.pxPerM}" patternUnits="userSpaceOnUse"><path d="M${d.pxPerM} 0H0V${d.pxPerM}" fill="none" stroke="#dce1e5" stroke-width=".95"/></pattern></defs><rect width="640" height="400" fill="url(#local-grid)"/><text x="16" y="25" font-size="13" fill="#626972">Local coordinates · 1 m grid</text>` : `<image href="${d.map.href}" width="${d.map.w}" height="${d.map.h}" filter="url(#${mute})"/>`}
        <g class="rp-doors"></g><g class="rp-ghost"></g>
        ${d.wall ? `<g class="rp-outline" visibility="hidden" aria-hidden="true">
          <polyline points="${AUDITORIUM.map(p=>p.join(',')).join(' ')}" fill="none" stroke="currentColor" stroke-width=".38"/>
          <polyline points="537,444 590,453 676,410" fill="none" stroke="currentColor" stroke-width=".32" stroke-dasharray="1 .8"/>
          <text x="563" y="440" text-anchor="middle">Auditorium</text>
          <text x="563" y="487" text-anchor="middle">Corridor</text>
        </g>` : ''}
        <g class="rp-live"></g>
      </svg>
      <div class="rp-scale" aria-hidden="true"></div>
    </div>
    <div class="rp-transport">
      <button type="button" class="rp-play" aria-label="Play replay"><svg viewBox="0 0 20 20" aria-hidden="true"><path class="p" d="M6 4l10 6-10 6z"/><path class="s" d="M5 4h3.5v12H5zM11.5 4H15v12h-3.5z"/></svg></button>
      <div class="rp-track">
        <div class="rp-marks">${events.map(e => `<i class="m ${e.kind} ${e.k}" style="left:${100 * e.t / d.duration}%;--c:${COLORS[e.k]}" title="${esc(nameOf(e.k) + ' · ' + e.text + ' · ' + fmt(e.t))}"></i>`).join('')}</div>
        <input type="range" class="rp-scrub" min="0" max="${d.duration}" step="any" value="${d.duration}" aria-label="Replay time">
      </div>
      <output class="rp-time"></output>
      ${video ? `<div class="seg rp-speed" role="group" aria-label="Playback speed">${rates.map(r => `<button type="button" data-rate="${r}" aria-pressed="${r === speedInit}">${r}×</button>`).join('')}</div>` : ''}
    </div>
    ${d.wall ? `<div class="rp-wallbar">
      <button type="button" class="rp-wall-toggle" aria-pressed="false">Inspect the wall at 545.8 s</button>
      <span class="rp-wall-note"></span>
    </div>` : ''}
    ${trial?.strip||''}
    <div class="rp-cards"></div>
    ${trial?.notes||''}
  </div>`;

  const $ = s => root.querySelector(s);
  const svg = $('.rp-map'), live = $('.rp-live'), slider = $('.rp-scrub'), play = $('.rp-play'), wake = wakeSlider(slider);

  const depth=timed?depthClock($('.rp-stage'),timed):null;
  if(depth)liquid(depth.group);
  if(trial?.local)svg.setAttribute('aria-label','Relative walking path on a one metre grid');
  /* static layers: doors and the whole path, faint */
  $('.rp-doors').innerHTML = Object.entries(d.doors).map(([id, [x, y]]) =>
    `<g transform="translate(${x} ${y})"><rect x="${-r * .7}" y="${-r * .7}" width="${r * 1.4}" height="${r * 1.4}" rx="${r * .3}" fill="#fff" stroke="#0b0b0c" stroke-width="${sw * .4}"/><text y="${r * 2.2}" text-anchor="middle" font-size="${r * 1.3}" font-weight="600" fill="#0b0b0c">${id}</text></g>`).join('');
  const poly = (k, pts, extra = '') => trial ? pieces(k,pts,COLORS[k],sw,extra) : pts.length ? `<polyline data-k="${k}" points="${pts.map(p => p.x.toFixed(1) + ',' + p.y.toFixed(1)).join(' ')}" fill="none" stroke="${COLORS[k]}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>` : '';
  const dash = k => k === 'old' || k === 'prior' ? `stroke-dasharray="${sw * 2.2} ${sw * 1.6}"` : k === 'ref' ? `stroke-dasharray="${sw * .1} ${sw * 1.8}"` : '';
  const ghosts = () => { if(timed)return; $('.rp-ghost').innerHTML = layers.map(k => poly(k, d.tracks[k], `visibility="${on[k] ? 'visible' : 'hidden'}" opacity=".18" ${dash(k)}`)).join(''); };
  if(!trial)ghosts();

  /* scale bar where the drawing scale is known */
  const measure = () => {
    const k = svg.getScreenCTM()?.a, metres = close ? 2 : trial && vw<400 ? 5 : 10;
    if (k) $('.rp-scale i').style.width = metres * d.pxPerM * k + 'px';
    $('.rp-scale span').textContent = metres + ' m';
  };
  if (d.pxPerM) {
    $('.rp-scale').innerHTML = '<i></i><span></span>';
    new ResizeObserver((_, observer) => {
      if (root.contains(svg)) measure();
      else observer.disconnect();
    }).observe(svg); measure();
  }

  function wallView(zoom) {
    if (!d.wall || close === zoom) return;
    close = zoom;
    if (close) {
      savedLayers = { ...on };
      on.new = on.prior = true;
      if ('gps' in on) on.gps = false;
      const player = $('.rp-video');
      if (player?.getAttribute('aria-pressed') === 'true') player.click();
    } else Object.assign(on, savedLayers);
    root.querySelectorAll('.rp-layer').forEach(b => b.setAttribute('aria-pressed', on[b.dataset.k]));
    const box = close ? [510, 431, 102, 102 * vh / vw] : [vx, vy, vw, vh];
    svg.setAttribute('viewBox', box.join(' '));
    sw = box[2] / 230;
    r = box[2] / 110;
    $('.rp-doors').setAttribute('visibility', close ? 'hidden' : 'visible');
    $('.rp-outline').setAttribute('visibility', close ? 'visible' : 'hidden');
    $('.rp-wall-toggle').setAttribute('aria-pressed', close);
    $('.rp-wall-toggle').textContent = close ? 'Show full walk' : 'Inspect the wall at 545.8 s';
    ghosts(); measure();
  }

  function wallNote(t) {
    if (!d.wall) return;
    const after = at(d.tracks.new, t, true);
    const note = $('.rp-wall-note');
    if (!after) {
      note.textContent = 'Both indoor paths start at 450.94 s, when the replay selected the south entrance.';
      return;
    }
    const sample = close && d.tracks.new[after.i].t === wallSample.t;
    const spread = on.new ? `${sample ? 'All 128 blue dots fall on the corridor side.' : 'The blue ring shows model uncertainty.'} 90% of estimates fall within ${after.spread.toFixed(2)} m of the center.` : '';
    if (!close) {
      note.textContent = spread ? spread + ' Actual error is unknown.' : 'The two indoor paths use the same entrance and motion readings.';
      return;
    }
    const prior = at(d.tracks.prior, t, true);
    note.textContent = [
      on.prior && `The earlier estimate was ${edgeOffset(prior,d.pxPerM)} the auditorium.`,
      on.new && `The revised estimate is ${edgeOffset(after,d.pxPerM)}${on.prior ? '' : ' the auditorium'}.`,
      spread
    ].filter(Boolean).join(' ');
  }

  function draw() {
    // A range may round its value just below the sample, including at max.
    const rawTime = Number(slider.value);
    const t = trial ? Math.min(d.duration,rawTime+1e-8) : rawTime;
    if (close && (t < 540 || t > 551)) wallView(false);
    wallNote(t);depth?.seek(t);
    $('.rp-time').textContent = fmt(t) + ' / ' + fmt(d.duration);
    wake();
    let html = '';
    for (const k of layers) {
      if (!on[k]) continue;
      const tr = d.tracks[k], cur = at(tr, t, !!trial || d.wall && k !== 'gps');
      if (!cur) continue;
      const done = tr.slice(0, cur.i + 1);
      if(!trial)done.push({ x: cur.x, y: cur.y });
      if (k !== 'ref') {
        const hint = d.hints[k]?.filter(h => h.t <= t).at(-1);
        if (hint && Number.isFinite(hint.x)) {
          const rad = (hint.radiusM || 3) * (d.pxPerM || 5);
          html += hint.state === 'issue'
            ? `<circle cx="${hint.x}" cy="${hint.y}" r="${rad}" fill="${COLORS[k]}" fill-opacity=".14" stroke="${COLORS[k]}" stroke-width="${sw * .5}"/>`
            : `<circle cx="${hint.x}" cy="${hint.y}" r="${rad}" fill="none" stroke="${COLORS[k]}" stroke-opacity=".5" stroke-width="${sw * .4}" stroke-dasharray="${sw} ${sw}"/>`;
        }
        const entry = d.entries[k]?.filter(e => e.t <= t).at(-1);
        if (entry?.door && d.doors[entry.door]) {
          const [x, y] = d.doors[entry.door];
          html += `<circle cx="${x}" cy="${y}" r="${r * 1.7}" fill="none" stroke="${COLORS[k]}" stroke-width="${sw * .7}" ${entry.state === 'confirmed' ? '' : `stroke-dasharray="${sw} ${sw * .8}"`}/>`;
        }
      }
      html += poly(k, done, dash(k));
      if(trial?.missing?.(k,t))continue;
      if (k === 'gps' && t > tr.at(-1).t) continue;
      let halo = `<circle class="halo" r="${r * 1.6}" fill="${COLORS[k]}" opacity=".22"/>`;
      if (cur.spread) {
        if (close && tr[cur.i].t === wallSample.t) {
          // At this instant the spread is mostly along the corridor. Draw actual
          // samples rather than implying that there is equal spread across the wall.
          halo = '';
          html += `<g class="rp-spread" fill="${COLORS[k]}" fill-opacity=".35">${wallSample.points.map(([x,y]) => `<circle cx="${x}" cy="${y}" r=".27"/>`).join('')}</g>`;
        } else {
          halo = `<circle class="rp-spread" r="${cur.spread * d.pxPerM}" fill="${COLORS[k]}" fill-opacity=".09" stroke="${COLORS[k]}" stroke-opacity=".55" stroke-width="${sw * .32}"/>`;
        }
      }
      html += `<g transform="translate(${cur.x} ${cur.y})">${halo}<circle r="${r * .75}" fill="${COLORS[k]}" stroke="#fff" stroke-width="${sw * .55}"/></g>`;
    }
    live.innerHTML = html;
    if(trial)$('.ll2-at').textContent=trial.note(t);
    if(!trial||!$('.rp-cards').childElementCount&&trial.cards!=='')$('.rp-cards').innerHTML = cards(t);
  }

  function cards(t) {
    if(trial?.cards!==undefined)return trial.cards;
    if (!out && d.metrics) {
      const m = { old: d.metrics.old, new: d.metrics.dual };
      const row = (label, get, best, unit, tip) => {
        const vals = { old: get(m.old), new: get(m.new) }, max = Math.max(vals.old.v, vals.new.v) || 1;
        const better = vals.old.v===vals.new.v ? '' : best === 'high' ? (vals.new.v > vals.old.v ? 'new' : 'old') : (vals.new.v < vals.old.v ? 'new' : 'old');
        return `<div class="rp-metric"><h4>${label}</h4>${['old', 'new'].map(k => `
          <div class="rp-bar ${k === better ? 'best' : ''}"><span>${nameOf(k)}</span><b style="--w:${100 * vals[k].v / max}%;--c:${COLORS[k]}"></b><strong>${vals[k].text}${k === better ? '<em>better</em>' : ''}</strong></div>`).join('')}
          <p>${tip}</p></div>`;
      };
      return row('Estimates in the right hall', x => ({ v: x.hit / x.n, text: x.hit + ' / ' + x.n }), 'high', '', 'We counted estimates inside the hall boundary on the plan.')
        + row('Mean gap to the offline reference', x => ({ v: x.mean, text: x.mean.toFixed(2) + ' m' }), 'low', 'm', 'Lower is better. Nobody surveyed that path on site.');
    }
    return ['old', 'new'].filter(shown).map(k => {
      if (d.wall && k === 'new' && close) {
        return `<div class="rp-card"><h4>Why the path moved</h4>
          <p>The dashed black line is the simplified wall. The solid line follows the auditorium on the drawing.</p>
          <small>At 545.8 s the earlier estimate was on the wrong side. The revised replay checks motion and depth against the plan’s walkway shading. These distances measure agreement with the drawing. No one surveyed the walker’s position.</small>
        </div>`;
      }
      const entry = d.entries[k].filter(e => e.t <= t).at(-1), hint = d.hints[k].filter(h => h.t <= t).at(-1);
      const conf = d.entries[k].find(e => e.state === 'confirmed');
      const state = entry?.state === 'confirmed' ? 'ok' : entry?.state === 'candidate' ? 'wait' : 'idle';
      return `<div class="rp-card" style="--c:${COLORS[k]}">
        <h4>${d.wall ? (k === 'old' ? 'Original app' : 'Entrance and junctions shared by both paths') : `<i class="sw ${k}"></i>${nameOf(k)}`}</h4>
        <p class="st ${state}">${entryText(entry)}</p>
        <p class="st ${hint?.state === 'issue' ? 'cue' : 'idle'}">${hintText(hint)}</p>
        <small>On the whole walk: ${conf ? 'it noticed the entrance at ' + fmt(conf.t) : 'it never noticed the entrance'}, flagged ${d.hints[k].filter(h => h.state === 'issue').length} possible junctions and withdrew ${d.hints[k].filter(h => h.state === 'withdraw').length}.</small>
      </div>`;
    }).join('');
  }

  /* playback */
  let raf = 0, end = d.duration, rate = speedInit;
  const setPlaying = p => { play.classList.toggle('playing', p); play.setAttribute('aria-label', p ? 'Pause replay' : 'Play replay'); };

  /* the recording: follows the slider while paused, leads while playing */
  const film = $('.rp-video video');
  let want = null;
  const seek = t => {
    if (!film || film.error) return;
    if (film.readyState < 1 || film.seeking) { want = t; return; }
    want = null;
    if (Math.abs(film.currentTime-t)>(timed?.001:.03))film.currentTime=Math.max(0,Math.min(t+.0001,film.duration-.0001));
  };
  if (film) {
    for (const e of ['loadedmetadata', 'seeked']) film.addEventListener(e, () => { if (want != null) seek(want); });
    film.addEventListener('error',()=>{if(frame.isConnected){frame.disabled=true;frame.querySelector('span').textContent='Video unavailable'}});
    const frame = $('.rp-video');
    frame.addEventListener('click', () => {
      const big = frame.getAttribute('aria-pressed') !== 'true';
      frame.setAttribute('aria-pressed', big); frame.setAttribute('aria-label', `${video.label}. Press to make it ${big ? 'smaller' : 'larger'}`);
    });
  }

  const stop = () => { cancelAnimationFrame(raf); raf = 0; film?.pause(); setPlaying(false); };
  const setRate = r => {
    rate = r; if (film) film.playbackRate = r;
    root.querySelectorAll('.rp-speed button').forEach(b => b.setAttribute('aria-pressed', Number(b.dataset.rate) === r));
  };
  const show = t => { slider.value = t; draw(); seek(t); };
  const inspectWall = () => { stop(); wallView(true); show(INSPECT); };
  $('.rp-wall-toggle')?.addEventListener('click', () => {
    if (!close) return inspectWall();
    stop(); wallView(false); draw();
  });
  const run = (from, to, r = rate) => {
    stop();
    if (from < 540 || from > 551) wallView(false);
    if (!Number.isFinite(r)) return show(to); // reduced motion: go straight to the end of the part
    setRate(r); end = to; show(from); setPlaying(true);
    let t = from, last = performance.now(), stuck = 0;
    const step = now => {
      if (!root.contains(play)) return film?.pause();
      const dt = Math.min(.25, (now - last) / 1000); last = now;
      const usable = film?.isConnected && !film.error && stuck < 4;
      if (!usable) t += dt * rate; // no picture: an ordinary clock
      else if (film.seeking || want != null || film.readyState < 2) stuck += dt; // the map waits for the picture
      else if (film.paused && !film.ended) { stuck += dt; film.playbackRate = rate; film.play().catch(() => { stuck = 9; }); }
      else { stuck = 0; t = film.ended ? end : Math.max(t, film.currentTime); }
      if (t >= end) { stop(); return show(end); }
      slider.value = t; draw();
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  };
  play.addEventListener('click', () => {
    if (raf) return stop();
    run(Number(slider.value) >= d.duration * .99 ? 0 : Number(slider.value), d.duration);
  });
  slider.addEventListener('input', () => { draw(); seek(Number(slider.value)); });
  slider.addEventListener('pointerdown', stop);
  slider.addEventListener('keydown', stop);
  const speed = $('.rp-speed');
  if (speed) { speed.addEventListener('click', e => { const b = e.target.closest('button'); if (b) setRate(Number(b.dataset.rate)); }); liquid(speed); }
  root.querySelectorAll('.rp-layer').forEach(b => b.addEventListener('click', () => {
    on[b.dataset.k] = !on[b.dataset.k]; b.setAttribute('aria-pressed', on[b.dataset.k]);
    svg.querySelector(`.rp-ghost [data-k="${b.dataset.k}"]`)?.setAttribute('visibility', on[b.dataset.k] ? 'visible' : 'hidden');
    draw();
  }));
  root.querySelectorAll('.rp-marks .m').forEach(m => m.addEventListener('click', () => {
    stop(); show(d.duration * parseFloat(m.style.left) / 100);
  }));
  if(trial){
    const choose=$('.ll2-choice select');if(choose)choose.onchange=e=>{
      stop();
      mountReplay(root,{out,dataset,base,timed,video,afterMount,title,method:e.target.value,initialTime:Number(slider.value),enabled:{...on,new:true}});
      root.querySelector('.ll2-choice select').focus({preventScroll:true});
    };
    root.querySelectorAll('[data-tick]').forEach(b=>b.onclick=()=>{stop();show(+b.dataset.tick)});
  }
  root.disposeReplay=()=>{stop();depth?.dispose();if(film){film.removeAttribute('src');film.load()}root.disposeReplay=root.replayApi=null};
  show(initialTime??d.duration);
  root.replayApi = { play: run, duration: d.duration, inspectWall };
  afterMount?.();
  return root.replayApi;
}
