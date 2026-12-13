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
  const header='<div class="ll2-choice"><strong>Scene '+place+'</strong><p>'+summary+'. '+(prior?'The blue trace follows the walker in the earlier scan’s local coordinates.':'The blue trace shows motion from this walk’s start. We have no verified floor plan alignment.')+'</p></div>';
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
