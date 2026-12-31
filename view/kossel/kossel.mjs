// UltiBots Mini Kossel V-Slot: the bed stops the head, the head's loom keeps its length, one part can carry several threads.
import {fitLength} from './length.mjs';
import {threaded} from './threads.mjs';

export function floor(solver,settings){
  const limit=solver.limit;
  solver.limit=(p,axis)=>{
    limit(p,axis);
    for(const {vector:[x,y,z]} of settings.towers){
      const rise=Math.sqrt(settings.rod**2-(x-p.x)**2-(y-p.y)**2);
      p.z=Math.max(p.z,settings.bottom+z-rise);
    }
  };
  return solver;
}
export const fixed=(c,path)=>path&&c.fit?fitLength(path,c.fit):path;

// Only assign spans to primitives that came from this occurrence.
export function spans(threads,name,batches,fresh,mats){
  const cuts=threads.filter(t=>t.is.test(name));
  if(!cuts.length)return;
  for(const [m,list] of [...batches]){
    const mine=list.filter(q=>fresh.has(q));
    if(!mine.length)continue;
    const rest=list.filter(q=>!fresh.has(q));
    if(rest.length)batches.set(m,rest);
    else batches.delete(m);
    const mat=mats[m].clone();
    threaded(mat,cuts);
    batches.set(mats.push(mat)-1,mine);
  }
}

export function surface(mat,name,finish,THREE){
  mat.userData.palette=finish.palette;
  if(['Borofloat','Kapton'].includes(name)){
    mat.depthWrite=false;
    mat.side=THREE.FrontSide;
  }
  if(name==='Polarizer')mat.emissive.set('#124add');
}
