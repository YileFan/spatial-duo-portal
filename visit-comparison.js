// Both views follow the same recording clock. The plan-free view cannot use the
// transform from the first confirmed revisit until the matcher actually returns it.
import data from './visit-data.js?v=20261213b';
const blue='var(--blue)', gray='var(--gray-est)', ink='var(--ink)';
const labels={right:'Turn right',left:'Turn left',back:'Turn back',straight:'Continue ahead'};
const destinations=[
  ['old90','East hall on Nov 27'],['north','North branch'],['northwest','Northwest branch'],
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
    <div><span>Support on the plan</span>${switcher('Share of position samples required',['Over half','Over 60%','Over ⅔'])}</div></div>
    <div class="vc-panes">${panel('plan','With a floor plan')}${panel('local','Without a plan')}</div>
    <div class="vc-key"><span>Nov 27</span><span>Nov 29</span><span>Target</span><span>Proposed route</span></div>`;
  const select=box.querySelector('select');
  const panels=['plan','local'].map(k=>box.querySelector('.vc-'+k));
  function draw(i,title,hint,art){
    const view=panels[i];
    view.querySelector('strong').textContent=title;
    view.querySelector('small').textContent=hint;
    view.querySelector('svg').innerHTML=art;
  }
  let gate=0,time=470.5,previous='';
  function render(t,force=false){
    const key=select.value,route=data.routes[key];
    const current=before(data.plan,t), local=before(data.local,t);
    const support=before(data.support,t);
    const enabled=route.windows[gate].some(([start,end])=>t>=start&&t<end);
    const joined=t>=data.first;
    const phase=t<464.64005?0:t<473.526433?1:2;
    const cache=[current?.[0],local?.[0],support?.[0],enabled,phase].join('|');
    time=t;
    if(!force&&cache===previous)return;
    previous=cache;
    const late=t>491;
    const wide=key==='northwest'||key==='west';
    const k=wide ? .448 : late ? .55 : .72;
    const F=wide?projection(716,337,k):late?projection(778,340,k):projection(836,306,k);
    const [x,y]=F([0,0]);
    let art=`<image href="ll2-assets/outdoor/fl1.jpg" x="${x}" y="${y}" width="${1700*k}" height="${1253*k}" opacity=".54"/>`;
    art+=line(data.planPrior.map(F),gray);
    if(phase<2&&route.path?.length)art+=line(route.path.map(F),ink,'2 5',2.8);
    if(route.pair)route.pair.forEach(p=>art+=target(F(p)));
    if(route.goal)art+=target(F(route.path?.at(-1)||route.goal));
    if(route.alt)art+=target(F(route.alt));
    const trail=data.plan.filter(r=>r[0]<=t).map(r=>F(r.slice(1)));
    if(current)art+=line(trail,blue)+point(trail.at(-1),blue,Math.max(7,current[3]*5.625*k),.13)+point(trail.at(-1),blue);
    const fork=F([764,299]);
    art+=note([fork[0],fork[1]-14],'Stairs')+point(fork,'white',2.3);
    let title='Approaching',hint='Waiting for both possible positions to agree on a junction.';
    if(key==='free'){title='No destination';hint='The recording has no goal. It can flag a junction, but cannot choose an exit.';}
    else if(key==='west'){title='Check the route';hint='The west target falls about 1 m outside the shaded paths. Access is uncertain.';}
    else if(key==='offGraph'){title='No mapped entry';hint='There is no verified connection from the corridor to this room.';}
    else if(phase===2){title='Past the fork';hint='The first junction test has ended. Blue follows the recorded motion for the rest of the walk.';}
    else if(phase===1&&key==='end'){title='Wait';hint='Two estimates of the old endpoint disagree. One calls for a left, the other a reversal.';}
    else if(phase===1){
      title=enabled?labels[route.turn]:'Wait';
      hint=`${support?.[1]||0} of 128 position samples support a ${route.turn} turn. ${enabled?'Both route checks agree.':'Below the chosen threshold.'}`;
    }
    draw(0,title,hint,art);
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
  select.onchange=()=>render(time,true);
  return render;
}
