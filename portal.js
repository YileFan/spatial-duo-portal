import {localTrial,planTrial} from './place-replay.js?v=20261214j';
import {mountReplay} from './replay.js?v=20261214j';
import {compare,delta,bars,stats,timeline,chip} from './viz.js?v=20261214j';
const $=s=>document.querySelector(s);
const base='ll2-assets/';
const get=async path=>{const r=await fetch(base+path);if(!r.ok)throw Error(path);return r.json()};
const table=(heads,rows)=>'<div class="table"><table><thead><tr>'+heads.map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
const pic=(src,caption)=>'<figure><img loading="lazy" src="'+base+src+'" alt="'+caption+'"><figcaption>'+caption+'</figcaption></figure>';
const studies='studies/repeat-dec04/';
const study=(title,tag,body)=>'<details><summary><span class="sum-t">'+title+'</span>'+tag+'</summary><div class="study">'+body+'</div></details>';
const hits=(h,n)=>({v:h/n,text:h+' / '+n,tone:h?'':'bad'});
const m=v=>({v,text:v.toFixed(1)+' m'});
// Each study fills its entry in the timeline; the title and verdict live in index.html.
const studyBody={
timing:(
  '<div class="table viz"><table><thead><tr><th>What we measured</th><th>60° apart, 75 mm</th><th>30° apart, 130 mm</th></tr></thead><tbody>'
  +'<tr><th scope="row">Phone B’s depth first used<span class="dir">earlier is better</span></th><td>'+delta(17.92,17.92,{unit:'s',digits:2})+'</td><td>'+delta(26.40,8.09,{unit:'s',digits:2})+'</td></tr>'
  +'<tr><th scope="row">Updates with Phone B’s depth<span class="dir">more is better</span></th><td>'+delta(10,13,{better:'high',digits:0})+'</td><td>'+delta(3,7,{better:'high',digits:0})+'</td></tr>'
  +'<tr><th scope="row">Typical position error<span class="dir">lower is better</span></th><td>'+delta(26.7,60.2,{unit:'m'})+'</td><td>'+delta(24.2,50.3,{unit:'m'})+'</td></tr>'
  +'<tr><th scope="row">Moments in the right hall, before and after</th><td>'+chip('0 / 28','bad')+'</td><td>'+chip('0 / 15','bad')+'</td></tr>'
  +'<tr><th scope="row">Estimated camera angle</th><td>61.7° · 20 samples</td><td>27.8° · 3 samples</td></tr>'
  +'</tbody></table></div><p>The apparent 356 mm separation in the nominal 75 mm rig fell to 350 mm after motion-based clock correction. On 16 identical later frames, changing the spatial alignment alone moved the median from 398 to 283 mm. The old recordings have no independently measured rig pose.</p>'),
'plan-match':(
  compare([{label:'What the software uses'},{label:'60° apart, 75 mm · in the right hall',better:'high'},{label:'typical distance off',better:'low'},{label:'30° apart, 130 mm · in the right hall',better:'high'},{label:'typical distance off',better:'low'}],[
    ['Phone A’s depth',hits(0,28),m(28.3),hits(0,15),m(34.8)],
    ['+ corrected for body movement',hits(0,28),m(42.0),hits(0,15),m(24.1)],
    ['+ one sample every 0.4 m',hits(0,28),m(60.2),hits(0,15),m(24.1)],
    ['+ Phone B’s depth',hits(0,28),m(26.7),hits(0,15),m(24.2)],
    ['+ places it saw through',hits(3,28),m(52.8),hits(7,15),m(40.7)]
  ],{caption:'Each step adds to the one above. The distance is the median to the offline reference.'})
  +'<p>Six of seven hits on the 30° walk reused an observation. Neither walk sustained three independent hits. The reference was computed offline; positions were not surveyed.</p><p>F³Loc, UnLoc and SemRayLoc depth predictions also ran on 45 Zoe images. All three scored 0/15 and 0/28 using our shared whole-floor matcher.</p>'),
revisit:(
  compare([{label:'Return walk, named after its mount'},{label:'Time until it recognized the place',better:'low',fmt:v=>v+' s'},{label:'Difference from the offline reference',better:'low',fmt:v=>v.toFixed(2)+' m'}],[
    ['60° apart, 90 mm',{text:'Never recognized',tone:'bad'},null],
    ['60° apart, 110 mm',2,.12],['30° apart, 75 mm',8,.16],['30° apart, 90 mm',4,.16],['30° apart, 110 mm',2,.04],['30° apart, 130 mm',2,.29],['30° apart, 170 mm',2,.24]
  ],{naText:'—'})
  +pic('studies/revisit-matches.jpg','The same details found on two different walks, checked against measured depth.')
  +'<p>The 60° apart, 75 mm walk supplied the reference gallery. On 11 independently RGB-D-verified queries, aViT retrieved the corresponding reference first in 8 cases and in the top three in 10.</p>'),
geometry:(
  bars([['Search corridors only',17.15],['Search everywhere you can walk',4.11],['Walls at several heights, no limits',6.64],['Corrections of 3 m at most',3.97],['Two guesses, followed in parallel',5.05]],{unit:'m',caption:'60° apart, 75 mm walk. Average distance to the nearest point of the route we drew by hand. Lower is better.'})
  +pic('shape-6075-0.jpg','Measured local geometry from the 60° apart, 75 mm walk.')
  +'<p>The two candidates diverged by about 8.4 m at 1.92 s. At 3.92 s a near-horizontal ray hit a white door or vertical surface. Treating every drawn fixture edge as an obstacle at the observed height penalized a plausible location. Lisa later supplied evidence against candidate B.</p>'
  +bars([['Two guesses, compared',15/16,'15 / 16'],['Without the comparison',7/16,'7 / 16']],{better:'high',caption:'30° apart, 130 mm walk. Estimates inside the right hall. This test began with two hypotheses; the whole-floor experiment above used a much larger search space. Both used walks seen during development.'})),
library:(
  stats([{label:'Gap between the same details in both scans',a:19.0,b:4.25,unit:'cm'},{label:'Storage for one new batch of depth data',a:554721,b:446116,unit:'bytes',digits:0,note:'Pays off after about 57 batches like it'}])
  +'<p>November 11 walking trial. The storage test excluded video.</p>'),
outdoor:(
  bars([['GPS alone, staying at the last reading',12.06],['GPS and motion tracking',3.46]],{unit:'m',caption:'Typical distance from the next GPS reading, over 34 stretches of ten seconds on November 29. Lower is better.'})
  +'<p>The check used the next GPS fix as its reference. This recording contains fused poses; raw accelerometer and gyroscope streams were unavailable.</p>'),
cameras:(
  '<div class="verdicts">'+[['VLM1','Selected the wrong hall','bad'],['Qwen','Selected the wrong hall','bad'],['YOLOE','Could not decide','warn'],['OneCanvas','Found the wall directory, but gave the same answer for gray images','warn']].map(([n,t,tone])=>'<div class="verdict '+tone+'"><b>'+n+'</b><span>'+t+'</span></div>').join('')+'</div>'
  +pic(studies+'vlm-six.jpg','Six source frames used for the VLM1, Qwen and YOLOE comparison at 6.2 s.')
  +'<p>So this test could not show that any answer came from what the camera saw.</p>'),
entrance:(
  timeline({from:447,to:452,spans:[{a:448.25,b:449.75,label:'Outer door on video',tone:'ref'}],points:[{t:450.94,label:'Our software says: south entrance',tone:'blue'}],caption:'November 29, in seconds of video time.'})
  +'<p>Nobody noted on site which door it was, so the video confirms the time and not the door.</p>'+pic('studies/field-dec04/two-thresholds.jpg','The outer and the inner door in the video, used to check the time.')
  +'<p>Both outdoor walks had no destination. To score a direction as right or wrong, we need a walk with one.</p>')
};
for(const [k,html] of Object.entries(studyBody))document.querySelector('[data-study="'+k+'"]').innerHTML=html;
const picker=$('#run'),frame=$('#cloud'),replay=$('#replay'),params=new URLSearchParams(location.search);
const runs=['30/75','30/90','30/110','30/130','30/170','60/75','60/90','60/110','outdoor','outdoor-20261129'];
// One naming scheme for every picker on the page: a place, then a walk named by how the phones were mounted.
// A street walk is named by its date and the door it used.
const name=k=>k==='outdoor'?'November 27, northeast door':k==='outdoor-20261129'?'November 29, south door':k.replace('/','° apart, ')+' mm';
const MOUNT={'Parallel':'Side by side','Pitch down 30°':'Tilted down 30°','Pitch up 15°':'Tilted up 15°','Pitch up 30°':'Tilted up 30°'};
let archive={}, rigRows=[], measuredAngles=[];
const categories=['LL2 hall','LL2 atrium stair','LL2 courtyard corridor','Street to floor 1'];
const groups=[runs.slice(0,8),[],[],runs.slice(8)];
const collection = $('#collection');
function recordingLabel(id) {
  const item=archive[id];
  if(item?.model){const mount=item.label.replace(/Nov 11 · (Scene [0-9]+ · )?/, '');return (MOUNT[mount]||mount)+', '+item.spacingMm+' mm';}
  return item?.label || name(id);
}
function sceneResults() {
  const rows=[];
  const place=Number(collection.value)<3?Number(collection.value):0; // a street walk has no mounts to compare: show the first hall
  for(const id of groups[place]) {
    const archived=archive[id]?.archive;
    const rig=rigRows.find(r=>String(r.mm)===key(id));
    if(!archived && !rig) continue;
    const angle=measuredAngles.find(a=>a[0]===id);
    const error=archived?archived.error_cm:rig.audit?.after;
    const gain=Number(archived?archived.gain_pct:rig.gain), err=error!=null&&error!==''?Number(error):null;
    rows.push([recordingLabel(id),angle?angle[5]+'°':archive[id]?.measured?Math.abs(archive[id].measured.Zoe.yaw-archive[id].measured.Lisa.yaw).toFixed(1)+'°':'—',
      {v:gain,text:'+'+gain+'%'},
      err!=null?{v:err,text:err+' cm'}:null,
      archived?archived.supported_frames+' / '+archived.tested_frames:(rig.audit?.test??'—')]);
  }
  $('#scene-results').innerHTML=rows.length?'<h3>Mounts compared at the '+categories[place]+'</h3>'+compare([{label:'Mount'},{label:'Measured angle between the phones',bar:false},{label:'More surface with two phones',better:'high'},{label:'Gap between the two scans',better:'low'},{label:'Pictures checked¹',bar:false}],rows,{naText:'Not checked'})+'<p>A good mount adds surface without widening the gap: when the scans don’t fit, the same wall counts twice. ¹ For November 11, pictures that passed out of pictures tested. For later walks, pictures kept aside for testing.</p>':'';
  if (place === 0) {
    $('#scene-results').insertAdjacentHTML('beforeend', '<h3>Using one walk to recognize the place later</h3><p>We used the 60° apart, 75 mm walk as the memory of this place. The software recognized it again on 6 of the 7 other walks. Three more scans, with the phones tilted and 165 mm apart, are from the same place. We have not checked yet how well they line up with the rest.</p>');
  }
}
function loadGroup(index, preferred) {
  collection.value = String(index);
  picker.replaceChildren(...groups[index].map(k => new Option(recordingLabel(k), k)));
  if (groups[index].includes(preferred)) picker.value = preferred;
  sceneResults();
  change();
}
async function initialize() {
  try {
    const response = await fetch('archive/catalog.json?v=20261214j');
    archive = await response.json();
  } catch { /* The two built-in collections remain available offline. */ }
  for (const [id,record] of Object.entries(archive)) {
    if (record.scene) groups[Number(record.scene)-1].push(id); // a walk whose place nobody noted is not offered
  }
  try { [rigRows,measuredAngles]=await Promise.all([get('results.json'),get('studies/ll2-angles.json')]); } catch {}
  categories.forEach((label,i) => {
    if (groups[i].length) collection.add(new Option(label + ', ' + groups[i].length + ' walks', String(i)));
  });
  collection.onchange = () => loadGroup(Number(collection.value));
  for (const [selector, step] of [['#previous',-1],['#next',1]]) {
    $(selector).onclick = () => { picker.selectedIndex += step; change(); };
  }
  const wanted = (cue && story) || params.get('run') || story; // the walk the page tells first
  started = true;
  loadGroup(Math.max(0,groups.findIndex(group => group.includes(wanted))),wanted);
}
let revision=0,follow=false;
// Links with data-play start the November 29 walk at a moment. The page has one replay, so they switch it to that walk first.
const story='outdoor-20261129', calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
let cue=null, started=false;
function runCue(){
  if(!cue||picker.value!==story||!replay.replayApi)return;
  const go=cue;cue=null;go(replay.replayApi);
}
for(const link of document.querySelectorAll('[data-play]'))link.addEventListener('click',event=>{
  event.preventDefault();
  if(location.hash!=='#watch'){history.replaceState({...history.state,y:Math.round(scrollY)},'');history.pushState(null,'','#watch')}
  if(window.portalGlide)window.portalGlide(replay);else replay.scrollIntoView({behavior:calm?'auto':'smooth',block:'start'});
  cue=api=>{
    if(link.hasAttribute('data-wall'))return api.inspectWall();
    const from=Number(link.dataset.play),to=Number(link.dataset.to)||api.duration;
    api.play(from,to,calm?Infinity:4); // four times walking pace, like every replay
  };
  if(!started)return; // the first load picks up the cue
  if(picker.value===story)runCue();else loadGroup(groups.findIndex(g=>g.includes(story)),story);
});
// The replay carries the same Place and Walk pickers as the 3D scan, with the same names, so a reader can switch here too.
function replaySwitcher(){
 const bar=document.createElement('div');bar.className='sensor-picker';
 const twin=(text,source,pick)=>{
   const menu=document.createElement('select');menu.setAttribute('aria-label',text+' for the replay');
   menu.append(...[...source.options].map(o=>new Option(o.textContent,o.value)));menu.value=source.value;
   menu.onchange=()=>{follow=true;pick(menu.value)};
   const label=document.createElement('label');label.append(text,menu);bar.append(label);
 };
 twin('Place',collection,v=>loadGroup(Number(v)));
 twin('Walk',picker,v=>loadGroup(Number(collection.value),v));
 replay.querySelector('.rp-head').after(bar);
 if(follow||location.hash==='#replay'&&revision===1){
   follow=false;
   requestAnimationFrame(()=>replay.scrollIntoView({block:'start',behavior:'instant'}));
 }
}
// A short fade on whatever a new walk replaced, so the reader sees what changed.
const swap=el=>{if(!el||calm)return;el.classList.remove('swap');void el.offsetWidth;el.classList.add('swap')};
frame.addEventListener('load',()=>swap(frame.parentElement));
new MutationObserver(()=>swap($('#metrics'))).observe($('#metrics'),{childList:true});
function displayWalk(k,dataset,gps){
 const long=k==='outdoor-20261129';
 const src=long?base+k+'/walk.mp4?v=1':base+'camera/'+k.replace('/','')+'.mp4?v=20261214j';
 const title=dataset.placement?'Where were we on LL2?':dataset.relative?'Could we recognize this place again?':undefined;
 mountReplay(replay,{out:k.startsWith('outdoor'),dataset,base,gps,title,timed:k,video:{src,label:'Phone A'},afterMount:replaySwitcher});
 swap(replay.querySelector('.rp-stage')||replay);
 runCue();
}

const key=k=>k.startsWith('outdoor')?k:String(Number(k.split('/')[1])+(k.startsWith('30/')?3000:0));
async function change(){
 $('#counter').textContent = (picker.selectedIndex+1)+' / '+picker.options.length;
 $('#previous').disabled = picker.selectedIndex===0;
 $('#next').disabled = picker.selectedIndex===picker.options.length-1;
 const id=++revision,k=picker.value,out=k.startsWith('outdoor');
 document.dispatchEvent(new CustomEvent('scan:run',{detail:{run:k,place:Number(collection.value)}})); // the floor model above shows the same walk
 const uri=new URL(location.href);uri.searchParams.set('run',k);history.replaceState(null,'',uri);
 replay.disposeReplay?.();
 const a=archive[k];frame.hidden=Boolean(a&&!a.model);frame.style.height=a?.model?'780px':'550px';
 if(a){replay.replaceChildren();if(!a.model)replay.innerHTML='<p class="viz-cap">This walk has no replay. Choose another walk above.</p>';if(a.model){frame.src='archive/viewer.html?v=20261214j&model='+encodeURIComponent(a.model);const r=a.archive;
 $('#metrics').innerHTML=table(['Gap between the two scans','Pictures that passed','Matching details'],[[r.error_cm?r.error_cm+' cm':'Not checked',r.supported_frames+' / '+r.tested_frames,r.matches]])+table(['Cube size used for counting','More surface with two phones'],Object.entries(a.coverage).map(([w,g])=>[Math.round(Number(w)*100)+' cm','+'+g+'%']))+(a.measured?table(['Phone','Turned sideways by','Tilted by','Pictures while moving'],Object.entries(a.measured).map(([device,m])=>[device,m.yaw+'°',m.pitch+'°',m.frames]))+'<p>How each phone pointed while walking, compared with the walking direction.</p>':'')+'<p>Counted on the points shown above. The extra surface depends on the cube size and on how well the scans line up.</p>';
 try{
  const places=await get('place-results.json?v=20261214j');if(id!==revision)return;
  if(/_0[23]$/.test(k)){
   const mapped=await get('ll2-placements.json?v=20261214j');if(id!==revision)return;
   if(mapped[k])return displayWalk(k,{placement:method=>planTrial(places,k,mapped[k],method)});
  }
  if(places[k])displayWalk(k,{relative:localTrial(places,k)});else replay.innerHTML='<p class="viz-cap">This walk has no replay. Choose another walk above.</p>';
 }catch(e){console.warn(e);replay.textContent='Replay unavailable. Try reloading.'}
 }else{frame.removeAttribute('src');$('#metrics').innerHTML=table(['Depth pictures','Usable ones','Distance readings kept','Typical readings per picture'],[[a.frames,a.usable,a.rays,a.median]])+'<p>These counts show how much the walk measured. They don’t say how accurately it can be placed on a floor plan.</p>'}return}
 frame.src=base+'studies/cloud.html?v=20261214j&run='+encodeURIComponent(key(k))+'&cloud='+encodeURIComponent(params.get('cloud')||'');
 const url=new URL(location.href);url.searchParams.set('run',k);history.replaceState(null,'',url);
 replay.replaceChildren();$('#metrics').textContent='Loading measurements…';
 try{
 const [rows,angles]=await Promise.all([get('results.json'),get('studies/ll2-angles.json')]);if(id!==revision)return;
 const row=rows.find(x=>String(x.mm)===key(k)), angle=angles.find(x=>x[0]===k);
 $('#metrics').innerHTML=row?table(['What was recorded','<i class="dev zoe"></i>Zoe','<i class="dev lisa"></i>Lisa'],[['Walking speed',...row.speed.map(x=>x+' m/s')],['Depth pictures',...row.frames],['Turned sideways from the walking direction',angle[1]+'°',angle[2]+'°'],['Tilted up or down',angle[3]+'°',angle[4]+'°']])+'<p>The second phone added '+row.gain+'% more surface. Scans that don’t line up well can make this number look larger than it is.</p>':'Outdoor walk with GPS, camera, motion tracking and depth.';
 if(out){
 const audit=(await get('studies/field-dec04/review.json'))[k==='outdoor'?'11/27':'11/29'];if(id!==revision)return;
 $('#metrics').innerHTML=table(['Phone','Walking speed','Turned sideways by','Tilted by','Tracked walking time'],audit.phones.map(d=>[d.name,d.speed+' m/s',d.yaw+'°',d.pitch+'°',d.validSeconds+' s']));
 }else if(row.pose){
 $('#metrics').insertAdjacentHTML('beforeend',study('How the phones moved during the walk','','<label>Signal <select id="signal"><option value="4">Walking speed (m/s)</option><option value="1">Pitch (degrees)</option><option value="2">Roll (degrees)</option><option value="3">Heading (degrees)</option></select></label><div id="trace"></div><p><i class="dev zoe"></i>Zoe <i class="dev lisa"></i>Lisa · Seconds since the start run from left to right. Gaps are moments without a measurement.</p>'+(row.audit?'<p>Gap between the two scans before and after lining them up: '+(row.audit.before??'—')+' → '+(row.audit.after??'—')+' cm, checked on '+(row.audit.test??0)+' pictures.</p>':'')));
 const chart=()=>{const ch=Number($('#signal').value),points=row.pose.flat().filter(p=>Number.isFinite(p[ch]));if(!points.length){$('#trace').textContent='No samples.';return}
 const lo=Math.min(...points.map(p=>p[ch])),hi=Math.max(...points.map(p=>p[ch])),end=Math.max(...points.map(p=>p[0]));
 const paths=row.pose.map((series,i)=>{let path='',move=true;for(const p of series){if(!Number.isFinite(p[ch])){move=true;continue}path+=(move?'M':'L')+(45+620*p[0]/end).toFixed(1)+' '+(135-115*(p[ch]-lo)/(hi-lo||1)).toFixed(1);move=false}return '<path d="'+path+'" fill="none" style="stroke:'+['var(--zoe)','var(--lisa)'][i]+'" stroke-width="2"/>'});
 $('#trace').innerHTML='<svg viewBox="0 0 690 166" style="width:100%;max-height:240px" role="img" aria-label="Signal versus elapsed time"><text x="2" y="24">'+hi.toFixed(1)+'</text><text x="2" y="136">'+lo.toFixed(1)+'</text><text x="44" y="160">0 s</text><text x="628" y="160">'+end.toFixed(1)+' s</text>'+paths.join('')+'</svg>'};chart();$('#signal').onchange=chart;
 }
 if(row){
 const url=URL.createObjectURL(new Blob([JSON.stringify({recording:k,devices:['Phone A','Phone B'],nominalSpacingMm:Number(k.split('/')[1]),observedYawPitchAndGap:angle.slice(1),poseColumns:['seconds','pitchDegrees','rollDegrees','headingDegrees','speedMps'],pose:row.pose,speed:row.speed,depthFrames:row.frames,occupiedCellGainPercent:row.gain},null,2)],{type:'application/json'}));
 const a=document.createElement('a');a.href=url;a.download='spatial-duo-'+key(k)+'.json';a.textContent='Download the measurements';$('#metrics').append(a);
 }
 if(!out&&!['60/75','30/130'].includes(k)){
   const visits=await get('ll2-returns.json?v=20261214j');
   if(id===revision&&visits[k])displayWalk(k,visits[k]);
   return;
 }
 const dataset=out?await get(k+'/version-comparison.json'):(await get('hall-replay.json')).runs[k];if(id!==revision)return;
 if(!out)dataset.update=(await get('ll2-updates.json?v=20261214j'))[k];
 const gps=k==='outdoor-20261129'?await get(k+'/perimeter-gps.json'):null;
 if(id!==revision)return;
 displayWalk(k,dataset,gps);
 }catch(e){console.warn(e);if(id===revision)replay.textContent='Recording data could not load. Refresh to retry.'}
}
picker.onchange=change;
// The floor model chose an entrance or a floor: load the walk that belongs to it.
document.addEventListener('floor:view',async e=>{
 await catalogueReady;
 const {level,origin,linked}=e.detail;
 if(!linked)return;
 const want=level==='lower'?(Number(collection.value)<3?picker.value:'nov11-60_02'):origin==='S'?'outdoor-20261129':origin==='NE'?'outdoor':null;
 const group=groups.findIndex(g=>g.includes(want));
 if(want&&want!==picker.value&&group>=0)loadGroup(group,want);
});
window.addEventListener('message',e=>{if(e.origin===location.origin&&e.source===frame.contentWindow&&e.data?.topic==='spatial-cloud-height')frame.style.height=Math.max(320,Math.min(1300,e.data.height))+'px'});const catalogueReady=initialize();

// Keep two different benchmarks separate. A location fix and a scene choice have different denominators.
const scoreArea=$('#recording-check');
async function populateScore(){
 await catalogueReady;
 if(!scoreArea.open||scoreArea.dataset.loaded)return;
 scoreArea.dataset.loaded='1';
 try{
  const [visits,places,mapped]=await Promise.all([get('returns-score.json?v=20261214j'),get('place-results.json?v=20261214j'),get('ll2-placements.json?v=20261214j')]);
  const addGrid=(heading,cols,items,metric)=>{
    const wrap=document.createElement('section');wrap.className='pick-grid';
    wrap.innerHTML='<h4>'+heading+'</h4><div class="pick-line"><button type="button">Clear selection</button><output aria-live="polite"></output></div><div class="pick-head"><b>Recording</b>'+cols.map(c=>'<span>'+c+'</span>').join('')+'</div>';
    items.forEach(([key,label,a,b,n,t])=>{
      const row=document.createElement('div');row.className='pick-row';
      row.innerHTML='<input type="checkbox" checked aria-label="Include '+label+'"><button type="button" title="Replay this walk">'+label+'</button><span>'+a+'/'+n+'</span><span>'+b+'/'+n+'</span><span>'+(t==null?'None':t.toFixed(2)+' s')+'</span>';
      row.querySelector('button').onclick=()=>{
        follow=true;
        const hash=new URL(location.href);hash.hash='replay';history.replaceState(null,'',hash);
        loadGroup(groups.findIndex(g=>g.includes(key)),key);
      };
      wrap.append(row);
    });
    const checks=[...wrap.querySelectorAll('input')],all=wrap.querySelector('.pick-line button');
    function total(){
      const active=items.filter((_,i)=>checks[i].checked);
      const sum=i=>active.reduce((s,v)=>s+v[i],0);
      all.textContent=active.length===items.length?'Clear selection':'Select all';
      wrap.querySelector('output').textContent=active.length?active.length+' selected · '+metric+' · '+sum(2)+' vs '+sum(3)+' of '+sum(4):'Select recordings to compare';
    }
    all.onclick=()=>{const value=!checks.every(c=>c.checked);checks.forEach(c=>c.checked=value);total()};
    wrap.onchange=total;total();scoreArea.append(wrap);
  };
  addGrid('Position available on LL2',['Short','Refresh','First fix'],runs.filter(k=>visits[k]).map(k=>[k,recordingLabel(k),...visits[k]]),'Positions');
  const anchored=Object.entries(mapped).sort(([a],[b])=>a.slice(-1).localeCompare(b.slice(-1))||parseInt(a.slice(6))-parseInt(b.slice(6)));
  addGrid('Atrium stair and courtyard corridor on the plan',['Fresh','Total','First fix'],anchored.map(([id,{rows:r}])=>[id,categories[Number(id.slice(-1))-1].replace('LL2 ','')+', '+recordingLabel(id).replace(', 165 mm',''),r.filter(x=>x[2]==='frame').length,r.filter(x=>x[1]).length,r.length,r.find(x=>x[1])?.[0]]),'Fresh vs with motion');
 }catch{delete scoreArea.dataset.loaded}
}
scoreArea?.addEventListener('toggle',populateScore);
if(scoreArea?.open)populateScore();
