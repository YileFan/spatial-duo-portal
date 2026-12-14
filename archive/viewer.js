import * as T from 'three';import {OrbitControls} from 'orbit';import {stage,addGround} from '../viewer-kit.js?v=20261205j';
const q=id=>document.getElementById(id),views=[],cache={};let syncing=false,current=null,serial=0;
const notes={parallel:{left:'Previous global alignment',right:'Continuous joint alignment',verdict:'Better alignment, with unresolved sections.',metric:'On 260 held-out visual correspondences, median 3D mismatch changed from 19.0 cm to 4.25 cm. This is agreement between matched observations, not absolute building accuracy.',detail:'November 11, parallel 0/01: 29 depth keyframes per phone, about 56 seconds. The previous method used global visual + geometric alignment. The newer method uses visual constraints with overlapping segments and a low-weight geometry term. It has 169/260 correspondences below 6 cm, versus 201/260 in the earlier independent-segment method: continuity did not win on every metric. The 30–40 s interval lacks evaluable visual-depth matches, and the later path still has error.'},'sixty-01':{left:'Shared-motion initialization',right:'Motion + geometry + angle, with separation guard',verdict:'Some overlap improves. The whole model is not yet verified.',metric:'For the same 8,498 source depth samples on near-vertical surfaces, cross-camera depth difference changed from 8.3 cm to 6.0 cm across five held-out keyframe pairs.',detail:'Nominal 60° route 01. Feature-only registration did not pass its acceptance threshold. Paired walking trajectories initialized a common frame; the right-hand candidate adds geometry, a soft 60° camera-angle prior and a bound on relative sensor motion. This is a single global transform. The reported comparison is projected depth difference, not 3D landmark error; correlated pixels are not independent trials.'},'sixty-02':{left:'Shared-motion initialization',right:'Motion + geometry + angle, with separation guard',verdict:'Promising at one observed moment—not a route-wide result.',metric:'For the same 1,608 near-vertical depth samples, projected depth difference changed from 8.3 cm to 1.9 cm. Those samples come from only ONE held-out keyframe pair.',detail:'Nominal 60° route 02. The aligned point clouds can be inspected, but one moment of shared vertical-surface evidence cannot establish full-route accuracy. Dense geometry distances include genuinely different surfaces seen by the two phones, so they are not used as a headline accuracy measure.'},'sixty-03':{left:'Shared-motion initialization',right:'Constrained candidate—not established as better',verdict:'Insufficient evidence. Do not treat this as a successful precision result.',metric:'Only seven common near-vertical source samples remain for this comparison. The added constraints worsened full-cloud surface agreement; no precision claim is made.',detail:'Nominal 60° route 03 is a mostly straight corridor. Relative baseline is weakly constrained, and floor agreement alone can hide lateral or visual misalignment. A weaker motion penalty made the clouds look closer but implied roughly 1.5 m between the two cameras. That candidate was rejected as physically implausible for this rig. Both displayed models remain hypotheses.'}};
for(const id of ['left','right']){const el=q(id),renderer=new T.WebGLRenderer({antialias:true,alpha:true});renderer.setClearColor(0x000000,0);renderer.setPixelRatio(Math.min(devicePixelRatio,2));el.appendChild(renderer.domElement);const scene=new T.Scene(),camera=new T.PerspectiveCamera(48,1,.02,500),control=new OrbitControls(camera,renderer.domElement),v={id,el,renderer,scene,camera,control,parts:[]};views.push(v);v.kit=stage(el,{camera,control,home:()=>reset(),getBox:()=>{const b=new T.Box3();for(const p of v.parts)if(p.visible)b.expandByObject(p);return b}});control.addEventListener('change',()=>{if(!syncing){syncing=true;for(const w of views)if(w!==v){w.camera.position.copy(v.camera.position);w.control.target.copy(v.control.target);w.camera.quaternion.copy(v.camera.quaternion);w.control.update();}syncing=false;}render();});new ResizeObserver(()=>{renderer.setSize(el.clientWidth,el.clientHeight);camera.aspect=el.clientWidth/el.clientHeight;camera.updateProjectionMatrix();render();}).observe(el);}
function render(){for(const v of views)v.renderer.render(v.scene,v.camera)}
const modelSection = q('models');
const modelStyle = getComputedStyle(modelSection);
const deviceColors = {
  Zoe: new T.Color(modelStyle.getPropertyValue('--zoe-color').trim()),
  Lisa: new T.Color(modelStyle.getPropertyValue('--lisa-color').trim())
};
if (new URLSearchParams(location.search).get('colors') === 'device') {
  q('colors').value = 'device';
}
function recolor() {
  const colorMode = q('colors').value;
  modelSection.dataset.colors = colorMode;
  for (const b of document.querySelectorAll('#colorseg button')) b.setAttribute('aria-checked', b.dataset.v === colorMode);
  q('pointsize').style.setProperty('--fill', (100 * (q('pointsize').value - 1) / 4) + '%'); q('size-value').textContent = Number(q('pointsize').value).toFixed(1) + ' px';
  const size = Number(q('pointsize').value);
  const pixel = new T.Color();
  for (const view of views) {
    for (const points of view.parts) {
      const { dev, data } = points.userData;
      const colors = points.geometry.attributes.color;
      if (points.userData.colorMode !== colorMode) {
        const deviceColor = deviceColors[dev];
        for (let i = 0; i < colors.count; i++) {
          const rgb = data.rgb[i];
          const tint = colorMode === 'device' ? deviceColor :
            pixel.setRGB(rgb[0] / 255, rgb[1] / 255, rgb[2] / 255, T.SRGBColorSpace);
          colors.setXYZ(i, tint.r, tint.g, tint.b);
        }
        colors.needsUpdate = true;
        points.userData.colorMode = colorMode;
      }
      points.visible = q(dev).checked;
      points.material.size = size;
    }
  }
  render();
}
// Two pitch-up exports use the opposite display orientation. Rotate both
// device clouds together before computing bounds, framing and the ground grid.
function orientForDisplay(key, scan) {
  if (!['run-up15', 'run-up30'].includes(key)) return scan;
  const combined = Object.fromEntries(Object.entries(scan.combined).map(([device, cloud]) => [
    device, {...cloud, xyz: cloud.xyz.map(([x, y, z]) => [x, -y, -z])}
  ]));
  return {...scan, combined};
}
function reset(){if(!current)return;const p=(current.combined || current.models.new).Zoe.xyz,ss=[0,1,2].map(k=>p.map(v=>v[k]).sort((a,b)=>a-b)),lo=ss.map(v=>v[Math.floor(v.length*.01)]),hi=ss.map(v=>v[Math.floor(v.length*.99)]),center=new T.Vector3(...lo.map((v,i)=>(v+hi[i])/2)),size=new T.Vector3(...hi.map((v,i)=>v-lo[i])).length();syncing=true;for(const v of views){v.control.target.copy(center);v.camera.position.copy(center).add(new T.Vector3(size*.65,size*.55,size*.65));v.control.update();}syncing=false;render()}
async function load(){const key=q('dataset').value,n=++serial;q('loadStatus').textContent='Loading recorded point clouds…';try{if(!cache[key]){const r=await fetch('data/'+key+'.json');if(!r.ok)throw new Error('Could not load scan data');cache[key]=orientForDisplay(key, await r.json());}if(n!==serial)return;current=cache[key];for(const v of views){for(const p of v.parts){v.scene.remove(p);p.geometry.dispose();p.material.dispose();}v.parts=[];const m=current.combined ? (v.id==='left' ? {Zoe:current.combined.Zoe} : current.combined) : current.models[v.id==='left'?'old':'new'];for(const dev of Object.keys(m)){const data=m[dev],g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(data.xyz.flat(),3));g.setAttribute('color',new T.Float32BufferAttribute(new Float32Array(data.xyz.length*3),3));const p=new T.Points(g,new T.PointsMaterial({size:+q('pointsize').value,sizeAttenuation:false,vertexColors:true}));p.userData={dev,data};v.scene.add(p);v.parts.push(p);}if(v.grid){v.scene.remove(v.grid);v.grid.geometry.dispose();}const gb=new T.Box3();for(const p of v.parts)gb.expandByObject(p);v.grid=addGround(v.scene,gb);}const note=notes[key] || {left:'Zoe alone',right:'Zoe + Lisa · shared-motion fit',verdict:'How much surface does the second phone add?',metric:'The right view places both RGB-D scans in a common frame by fitting their walking trajectories. Alignment accuracy has not been independently measured for this run.',detail:'Each colored sample comes from a high-confidence depth reading within 5 m and its corresponding camera image. The fit interpolates positions by elapsed recording time, then estimates horizontal rotation and translation. Similar parallel walls may still be offset.'};q('leftTitle').textContent=note.left;q('rightTitle').textContent=note.right;q('verdict').textContent=note.verdict;q('metricExplanation').textContent=note.metric;q('methodDetail').textContent=note.detail;recolor();reset();if(current.combined){q('loadStatus').textContent='Zoe alone on the left, both phones on the right.';}else q('loadStatus').textContent='Both phones in each view, '+(current.models.new.Zoe.xyz.length+current.models.new.Lisa.xyz.length).toLocaleString()+' points each.';}catch(e){q('loadStatus').textContent='The scan could not load. Please reload this page or use the local copy. '+e.message;}}
const requested=new URLSearchParams(location.search).get('model');if([...q('dataset').options].some(o=>o.value===requested))q('dataset').value=requested;q('dataset').onchange=load;for(const b of document.querySelectorAll('#colorseg button'))b.onclick=()=>{q('colors').value=b.dataset.v;q('colors').dispatchEvent(new Event('input'));};for(const id of ['colors','Zoe','Lisa','pointsize'])q(id).oninput=recolor;q('reset').onclick=reset;q('expand').onclick=()=>{const on=q('models').classList.toggle('expanded');q('expand').textContent=on?'Exit expanded view':'Expand viewer';};document.addEventListener('keydown',e=>{if(e.key==='Escape'){q('models').classList.remove('expanded');q('expand').textContent='Expand viewer';}});load();
