import {comparison} from './visit-comparison.js?v=20261213b';
// December 13 replays. Only derived timing, counts and the existing redacted film.
// Bencho's liquid switch and wake slider use the same site adapters as the walk.
import { liquid, wakeSlider, stepPlayer } from './bencho.js?v=20261213a';
import { mountScenes, walkFrame } from './scene-guide.js?v=20261213b';
import { mountField } from './field-checks.js?v=20261213a';
import { mountReturn } from './return-replay.js?v=20261213a';

const secs = t => t.toFixed(2) + ' s';
function choices(group, callback) {
  const buttons = [...group.querySelectorAll('button')];
  buttons.forEach((button,i) => button.addEventListener('click', () => {
    buttons.forEach((b,k) => b.setAttribute('aria-pressed',String(i===k)));
    callback(i);
  }));
  callback(buttons.findIndex(b => b.getAttribute('aria-pressed')==='true'));
  liquid(group);
}
const switcher = (label, options, index=0) => `<div role="group" class="seg" aria-label="${label}">${options.map((name,i) => `<button type="button" aria-pressed="${i===index}">${name}</button>`).join('')}</div>`;

// Close the window only after evidence at the door. All offsets are video times.
function arrival(slot) {
  const approaches = [
    ['November 27', 'Northeast', 11.29, 33.25, 35.25, 39.63],
    ['November 29', 'South', 442.58, 448.25, 449.75, 450.94]
  ];
  slot.className = 'stage nt-stage';
  slot.innerHTML = `<div class="nt-head"><strong>Time to prepare</strong>${switcher('Walk date',['Nov 27','Nov 29'],1)}</div>
    <div class="nt-approach" aria-live="polite"></div>
    <div class="nt-gap"><div class="nt-head"><strong>Camera gaps on Nov 29</strong>${switcher('Simulated interruption length',['2 s','4 s','8 s'],1)}</div>
    <div class="nt-outages" aria-live="polite"></div></div>`;
  const [day,gap] = slot.querySelectorAll('.seg');
  choices(day,i=>{
    const [,door,start,from,to,end] = approaches[i];
    slot.querySelector('.nt-approach').innerHTML = `<ol>${[
      ['Prepare the map',secs(start),door+' door'],
      ['Cross the outer door',from+'–'+to+' s','Video review'],
      ['Confirm entry',secs(end),'Camera and motion']
    ].map(([label,value,context])=>`<li><b>${label}</b><strong>${value}</strong><span>${context}</span></li>`).join('')}</ol>
    <p><b>${(from-start).toFixed(2)} seconds</b> to prepare before the earliest crossing. ${i?'The walker had already passed the northwest, north and northeast doors.':'No other door triggered preparation on this approach.'}</p>`;
  });
  choices(gap,i=>{
    slot.querySelector('.nt-outages').innerHTML = `<div class="nt-bars">${[['Original rule',[5,0,0][i]],['Keep motion history',12]].map(([label,n])=>`<div><span>${label}</span><div class="nt-twelve" aria-hidden="true">${Array.from({length:12},(_,k)=>`<i class="${k<n?'on':''}"></i>`).join('')}</div><b>${n} / 12</b></div>`).join('')}</div><small>Entry detections in 12 interruptions of one recording. Longest extra wait with motion history was ${[2.985,3.981,7.976][i].toFixed(2)} s.</small>`;
  });
}

// Bencho Simple player interaction, adapted to a bounded research interval.
// Here the controls remain visible so the evidence can be compared while paused.
function junction(slot) {
  const start=450.94, end=566.31;
  const events=[
    [464.64005,'First cue','With a test destination, the plan can suggest a turn. On the original walk the system only marked an area.'],
    [470.50,'3 s to go','Neither phone has matched the old walk in 130 images each. Try raising the support threshold on the plan.'],
    [473.50,'At the stairs','This is the earliest arrival visible on video. We used that time only to grade the replay.'],
    [473.7599,'Match','Three views agree with the motion. We can now line up the two walks without the floor plan.'],
    [475.0103,'Past the fork','For the east hall the first steady suggestion without a plan is to turn back. The walker has already gone left.'],
    [535,'New corridor','The walker is about 42 m from the old path by motion alone. There is no fresh visual fix here.']
  ];
  slot.className='stage nt-stage nt-movie vc-stage';
  slot.innerHTML=`<div class="vc-body"></div>
    <div class="vc-cameras">
      <div><span>Nov 27 reference</span><img src="ll2-assets/outdoor/f50.jpg" alt="Earlier visit showing the yellow wall, staircase and long corridor"></div>
      <div><span>Nov 29 replay</span><div class="nt-film"><video playsinline muted preload="metadata" src="ll2-assets/outdoor-20261129/walk.mp4?v=1" aria-label="The approach to the stairs, with people blurred"></video><p hidden>Video unavailable. The timing comparison still works.</p></div></div>
    </div>
    <div class="nt-controls"><button type="button" aria-label="Play approach to stairs" class="nt-play"><i></i></button>
    <div class="nt-track"><input type="range" min="${start}" max="${end}" step="0.01" aria-label="Time in the November 29 walk"></div>
    <output></output></div>
    <div class="nt-event"><div class="nt-stops" role="group" aria-label="Jump to an observation">${events.map(([t,label])=>`<button type="button"><span>${secs(t)}</span>${label}</button>`).join('')}</div>
    <p class="nt-explain" aria-live="polite"></p></div>`;
  const compare=comparison(slot,switcher,choices);
  const preview=slot.closest('.study').querySelector('[data-floor-preview]');
  import('./floor-preview.js?v=20261213b').then(m=>m.showFloor(preview,switcher,choices))
    .catch(()=>{preview.textContent='The route preview could not load.';});
  const film=slot.querySelector('video'), control=slot.querySelector('.nt-play'), seek=slot.querySelector('input');
  const stops=[...slot.querySelectorAll('.nt-stops button')], copy=slot.querySelector('.nt-explain'), readout=slot.querySelector('output');
  let previous=-2, raf=0, fallback=false, playing=false, clock=0, at=start;
  const display=t=>{
    at=Math.max(start,Math.min(t,end));
    compare(at);
    readout.textContent=secs(at);
    seek.value=at;
    seek.setAttribute('aria-valuetext',secs(at));
    seek.parentElement.style.setProperty('--now',(at-start)*100/(end-start)+'%');
    const k=events.findLastIndex(e=>e[0]<=at+0.00001);
    if(k!==previous){
      previous=k;
      stops.forEach((b,i)=>b.setAttribute('aria-pressed',String(k===i)));
      copy.textContent=k<0?'The first indoor junction is ahead. No area cue yet.':events[k][2];
    }
  };
  function toggle(on) {
    playing=on;
    control.classList.toggle('playing',on);
    control.setAttribute('aria-label',on?'Pause approach to stairs':'Play approach to stairs');
    if(!on){ film.pause(); cancelAnimationFrame(raf); }
  }
  function jump(value) {
    toggle(false);
    display(value);
    if(!fallback && film.readyState) film.currentTime=at;
  }
  function tick(){
    if(!playing)return;
    display(fallback?(performance.now()-clock)/1000:film.currentTime);
    if(at>=end) toggle(false); else raf=requestAnimationFrame(tick);
  }
  function unavailable(){
    if(fallback) return;
    fallback=true;
    film.hidden=true;
    film.nextElementSibling.hidden=false;
    clock=performance.now()-at*1000;
  }
  film.addEventListener('error', unavailable);
  film.addEventListener('loadedmetadata',()=>{ film.currentTime=at; });
  if(film.error) unavailable();
  control.onclick=async()=>{
    if(playing) return toggle(false);
    if(at>=end)jump(start);
    toggle(true);
    if(!fallback) {
      try { await film.play(); }
      catch { if(!playing) return; unavailable(); }
    }
    if(playing){clock=performance.now()-at*1000; cancelAnimationFrame(raf); tick();}
  };
  stops.forEach((b,i)=>b.onclick=()=>jump(events[i][0]));
  seek.oninput=()=>{const t=Number(seek.value); jump(events.find(e=>+e[0].toFixed(2)===t)?.[0]??t);};
  seek.onkeydown=e=>{
    const delta = ({ArrowLeft:-.25,ArrowRight:.25,ArrowDown:-.25,ArrowUp:.25,PageDown:-2,PageUp:2})[e.key];
    if(delta){e.preventDefault();jump(at+delta);}
  };
  slot.closest('details').addEventListener('toggle',e=>{if(!e.target.open)toggle(false);});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)toggle(false);});
  new IntersectionObserver(entries=>{if(!entries[0].isIntersecting)toggle(false);}).observe(slot);
  jump(470.50);
}

function starts(slot){
  const walks=[['60° / 90',3.942],['60° / 110',1.947],['30° / 75',5.923],['30° / 90',1.972],['30° / 110',1.956],['30° / 130',1.958],['30° / 170',1.958]];
  slot.className='stage nt-stage';
  slot.innerHTML=`<div class="nt-head"><strong>One earlier walk on LL2</strong><output aria-live="polite"></output></div>
    <div class="nt-race"><div><div class="again-pair"><img src="setup/return-earlier.jpg" alt="Earlier view of the elevator lobby"><img src="setup/return-later.jpg" alt="Same details marked on a later visit"></div>
    <small>Example of shared features on two visits.</small></div>
    <div class="nt-bars">${walks.map(([label,t])=>`<div><span>${label} mm</span><i><i></i></i><b>${secs(t)}</b></div>`).join('')}</div></div>
    <div class="nt-controls"><button class="nt-play" type="button" aria-label="Replay the seven starts"><i></i></button>
    <div class="nt-wake"><input type="range" min="0" max="6" step="0.01" value="6" aria-label="Seconds since each walk began"></div><output></output></div>
    <small>Drag to compare the first six seconds. A blue bar means two different stored views agree.</small>`;
  const input=slot.querySelector('input'),play=slot.querySelector('button'),wake=wakeSlider(input);
  const bars=[...slot.querySelectorAll('.nt-bars > div')], [count,time]=slot.querySelectorAll('output');
  let raf=0, clock=0;
  function show(t){
    input.value=t;
    input.setAttribute('aria-valuetext',secs(t));
    wake();
    time.textContent=secs(t);
    let hits=0;
    bars.forEach((row,i)=>{
      const stop=walks[i][1],hit=t>=stop;
      if(hit)hits++;
      row.classList.toggle('matched',hit);
      row.querySelector('i i').style.transform='scaleX('+Math.min(t,stop)/6+')';
      row.querySelector('b').textContent=hit?secs(stop):'…';
    });
    const result=hits+' of 7 matched';
    if(count.textContent!==result)count.textContent=result;
  }
  function stop(){
    cancelAnimationFrame(raf);raf=0;
    play.classList.remove('playing'); play.setAttribute('aria-label','Replay the seven starts');
  }
  function tick(){
    const t=Math.min(6,(performance.now()-clock)/1000);
    show(t); if(t===6)stop();else raf=requestAnimationFrame(tick);
  }
  play.onclick=()=>{
    if(raf)return stop();
    clock=performance.now()-(input.valueAsNumber>=6?0:input.valueAsNumber*1000);
    play.classList.add('playing');play.setAttribute('aria-label','Pause the seven starts');
    raf=requestAnimationFrame(tick);
  };
  input.oninput=()=>{stop();show(input.valueAsNumber);};
  slot.closest('details').addEventListener('toggle',e=>{if(!e.target.open)stop();});
  show(6);
}

// The eight stored variants were reloaded before testing. Do not interpolate
// across point limits. A denser map sometimes returned fewer positions.
const maps = [
  ['8 views','Full detail',340374,3833,53,25,5],
  ['29 views','160 points per view',357226,3884,84,46,7],
  ['10 views','Full detail',500923,5610,72,33,6],
  ['29 views','240 points per view',507263,5570,80,47,6],
  ['15 views','Full detail',548602,6142,62,33,5],
  ['29 views','320 points per view',643611,7110,87,50,7],
  ['29 views','All points, compact',1122175,12544,90,53,7],
  ['29 views','All points, full precision',3166768,12544,91,55,7]
];
function storage(slot) {
  slot.className='stage nt-stage nt-maps';
  slot.innerHTML = `<div class="nt-head"><strong>What fits in the map?</strong><span>Select a row. Longer bars mean more positions.</span></div>
    <div class="nt-score" aria-live="polite"><div><strong></strong><span>Landmark data</span></div><div><strong></strong><span>Positions in 119 updates</span></div><div><strong></strong><span>Walks matched by 10 s</span></div></div>
    <div class="nt-options" role="group" aria-label="Compare saved landmark maps">${maps.map(([views,budget,bytes,points,n],i)=>`<button type="button" aria-pressed="${i===1}">
    <span>${views}<small>${budget}</small></span><span>${Math.round(bytes/1000).toLocaleString('en-US')} kB</span><i><i style="width:${100*n/119}%"></i></i><span>${n}<span class="nt-denom"> / 119</span></span></button>`).join('')}</div>
    <p class="nt-reason"></p>`;
  const rows=[...slot.querySelectorAll('button')];
  const [size,count,initial]=slot.querySelectorAll('.nt-score strong');
  function choose(i) {
    rows.forEach((row,k)=>row.setAttribute('aria-pressed',String(i===k)));
    const [,,bytes,points,n,fresh,starts]=maps[i];
    size.textContent=(bytes/1e6).toFixed(3)+' MB';
    count.textContent=n;
    initial.textContent=starts+' of 7';
    slot.querySelector('.nt-reason').textContent=points.toLocaleString('en-US')+' landmarks. Of the '+n+' positions, '+fresh+' had visual support and '+(n-fresh)+' relied on recent motion.';
  }
  rows.forEach((row,i)=>{
    row.onclick=()=>choose(i);
    row.onkeydown=e=>{
      if(!['ArrowUp','ArrowDown','Home','End'].includes(e.key))return;
      e.preventDefault();
      const next=e.key==='Home'?0:e.key==='End'?rows.length-1:Math.max(0,Math.min(rows.length-1,i+(e.key==='ArrowDown'?1:-1)));
      rows[next].focus();choose(next);
    };
  });
  choose(1);
}

mountScenes(document.querySelector('#scene-guide'));
const views = {'entry-window':arrival, 'two-days':junction, 'hall-revisit':starts, 'turn-check':mountReturn, 'small-map':storage};
for (const slot of document.querySelectorAll('.nav-test [data-study]')) {
  const key=slot.dataset.study, study=slot.closest('details');
  function render(){
    if (study.open && !slot.firstElementChild) (views[key] || mountField)(slot,key);
  }
  study.addEventListener('toggle',render);
  render();
}

// The same Bencho step player used in Why. Keep the current step when comparing methods.
function walkthrough(host) {
  const methods = [
    [
      ['Find the entrance','Use GPS to narrow the search to one building. Look up nearby entrances and the corridors behind them. A courier may walk past several doors before going in.','entry-window','Compare two approaches'],
      ['Check the crossing','A door frame gives a possible entrance. Wait for movement through the opening and repeated indoor views before placing the walker on that floor.','street-entrance','Check the entrance timing'],
      ['Check the walls','Use the camera and motion sensors to move each possible position forward. Give less weight to paths that leave a corridor or put a wall where LiDAR saw open space.','watch','Inspect the walk on the plan'],
      ['Check the route twice','Trace the connected corridors to the destination. Then find a path through the shaded walking area. The two routes can agree on a turn even along a branch no one has recorded yet.','two-days','Try an unvisited branch'],
      ['Give a turn or wait','Check the turn from each plausible start and destination. Show it only while the routes agree and enough position estimates support it. A stricter threshold silenced the early cue in this replay.','two-days','Change the decision threshold']
    ], [
      ['Start a local map','Use GPS to find the building. Give each walk its own starting point. Two people entering through different doors may reach the same hall from opposite directions.','two-days','Compare the two walks'],
      ['Trace the first walk','Record how far the courier moves and turns after entering. Save the order of places along the path. A side passage stays unexplored until someone walks it.','small-map','See what a visit can save'],
      ['Build a visual reference','Watch how the same detail shifts across pictures as the courier moves. Use the camera positions to estimate where that detail sits in 3D, even beyond the depth sensor’s reach.','two-days','Compare the visual matches'],
      ['Join the two walks','On a return, match the live view to saved details. Check that three views agree with the walker’s motion before lining up the two paths. On November 29 this happened at the stairs.','two-days','Find the first shared location'],
      ['Follow the known path','For a goal on the saved path, follow that path while the matches hold. If the next branch is unknown, stop giving turns. A later visit can add it once someone checks where it leads.','two-days','See where guidance stops']
    ]
  ];
  host.className='stage nt-story';
  host.innerHTML=`<div class="sg-stage"><svg role="img" viewBox="0 0 560 366"></svg></div>
    ${switcher('Map available for this walk',['With a floor plan','Without a plan'])}
    <div class="nt-side"><div class="sg-copy" aria-live="polite" aria-atomic="true"><h4></h4><p></p><a></a></div>
    <div class="nt-story-tools"><div role="group" aria-label="Play the proposed navigation sequence"></div><button type="button" class="ghost">Next step</button></div></div>`;
  const art=host.querySelector('.sg-stage svg'), link=host.querySelector('a'), next=host.querySelector('.ghost');
  const player=host.querySelector('.nt-story-tools [role="group"]');
  let current=0, mode=0;
  const play=stepPlayer(player,{steps:methods[0].length,labels:methods[0].map(s=>s[0]),pace:8,onStep(i){
    const steps=methods[mode];
    const [label,description,target,action]=steps[i];
    current=i;
    art.innerHTML=`<g class="sg-enter">${walkFrame(i, mode===1)}</g>`;
    art.setAttribute('aria-label',label+'. '+[...art.querySelectorAll('text')].map(n=>n.textContent).join('. '));
    host.querySelector('h4').textContent=(i+1)+'. '+label;
    host.querySelector('p').textContent=description;
    link.href='#'+target; link.textContent=action;
    next.textContent=i===steps.length-1?'Start over':'Next step';
  }});
  choices(host.querySelector('.seg'),i=>{
    if(i===mode) return;
    mode=i;
    player.querySelectorAll('.spl-dot').forEach((b,k)=>b.setAttribute('aria-label',methods[mode][k][0]));
    play.set(current);
  });
  next.addEventListener('click',()=>play.set((current+1)%methods[mode].length));
  new IntersectionObserver(entries=>{if(!entries[0].isIntersecting)play.play(false);}).observe(host);
}
walkthrough(document.querySelector('#walk-steps'));
