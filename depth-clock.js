// Phone A. Each point belongs to a real depth capture. Never leak future frames on scrub.
export function depthClock(stage,run) {
  const body=document.createElement('div');
  const ctrl=new AbortController();
  stage.classList.add('sensor-stage');
  body.className='sensor-rail';
  const film=stage.querySelector('.rp-video');
  body.append(film);
  body.insertAdjacentHTML('beforeend','<div class="sensor-cloud"><canvas aria-label="Colored LiDAR points. Drag to orbit, double-click to reset." tabindex="0"></canvas><span class="sensor-wait">Loading depth…</span><div><output></output><button type="button" aria-label="Expand point cloud" aria-pressed="false"><svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M2 6V2h4m4 0h4v4M2 10v4h4m4 0h4v-4"/></svg></button></div></div>');
  stage.prepend(body);
  const canvas=body.querySelector('canvas'), label=body.querySelector('output'), status=body.querySelector('.sensor-wait'), zoom=body.querySelector('.sensor-cloud button');
  const ctx=canvas.getContext('2d'), holder=canvas.parentElement;
  const controls=document.createElement('div');
  controls.className='depth-tools';
  controls.innerHTML='<div class="seg" role="group" aria-label="Which depth points to show"><button type="button" aria-pressed="true">Build up</button><button type="button" aria-pressed="false">One frame</button></div><small></small>';
  stage.after(controls);
  const sub=controls.querySelector('small');
  sub.textContent='Phone A · Waiting for depth timestamps';
  let points,frames,step,selected=-1,now=0,single=false,angle=-.43,tilt=.86,drag,job=0;
  function draw(){
    job=0;
    if(!frames||!points||!canvas.isConnected)return;
    const cur=frames[selected],end=cur?.end||0;
    const cut=single?selected:Math.max(0,frames.findLastIndex((f,i)=>f.cut&&i<=selected));
    const start=cut>0?frames[cut-1].end:0;
    const prev=frames.findLast((r,i)=>i>=cut&&i<=selected&&r.end>(frames[i-1]?.end||0));
    label.textContent='LiDAR'+(prev?' · '+prev.t.toFixed(2)+' s':'');
    const w=canvas.width=Math.max(1,Math.min(1500,Math.round(canvas.clientWidth*2)));
    const h=canvas.height=Math.max(1,Math.min(1200,Math.round(canvas.clientHeight*2)));
    status.hidden=end>start;
    sub.textContent='Phone A · '+(end-start).toLocaleString('en-US')+' points · '+(selected+1)+' / '+frames.length+' captures · Drag to rotate';
    if(!status.hidden){status.textContent=single&&end?'No depth in this frame':'Waiting for first depth';return}
    const pivot=cur.pose;
    let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;
    const c=Math.cos(angle),s=Math.sin(angle),l=Math.cos(tilt),m=Math.sin(tilt);
    function xp(x,z){return x*c-z*s}
    function yp(x,y,z){return (x*s+z*c)*m-y*l}
    for(let j=start*9;j<end*9;j+=9*17){
      const a=points.getInt16(j,true)*step,b=points.getInt16(j+2,true)*step,d=points.getInt16(j+4,true)*step;
      const x=xp(a,d),y=yp(a,b,d);
      x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);
    }
    const xx=xp(pivot[0],pivot[2]),yy=yp(...pivot);
    x0=Math.min(x0,xx);x1=Math.max(x1,xx);y0=Math.min(y0,yy);y1=Math.max(y1,yy);
    const scale=Math.min(.9*w/Math.max(2,x1-x0),.76*h/Math.max(2,y1-y0));
    const cx=w/2-(x0+x1)*scale/2,cy=h*.44-(y0+y1)*scale/2;
    const img=ctx.createImageData(w,h),rgba=img.data,zbuf=new Float32Array(w*h).fill(-Infinity);
    const radius=single?2:Math.min(2,Math.round(w/420));
    for(let j=start*9;j<end*9;j+=9){
      const a=points.getInt16(j,true)*step,b=points.getInt16(j+2,true)*step,d=points.getInt16(j+4,true)*step;
      const x=Math.round(cx+xp(a,d)*scale),y=Math.round(cy+yp(a,b,d)*scale),z=b*m+(a*s+d*c)*l;
      if(x<radius||y<radius||x>=w-radius||y>=h-radius)continue;
      for(let p=-radius;p<=radius;p++)for(let q=-radius;q<=radius;q++){
        if(p*p+q*q>radius*radius+1)continue;
        const o=(y+p)*w+x+q;
        if(zbuf[o]>z)continue;
        zbuf[o]=z;
        for(let k=0;k<3;k++)rgba[4*o+k]=points.getUint8(j+6+k);
        rgba[o*4+3]=255;
      }
    }
    ctx.putImageData(img,0,0);
    ctx.lineCap='round';ctx.lineJoin='round';ctx.beginPath();
    for(let i=cut;i<=selected;i++){
      const [a,b,d]=frames[i].pose;
      ctx.lineTo(cx+xp(a,d)*scale,cy+yp(a,b,d)*scale);
    }
    ctx.strokeStyle='#fff';ctx.lineWidth=6;ctx.stroke();ctx.strokeStyle='#0066f5';ctx.lineWidth=3;ctx.stroke();
    ctx.beginPath();ctx.arc(cx+xx*scale,cy+yy*scale,8,0,2*Math.PI);ctx.fillStyle='#0066f5';ctx.fill();ctx.strokeStyle='#fff';ctx.stroke();
  }
  function paint(){if(!job)job=requestAnimationFrame(draw)}
  function seek(t){
    now=t;if(!frames)return;
    const n=frames.findLastIndex(f=>f.t<=t+1e-6);
    if(n!==selected||!label.textContent){selected=n;paint()}
  }
  function closeZoom(){zoom.setAttribute('aria-pressed','false');holder.classList.remove('large');zoom.setAttribute('aria-label','Expand point cloud')}
  zoom.onclick=()=>{
    if(holder.classList.contains('large'))return closeZoom();
    if(film.getAttribute('aria-pressed')==='true')film.click();
    holder.classList.add('large');zoom.setAttribute('aria-pressed','true');zoom.setAttribute('aria-label','Shrink point cloud');
  };
  film.addEventListener('click',closeZoom);
  stage.addEventListener('keydown',e=>{if(e.key==='Escape'){closeZoom();if(film.getAttribute('aria-pressed')==='true')film.click()}});
  const toggle=controls.querySelectorAll('button');
  toggle.forEach((b,i)=>b.onclick=()=>{single=!!i;toggle.forEach(x=>x.setAttribute('aria-pressed',String(x===b)));paint()});
  canvas.onpointerdown=e=>{drag=[e.clientX,e.clientY,angle,tilt];canvas.setPointerCapture(e.pointerId)};
  canvas.onpointermove=e=>{if(!drag)return;angle=drag[2]+(e.clientX-drag[0])*.011;tilt=Math.min(1.57,Math.max(-.4,drag[3]+(e.clientY-drag[1])*.01));paint()};
  canvas.onlostpointercapture=()=>drag=null;
  canvas.ondblclick=()=>{angle=-.43;tilt=.86;paint()};
  canvas.onkeydown=e=>{if(e.key==='Home')canvas.ondblclick();else if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){
    angle+=(e.key==='ArrowLeft'?-.1:e.key==='ArrowRight'?.1:0);tilt+=(e.key==='ArrowUp'?.1:e.key==='ArrowDown'?-.1:0);paint()
  }else return;e.preventDefault()};
  const observer=new ResizeObserver(paint);
  observer.observe(canvas);
  async function init(){
    const dir='ll2-assets/timed/';
    const res=await fetch(dir+run.replace('/','')+'.json?v=20261214j',{signal:ctrl.signal});
    const d=await res.json(),v=d.devices[0];
    if(d.run!==run||!v?.frames.length)throw Error();
    const raw=await fetch(dir+v.file+'?v=20261214j',{signal:ctrl.signal});
    const arr=await raw.arrayBuffer();
    if(!raw.ok||arr.byteLength!==9*v.count)throw Error();
    points=new DataView(arr);frames=v.frames;step=v.stepM;
    seek(now);paint();
  }
  init().catch(e=>{if(e.name!=='AbortError'){status.textContent='Depth unavailable';sub.textContent='The point cloud could not load.'}});
  return {seek,group:controls.querySelector('.seg'),dispose(){observer.disconnect();ctrl.abort();cancelAnimationFrame(job);points=null}};
}
