// A cable of fixed length between a fixed point and the head (cables[] with start, end, bow, length and samples).
// Re-solve the two free arcs at the actual socket positions, including off-grid moves.
function cable(c,j,V,state) {
  if(state.last?.every((v,i)=>v===j["xyz"[i]])) return;
  state.last=[j.x,j.y,j.z];
  const start=new V(...c.start),end=new V(...c.end).add(new V(j.x,j.y,j.z));
  const points=Array.from({length:c.samples},(_,i)=>{
    const t=i/(c.samples-1), p=start.clone().lerp(end,t*t*(3-2*t));
    p.y+=16*t*t*(1-t)**2*c.bow;
    return p;
  });
  const z=points.map(p=>p.z);
  let low=0,high=600;
  for(let iter=0;iter<32;iter++){
    const h=(low+high)/2;
    let length=0;
    points.forEach((p,i)=>{
      const t=i/(c.samples-1);
      p.z=z[i]+4*h*t*(1-t);
      if(i) length+=p.distanceTo(points[i-1]);
    });
    if(length<c.length) low=h; else high=h;
  }
  return points;
}

// A trilinear average of equal-length curves can be shorter. Restore
// the cut length by scaling the bow about the line joining the boots.
// Leave the first and last segments alone to preserve the exit angles.
function fitLength(points, length) {
  const last = points.length - 1;
  const arc = () => points.slice(1).reduce((s, p, i) => s + p.distanceTo(points[i]), 0);
  if (Math.abs(arc() - length) < .5) return points;
  const base = points.map((p, i) => i <= 1 || i >= last - 1 ? p.clone() :
    points[1].clone().lerp(points[last - 1], (i - 1) / (last - 2)));
  const bow = points.map((p, i) => p.clone().sub(base[i]));
  let low = 0, high = 2;
  for (let j = 0; j < 16; j++) {
    const scale = (low + high) / 2;
    for (let i = 2; i < last - 1; i++) points[i].copy(base[i]).addScaledVector(bow[i], scale);
    if (arc() < length) low = scale;
    else high = scale;
  }
  return points;
}

export function bowline(c,j,V,state){
  const points=cable(c,j,V,state);
  return points?fitLength(points,c.length):undefined;
}
