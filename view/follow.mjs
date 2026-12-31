import {path} from './channels.mjs';

// Offset each core in the moving link frame. Keep all tails in the
// coordinate system of the part carrying them, including X on Z.
const cache=new Map();
export function follow(c,j,channels) {
  const line=[];
  for(const q of c.route){
    if(Array.isArray(q)){
      line.push(q.slice(0,3).map((x,i)=>x+(q[3].includes('xyz'[i])?j['xyz'[i]]:0)));
      continue;
    }
    const {axis:a,offset:[u,v]}=q, d=j[a];
    if(cache.get(a)?.d!==d) {
      const P=path(channels[a],d);
      const frame=P.map((p,i)=>{
        const [x,y,z]=P[Math.min(i+1,P.length-1)].map((h,k)=>h-P[Math.max(0,i-1)][k]);
        const l=Math.hypot(x,y,z);
        return [p,a==='x'?[-z/l,0,x/l]:[0,z/l,-y/l]];
      });
      if(a!=='x') frame.reverse();
      cache.set(a,{d,frame});
    }
    for(const [p,n] of cache.get(a).frame)
      line.push(p.map((x,i)=>x+n[i]*v+(i===(a==='x'?1:0)?u:0)+(a==='x'&&i===2?j.z:0)));
  }
  if(c.photoFeed){
    const [a,b,c1,d]=line;
    return Array.from({length:49},(_,i)=>{
      const t=i/48,u=1-t;
      return a.map((v,k)=>u**3*v+3*u*u*t*b[k]+3*u*t*t*c1[k]+t**3*d[k]);
    });
  }
  if(c.dressed) return line;
  // Round the optional feed path.
  const result=[line[0]];
  for(let i=1;i+1<line.length;i++){
    const b=line[i], l=line[i-1], r=line[i+1];
    const dist=p=>Math.hypot(...p.map((x,k)=>x-b[k]));
    const reach=Math.min(13,.42*dist(l),.42*dist(r));
    const a=reach/dist(l), e=reach/dist(r);
    for(let k=0;k<=4;k++){
      const t=k/4;
      result.push(b.map((x,m)=>x+(l[m]-x)*a*(1-t)**2+(r[m]-x)*e*t*t));
    }
  }
  result.push(line.at(-1));
  return result;
}
