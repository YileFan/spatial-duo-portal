// Orthographic architectural cutaway. The simplified walls are for display only.
// The planner and all lengths use the archived plan mask and graph.
export async function studio(canvas, plans, lost) {
  const T=await import('./vendor/three.module.js');
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true});
  renderer.setPixelRatio(Math.min(2,devicePixelRatio));
  const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,1,6000);
  // The two floors share an orthographic camera and use the same horizontal units.
  function floor(plan){
  const group=new T.Group();
  scene.add(group);
  const shape=new T.Shape(plan.outline.map(([x,z])=>new T.Vector2(x,-z)));
  const slab=new T.ExtrudeGeometry(shape,{depth:4.5,bevelEnabled:false});
  slab.rotateX(-Math.PI/2);slab.translate(0,-4.65,0);
  group.add(new T.Mesh(slab,new T.MeshBasicMaterial({color:0xb1bac4})));

  // Bake soft contact shadows onto the drawing. No remote materials or render loop.
  const paper=document.createElement('canvas');
  paper.width=3072;paper.height=1792;
  const ctx=paper.getContext('2d');
  const x0=220,z0=140,unit=3;
  ctx.scale(unit,unit);ctx.translate(-x0,-z0);
  ctx.fillStyle='#fefefe';ctx.fillRect(x0,z0,1024,1792/unit);
  for(const zone of plan.zones){
    ctx.beginPath();for(const [x,y] of zone)ctx.lineTo(x,y);
    ctx.closePath();ctx.fillStyle='#f1f3f6';ctx.fill();
  }
  for (const [area,tone] of [[plan.room,'#c7dcff'],[plan.court,'#dfebe5']]) {
    if(!area)continue;
    ctx.beginPath();for(const [x,y] of area)ctx.lineTo(x,y);
    ctx.closePath();ctx.fillStyle=tone;ctx.fill();
  }
  function shade(lines,blur,opacity,dx,dy,thickness){
    ctx.save();
    ctx.shadowBlur=blur*unit;
    ctx.shadowColor='rgba(40,53,77,'+opacity+')';
    ctx.shadowOffsetX=dx*unit;ctx.shadowOffsetY=dy*unit;
    ctx.strokeStyle='#e3e6eb';ctx.lineCap='round';ctx.lineWidth=thickness;
    ctx.beginPath();
    for(const [x,y,X,Y] of lines) {ctx.moveTo(x,y);ctx.lineTo(X,Y)}
    ctx.stroke();ctx.restore();
  }
  for(const [arr,k] of [[plan.details,.52],[plan.walls,1]]){
    shade(arr,9*k,.17,4*k,5*k,9*k);
    shade(arr,3*k,.25,1.7*k,2.5*k,4.7*k);
    shade(arr,2,.20,0,0,2);
  }
  const texture=new T.CanvasTexture(paper);
  texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;
  const plane=new T.ShapeGeometry(shape),pos=plane.attributes.position,uv=plane.attributes.uv;
  for(let i=0;i<pos.count;i++) uv.setXY(i,(pos.getX(i)-x0)/1024,1-(-pos.getY(i)-z0)*unit/1792);
  plane.rotateX(-Math.PI/2);
  const face=new T.Mesh(plane,new T.MeshBasicMaterial({map:texture,side:T.DoubleSide}));
  group.add(face);
  const building=new T.Group();group.add(building);
  const dim=new T.Color('#c2cad4'),light=new T.Color('#e6ebef');
  // Continuous linework replaces the staircase edges of enlarged image pixels.
  function partitions(lines,h,width) {
    const vertices=[],colors=[],rims=[];
    function quad(p,q,r,s,c){
      for(const a of [p,q,r,p,r,s]){vertices.push(...a);colors.push(c.r,c.g,c.b)}
    }
    const cap=new T.Color('#ffffff');
    for (const [x,z,X,Z] of lines){
      const n=Math.hypot(X-x,Z-z);
      if(n<.03)continue;
      const tx=(X-x)/n,tz=(Z-z)/n,w=width/2;
      const base=[[x-w*tx-w*tz,0,z-w*tz+w*tx],[X+w*tx-w*tz,0,Z+w*tz+w*tx],
        [X+w*tx+w*tz,0,Z+w*tz-w*tx],[x-w*tx+w*tz,0,z-w*tz-w*tx]];
      const top=base.map(([a,_,b])=>[a,h,b]);
      for(let i=0;i<4;i++){
        const j=(i+1)%4;
        const bright=[tz*.42-tx*.22,-tx*.42-tz*.22,-tz*.42+tx*.22,tx*.42+tz*.22][i];
        quad(base[i],base[j],top[j],top[i],dim.clone().lerp(light,.5+bright));
        rims.push(...top[i],...top[j]);
      }
      quad(...top,cap);
    }
    const faces=new T.BufferGeometry();
    faces.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    faces.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    building.add(new T.Mesh(faces,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1})));
    const edges=new T.BufferGeometry();
    edges.setAttribute('position',new T.Float32BufferAttribute(rims,3));
    building.add(new T.LineSegments(edges,new T.LineBasicMaterial({color:0x506078,transparent:true,opacity:h>10?.41:.21,depthWrite:false})));
  }
  partitions(plan.details,8,1.65);
  partitions(plan.walls,16.875,2.55);
  return group;
  }
  const [upper,lower]=plans.map(floor);
  canvas.addEventListener('webglcontextlost',lost);
  return (w,h,s,sn,cs,se,ce,cx,cz,level,gap)=>{
    upper.visible=level!=='lower'; lower.visible=level!=='upper';
    upper.position.y=gap/2; lower.position.y=-gap/2;
    if (canvas.width!==Math.floor(w*renderer.getPixelRatio()) ||
      canvas.height!==Math.floor(h*renderer.getPixelRatio())) renderer.setSize(w,h,false);
    Object.assign(cam,{left:-w/2/s,right:w/2/s,top:h/2/s,bottom:-h/2/s});
    cam.position.set(cx+2000*sn*ce,2000*se,cz+2000*cs*ce);
    cam.up.set(-sn*se,ce,-cs*se);
    cam.lookAt(cx,0,cz);cam.updateProjectionMatrix();
    renderer.render(scene,cam);
  };
}
