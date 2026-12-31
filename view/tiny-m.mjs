// The measured links have different straight and bend lengths. Locate each
// by its distance from the deck instead of assuming one pitch throughout.
export function returnPose(spec,d) {
  const top=235+d/2, r=16;
  const centre=(s,z)=>{
    const t=Math.max(0,Math.min(Math.PI,(s-z)/r));
    return {angle:t,p:[z+r*Math.sin(t)+Math.min(0,s-z)-Math.max(0,s-z-r*Math.PI),
                         48-r*Math.cos(t)]};
  };
  return spec.links.map(({name,station})=>{
    const a=centre(station,235), b=centre(station,top);
    return {name,from:b.p,pin:a.p,rotation:b.angle-a.angle};
  });
}

// The two-axis grid preserves both endpoints. Pay out the small residual
// at the rear service loop, between its two tangent stations.
export function takeUp(P,cut) {
  let fixed=0;
  for(let i=1;i<P.length;i++) if(i!==13&&i!==19) fixed+=P[i].distanceTo(P[i-1]);
  const leg=(i,j,h)=>Math.hypot(P[i].x+h-P[j].x,P[i].y-P[j].y,P[i].z-P[j].z);
  let lo=-12, hi=150;
  for(let i=0;i<28;i++){
    const h=(lo+hi)/2;
    if(leg(13,12,h)+leg(18,19,h)<cut-fixed) lo=h;
    else hi=h;
  }
  for(let k=13;k<=18;k++) P[k].x+=(lo+hi)/2;
}

import {pose as originalPose} from './chains.mjs';
export const fixed=(c,path)=>{if(path&&c.reserve) takeUp(path,c.reserve); return path};
export function pose(s,d){return s.measured?returnPose(s,d):originalPose(s,d)}
export function carriers(T,specs,objects){
  const byName=new Map(objects.map(p=>[p.name,p.o]));
  return j=>{
    for(const s of specs){
      const u=new T.Vector3(...s.u),v=new T.Vector3(...s.v);
      const axis=u.clone().cross(v);
      const point=([x,y])=>u.clone().multiplyScalar(x).addScaledVector(v,y);
      for(const l of pose(s,j[s.axis])){
        const o=byName.get(l.name);
        o.matrix.makeRotationAxis(axis,l.rotation);
        o.matrix.setPosition(point(l.from).sub(point(l.pin).applyMatrix4(o.matrix)));
        o.matrixWorldNeedsUpdate=true;
      }
    }
  }
}
export function choices(sim,doc){
  const find=k=>doc.querySelector('[data-show="'+k+'"]');
  for(const [label,...keys] of [['Drive','Direct drive','Bowden'],['Bed','Print','Bed guide']]){
    const group=doc.createElement('div');
    group.setAttribute('role','radiogroup');
    group.setAttribute('aria-label',label);
    group.style.cssText='display:flex;gap:2px;margin:5px 0';
    find(keys[0]).before(group);
    function sync(){
      keys.forEach(k=>find(k).setAttribute('aria-checked',find(k).getAttribute('aria-pressed')));
    }
    for(const k of keys){
      const b=find(k);
      group.append(b);
      b.classList.remove('check');
      b.setAttribute('role','radio');
      b.onclick=()=>{
        const clear=doc.querySelector('[data-clear]');
        if(label==='Bed' && clear?.getAttribute('aria-pressed')==='true')clear.click();
        keys.forEach(x=>sim.showing(x,x===k));
        sync();
      };
      b.onkeydown=e=>{
        if(e.key.startsWith('Arrow')){
          e.preventDefault();
          const next=find(keys.find(x=>x!==k));
          next.click();next.focus();
        }
      };
    }
    doc.querySelector('[data-clear]')?.addEventListener('click',sync);
    sync();
  }
}
