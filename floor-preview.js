import {studio} from './floor-studio.js?v=20261213d';
// FL1 presentation only. Route search and validation run independently of this viewer.
const host = document.getElementById('floor-model');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = (x,a,b) => Math.min(b,Math.max(a,x));
const $ = s => host.querySelector(s);
async function asset(file) {
  const res = await fetch(new URL('./ll2-assets/'+file+'?v=20261213d',import.meta.url));
  if (!res.ok) throw Error(file);
  return res.json();
}

// Bencho Liquid Toggle, Lorenzo Cabra, MIT (licenses/bencho.txt). DOM spring port.
function scanSwitch(button, apply) {
  const rail = button.querySelector('.fm-rail'), knob = rail.firstElementChild;
  let on=true, x=25, aim=x, v=0, hover=false, raf, drag, moved=false;
  function tick() {
    v = (v + (aim-x)*.24)*.69;
    x += v;
    const rest = reduced.matches || Math.abs(aim-x)+Math.abs(v)<.02;
    if (rest) { x=aim; v=0; }
    const stretch=1+Math.min(.4,Math.abs(v)/5)*.36;
    knob.style.transform='translateX('+x+'px) scale('+stretch+','+1/stretch+') scale('+(hover&&!reduced.matches?1.035:1)+')';
    raf = rest ? 0 : requestAnimationFrame(tick);
  }
  function to(next) { aim=next; if (!raf) tick(); }
  function set(value) { on=value;button.setAttribute('aria-checked',String(on));to(on?25:3);apply(on); }
  button.onpointerenter=()=>{hover=true;to(aim)};
  button.onpointerleave=()=>{hover=false;to(aim)};
  button.onpointerdown=e=>{moved=false;if (e.button!==0 || !rail.contains(e.target)) return;
    drag={start:e.clientX,origin:x};button.setPointerCapture(e.pointerId)};
  button.onpointermove=e=>{if(!drag)return;const d=e.clientX-drag.start;
    if(Math.abs(d)>3)moved=true;
    if(moved)to(clamp(drag.origin+d,3,25))};
  button.onpointerup=()=>{if(drag&&moved)set(aim>14);drag=null};
  button.onpointercancel=()=>{drag=null;moved=false;to(on?25:3)};
  button.onclick=e=>{if(!moved||!e.detail)set(!on);moved=false};
}

async function start() {
  const box=$('.fm-map'), svg=$('.fm-lines'), canvas=$('.fm-map canvas');
  const [map,cells,checks,plan]=await Promise.all(['floor-preview.json','floor-cells.json','route-checks.json','floor-studio.json'].map(asset));
  const select=$('.fm-report select'),buttons=host.querySelectorAll('.fm-tools .seg button');
  const overview=$('.fm-overview'),compare=$('.fm-compare'),compass=$('.fm-north span');
  let renderer,scan=true,flat=false,full=false,alt=false,drag,frame,tween;
  const pose={angle:0,rise:0,x:0,y:0,scale:1};
  const angles={N:.91,NE:.12,NW:-.24,W:-.49};
  function fit(){
    const angle=flat?0:full?.21:angles[select.value],rise=flat?Math.PI/2:full?.84:.64;
    const sn=Math.sin(angle),cs=Math.cos(angle),se=Math.sin(rise);
    const route=map.routes[select.value][0], pts=full?plan.outline:[...route,map.markers.S,map.markers[select.value],...map.trace];
    const u=pts.map(([x,y])=>x*cs-y*sn),v=pts.map(([x,y])=>x*sn+y*cs);
    const a=Math.min(...u),b=Math.max(...u),c=Math.min(...v),d=Math.max(...v);
    const cx=(a+b)/2,cy=(c+d)/2;
    const w=box.clientWidth,h=box.clientHeight;
    const scale=full?Math.min((w-38)/(b-a),(h-100)/((d-c)*se+14)):
      Math.min(w*(w<520?.65:.63)/Math.max(80,b-a),h*.57/Math.max(75,(d-c)*se),3.3);
    const offset=(full?5:8)/scale;
    return {angle,rise,x:cx*cs+(cy-offset)*sn,y:-cx*sn+(cy-offset)*cs,scale};
  }
  function paint(){
    frame=0;
    const w=box.clientWidth,h=box.clientHeight;
    if(!w||!h)return;
    const {angle,rise,x:cx,y:cz,scale:s}=pose;
    const sn=Math.sin(angle),cs=Math.cos(angle),se=Math.sin(rise),ce=Math.cos(rise);
    const project=([x,y],z=0)=>[+(w/2+s*((x-cx)*cs-(y-cz)*sn)).toFixed(1),
      +(h/2+s*(((x-cx)*sn+(y-cz)*cs)*se-z*ce)).toFixed(1)];
    const path=(pts,z=0)=>'M'+pts.map(p=>project(p,z)).join('L');
    let html='';
    const line=(d,color,width,extra='')=>{html+='<path d="'+d+'" fill="none" stroke="'+color+'" stroke-width="'+width+'" stroke-linecap="round" stroke-linejoin="round" '+extra+'/>'};
    const dot=(p,r,color,stroke=1.8)=>{const [x,y]=project(p);html+='<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+color+'" stroke="white" stroke-width="'+stroke+'"/>'};
    if(renderer)renderer(w,h,s,sn,cs,se,ce,cx,cz);
    else {
      // Same vector model on devices without hardware acceleration.
      html+='<path d="'+path(plan.outline)+'Z" fill="white" stroke="#d4d8df"/>';
      html+='<path d="'+plan.zones.map(r=>path(r)+'Z').join('')+'" fill="#f1f3f6"/>';
      const lines=[...plan.walls.map(a=>[...a,16.875]),...plan.details.map(a=>[...a,8])];
      lines.sort(([a,b,c,d],[x,y,u,v])=>(a+c-x-u)*sn+(b+d-y-v)*cs);
      for(const [x,y,X,Y,height] of lines){
        const q=[[x,y],[X,Y]],p=q.map(point=>project(point,height));
        html+='<path d="'+path(q)+'L'+p[1]+'L'+p[0]+'Z" fill="#d7dce2" stroke="#c4cad4" stroke-width=".6"/>';
        line('M'+p.join('L'),'#a8afba',Math.max(.9,s));
      }
    }
    compass.style.transform='rotate('+Math.atan2(sn,cs*se)+'rad)';
    const id=select.value,route=map.routes[id][0],raster=checks[id].path;
    const small=w<500,thin=full||small;
    if(flat){
      line(map.links.map(l=>path(l)).join(''),'white',4.1);
      line(map.links.map(l=>path(l)).join(''),'#7b8798',1.7);
      map.nodes.forEach(p=>dot(p,3.4,'#7b8798',1.3));
    }
    if(scan){
      const radius=clamp(s*.83,.8,3.1);
      html+='<g fill="var(--green)" opacity=".6">'+cells.map(p=>{const [x,y]=project(p);return '<circle cx="'+x+'" cy="'+y+'" r="'+radius+'"/>'}).join('')+'</g>';
    }
    const road=path(route),width=thin?3.5:5.5;
    line(road,'var(--blue)',width+10,'opacity=".11"');
    line(road,'white',width+3.5);
    line(road,'var(--blue)',width);
    if(alt) {
      line(path(raster),'white',4.5);
      line(path(raster),'var(--amber)',2.8,'stroke-dasharray="4 5"');
    }
    if(scan){
      line(path(map.trace),'white',thin?3.5:5.5);
      line(path(map.trace),'var(--ink)',thin?1.9:2.9);
      dot(map.trace.at(-1),thin?3:4.5,'var(--ink)');
    }
    for(const key of ['S',id]){
      const start=key==='S',p=map.markers[key],end=route.at(start?0:-1),[x,y]=project(p);
      line(path([end,p]),'var(--gray-est)',1.8,'stroke-dasharray="1 4"');
      dot(end,thin?3.4:4.6,'var(--blue)');
      const color=start?'var(--ink)':'var(--blue)';
      dot(p,thin?4:6,color,2.2);
      const label=full&&small?key:start?'South':select.selectedOptions[0].textContent;
      const span=label.length*7.4+20, size=thin?24:28;
      const dy=start?1:-1;
      const xTag=clamp(x,8+span/2,w-8-span/2);
      const tagMargin=size/2+6;
      const topRight=xTag+span/2>w-148, bottomRight=xTag+span/2>w-136;
      const yTag=clamp(y+dy*(thin?26:36),(topRight||xTag-span/2<62?51:0)+tagMargin,h-tagMargin-(bottomRight?54:0));
      if(x<0||x>w||y<0||y>h)continue;
      line('M'+x+','+y+'L'+xTag+','+yTag,color,1.35);
      html+='<g class="fm-tag" transform="translate('+xTag+' '+yTag+')"><rect x="'+(-span/2)+'" y="'+(-size/2)+'" width="'+span+'" height="'+size+'" rx="'+size/2+'" fill="'+color+'"/><text y="4.5" text-anchor="middle">'+label+'</text></g>';
    }
    svg.setAttribute('viewBox','0 0 '+w+' '+h);
    svg.innerHTML=html;
  }
  function draw(){if(!frame)frame=requestAnimationFrame(paint)}
  function reset(){
    cancelAnimationFrame(tween);
    const t0=performance.now(),to=fit(),from={...pose};
    from.angle=to.angle+Math.atan2(Math.sin(from.angle-to.angle),Math.cos(from.angle-to.angle));
    overview.setAttribute('aria-pressed',String(full));
    overview.querySelector('span').textContent=full?'Focus route':'Whole floor';
    function move(now){
      const u=reduced.matches?1:clamp((now-t0)/570,0,1);
      const p=u*u*(3-2*u);
      for(const key of Object.keys(to))pose[key]=from[key]*(1-p)+to[key]*p;
      draw();if(u<1)tween=requestAnimationFrame(move);
    }
    move(t0);
  }
  function motion(kind){
    cancelAnimationFrame(tween);
    if(kind==='reset'){full=false;return reset()}
    pose.scale=clamp(pose.scale*(kind==='in'?1.24:1/1.24),.22,6);
    draw();
  }
  overview.onclick=()=>{full=!full;reset()};
  compare.onclick=()=>{alt=!alt;compare.setAttribute('aria-pressed',String(alt));draw()};

  function report(){
    const k=select.value, label=select.selectedOptions[0].textContent, item=checks[k];
    const fmt=n=>n.toFixed(2)+' m';
    $('.fm-distance').innerHTML=fmt(item.graph.m)+'<small>along the network</small>';
    $('.fm-caution').textContent='The route stops '+fmt(item.gap)+' short of the '+label.toLowerCase()+' marker. Door access is unverified.';
    $('.fm-near i').style.width=(100*item.near/item.graph.m)+'%';
    $('.fm-near b').textContent=fmt(item.near)+' near the scan';
    $('.fm-near em').textContent=fmt(item.graph.m-item.near)+' plan only';
    $('.fm-compare span').textContent='Shortest path · '+fmt(item.raster.m);
    $('.fm-what').textContent=k==='W'?'No turn recommended. The network route changes from 57.22 to 102.69 m across five settings.':
      k==='N'?'The network and shortest paths pass the same side of the stairs in all five tests.':
      'At a 5 m radius, only one path passes near the stairs. At '+(k==='NE'?7:6)+' m they agree in all five tests. This is too sensitive to decide a turn.';
    $('.fm-node').textContent='South to '+label.toLowerCase()+' uses '+item.nodes+' of 45 network points. The south marker is 1.00 m from the route. Neither door crossing is confirmed.';
    $('.fm-clear').textContent='At the narrowest point, the network path stays '+fmt(item.graph.min_clearance_m)+' from the edge of the shaded floor. The shortest path leaves '+fmt(item.raster.min_clearance_m)+'.';
    $('.fm-access').textContent='The route follows '+(item.nodes-1)+' of 49 links. The scan covers ground near '+fmt(item.near)+' of this route. Hours, step-free access and floor changes are unknown.';
    svg.setAttribute('aria-label','FL1 '+(flat?'corridor network':'building model')+', south to '+label.toLowerCase()+'. '+(scan?'First 20 seconds shown. ':'')+$('.fm-caution').textContent);
    draw();
  }
  buttons.forEach((b,i)=>b.onclick=()=>{
    flat=i===1;full=flat;
    buttons.forEach(x=>x.setAttribute('aria-pressed',String(x===b)));
    reset();report();
  });
  scanSwitch($('.fm-toggle'),v=>{
    scan=v;host.querySelectorAll('[data-scan]').forEach(n=>n.hidden=!v);report();
  });
  select.onchange=()=>{report();reset()};
  box.querySelectorAll('[data-motion]').forEach(b=>b.onclick=()=>motion(b.dataset.motion));
  box.onpointerdown=e=>{
    if(e.button!==0||e.target.closest('button'))return;
    cancelAnimationFrame(tween);
    drag={x:e.clientX,y:e.clientY,a:pose.angle,b:pose.rise};box.setPointerCapture(e.pointerId)
  };
  box.onpointermove=e=>{
    if(!drag)return;
    pose.angle=drag.a+(e.clientX-drag.x)*.007;pose.rise=clamp(drag.b+(e.clientY-drag.y)*.006,.27,Math.PI/2);draw()
  };
  box.onlostpointercapture=box.onpointercancel=box.onpointerup=()=>{drag=null};
  box.onkeydown=e=>{
    if(e.target!==box)return;
    const keys={'+':'in','=':'in','-':'out',Home:'reset'};
    if(keys[e.key])motion(keys[e.key]);
    else if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){
      cancelAnimationFrame(tween);
      pose.angle+=e.key==='ArrowLeft'?-.1:e.key==='ArrowRight'?.1:0;
      pose.rise=clamp(pose.rise+(e.key==='ArrowUp'?.1:e.key==='ArrowDown'?-.1:0),.27,Math.PI/2);draw();
    }else return;
    e.preventDefault();
  };
  report();$('.fm-wait').hidden=true;
  Object.assign(pose,fit());
  new ResizeObserver(()=>{cancelAnimationFrame(tween);Object.assign(pose,fit());draw()}).observe(box);
  function fallback(){canvas.hidden=true;renderer=null;box.dataset.render='svg';draw()}
  try{renderer=await studio(canvas,plan,fallback);box.dataset.render='mesh';draw()}catch{fallback()}
}
if(host)new IntersectionObserver(([e],io)=>{
  if(!e.isIntersecting)return;
  io.disconnect();
  start().catch(()=>{$('.fm-wait').textContent='Map unavailable. Refresh to retry.'});
},{rootMargin:'700px'}).observe(host);
