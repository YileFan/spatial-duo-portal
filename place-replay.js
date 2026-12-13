// Three local maps, never a guessed transform onto an unrelated building floor.
const refKeys=['nov11-0_01','nov11--30_02','nov11--30_03'];
const pct=(x,n)=>100*x/n;
const time=t=>t.toFixed(2)+' s';
export function localTrial(runs,key){
  const record=runs[key], rows=record.rows||[];
  const first=rows.find(row=>row[2]),place=record.bank||record.place;
  const prior=first?runs[refKeys[first[2]-1]].poses:null;
  // These are relative metres in the selected walk's own ARKit frame.
  const xy=prior?[...prior.map(r=>r.slice(1)),...rows.filter(r=>r[4]).map(r=>r[4])]:record.poses.map(p=>p.slice(1));
  const bounds=[0,1].map(i=>[Math.min(...xy.map(p=>p[i])),Math.max(...xy.map(p=>p[i]))]);
  const offset=bounds.map(([a,b])=>(a+b)*.5);
  const k=Math.min(39,550/(bounds[0][1]-bounds[0][0]),297/(bounds[1][1]-bounds[1][0]));
  const pos=(t,[x,y],cut=false)=>({t,x:320+(x-offset[0])*k,y:200+(y-offset[1])*k,cut});
  const tracks={};
  if(prior)tracks.old=prior.map((r,i)=>pos(-80+i,r.slice(1)));
  tracks.new=prior?rows.flatMap((row,i)=>row[4]?[pos(row[0],row[4],!rows[i-1]?.[4])]:[]):record.poses.map(r=>pos(r[0],r.slice(1)));
  const names={old:'Earlier walk',new:prior?'Matched position':'Local motion'};
  const at=t=>rows.findLast(r=>r[0]<=t+1e-6);
  const missing=(id,t)=>id==='old'||(!!prior&&!at(t)?.[4]);
  const summary=record.bank?'First visit · saved as a reference':first?'First confirmed match at '+time(first[0]):'No confirmed match';
  const header='<div class="ll2-choice"><strong>Scene '+place+'</strong><p>'+summary+'. '+(prior?'The blue trace follows the walker in the earlier scan’s local coordinates.':'The blue trace shows motion from this walk’s start. This version used only local coordinates.')+'</p></div>';
  const view=(rows.length?rows:record.poses);
  const stamps=[view[0][0],(first||view[Math.floor(view.length/2)])[0],view.at(-1)[0]];
  const strip='<div class="ll2-steps"><div>'+[...new Set(stamps)].map(t=>'<button type="button" data-tick="'+t+'">'+time(t)+'</button>').join('')+'</div><span class="ll2-at"></span></div>';
  function note(t){
    if(!rows.length)return 'Reference walk. Its complete scan becomes available only to later visitors.';
    const r=at(t);if(!r)return 'Waiting for the first frame.';
    const visual=r[1]?'Scene '+r[1]:'no match';
    return time(r[0])+' · Image only → '+visual+' · With depth and motion → '+(r[2]?'Scene '+r[2]+(r[3]==='motion'?' from recent motion':' from matching views'):'wait');
  }
  const score=i=>[rows.filter(r=>r[i]===place).length,rows.filter(r=>r[i]&&r[i]!==place).length];
  const bars=(title,j,tip)=>'<div class="rp-metric"><h4>'+title+'</h4>'+[1,2].map(i=>'<div class="rp-bar"><span>'+(i===1?'Image only':'Depth + motion')+'</span><b style="--w:'+pct(score(i)[j],rows.length)+'%;--c:var(--'+(i===1?'gray-est':'blue')+')"></b><strong>'+score(i)[j]+' / '+rows.length+'</strong></div>').join('')+'<p>'+tip+'</p></div>';
  const cards=rows.length?bars('Correct scene',0,'Every capture counts. A missing answer earns no credit.')+bars('Wrong scene',1,'Waits with depth and motion · '+rows.filter(r=>!r[2]).length+'. Scene identity does not verify metre-level accuracy.'):'';
  const notes='<div class="ll2-notes"><p>'+(key==='nov11--30_01'?'Only Scene 1 existed at this time. This return was excluded from the three-scene test.':'The grid is local to the scan. A gap in the matched trace means the evidence expired.')+'</p>'+
    '<details><summary>Compare all three places</summary><p>The first recorded visit to each scene became its reference. Across 11 returns with all three references available, image matching picked the correct scene at 231 of 249 moments and the wrong one at six. Requiring two views to agree in 3D gave 89 correct, zero wrong and 160 waits. Most frames are about two seconds apart.</p>'+
    '<p>We compared local image details, checked their measured depth and tested whether the two camera positions agree with recent motion. A confirmed alignment can carry for up to 6 s and 6 m of displacement. These are exploratory tests of scene identity. No room or door is verified.</p></details></div>';
  return {names,tracks,pxPerM:k,header,strip,note,notes,cards,missing,local:true,duration:record.poses.at(-1)[0]};
}

// November 11. Keep the archived local-grid experiment for a direct comparison.
// A reference walk is already tied to LL2 before any query frame is matched.
export function planTrial(runs,key,run,method='plan'){
  const scene=Number(key.slice(-1)), atrium=scene===2;
  const title=atrium?'Atrium stair':'Courtyard corridor';
  const pick='<label>Scene '+scene+'<select aria-label="Localization method"><option value="plan">LL2 floor plan</option><option value="local"'+(method==='local'?' selected':'')+'>Earlier local grid</option></select></label>';
  if(method==='local'){
    const trial=localTrial(runs,key);
    trial.header=trial.header.replace('<strong>Scene '+scene+'</strong>',pick);
    return trial;
  }
  const {rows,ref,legacy}=run;
  const first=rows.find(r=>r[1]),last=rows.findLast(r=>r[1]);
  const fixes=rows.filter(r=>r[2]==='frame'), n=rows.length,total=rows.filter(r=>r[1]).length;
  const wrong=rows.filter(r=>r[1]&&r[3]!==scene).length;
  const at=t=>rows.findLast(r=>r[0]<=t+1e-7);
  const tracks={
    ref:ref.map(([x,y],i)=>({t:rows[i][0],x,y})),
    new:rows.flatMap(([t,p,mode],i)=>p?[{t,x:p[0],y:p[1],cut:!rows[i-1]?.[1],carried:mode==='motion'}]:[])
  };
  const header='<div class="ll2-choice">'+pick+'<p><b>'+title+' · First match at '+time(first[0])+'.</b> '+
    (atrium?'The stair and columns locate the loop. A sign on the south wall points to MDE Studio.':
    'The slanted glass wall leads into a narrow corridor. The signs by LL2.221 and LL2.224 help identify this side of the courtyard.')+'</p></div>';
  const pause=rows.find(r=>!r[1]&&r[0]>first[0]);
  const keys=[[first[0],'First match'],...(pause?[[pause[0],'Lost']]:[]),[last[0],'Last estimate']];
  const strip='<div class="ll2-steps"><div>'+keys.map(([t,label])=>'<button type="button" data-tick="'+t+'">'+label+' · '+time(t)+'</button>').join('')+'</div><span class="ll2-at"></span></div>';
  function note(t){
    const row=at(t);
    if(!row||!row[1])return row?.[2]==='conflict'?'Conflicting matches. Position withheld.':'No position at this capture. Waiting for a reliable match.';
    const [sec,,mode,,angles,inliers,age]=row;
    const src=angles.join('° + ')+'°';
    return time(sec)+' · '+(mode==='frame'?inliers+' matching 3D points in this frame · '+src+' reference':
      'Motion since the last match · '+time(age)+' since visual confirmation');
  }
  const bar=(label,v,tone)=>'<div class="rp-bar"><span>'+label+'</span><b style="--w:'+pct(v,n)+'%;--c:var(--'+tone+')"></b><strong>'+v+' / '+n+'</strong></div>';
  const cards='<div class="rp-metric"><h4>When could we place the walker?</h4>'+bar('Fresh match',fixes.length,'green')+bar('With motion',total,'blue')+
    '<p>Motion filled '+(total-fixes.length)+' captures. We withheld the position at '+(n-total)+'.</p></div>'+
    '<div class="rp-metric"><h4>Correct scene</h4>'+(legacy==null?'':bar('Earlier grid',legacy,'gray-est'))+bar('LL2 replay',total-wrong,'blue')+
    '<p>'+(legacy==null?'The earlier test used this walk as its reference. ':'The new replay uses a different set of reference walks. ')+wrong+' wrong scene choices. Exact position remains unverified.</p></div>';
  const notes='<div class="ll2-notes"><p>The dotted green path uses the entire recording for comparison. The blue path uses only captures up to the replay time. Hollow dots mark motion estimates. A gap means the match expired.</p>'+
    '<details><summary>How the scan reached the floor plan</summary><p>The earlier test could recognize a repeat visit in local coordinates. It lacked a link between those coordinates and LL2. A person identified the likely areas from signs and the drawing. We then fitted walls and columns to the plan separately for the 30° and 60° walks. Across 17 reserved patches, fitting local scale reduced the root mean square mismatch from 3.08 to 1.34 plan pixels. This checks alignment to a drawing.</p>'+
    '<p>Phone A searched three scenes using visual features and measured depth. We excluded its own walk from the reference set. A match needs support across views. We can carry it for up to 6 seconds and 6 metres of displacement. The −30° and 0° tests searched references from both 30° and 60°. Each 30° or 60° test used the opposite angle. Conflicting projections more than one plan metre apart suppress the result.</p>'+
    '<p>These are retrospective replays. A reference can have been recorded later in the day. Capture times exclude processing delay. The offline trace shares sensor inputs and cannot establish absolute accuracy. <a href="#floor-model">Explore both floors</a>.</p></details></div>';
  return {header,strip,tracks,notes,cards,note,missing:(id,t)=>id==='new'&&!at(t)?.[1],names:{new:'LL2 estimate',ref:'Offline fit'},pxPerM:6.405,local:false,duration:rows.at(-1)[0],first:first[0]};
}
