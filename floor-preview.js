// FL1 presentation only. Route search and validation run independently of this viewer.
const host = document.getElementById('floor-model');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = (x,a,b) => Math.min(b,Math.max(a,x));
const $ = s => host.querySelector(s);
async function asset(file) {
  const res = await fetch(new URL('./ll2-assets/'+file+'?v=20261213c',import.meta.url));
  if (!res.ok) throw Error(file);
  return file.endsWith('.bin') ? res.arrayBuffer() : res.json();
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

async function stage(canvas, lost) {
  const [T,buf]=await Promise.all([import('./vendor/three.module.js'),asset('floor-mesh.bin')]);
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true});
  renderer.setPixelRatio(Math.min(2,devicePixelRatio));
  const scene=new T.Scene(), cam=new T.OrthographicCamera(-1,1,1,-1,1,6000);
  const sun=new T.DirectionalLight(0xfffcfa,2.05);
  sun.position.set(-4,7,-3);
  scene.add(sun,new T.HemisphereLight(0xffffff,0xe5e8f1,1.78));
  const layers=[];
  let offset=0;
  for (const color of [0xe4e7ea,0xc2dcff,0x9da4ae,0x32bb85]) {
    const [nv,ni]=new Uint32Array(buf,offset,2);
    offset+=8;
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.BufferAttribute(new Float32Array(buf,offset,nv*3),3));
    offset+=12*nv;
    g.setIndex(new T.BufferAttribute(new Uint32Array(buf,offset,ni),1));
    offset+=4*ni;
    g.computeVertexNormals();
    const o=new T.Mesh(g,new T.MeshLambertMaterial({color,side:T.DoubleSide}));
    layers.push(o);scene.add(o);
  }
  canvas.addEventListener('webglcontextlost',lost);
  return (w,h,s,sn,cs,se,ce,scan,flat)=>{
    if (canvas.clientWidth!==w || canvas.width!==Math.floor(w*renderer.getPixelRatio()) ||
      canvas.height!==Math.floor(h*renderer.getPixelRatio())) renderer.setSize(w,h,false);
    Object.assign(cam,{left:-w/2/s,right:w/2/s,top:h/2/s,bottom:-h/2/s});
    cam.position.set(735+2000*sn*ce,2000*se,426+2000*cs*ce);
    cam.up.set(-sn*se,ce,-cs*se);
    cam.lookAt(735,0,426);cam.updateProjectionMatrix();
    layers[3].visible=scan;
    layers[2].material.color.setHex(flat?0xc8cdd3:0x9da4ae);
    renderer.render(scene,cam);
  };
}

async function start() {
  const box=$('.fm-map'), svg=$('.fm-lines'), canvas=$('.fm-map canvas');
  const [map,near,checks]=await Promise.all(['floor-preview.json','floor-support.json','route-checks.json'].map(asset));
  let renderer, scan=true, flat=false, zoom=1, angle=.21, rise=.80, drag, frame, tween;
  const select=$('.fm-report select'), buttons=host.querySelectorAll('.fm-tools .seg button');
  const outline=map.outline.flat();
  function paint() {
    frame=0;
    const w=box.clientWidth,h=box.clientHeight;
    if(!w||!h)return;
    const sn=Math.sin(angle), cs=Math.cos(angle), se=Math.sin(rise), ce=Math.cos(rise);
    let ax=1,ay=1;
    for (const [x,y] of outline) {
      ax=Math.max(ax,Math.abs((x-735)*cs-(y-426)*sn));
      ay=Math.max(ay,Math.abs((x-735)*sn+(y-426)*cs)*se);
    }
    const s=zoom*Math.min((w-32)/(2*ax),(h-54)/(2*ay+34*ce));
    const project=([x,y],z=0)=>[(w/2+s*((x-735)*cs-(y-426)*sn)).toFixed(1),
      (h/2+s*(((x-735)*sn+(y-426)*cs)*se-z*ce)).toFixed(1)];
    const path=(pts,z=0)=>'M'+pts.map(p=>project(p,z).join(',')).join('L');
    let html='';
    const line=(d,color,width,extra='')=>{ html+='<path d="'+d+'" fill="none" stroke="'+color+'" stroke-width="'+width+'" stroke-linecap="round" stroke-linejoin="round" '+extra+'/>'; };
    const dot=(p,r,color,stroke=1.8)=>{const [x,y]=project(p);html+='<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+color+'" stroke="white" stroke-width="'+stroke+'"/>';};
    if(renderer)renderer(w,h,s,sn,cs,se,ce,scan,flat);
    else {
      for(const [arr,z,fill] of [[map.outline,0,'#ebedf1'],[map.walk,0,'#d3e7ff'],[map.walls,0,'#c4cad0'],[map.walls,16.875,'#9ca5ae']])
        html+='<path d="'+arr.map(r=>path(r,z)+'Z').join('')+'" fill="'+fill+'" fill-rule="evenodd"/>';
    }
    const id=select.value, route=map.routes[id][0], raster=checks[id].path;
    if(flat){
      line(map.links.map(l=>path(l)).join(''),'#8494a3',1.4);
      map.nodes.forEach(p=>dot(p,2.6,'#6f7b88',1));
    }
    if(scan)line(near.map(l=>path(l)).join(''),'var(--green)',9);
    line(path(route),'white',6.8);
    line(path(route),'var(--blue)',3.7);
    line(path(raster),'var(--amber)',2.4,'stroke-dasharray="4 4"');
    if(scan) {
      line(path(map.trace),'white',4.6);
      line(path(map.trace),'var(--ink)',2.4);
      dot(map.trace.at(-1),3.5,'var(--ink)');
    }
    for(const key of ['S',id]){
      const p=map.markers[key], [x,y]=project(p);
      const end=route.at(key==='S'?0:-1);
      line(path([end,p]),'#6f7988',1.5,'stroke-dasharray="1 3"');
      dot(end,3.8,'var(--blue)');
      dot(p,5,key==='S'?'var(--ink)':'var(--blue)');
      html+='<text x="'+x+'" y="'+(+y+(key==='S'?21:-10))+'" text-anchor="middle">'+key+'</text>';
    }
    svg.setAttribute('viewBox','0 0 '+w+' '+h);
    svg.innerHTML=html;
  }
  function draw(){if(!frame)frame=requestAnimationFrame(paint)}
  function report(){
    const k=select.value, label=select.selectedOptions[0].textContent, item=checks[k];
    const fmt=n=>n.toFixed(2)+' m';
    $('.fm-distance').innerHTML=fmt(item.graph.m)+'<small>along the network</small>';
    $('.fm-caution').textContent='The shortest path on the shaded plan is '+fmt(item.raster.m)+'. Both stop '+fmt(item.gap)+' from the '+label.toLowerCase()+' marker.';
    $('.fm-what').textContent=k==='W'?'Hold directions. The network route changes from 57.22 to 102.69 m across five settings.':
      k==='N'?'Both routes pass the same side of the stair area in all five tests. The door still needs checking.':
      'A 5 m search around the stairs makes these paths look different. At '+(k==='NE'?7:6)+' m they agree in all five tests. This is too sensitive to decide a turn.';
    $('.fm-node').textContent='South to '+label.toLowerCase()+' uses '+item.nodes+' of 45 network points. The south marker is 1.00 m from the route. Neither door crossing is confirmed.';
    $('.fm-clear').textContent='At the narrowest point, the network path stays '+fmt(item.graph.min_clearance_m)+' from the edge of the shaded floor. The shortest path leaves '+fmt(item.raster.min_clearance_m)+'.';
    $('.fm-access').textContent='The route follows '+(item.nodes-1)+' of 49 links. Only '+fmt(item.near)+' runs near scanned floor. Hours, step-free access and floor changes are unknown.';
    svg.setAttribute('aria-label','FL1 '+(flat?'corridor network':'building model')+', south to '+label.toLowerCase()+'. '+(scan?'First 20 seconds shown. ':'')+$('.fm-caution').textContent);
    draw();
  }
  function reset(){
    cancelAnimationFrame(tween);
    const t0=performance.now(), a=angle%(Math.PI*2), start=a>Math.PI?a-2*Math.PI:a< -Math.PI?a+2*Math.PI:a;
    const initial=rise,z=zoom;
    function move(now){
      const p=reduced.matches?1:1-Math.pow(1-clamp((now-t0)/440,0,1),3);
      angle=start*(1-p)+(flat?0:.21)*p;rise=initial*(1-p)+(flat?Math.PI/2:.8)*p;zoom=z*(1-p)+p;
      draw(); if(p<1)tween=requestAnimationFrame(move);
    }
    move(t0);
  }
  function motion(kind){
    cancelAnimationFrame(tween);
    if(kind==='reset')return reset();
    zoom=clamp(zoom*(kind==='in'?1.24:1/1.24),.75,3);
    draw();
  }
  buttons.forEach((b,i)=>b.onclick=()=>{
    flat=i===1;
    buttons.forEach(x=>x.setAttribute('aria-pressed',String(x===b)));
    reset();report();
  });
  scanSwitch($('.fm-toggle'),v=>{
    scan=v;host.querySelectorAll('[data-scan]').forEach(n=>n.hidden=!v);report();
  });
  select.onchange=report;
  box.querySelectorAll('[data-motion]').forEach(b=>b.onclick=()=>motion(b.dataset.motion));
  box.onpointerdown=e=>{
    if(e.button!==0||e.target.closest('.fm-dock'))return;
    cancelAnimationFrame(tween);
    drag={x:e.clientX,y:e.clientY,a:angle,b:rise};box.setPointerCapture(e.pointerId)
  };
  box.onpointermove=e=>{
    if(!drag)return;
    angle=drag.a+(e.clientX-drag.x)*.007;rise=clamp(drag.b+(e.clientY-drag.y)*.006,.27,Math.PI/2);draw()
  };
  box.onlostpointercapture=box.onpointercancel=box.onpointerup=()=>{drag=null};
  box.onkeydown=e=>{
    if(e.target!==box)return;
    const keys={'+':'in','=':'in','-':'out',Home:'reset'};
    if(keys[e.key])motion(keys[e.key]);
    else if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){
      cancelAnimationFrame(tween);
      angle+=e.key==='ArrowLeft'?-.1:e.key==='ArrowRight'?.1:0;
      rise=clamp(rise+(e.key==='ArrowUp'?.1:e.key==='ArrowDown'?-.1:0),.27,Math.PI/2);draw();
    }else return;
    e.preventDefault();
  };
  report();$('.fm-wait').hidden=true;
  new ResizeObserver(draw).observe(box);
  function fallback(){canvas.hidden=true;renderer=null;box.dataset.render='svg';draw()}
  try{renderer=await stage(canvas,fallback);box.dataset.render='mesh';draw()}catch{fallback()}
}
if(host)new IntersectionObserver(([e],io)=>{
  if(!e.isIntersecting)return;
  io.disconnect();
  start().catch(()=>{$('.fm-wait').textContent='Map unavailable. Refresh to retry.'});
},{rootMargin:'700px'}).observe(host);
