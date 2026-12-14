// Phone A provides the timeline. A missing observation breaks the stroke and hides the live point.
export function returnTrial({frames, update}) {
  const {code, summary} = update;
  const [angle, spacing] = code.split('/');
  const names = {old:'Short hold', new:'Refreshed match', ref:'Offline reference'};
  const column = {old:'old', new:'new', ref:'reference'};
  const tracks = Object.fromEntries(Object.entries(column).map(([k, name]) => {
    const line = frames.flatMap((f,i) => f[name] ? [{
      x:f[name][0], y:f[name][1], t:f.t, index:i,
      cut:i > 0 && !frames[i-1][name]
    }] : []);
    return [k,line];
  }));
  const current = t => frames.findLast(f => f.t <= t);
  const missing = (k,t) => !current(t)?.[column[k]];
  const header = '<div class="ll2-choice"><strong>'+angle+'° / '+spacing+' mm</strong>'+
    '<p>Both methods use the 60° apart, 75 mm walk. The blue estimate can renew a match when a new view agrees with the motion.</p></div>';
  const points = [frames.find(f => f.new), frames.find(f => f.new && !f.old), frames.findLast(f => f.new)];
  const steps = [...new Set(points.filter(Boolean))].sort((a,b) => a.t-b.t).map(f =>
    '<button type="button" data-tick="'+f.t+'">'+f.t.toFixed(2)+' s</button>').join('');
  const strip = '<div class="ll2-steps"><div>'+steps+'</div><span class="ll2-at"></span></div>';
  function note(t) {
    const f = current(t);
    if (!f) return 'Waiting for the first frame.';
    const clock = f.t.toFixed(2)+' s · ';
    if (!f.new) return clock+'No current position. Waiting for matching views.';
    const text = f.state === 'carry' ? 'Tracking motion since the match at '+f.fixTime.toFixed(2)+' s.' :
      'Phone B matched '+f.sourceTime.toFixed(2)+' s of the first walk. Depth agreed on '+f.depth+' of '+f.inliers+' image points.';
    return clock+text+(f.old ? '' : ' Short hold has no position.');
  }
  const card = (title, ratio, label, tip) => '<div class="rp-metric"><h4>'+title+'</h4>'+
    ['old','new'].map(k => '<div class="rp-bar"><span>'+names[k]+'</span><b style="--w:'+
      (100*ratio(summary[k]))+'%;--c:var(--'+(k === 'new' ? 'blue' : 'gray-est')+')"></b><strong>'+
      label(summary[k])+'</strong></div>').join('')+'<p>'+tip+'</p></div>';
  const top = Math.max(summary.old.mean,summary.new.mean,.01);
  const cards = card('Moments with a position', a => a.n/a.total, a => a.n+' / '+a.total,
      'Every timestamp counts, including the start. Gaps mean the method held back.')+
    card('Mean gap to the offline reference', a => a.mean/top, a => a.mean.toFixed(2)+' m',
      'Only reported positions count. Both paths share motion data with the reference.');
  const notes = '<div class="ll2-notes"><details><summary>What changed between the two estimates?</summary>'+
    '<p>Phone A sets the clock. At each depth frame we use only Phone B observations already captured. The first walk was placed on the plan after it ended. Each returning walk starts without a position.</p>'+
    '<p>The short rule carries a match for up to 6.25 seconds and 6 m of displacement. The longer rule checks motion for up to 10 seconds and 10 m of travel, and can refresh a match with new image and depth evidence.</p>'+
    '<p>The offline line uses a fit made after the walk. These gaps describe agreement with that fit. Real-world accuracy needs surveyed positions.</p></details></div>';
  return {names, tracks, pxPerM:6.405, header, strip, note, notes, cards, missing};
}
