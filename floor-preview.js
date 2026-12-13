// Derived plan outlines, proposed graph and simplified path from the first 20 s.
export async function showFloor(host, switcher, choices) {
  let data;
  try {
    const response=await fetch(new URL('./ll2-assets/floor-preview.json?v=20261213b',import.meta.url));
    if(!response.ok) throw Error('Missing plan');
    data=await response.json();
  } catch { host.textContent='The floor drawing could not load. The measurements below are still available.';return; }
  const targets={N:'North',NW:'Northwest',NE:'Northeast',W:'West'};
  host.className='stage nt-stage floor-model';
  host.innerHTML='<div class="nt-head">'+switcher('Drawing layer',['Geometry','Topology'])+
    '<label>From south to <select aria-label="Target entrance area">'+Object.keys(targets).map(k=>'<option value="'+k+'">'+targets[k]+'</option>').join('')+
    '</select></label></div><svg role="img" viewBox="195 103 1080 642"></svg>'+
    '<div class="fm-key"><span>20 s walk</span><span>Proposed route</span><span>Plan only</span></div><p aria-live="polite"></p>';
  const svg=host.querySelector('svg'),select=host.querySelector('select'),caption=host.querySelector('p');
  const d=points=>'M'+points.map(p=>p.join(',')).join('L');
  const shape=lines=>lines.map(line=>d(line)+'Z').join('');
  const outline=shape(data.outline),walls=shape(data.walls),walk=shape(data.walk);
  const path=(pts,color,stroke,extra='')=>'<path d="'+d(pts)+'" fill="none" stroke="'+color+'" stroke-width="'+stroke+'" '+extra+'/>';
  const dot=([x,y],radius,fill,stroke)=>'<circle cx="'+x+'" cy="'+y+'" r="'+radius+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="2.5"/>';
  let mode=0;
  function render(){
    const code=select.value,[route,length,gap,min,max]=data.routes[code];
    const top=mode===1;
    const layers='<path d="'+outline+'" fill="#e4e8ee"/><path d="'+walk+'" fill="#cee3ff"/>';
    const linework='<path d="'+walls+'" fill="'+(top?'#b6bcc5':'#48515f')+'"/>';
    const extrusion=top?'':Array.from({length:8},(_,i)=>'<use href="#floor-ink" y="'+(-2*i)+'" fill="#a3acb9"/>').join('');
    const graph=top?data.links.map(pts=>path(pts,'#838e9d',3)).join('')+data.nodes.map(p=>dot(p,5,'white','#687382')).join(''):'';
    const focus=code==='W'?'stroke-dasharray="12 11"':'';
    const marker=k=>{
      const [x,y]=data.markers[k];
      return dot([x,y],10,'white','var(--ink)')+'<text x="'+x+'" y="'+(y+(k==='S'?40:-20))+'" text-anchor="middle">'+k+'</text>';
    };
    svg.setAttribute('aria-label',(top?'Route graph':'Oblique floor model')+' with the observed walk in black and a proposed route to the '+targets[code].toLowerCase()+' area in blue');
    svg.innerHTML='<defs><path id="floor-ink" d="'+walls+'"/></defs><g fill-rule="evenodd" stroke-linejoin="round" stroke-linecap="round" transform="'+(top?'':'translate(735 432) scale(.96 .71) rotate(10) translate(-735 -426)')+'">'+layers+extrusion+'<g transform="translate(0 '+(top?0:-16)+')">'+linework+'</g>'+graph+
      path(route,'white',12)+path(route,'var(--blue)',8,focus)+path(data.trace,'white',11)+path(data.trace,'var(--ink)',6)+dot(route.at(-1),7,'var(--blue)','white')+marker('S')+marker(code)+'</g>';
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches) svg.animate([{opacity:.45},{opacity:1}],{duration:240,easing:'ease-out'});
    caption.textContent=(top?'45 nodes and 49 links. ':'Wall height is assumed at 3 m. ')+targets[code]+' route across five settings, '+min.toFixed(2)+'–'+max.toFixed(2)+' m. '+(code==='W'?'The route changes too much to give a turn.':'The '+length.toFixed(2)+' m route stops '+gap.toFixed(2)+' m short of the entrance marker. Access remains unverified.');
  }
  select.onchange=render;
  choices(host.querySelector('.seg'),i=>{mode=i;render();});
}
