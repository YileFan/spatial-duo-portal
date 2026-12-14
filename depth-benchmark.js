import {stats} from './viz.js?v=20261214g';
const response = await fetch('depth-gap-results.json');
if(response.ok){
  const rows = await response.json();
  const mounts = [['ref-zoe','60° apart, 75 mm'],['30130-zoe','30° apart, 130 mm']];
  const cards = mounts.map(([id,label])=>{
    const frames=rows.filter(r=>r.walk===id);
    const mean=i=>frames.reduce((sum,r)=>sum+r.maeCm[i],0)/frames.length;
    return {label,a:mean(0),b:mean(2),unit:'cm',better:'low',note:'Nearest LiDAR → anchored RGB depth'};
  });
  document.querySelector('#fusion-deltas').innerHTML=stats(cards);
}
