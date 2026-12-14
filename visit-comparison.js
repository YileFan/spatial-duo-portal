// Both views follow the same recording clock. The plan-free view cannot use the
// transform from the first confirmed revisit until the matcher actually returns it.
import replay from './relay-results.js?v=20261214h';
import data from './visit-data.js?v=20261214h';
const blue='var(--blue)', gray='var(--gray-est)', ink='var(--ink)';
const labels={right:'Turn right',left:'Turn left',back:'Turn back',straight:'Continue ahead'};
const destinations=[
  ['northwest','Northwest branch'],['north','North branch'],['lift','East elevator lobby'],['old90','East hall on Nov 27'],
  ['west','West branch'],['end','End of the Nov 27 walk'],['offGraph','Room without a mapped door'],['free','Original walk, no goal']
];
const point=([x,y],color,r=5,opacity=1)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${color}" opacity="${opacity}" stroke="white" stroke-width="1.8"/>`;
const target=p=>point(p,ink,6)+point(p,'white',1.4);
const note=([x,y],text,anchor='middle')=>`<text x="${x}" y="${y}" text-anchor="${anchor}">${text}</text>`;
const line=(pts,color,dash='',width=3)=>pts.length<2?'':`<polyline points="${pts.map(p=>p.join(',')).join(' ')}" stroke="${color}" stroke-dasharray="${dash}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round" fill="none"/>`;
const projection=(x,y,k,w=346,h=215)=>([a,b])=>[w/2+(a-x)*k,h/2+(b-y)*k];
const before=(rows,t)=>rows.findLast(r=>r[0]<=t);
const panel=(kind,title)=>`<div class="vc-view vc-${kind}"><span>${title}</span><strong></strong>
  <svg viewBox="0 0 346 215" role="img" aria-label="${title}, November 27 in gray and November 29 in blue"></svg><small></small></div>`;

export function comparison(slot,switcher,choices){
  const box=slot.querySelector('.vc-body');
  box.innerHTML=`<div class="vc-prefs"><label>Test destination<select aria-label="Simulated destination">${destinations.map(([id,label])=>`<option value="${id}">${label}</option>`).join('')}</select></label>
    <label>Compare with<select aria-label="Compare with"><option value="old">Earlier method</option><option value="graph">Map alone</option><option value="local">No floor plan</option></select></label>
    <div><span>Support needed</span>${switcher('Share of position samples required',['Over half','Over 60%','Over ⅔'])}</div></div>
    <div class="vc-panes">${panel('plan','Earlier method')}${panel('local','Map + Nov 27')}</div>
    <div class="vc-key"><span>Nov 27</span><span>Nov 29</span><span>Target</span><span>Proposed route</span></div>`;
  const [select,base]=box.querySelectorAll('select');
  slot.insertAdjacentHTML('beforeend','<div class="relay-grade"></div><div class="relay-audit"></div>');
  const score=slot.querySelector('.relay-grade'), audit=slot.querySelector('.relay-audit');
  const X=t=>100*(t-450.94)/(566.31-450.94);
  const Y=m=>77-1.6*m;
  const points=replay.audit.bins.map(([t,a,b])=>[6*X(t),Y((a+b)/2)]);
  audit.innerHTML='<div class="relay-head"><b>Where did the walks separate?</b><small>After the replay · both cameras</small></div>'+
    '<svg viewBox="0 0 600 86" role="img" aria-label="Distance from the previous path in metres. Nearly zero at the stairs, about 41 metres at the side corridor.">'+
    '<rect x="'+6*X(484.76)+'" width="'+(600-6*X(484.76))+'" y="0" height="77" fill="var(--blue)" opacity=".055"/>'+
    line([[0,Y(3)],[600,Y(3)]],gray,'3 4',1)+line(points,blue,'',2)+
    '<g stroke="var(--ink)"><path d="M0 0V81"/></g></svg>'+
    '<div class="relay-ticks"><span>South entry</span><span>Stairs</span><span>Side corridor</span><span>End</span></div>'+
    '<p>Both phones stayed over 3 m from the first path from <b>484.76 s</b> onward. After 486 s they measured 81.34 m and 83.29 m of walking. The chart uses later matches to check distance. The turn rule never saw them.</p>';
  audit.insertAdjacentHTML('beforeend','<div class="relay-head late"><b>Could we connect to a corridor on the new stretch?</b><small>486–566 s · 370 estimates</small></div>'+
    [['Earlier track',219],['Motion alone',122],['Motion + plan',354],['Motion + plan + depth',357]].map(([name,n])=>'<div class="relay-check"><span>'+name+'</span><i style="--share:'+100*n/370+'%"></i><b>'+n+' / 370</b></div>').join('')+
    '<p>We checked for a straight link of at most 3 m to the nearest path without crossing a wall line. At <b>545.8 s</b> the original 1.88 m link crossed a wall. The 0.21 m link with plan and depth was clear. This tests consistency with the drawing. Actual position error is unknown.</p>');
  const cursor=audit.querySelector('g');
  const sec=t=>t==null?'None':t.toFixed(2)+' s';
  const names={old:'Earlier method',graph:'Map alone',memory:'Map + Nov 27',local:'No floor plan'};
  function report(run){
    if(!run?.memory.turn){
      score.innerHTML='<b>Turn withheld</b><p>'+(run?.reason||'The saved positions do not give a reliable route to this destination. Only the earlier comparison is available.')+'</p>';
      return;
    }
    const percent=t=>Math.max(0,Math.min(100,(t-462)/14*100));
    const rows=['old','graph','memory'].filter(id=>run[id]).map(id=>{
      const a=run[id],z=a.checks[gate];
      const bars=z.intervals.map(([l,r])=>'<i style="left:'+percent(l)+'%;width:'+(percent(r)-percent(l))+'%"></i>').join('');
      return '<div class="relay-row"><b>'+names[id]+'</b><span>'+sec(z.first)+'</span><span class="relay-spans" aria-label="Active intervals '+z.intervals.map(pair=>pair.map(sec).join(' to ')).join(', ')+'">'+bars+'</span><span class="'+(z.deadlineValid?'active':'')+'">'+z.deadlineSupport+'/128 · '+(z.deadlineValid?a.turn:'wait')+'</span><span>'+sec(z.intervals.at(-1)?.[1])+'</span></div>';
    }).join('');
    const a=run.memory.checks[gate],end=a.intervals.at(-1)?.[1];
    score.innerHTML='<div class="relay-head"><b>Was there a cue 3 seconds before the stairs?</b><small>Simulated goal · '+labels[run.memory.turn].toLowerCase()+'</small></div>'+
      '<div class="relay-row relay-labels"><span>Method</span><span>First cue</span><span class="relay-spans">462–476 s</span><span>At 470.50 s</span><span>Last cue ends</span></div>'+rows+
      '<p><b>'+(a.deadlineValid?'Yes at the deadline.':'No cue at the deadline.')+'</b> The cue with the earlier walk ended '+sec(replay.arrival-end)+' before arrival. '+(run.old?(run.old.checks[gate].lead?'The earlier method held through arrival.':'The earlier method also had no cue at arrival.'):'The earlier method had no elevator target.')+'</p>'+
      '<p>Beyond the fork, <b>'+run.unseenAfterSplitM.toFixed(2)+' of '+run.afterSplitM.toFixed(2)+' m</b> on this proposed route lie over 4 m from both estimates of the Nov 27 path. Only the first turn was tested.</p>';
  }
  const panels=['plan','local'].map(k=>box.querySelector('.vc-'+k));
  function draw(i,title,hint,art){
    const view=panels[i];
    view.querySelector('strong').textContent=title;
    view.querySelector('small').textContent=hint;
    view.querySelector('svg').innerHTML=art;
  }
  let gate=0,time=470.5,previous='';
  function render(t,force=false){
    const key=select.value,run=replay.cases[key],route=data.routes[key];
    const current=before(data.plan,t),local=before(data.local,t);
    const joined=t>=data.first, late=t>491;
    const mode=!run?'local':base.value==='old'&&!run.old?'graph':base.value;
    cursor.setAttribute('transform','translate('+6*X(t)+' 0)');
    const cache=[current?.[0],local?.[0],before(run?.memory.rows||[],t)?.[0],before(run?.old?.rows||[],t)?.[0],late,joined,t>=473.53].join('|');
    time=t;
    if(!force&&cache===previous)return;
    previous=cache;
    if(force){
      base.disabled=!run;
      base.options[0].disabled=!!run&&!run.old;
      if(base.value!==mode)base.value=mode;
      report(run);
    }
    const wide=key==='northwest'||key==='west';
    const k=wide ? .448 : late ? .55 : .72;
    const F=wide?projection(686,337,k):late?projection(778,340,k):projection(836,306,k);
    const [x,y]=F([0,0]);
    function plan(i,id){
      const arm=run?.[id],check=arm?.checks[gate],row=before(arm?.rows||[],t);
      let art='<image href="ll2-assets/outdoor/fl1.jpg" x="'+x+'" y="'+y+'" width="'+1700*k+'" height="'+1253*k+'" opacity=".58"/>';
      art+=line(data.planPrior.map(F),gray);
      const old=id==='old',path=old?route.path:run.route;
      if(path?.length)art+=line(path.map(F),ink,'2 5',2.6);
      if(run?.goals.length)run.goals.forEach(p=>art+=target(F(p)));
      else if(route?.pair)route.pair.forEach(p=>art+=target(F(p)));
      const trail=data.plan.filter(r=>r[0]<=t).map(r=>F(r.slice(1)));
      if(current)art+=line(trail,blue)+point(trail.at(-1),blue,Math.max(7,current[3]*5.625*k),.13)+point(trail.at(-1),blue);
      const centres=old?[[764,299]]:id==='graph'?[replay.split]:replay.memory;
      const fork=F(centres[0]);
      art+=note([fork[0],fork[1]-13],'Stairs')+centres.map(p=>point(F(p),ink,3)).join('');
      const active=check?.intervals.some(([a,b])=>a<=t&&t<b);
      let title='Wait',hint='Checking both possible positions on approach.';
      if(!arm?.turn){
        title=key==='free'?'No destination':'No turn';
        hint=run?.reason||(key==='end'?'The endpoint estimates disagree on which way to go.':'No verified connection to the room.');
      }else if(active){
        title=labels[arm.turn];hint=row[2]+' of 128 position samples agree. Both leading positions pass the approach check.';
      }else if(t>=473.53){
        title='Past the fork';hint='The first turn test has ended. Blue follows the recorded walk, even where it leaves the proposed route.';
      }else if(row){
        title=check.first!=null&&t>=check.first?'Cue withdrawn':'Wait';
        hint=row[2]+' of 128 samples agree. '+(row[1]?'Below the selected threshold.':'The two leading positions have not both passed the approach check.');
      }
      draw(i,title,hint,art);
    }
    const modes=mode==='local'?[run?'memory':'old','local']:[mode,'memory'];
    modes.forEach((id,i)=>{
      panels[i].querySelector('span').textContent=names[id];
      panels[i].querySelector('svg').setAttribute('aria-label',names[id]+', Nov 27 in gray, Nov 29 in blue');
      if(id!=='local')plan(i,id);
    });
    if(mode!=='local')return;
    let title,hint,art;
    const prior=data.prior,goal=data.goals[key],q=data.local.filter(r=>r[0]<=t);
    if(!joined){
      const A=projection(-29,25,3.2,196),B=projection(1,-17,6.2,541);
      const steps=q.map(v=>B(v.slice(1)));
      art=note([18,22],'Nov 27','start')+note([218,22],'Nov 29','start')+line([[197,17],[197,198]],'var(--track)','4 4',1.5)
        +line(prior.map(A),gray)+line(steps,blue)+(steps.length?point(steps.at(-1),blue):'')+(goal?target(A(goal)):'');
      draw(1,'No match yet','Different entrances. Each walk still has its own starting point and scale on screen.',art);
      return;
    }
    const G=late?projection(-40,46,2.15):projection(-32,32,3.31);
    const matched=q.filter(v=>v[0]>=data.first&&v[0]<=data.last);
    const extension=q.filter(v=>v[0]>=data.last);
    const joint=G(data.joined.at(-1));
    art=line(prior.map(G),gray, '',4)+line([...data.joined,...matched.slice(0,1).map(r=>r.slice(1))].map(G),blue)
      +line(matched.map(r=>G(r.slice(1))),blue)+line(extension.map(r=>G(r.slice(1))),blue,'4 5')
      +note([joint[0]-9,joint[1]-13],'First match','end')+(goal?target(G(goal)):'')+point(G(local.slice(1)),blue);
    const isOld=local[0]>data.last, action=key==='old90'?local[4]:key==='end'?local[5]:null;
    if(isOld){
      title='Beyond the saved walk';
      hint=`Motion alone puts us about ${Math.round(local[6])} m from the old path. The dashed trace has no fresh match.`;
    }else if(!goal){
      title=local[3]?'Walks aligned':'Checking the match';
      hint=key==='free'?'The two visits meet near the stairs. No destination was set.':'The saved path does not reach this target. We can record the new branch as we go.';
    }else{
      title=action?labels[action]:(local[3]?'Walks aligned':'Wait');
      hint=action?'The walker has passed the fork. The direction is relative to the walker now.':'The two traces first met within 0.61 m. We need a steady direction and a fresh match.';
    }
    draw(1,title,hint,art);
  }
  choices(box.querySelector('.seg'),i=>{gate=i;render(time,true);});
  select.onchange=()=>{if(!base.disabled&&base.value!=='local'||base.disabled)base.value='old';render(time,true);};
  base.onchange=()=>render(time,true);
  return render;
}
