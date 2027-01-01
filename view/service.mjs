// Refit the moving span after interpolation so the service length stays fixed.
// A smooth transverse bow has zero lateral velocity at both ends.
export function serviceBow(points, spec, Vector) {
  const {first,last,length,offset}=spec;
  const a=points[first], b=points[last], d=b.clone().sub(a);
  const side=new Vector(0,-1,spec.lift?-2.4:0);
  if(!spec.lift) side.addScaledVector(d,-side.dot(d)/d.lengthSq()).normalize();
  side.normalize();
  const path=[];
  for(let k=1;k<=last-first;k++){
    const t=k/(last-first), w=t*t*(3-2*t);
    path.push([a.clone().lerp(b,spec.lift?t:.24*t+.76*w),Math.sin(Math.PI*t)**(spec.lift?1:2)]);
  }
  let lo=0,hi=length;
  for(let pass=0;pass<24;pass++){
    const h=(lo+hi)/2;
    let total=0;
    path.forEach(([p,w],i)=>{
      const q=points[first+i+1].copy(p).addScaledVector(side,w*h);
      total+=q.distanceTo(points[first+i]);
    });
    if(total<length)lo=h; else hi=h;
  }
  if(offset)for(const p of points)p.sub(new Vector(...offset));
  return points;
}
