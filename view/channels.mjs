// Transport the proposed circular clearance gauge down each carrier.
// Round each pin corner with a quadratic through the two half-pitch points.
import {pose} from './chains.mjs';
export function path(s,d) {
  const links=pose(s,d), knots=[links[0].from,...links.map(l=>l.to)];
  const points=[knots[0]];
  const mid=(p,q)=>p.map((x,i)=>(x+q[i])/2);
  for(let i=1;i<knots.length-1;i++){
    const b=knots[i], a=mid(knots[i-1],b), c=mid(knots[i+1],b);
    for(let k=0;k<10;k++){
      const t=k/10;
      points.push(a.map((x,j)=>x*(1-t)**2+2*b[j]*t*(1-t)+c[j]*t*t));
    }
  }
  points.push(mid(knots.at(-2),knots.at(-1)),knots.at(-1));
  return points.map(([x,y])=>s.u.map((u,k)=>x*u+y*s.v[k]+s.offset[k]));
}
