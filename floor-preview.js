import {studio} from './floor-studio.js?v=20261214j';
// Linked drawings, with only the FL1 network available to the planner. Route search and validation run independently of this viewer.
const host = document.getElementById('floor-model');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = (x,a,b) => Math.min(b,Math.max(a,x));
const $ = s => host.querySelector(s);
async function asset(file) {
  const res = await fetch(new URL('./ll2-assets/'+file+'?v=20261214j',import.meta.url));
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
  const [map,cells,checks,plan,approaches,transfer,links,placed]=await Promise.all(['floor-preview.json','floor-cells.json','route-checks.json','floor-studio.json','approach.json','transfer.json','linked-levels.json','ll2-placements.json'].map(asset));
  const select=$('.fm-report select'),buttons=host.querySelectorAll('.fm-mode button');
  const from=$('.fm-from select');
  const doorNames={S:'South',N:'North',W:'West',NW:'Northwest',NE:'Northeast'};
  const lower=links.lower,stage=$('.fm-stage');
  const levels=[...host.querySelectorAll('.fm-level button')];
  const linked=()=>select.value==='MDE';
  const target=()=>linked()?'Lift':select.value;
  let origin=from.value,level='both',visits=false;
  // Align both plan drawings about the western shafts, independently of the east bank.
  const toUpper=([x,z])=>[491+(x-324)*136/153.5,240+(z-127)*136/153.5];
  const records=['nov11-60_02','nov11-60_03'].map(k=>placed[k].ref.map(toUpper));
  const sign=toUpper([705,352]);
  const visitButton=$('.fm-visits');
  // Measured points drawn into the map. FL1 has the first 20 s of Nov 29, placed ahead of time by tools/build-floor-cloud.py.
  // An LL2 walk is placed here, from the path the offline fit gave its captures.
  const dots=$('.fm-points'),ink2d=dots.getContext('2d'),cloudButton=$('.fm-cloud'),note=host.querySelector('.fm-scan-note');
  const ready={},asked={};
  let cloud=true,walk=null,image,pixels;
  const closer=$('.fm-closer');
  const pack=(v,j)=>0xff000000|v.getUint8(j+8)<<16|v.getUint8(j+7)<<8|v.getUint8(j+6);
  const bytes=async file=>{
    const res=await fetch(new URL('./ll2-assets/'+file+'?v=20261214j',import.meta.url));
    if(!res.ok)throw Error(file);
    return new DataView(await res.arrayBuffer());
  };
  async function points(key){
    if(key==='S'){
      const v=await bytes('floor-cloud.bin'),n=v.byteLength/9,x=new Float32Array(n),y=new Float32Array(n),z=new Float32Array(n),c=new Uint32Array(n);
      for(let i=0,j=0;i<n;i++,j+=9){x[i]=v.getInt16(j,true)/16;y[i]=v.getInt16(j+2,true)/16;z[i]=v.getInt16(j+4,true)/16;c[i]=pack(v,j)}
      return {x,y,z,c};
    }
    const meta=(await asset('timed/'+key+'.json')).devices[0],v=await bytes('timed/'+meta.file),step=meta.stepM;
    // one turn, one scale and one shift carry the capture positions onto the reference path
    const a=meta.frames.map(f=>[f.pose[0],f.pose[2]]),b=placed[key].ref,mean=q=>[0,1].map(i=>q.reduce((t,r)=>t+r[i],0)/q.length);
    const [ax,ay]=mean(a),[bx,by]=mean(b);
    let dot=0,cross=0,size=0;
    a.forEach(([u,w],i)=>{const p=u-ax,q=w-ay,r=b[i][0]-bx,t=b[i][1]-by;dot+=p*r+q*t;cross+=p*t-q*r;size+=p*p+q*q});
    const co=dot/size,si=cross/size,perM=Math.hypot(co,si)*136/153.5;
    const stride=Math.ceil(meta.count/26000),heights=[];
    for(let j=0;j<v.byteLength;j+=9*stride*8)heights.push(v.getInt16(j+2,true)*step);
    const floor=heights.sort((p,q)=>p-q)[Math.floor(heights.length*.03)];
    const keep=[];
    for(let j=0;j<v.byteLength;j+=9*stride){const up=v.getInt16(j+2,true)*step-floor;if(up<2.2)keep.push([up,j])}
    keep.sort((p,q)=>p[0]-q[0]); // low points first, so higher ones are drawn over them
    const n=keep.length,x=new Float32Array(n),y=new Float32Array(n),z=new Float32Array(n),c=new Uint32Array(n);
    keep.forEach(([up,j],i)=>{
      const u=v.getInt16(j,true)*step-ax,w=v.getInt16(j+4,true)*step-ay;
      [x[i],y[i]]=toUpper([bx+co*u-si*w,by+si*u+co*w]);z[i]=up*perM;c[i]=pack(v,j);
    });
    return {x,y,z,c};
  }
  const shown=()=>!cloud?null:level==='lower'?(placed[walk]?walk:null):scan?'S':null;
  function want(){
    const key=shown();
    if(key&&!asked[key]){asked[key]=true;points(key).then(set=>{ready[key]=set;draw()}).catch(()=>{asked[key]=false})}
  }
  function say(){
    if(!note)return;
    const text=!linked()?'':level==='lower'?(walk&&!placed[walk]?'This walk has no position on the LL2 plan yet, so the map shows no points for it.':''):
      origin==='NE'?'The November 27 walk came in through this entrance. Its scan is not placed on the plan yet, so the map shows points only inside the south door.':
      origin==='S'?'':'No walk has been recorded through the '+doorNames[origin].toLowerCase()+' entrance yet. The scan below stays on the last walk you picked.';
    note.textContent=text;note.hidden=!text;
  }
  const tell=()=>document.dispatchEvent(new CustomEvent('floor:view',{detail:{level,origin,linked:linked()}}));
  const badges=levels.slice(1).map(b=>{
    const btn=document.createElement('button');
    btn.type='button';btn.dataset.jump=b.dataset.level;btn.className='fm-levelmark';
    btn.textContent=b.textContent+' ↗';btn.setAttribute('aria-label','Focus on '+b.textContent);
    btn.onclick=()=>b.click();box.append(btn);return btn;
  });
  function configure(){
    const lift=target()==='Lift';
    origin=lift?from.value:'S';
    from.disabled=!lift;
    if(!lift)from.value='S';
    const a=approaches[origin];
    map.routes.Lift=[a.route];
    map.markers.Lift=transfer.fl1.doors[1];
    checks.Lift={path:a.raster,graph:{m:a.m},raster:{m:a.shortM},near:a.near};
    stage.toggleAttribute('data-linked',linked());
    $('.fm-level').hidden=!linked();
    $('.fm-evidence').hidden=!linked();
    $('.fm-unverified').hidden=!linked();
    box.dataset.mode=level;
    levels.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.level===level)));
    badges.forEach(b=>b.hidden=level!=='both');
    $('.fm-toggle').hidden=level==='lower';
    $('.fm-compare').hidden=level==='lower';
    $('.fm-proposed').hidden=level==='lower';
    $('.fm-links').hidden=level!=='lower';
    visitButton.hidden=level!=='lower';
    host.querySelectorAll('[data-scan]').forEach(n=>n.hidden=!scan||level==='lower');
    cloudButton.hidden=level!=='lower'&&!scan;
    closer.hidden=!shown();
    want();say();
  }
  const overview=$('.fm-overview'),compare=$('.fm-compare'),compass=$('.fm-north span');
  let renderer,scan=true,flat=false,full=false,alt=false,drag,frame,tween;
  const pose={angle:0,rise:0,x:0,y:0,scale:1,gap:0};
  const angles={Lift:.23,N:.91,NE:.12,NW:-.24,W:-.49};
  function fit(){
    if(linked()){
      const both=level==='both',down=level==='lower',wide=['NW','W','S'].includes(origin);
      const w=box.clientWidth,h=box.clientHeight;
      const angle=flat ? 0 : both ? (wide ? .07 : -.22) : down ? -.2 : .18;
      const rise=both?(flat?.77:.47):flat?Math.PI/2:full?.82:.72;
      const sn=Math.sin(angle),cs=Math.cos(angle),se=Math.sin(rise),ce=Math.cos(rise);
      const street=links.street[origin];
      const upperPts=full?[...plan.outline,...street]:[...street,...map.routes.Lift[0],map.markers[origin],...transfer.fl1.shafts,...(both||scan?map.trace:[])];
      const bottomPts=full?lower.outline:[...lower.path,...lower.room,...lower.shafts,...lower.court.slice(0,3),sign,...(down&&visits?records.flat():[]),...(down&&cloud&&placed[walk]?placed[walk].ref.map(toUpper):[])];
      const screen=(arr)=>arr.map(([x,z])=>[x*cs-z*sn,(x*sn+z*cs)*se]);
      const up=screen(upperPts),lo=screen(bottomPts);
      const min=(p,i)=>Math.min(...p.map(q=>q[i])), max=(p,i)=>Math.max(...p.map(q=>q[i]));
      // Vertical spacing is entirely illustrative. Keep a legible gap in screen space.
      const apart=both?Math.max(w<500&&wide?413:150,max(up,1)-min(lo,1)+(full?38:88)):0;
      const pts=[...(down?[]:up.map(([u,v])=>[u,v-apart/2])),...(level==='upper'?[]:lo.map(([u,v])=>[u,v+apart/2]))];
      const u=(min(pts,0)+max(pts,0))/2,v=(min(pts,1)+max(pts,1))/2/se;
      const scale=Math.min(4.1,(w*(full?.94:both?.76:.69))/Math.max(max(pts,0)-min(pts,0),108),
        (h-(w<500?132:full?96:150))/Math.max(max(pts,1)-min(pts,1),105));
      return {angle,rise,x:u*cs+v*sn,y:-u*sn+v*cs,scale:Math.max(.14,scale),gap:both?apart/ce:0};
    }
    const angle=flat?0:full?.21:angles[select.value],rise=flat?Math.PI/2:full?.84:.64;
    const sn=Math.sin(angle),cs=Math.cos(angle),se=Math.sin(rise);
    const route=map.routes[select.value][0], pts=full?plan.outline:[...route,map.markers[origin],map.markers[select.value],...map.trace];
    const u=pts.map(([x,y])=>x*cs-y*sn),v=pts.map(([x,y])=>x*sn+y*cs);
    const a=Math.min(...u),b=Math.max(...u),c=Math.min(...v),d=Math.max(...v);
    const cx=(a+b)/2,cy=(c+d)/2;
    const w=box.clientWidth,h=box.clientHeight;
    const scale=full?Math.min((w-38)/(b-a),(h-100)/((d-c)*se+14)):
      Math.min(w*(w<520?.65:.63)/Math.max(80,b-a),h*.57/Math.max(75,(d-c)*se),3.3);
    const offset=(full?5:8)/scale;
    return {angle,rise,x:cx*cs+(cy-offset)*sn,y:-cx*sn+(cy-offset)*cs,scale,gap:0};
  }
  function paint(){
    frame=0;
    const w=box.clientWidth,h=box.clientHeight;
    if(!w||!h)return;
    const {angle,rise,x:cx,y:cz,scale:s}=pose;
    const sn=Math.sin(angle),cs=Math.cos(angle),se=Math.sin(rise),ce=Math.cos(rise);
    const gap=level==='both'?pose.gap:0;
    let baseHeight=gap/2;
    const project=([x,y],z=0)=>[+(w/2+s*((x-cx)*cs-(y-cz)*sn)).toFixed(1),
      +(h/2+s*(((x-cx)*sn+(y-cz)*cs)*se-(z+baseHeight)*ce)).toFixed(1)];
    const path=(pts,z=0)=>'M'+pts.map(p=>project(p,z)).join('L');
    let html='';
    const line=(d,color,width,extra='')=>{html+='<path d="'+d+'" fill="none" stroke="'+color+'" stroke-width="'+width+'" stroke-linecap="round" stroke-linejoin="round" '+extra+'/>'};
    const dot=(p,r,color,stroke=1.8)=>{const [x,y]=project(p);html+='<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+color+'" stroke="white" stroke-width="'+stroke+'"/>'};
    function paper(model,z){
      baseHeight=z;
      html+='<path d="'+path(model.outline)+'Z" fill="white" stroke="#d4d8df"/>';
      html+='<path d="'+model.zones.map(r=>path(r)+'Z').join('')+'" fill="#f1f3f6"/>';
      for(const [area,tone] of [[model.room,'#c7dcff'],[model.court,'#dfebe5']]){
        if(area)html+='<path d="'+path(area)+'Z" fill="'+tone+'"/>';
      }
      const lines=[...model.walls.map(a=>[...a,16.875]),...model.details.map(a=>[...a,8])];
      lines.sort(([a,b,c,d],[x,y,u,v])=>(a+c-x-u)*sn+(b+d-y-v)*cs);
      for(const [x,y,X,Y,height] of lines){
        const q=[[x,y],[X,Y]],p=q.map(point=>project(point,height));
        html+='<path d="'+path(q)+'L'+p[1]+'L'+p[0]+'Z" fill="#d7dce2" stroke="#c4cad4" stroke-width=".6"/>';
        line('M'+p.join('L'),'#a8afba',Math.max(.9,s));
      }
    }
    if(renderer)renderer(w,h,s,sn,cs,se,ce,cx,cz,level,gap);
    else {
      if(level!=='upper')paper(lower,-gap/2);
      if(level!=='lower')paper(plan,gap/2);
    }
    const set=ready[shown()],ratio=Math.min(2,devicePixelRatio||1),W=Math.round(w*ratio),H=Math.round(h*ratio);
    if(dots.width!==W||dots.height!==H){dots.width=W;dots.height=H;image=ink2d.createImageData(W,H);pixels=new Uint32Array(image.data.buffer)}
    else pixels.fill(0);
    if(set){
      const lift=level==='lower'?-gap/2:gap/2,size=s*ratio>3?3:2,{x,y,z,c}=set;
      for(let i=0;i<c.length;i++){
        const dx=x[i]-cx,dy=y[i]-cz;
        const u=Math.round((w/2+s*(dx*cs-dy*sn))*ratio),v=Math.round((h/2+s*((dx*sn+dy*cs)*se-(z[i]+lift)*ce))*ratio);
        if(u<0||v<0||u>W-size||v>H-size)continue;
        for(let q=0;q<size;q++)for(let r=0;r<size;r++)pixels[(v+q)*W+u+r]=c[i];
      }
    }
    ink2d.putImageData(image,0,0);
    baseHeight=gap/2;
    compass.style.transform='rotate('+Math.atan2(sn,cs*se)+'rad)';
    const id=target(),route=map.routes[id][0],raster=checks[id].path;
    const small=w<500,thin=full||small||level==='both';
    const amber='var(--amber)',ink='var(--ink)',blue='var(--blue)';
    const dashed=d=>{
      line(d,'white',5.8,'opacity=".95"');line(d,amber,3.1,'stroke-dasharray="3 6"');
    };
    const labels=[];
    function tag(p,name,dx,dy,fill=ink){
      const [x,y]=project(p);
      if(x<0||x>w||y<0||y>h)return;
      const width=name.length*(small?6.2:7.2)+18,ht=small?22:26;
      const left=width/2+6;
      const ix=clamp(x+dx,left,w-left),iy=clamp(y+dy,ht/2+5,h-ht/2-6);
      const taken=(a,b)=>labels.some(l=>Math.abs(l[0]-a)<(l[2]+width)/2+4&&Math.abs(l[1]-b)<ht+3)
          ||(b<62&&(a+width/2>w-144||a-width/2<64))||(b>h-60&&a+width/2>w-134);
      let tx=ix,ty=iy;
      for(const [a,b] of [[ix,iy],[ix,y-dy],[x-width*.65,y+dy],[x+width*.65,y+dy],[ix,iy+ht+4],[ix,iy-ht-4],[x-width*.7,y],[x+width*.7,y]]){
        tx=clamp(a,left,w-left);ty=clamp(b,ht/2+6,h-ht/2-6);
        if(!taken(tx,ty))break;
      }
      labels.push([tx,ty,width]);
      line('M'+x+','+y+'L'+tx+','+ty,fill,1.2);
      html+='<g class="fm-tag" transform="translate('+tx+' '+ty+')"><rect x="'+(-width/2)+'" y="'+(-ht/2)+'" width="'+width+'" height="'+ht+'" rx="'+ht/2+'" fill="'+fill+'"/><text y="4" text-anchor="middle">'+name+'</text></g>';
    }
    if(level!=='lower'){
      if(linked()){
        const approach=links.street[origin];
        line(path(links.sidewalk),'#d4dbe4',9);
        line(path(links.sidewalk),'white',6);
        dashed(path([...approach,map.markers[origin],route[0]]));
        dot(approach[0],4.3,amber);
        dashed(path([route.at(-1),transfer.fl1.doors[1]]));
      }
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
      // Doorways stay attached to the floor through orbit and zoom.
      for(const [k,caption] of Object.entries(doorNames)){
        const [x,y]=project(map.markers[k]), size=thin?5:7;
        if(x<5||x>w-5||y<5||y>h-5)continue;
        html+='<g transform="translate('+x+' '+y+') scale('+size/7+')"><title>'+caption+' entrance marker</title><rect x="-8" y="-9" width="16" height="18" rx="3" stroke="white" stroke-width="1.8" fill="var(--ink)"/><path d="M-4 6V-5h8V6M.7 1H2" fill="none" stroke="white" stroke-width="1.6"/></g>';
      }
      for(const p of transfer.fl1.shafts){
        const [x,y]=project(p);
        if(thin||s<1.15){dot(p,2.65,'var(--amber)',1);continue}
        html+='<g transform="translate('+x+' '+y+')"><title>Elevator symbol</title><rect x="-6.5" y="-6.5" width="13" height="13" rx="3" stroke="white" fill="var(--amber)"/><path d="M-2 3v-6m-2 2 2-2 2 2M2-3v6m-2-2 2 2 2-2" fill="none" stroke="white" stroke-width="1.1"/></g>';
      }
      if(!linked())for(const key of [origin,id]){
        const start=key===origin,p=map.markers[key],end=route.at(start?0:-1),[x,y]=project(p);
        line(path([end,p]),'var(--gray-est)',1.8,'stroke-dasharray="1 4"');
        dot(end,thin?3.4:4.6,'var(--blue)');
        const color=start?'var(--ink)':'var(--blue)';
        if(key==='Lift')dot(p,thin?3:4,color,1.4);
        const label=key==='Lift'?'Elevators':full&&small?key:doorNames[key];
        const span=label.length*7.4+20, size=thin?24:28;
        const dy=key==='Lift'?1:(key==='S'||key==='W'?1:-1);
        const xTag=clamp(x,8+span/2,w-8-span/2);
        const tagMargin=size/2+6;
        const topRight=xTag+span/2>w-148, bottomRight=xTag+span/2>w-136;
        const yTag=clamp(y+dy*(thin?26:36),(topRight||xTag-span/2<62?51:0)+tagMargin,h-tagMargin-(bottomRight?54:0));
        if(x<0||x>w||y<0||y>h)continue;
        line('M'+x+','+(y+dy*8)+'L'+xTag+','+yTag,color,1.35);
        html+='<g class="fm-tag" transform="translate('+xTag+' '+yTag+')"><rect x="'+(-span/2)+'" y="'+(-size/2)+'" width="'+span+'" height="'+size+'" rx="'+size/2+'" fill="'+color+'"/><text y="4.5" text-anchor="middle">'+label+'</text></g>';
      }
    } // FL1
    if(linked()){
      const both=level==='both';
      if(both){
        const a=project(transfer.fl1.doors[1]),b=project(lower.doors[1],-gap);
        line('M'+a+'L'+b,amber,small?9:14,'opacity=".15"');
        dashed('M'+a+'L'+b);
        const mid=[(a[0]+b[0])/2,(a[1]+b[1])/2];
        line('M'+(mid[0]-5)+' '+(mid[1]-3)+'l5 5 5-5',amber,2.7);
      }
      if(level!=='lower'){
        const street=links.street[origin][0];
        dot(route.at(-1),4,blue);
        tag(street,'Western Ave',small?-88:-45,small?-12:-30);
        tag(map.markers[origin],doorNames[origin],small?41:66,24,blue);
        tag(transfer.fl1.doors[1],small?'Elevators':'East elevators',-72,24);
        dot(transfer.fl1.doors[1],4,amber);
      }
      if(level!=='upper'){
        baseHeight=-gap/2;
        if(level==='lower'&&cloud&&placed[walk]&&!visits){
          const track=placed[walk].ref.map(toUpper);
          line(path(track),'white',5);
          line(path(track),'var(--green)',3,'stroke-dasharray="1 4"');
          dot(track[0],4,'var(--green)');
        }
        if(level==='lower'&&visits){
          for(const track of records){
            line(path(track),'white',5);
            line(path(track),'var(--green)',3,'stroke-dasharray="1 4"');
            dot(track[0],4,'var(--green)');
          }
        }
        const room=path(lower.room)+'Z';
        html+='<path d="'+room+'" fill="var(--blue)" opacity=".12"/>';
        line(room,blue,1.45);
        dashed(path(lower.path));
        for(const [i,p] of lower.shafts.entries()){
          dot(p,thin?3:4.5,ink,1);
          if(!thin||flat)line(path([p,lower.doors[i]]),amber,2.8);
        }
        if(flat)lower.path.forEach(p=>dot(p,3.8,amber));
        const end=lower.path.at(-1);
        dot(end,5,blue);dot(lower.path[0],4.3,amber);
        tag(end,small?'LL2.220':'MDE Studio · LL2.220',small?46:94,32,blue);
        if(!both)tag(lower.path[0],'Elevators',-52,-32);
        if(!both&&!full){
          tag(lower.path[4],'Kitchenette',62,-31);
          if(!small||!visits)tag(lower.court[0],'Courtyard',visits?62:-15,36);
          tag(sign,small?'MDE sign':'Sign to LL2.220',visits?-35:0,visits?48:33,'var(--green)');
          dot(sign,4.6,'var(--green)');
          if(visits&&!small){
            tag(records[0][3],'Atrium stair',-40,-32,'var(--green)');
            tag(records[1].at(-2),'Courtyard corridor',-38,-15,'var(--green)');
          }
        }
      }
    }
    svg.setAttribute('viewBox','0 0 '+w+' '+h);
    svg.innerHTML=html;
  }
  function draw(){if(!frame)frame=requestAnimationFrame(paint)}
  function reset(to=fit()){
    cancelAnimationFrame(tween);
    const t0=performance.now(),from={...pose};
    from.angle=to.angle+Math.atan2(Math.sin(from.angle-to.angle),Math.cos(from.angle-to.angle));
    overview.setAttribute('aria-pressed',String(full));
    overview.querySelector('span').textContent=full?'Focus route':level==='both'?'Zoom out':level==='lower'?'Whole wing':'Whole floor';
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
  visitButton.onclick=()=>{
    visits=!visits;visitButton.setAttribute('aria-pressed',String(visits));
    full=false;reset();report();
  };
  overview.onclick=()=>{full=!full;reset()};
  cloudButton.onclick=()=>{cloud=!cloud;cloudButton.setAttribute('aria-pressed',String(cloud));closer.hidden=!shown();want();if(level==='lower'){full=false;reset()}else draw()};
  // Fill the map with the scanned stretch. The scan lies on one floor, so the other one steps aside.
  closer.onclick=()=>{
    if(level==='both'){level='upper';configure();report();tell()}
    full=false;
    const to=fit(),path=level==='lower'?placed[walk].ref.map(toUpper):map.trace;
    const xs=path.map(p=>p[0]),ys=path.map(p=>p[1]),span=Math.max(Math.max(...xs)-Math.min(...xs),Math.max(...ys)-Math.min(...ys),30)+56;
    reset({...to,x:(Math.min(...xs)+Math.max(...xs))/2,y:(Math.min(...ys)+Math.max(...ys))/2,scale:clamp(Math.min(box.clientWidth,box.clientHeight)*.8/span,to.scale,6)});
  };
  compare.onclick=()=>{alt=!alt;compare.setAttribute('aria-pressed',String(alt));draw()};

  // The route length counts from the last value to the new one, so a change of destination reads as a change.
  let shownLength=null;
  function countRoute(){
    const el=$('.fm-distance .fm-count');if(!el){shownLength=null;return}
    const to=Number(el.dataset.to),from=shownLength??to;shownLength=to;
    if(reduced.matches||from===to)return;
    const t0=performance.now();
    const step=now=>{const u=clamp((now-t0)/520,0,1),p=1-(1-u)**3;el.textContent=(from+(to-from)*p).toFixed(2);if(u<1)requestAnimationFrame(step)};
    requestAnimationFrame(step);
  }
  function report(){report0();countRoute()}
  function report0(){
    const k=target(), label=select.selectedOptions[0].textContent, item=checks[k];
    const fmt=n=>n.toFixed(2)+' m';
    // only the big route length counts up; everywhere else the number is plain text
    const big=n=>'<span class="fm-count" data-to="'+n.toFixed(2)+'">'+n.toFixed(2)+'</span> m';
    $('.fm-distance').innerHTML=big(item.graph.m)+'<small>along the network</small>';
    $('.fm-caution').textContent=k==='Lift'?'The '+doorNames[origin].toLowerCase()+' marker is '+fmt(approaches[origin].gap)+' from the route start. The route ends near the bank, before boarding.':'The route stops '+fmt(item.gap)+' short of the '+label.toLowerCase()+' marker. Door access is unverified.';
    $('.fm-near i').style.width=(100*item.near/item.graph.m)+'%';
    $('.fm-near b').textContent=fmt(item.near)+' near the scan';
    $('.fm-near em').textContent=fmt(item.graph.m-item.near)+' plan only';
    $('.fm-compare span').textContent='Shortest path · '+fmt(item.raster.m);
    $('.fm-near').hidden=level==='lower';
    if(k==='Lift'){
      $('.fm-what').textContent='Northeast has the shortest indoor approach at 44.85 m. South takes 51.41 m. Street access and elevator service still need checking.';
      svg.setAttribute('aria-label','FL1 from '+doorNames[origin]+' to the atrium elevator lobby, '+fmt(item.graph.m)+'. Three elevators and entrance markers from the plan.');
      if(linked()){
        const down=level==='lower',via=doorNames[origin].toLowerCase();
        $('.fm-distance').innerHTML=down?'LL2.220<small>East of the courtyard</small>':big(item.graph.m)+'<small>On FL1, from the '+via+' entrance area to the elevator lobby</small>';
        $('.fm-caution').textContent=down?'If the elevator opens toward the atrium, the plan suggests turning left around the bank, past the kitchenette. Check the room sign at the door.':
          level==='upper'?'The mapped approach ends '+fmt(Math.hypot(...links.street[origin].at(-1).map((x,i)=>x-map.markers[origin][i]))/5.625)+' from the entrance marker. The indoor route starts '+fmt(approaches[origin].gap)+' from it. Check the crossing.':
          'From Western Avenue, approach the '+via+' entrance. Follow the blue route to the atrium elevators. Check for LL2 service before boarding.';
        $('.fm-what').textContent=down?(visits?'Green paths show the two full 60° walks fitted offline. Neither reaches the studio door.':'Facing the south wall at the atrium stair, the sign points left to LL2.220. The last turn from the elevators is a sketch.'):
          level==='upper'?'The shortest indoor approach starts at Northeast (44.85 m). South takes 51.41 m. The scan begins at South.':
          'On LL2, look for the kitchenette and the studio east of the courtyard. Select LL2 to inspect the last turn. The floor spacing is illustrative.';
        svg.setAttribute('aria-label',(level==='both'?'FL1 above LL2. ':down?'LL2. ':'FL1. ')+$('.fm-caution').textContent+' '+$('.fm-what').textContent);
      }
      draw();return;
    }
    $('.fm-what').textContent=k==='W'?'No turn recommended. The network route changes from 57.22 to 102.69 m across five settings.':
      k==='N'?'The network and shortest paths pass the same side of the stairs in all five tests.':
      'At a 5 m radius, only one path passes near the stairs. At '+(k==='NE'?7:6)+' m they agree in all five tests. This is too sensitive to decide a turn.';
    svg.setAttribute('aria-label','FL1 '+(flat?'corridor network':'building model')+', south to '+label.toLowerCase()+'. '+(scan?'First 20 seconds shown. ':'')+$('.fm-caution').textContent);
    draw();
  }
  levels.forEach(b=>b.onclick=()=>{
    level=b.dataset.level;full=false;configure();report();reset();tell();
  });
  buttons.forEach((b,i)=>b.onclick=()=>{
    flat=i===1;full=flat&&level==='upper';
    buttons.forEach(x=>x.setAttribute('aria-pressed',String(x===b)));
    reset();report();
  });
  scanSwitch($('.fm-toggle'),v=>{
    scan=v;host.querySelectorAll('[data-scan]').forEach(n=>n.hidden=!v);cloudButton.hidden=!v;want();report();
  });
  select.onchange=from.onchange=e=>{
    if(e.target===select)level=linked()?'both':'upper';
    if(e.target===from&&level==='lower')level='both';
    full=false;configure();report();reset();tell();
  };
  // The 3D scan below the map chose a walk: show the same one here.
  function follow({run,place},still){
    const door=run==='outdoor-20261129'?'S':run==='outdoor'?'NE':null;
    if(!door&&!(place<3))return;
    const before=[select.value,from.value,level,walk].join();
    select.value='MDE';
    if(door){from.value=door;if(level==='lower')level='both'}
    else{level='lower';walk=run}
    if(still||[select.value,from.value,level,walk].join()===before)return;
    full=false;configure();report();reset();
  }
  document.addEventListener('scan:run',e=>follow(e.detail));
  box.querySelectorAll('[data-motion]').forEach(b=>b.onclick=()=>motion(b.dataset.motion));
  // The pan tool: a drag moves the plan under the pointer instead of turning it. Shift does the same for one drag.
  const panButton=$('.fm-pan');let pan=false;
  panButton.onclick=()=>{pan=!pan;panButton.setAttribute('aria-pressed',String(pan));box.toggleAttribute('data-pan',pan)};
  // Move the view centre so the plan follows a screen offset of dx, dy from where the centre was at x, y.
  function slide(x,y,dx,dy){
    const sn=Math.sin(pose.angle),cs=Math.cos(pose.angle),u=dx/pose.scale,v=dy/(pose.scale*Math.sin(pose.rise));
    pose.x=x-(u*cs+v*sn);pose.y=y-(v*cs-u*sn);
  }
  box.onpointerdown=e=>{
    if(e.button!==0||e.target.closest('button'))return;
    cancelAnimationFrame(tween);
    drag={x:e.clientX,y:e.clientY,a:pose.angle,b:pose.rise,px:pose.x,py:pose.y,pan:pan||e.shiftKey};box.setPointerCapture(e.pointerId)
  };
  box.onpointermove=e=>{
    if(!drag)return;
    if(drag.pan)slide(drag.px,drag.py,e.clientX-drag.x,e.clientY-drag.y);
    else{pose.angle=drag.a+(e.clientX-drag.x)*.007;pose.rise=clamp(drag.b+(e.clientY-drag.y)*.006,.24,level==='both'?.85:Math.PI/2)}
    draw()
  };
  box.onlostpointercapture=box.onpointercancel=box.onpointerup=()=>{drag=null};
  box.onkeydown=e=>{
    if(e.target!==box)return;
    const keys={'+':'in','=':'in','-':'out',Home:'reset'};
    if(keys[e.key])motion(keys[e.key]);
    else if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){
      cancelAnimationFrame(tween);
      if(pan||e.shiftKey){slide(pose.x,pose.y,e.key==='ArrowLeft'?48:e.key==='ArrowRight'?-48:0,e.key==='ArrowUp'?48:e.key==='ArrowDown'?-48:0);draw();e.preventDefault();return}
      pose.angle+=e.key==='ArrowLeft'?-.1:e.key==='ArrowRight'?.1:0;
      pose.rise=clamp(pose.rise+(e.key==='ArrowUp'?.1:e.key==='ArrowDown'?-.1:0),.24,level==='both'?.85:Math.PI/2);draw();
    }else return;
    e.preventDefault();
  };
  window.addEventListener('hashchange',()=>{
    if(location.hash==='#mde-journey'){
      select.value='MDE';level='both';full=false;configure();report();reset();
    }
  });
  const chosen=document.getElementById('run'),place=document.getElementById('collection');
  if(chosen?.value)follow({run:chosen.value,place:Number(place.value)},true);
  configure();report();$('.fm-wait').hidden=true;
  Object.assign(pose,fit());
  new ResizeObserver(()=>{cancelAnimationFrame(tween);Object.assign(pose,fit());draw()}).observe(box);
  function fallback(){canvas.hidden=true;renderer=null;box.dataset.render='svg';draw()}
  try{renderer=await studio(canvas,[plan,lower],fallback);box.dataset.render='mesh';draw()}catch{fallback()}
}
if(host)new IntersectionObserver(([e],io)=>{
  if(!e.isIntersecting)return;
  io.disconnect();
  start().catch(()=>{$('.fm-wait').textContent='Map unavailable. Refresh to retry.'});
},{rootMargin:'700px'}).observe(host);
