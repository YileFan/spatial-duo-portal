import {returnTrial} from './ll2-returns.js?v=20261214j';
// Join completed experiments only at display time. The reference never feeds a search.
const titles={dual:'Previous estimate',memory:'With a prior walk',depth:'Motion + plan + depth',plan:'Motion + plan',old:'Original search'};
export function ll2Trial({frames,update},method) {
  if(update.revisit)return returnTrial({frames,update});
  const {summary,series}=update, reuse=!!series.memory;
  const key=method || (reuse?'memory':'depth');
  const pxPerM=6.405;
  const track=name=>{
    const out=[];
    for(let i=0;i<frames.length;i++){
      const f=frames[i], row=series[name]?.[i], xy=row?row.p:f[name];
      if (!xy || (!i && name!=='reference'))continue;
      const [x,y]=xy, prev=out.at(-1);
      const change=prev?Math.hypot(prev.x-x,prev.y-y)/pxPerM:0;
      const movement=i?Math.hypot(...f.localXZ.map((a,j)=>a-frames[i-1].localXZ[j])):0;
      out.push({x,y,t:f.t,index:i,row,cut:!!prev&&(prev.index!==i-1||row?.state==='reset'||change>movement+2)});
    }
    return out;
  };
  const tracks={old:track('dual'),new:track(key),ref:track('reference')};
  const metrics={old:summary.dual,dual:summary[key]};
  const names={old:titles.dual,new:titles[key],ref:'Offline reference'};
  const options=['memory','depth','plan','old'].filter(k=>summary[k]).map(k=>
    '<option value="'+k+'"'+(key===k?' selected':'')+'>'+titles[k]+'</option>').join('');
  const timing='Method';
  const lead=key==='memory'
    ?'Phone B recognises views from the earlier 60° apart, 75 mm walk. Both methods first put us in the hall three times in a row by 6.08 s. Only the earlier one lost the hall again.'
    : key==='depth' ? (reuse?'Without a prior visit, adding measured floor points kept all 15 estimates in the hall. Three large jumps remained.':
      'The first visit has no earlier map. Depth improved on the previous estimate, but missed the hall for ten updates from 27.92 to 45.94 s. Motion and plan alone did better on this walk.')
    :key==='plan'?'We kept several possible positions, moved them with the phone and checked where the plan shows open floor. This version uses no additional floor depth test.':
      'The first search matched each local shape separately. Large changes in its favourite position used to appear as a zigzag across the building.';
  const header='<div class="ll2-choice"><label>'+timing+'<select aria-label="Method for the blue line">'+options+'</select></label><p>'+lead+'</p></div>';
  const indices=key==='memory'?[1,4,11]:reuse?[4,5,11]:[14,23,24];
  const steps=indices.map(i=>'<button type="button" data-tick="'+frames[i].t+'">'+frames[i].t.toFixed(2)+' s</button>').join('');
  const strip='<div class="ll2-steps"><div>'+steps+'</div><span class="ll2-at"></span></div>';
  function note(t){
    const p=tracks.new.findLast(f=>f.t<=t);
    if(!p)return 'Waiting for the first position.';
    const q=frames[p.index], row=p.row;
    const gap=xy=>(Math.hypot(xy[0]-q.reference[0],xy[1]-q.reference[1])/pxPerM).toFixed(2)+' m';
    const clock=p.t.toFixed(2)+' s · '+(q.reference&&q.dual?'Gap to reference · Previous '+gap(q.dual)+', selected '+gap([p.x,p.y])+'. ':'');
    if(key==='memory'){
      const src=row.sourceTime.toFixed(2)+' s of the earlier walk';
      if(row.state==='carry')return clock+'Tracking motion since the last match at '+row.fixTime.toFixed(2)+' s. No new match at this update.';
      return clock+'Phone B matched '+src+'. Depth supported '+row.depth+' of '+row.inliers+' image matches.';
    }
    if(p.cut)return clock+'The estimate moved to a different location. The gap marks a correction, not a step.';
    return clock+(row?.state==='coast'?'Using motion between matches.':key==='old'?'Local shape search.':'Position updated from the current walk.');
  }
  const rows=['old','dual','plan','depth','memory'].filter(k=>summary[k]).map(k=>{
    const z=summary[k];
    return '<tr'+(k===key?' class="ll2-selected"':'')+'><td>'+titles[k]+'</td><td>'+z.hit+'/'+z.n+'</td><td>'+z.mean.toFixed(2)+' m</td><td>'+z.jumps+'</td></tr>';
  }).join('');
  const notes='<div class="ll2-notes"><p>Gaps mark changes of position or a new search. Dots mark estimates. Scores cover the whole walk and exclude the starting frame.</p>'+
    (reuse?'<p><b>Why 0.35 m needs context.</b> The returning Phone B and the offline reference use the same motion data. Comparing with that reference cannot establish real-world accuracy. Using only Phone A on the return gave a position at 8 of 16 moments. All eight were in the hall.</p>':'<p><b>Still uncertain.</b> The depth estimates stay in the hall from 47.95 s to the end. We can tell that only after the walk. An early correct guess would have been a poor reason to give a turn.</p>')+
    '<details><summary>Compare every method on this walk</summary><div class="table"><table><thead><tr><th>Method</th><th>In hall</th><th>Mean gap</th><th>Jumps</th></tr></thead><tbody>'+rows+'</tbody></table></div>'+
    '<p>We flag a jump when the estimate moves over 2 m farther than the recorded step. The filter uses stored candidates, the phone’s movement and the shaded parts of the drawing. The depth version checks the floor Phone A measured. Replaying every prefix reproduced the same updates for both recordings. The original candidate search was already complete.</p>'+
    (reuse?'<p>Only the prior-walk method used a completed earlier scan. We aligned that scan to the plan and matched incoming Phone B frames to it. Of 15 positions, 10 had a current visual match and 5 used motion after a match. Across seven return walks, Phone B gave a position at 91 of 119 sample times. This replay uses the original Phone A clock. The result depends on placing the first scan correctly. Removing the check between measured floor and shaded areas on this plan increased the mean gap to 30.86 m.</p>':'')+
    '<p>We used these recordings during development. The offline comparison and hall boundary were used for scoring. Distances refer to the offline estimate at the same moment. No one surveyed the route.</p></details></div>';
  return {names,tracks,metrics,pxPerM,header,strip,note,notes};
}

export function pieces(k,pts,color,width,dash) {
  // Keep isolated hypotheses visible, without drawing a walk through a gap.
  const d=pts.map((p,i)=>(!i||p.cut?'M':'L')+p.x.toFixed(2)+','+p.y.toFixed(2)).join(' ');
  const marks=k==='ref'?'':pts.map(p=>'<circle cx="'+p.x+'" cy="'+p.y+'" r="'+width*.85+'" fill="'+(p.carried?'white':color)+'" stroke="'+(p.carried?color:'white')+'" stroke-width="'+width*(p.carried?.43:.22)+'"/>').join('');
  return '<g data-k="'+k+'"><path d="'+d+'" fill="none" stroke="'+color+'" stroke-width="'+width+'" stroke-linecap="round" stroke-linejoin="round" '+dash+'/>'+marks+'</g>';
}
