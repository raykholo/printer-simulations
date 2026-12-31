import {Vector3,Box3,Raycaster} from './lib/three.core.js';

export const sides=new Map([['front',[0,-1,0]],['back',[0,1,0]],['left',[-1,0,0]],
  ['right',[1,0,0]],['top',[0,0,1]],['below',[0,0,-1]]]);

function axes(dir){
  const normal=new Vector3(...dir).normalize();
  const right=new Vector3(-normal.y,normal.x,0);
  if(!right.lengthSq())right.set(1,0,0);
  right.normalize();
  return [right,normal.clone().cross(right),normal];
}

// Project each transformed box separately. Span is measured on the shorter
// screen dimension. A wide group takes priority over the preferred detail size.
export function frameBoxes(boxes,dir,w,h,detail=false,tilt=false){
  const [right,up,normal]=axes(dir), bounds=new Box3();
  let tallest=0;
  for(const box of boxes){
    const center=box.getCenter(new Vector3()),half=box.getSize(new Vector3()).multiplyScalar(.5);
    const xyz=[right,up,normal];
    const extent=xyz.map(v=>Math.abs(v.x)*half.x+Math.abs(v.y)*half.y+Math.abs(v.z)*half.z);
    tallest=Math.max(tallest,2*extent[1]);
    const p=new Vector3(...xyz.map(v=>v.dot(center))),r=new Vector3(...extent);
    bounds.expandByPoint(p.clone().sub(r)).expandByPoint(p.add(r));
  }
  const size=bounds.getSize(new Vector3()), c=bounds.getCenter(new Vector3());
  const scale=Math.max(size.x/w,size.y/h)*1.14;
  if(tilt && Math.min(size.x/w,size.y/h)<.08*scale){
    const toward=size.x/w<size.y/h?right:up;
    const angled=normal.addScaledVector(toward,Math.tan(Math.PI/9)).normalize();
    return frameBoxes(boxes,angled.toArray(),w,h,detail);
  }
  const center=right.multiplyScalar(c.x).addScaledVector(up,c.y).addScaledVector(normal,c.z);
  return {dir,center:center.toArray(),span:Math.max(.1,Math.min(w,h)*Math.max(scale,detail?tallest/(.18*h):0))};
}

// Test in increasing angular rings, so a small change is preferred to a flip.
export function nearestFree(dir,free){
  if(free(dir))return dir;
  const [x,y,z]=axes(dir);
  for(let i=1;i<=9;i++){
    const angle=i*Math.PI/9;
    for(let j=0;j<(i===9?1:8);j++){
      const a=j*Math.PI/4;
      const candidate=z.clone().multiplyScalar(Math.cos(angle))
        .addScaledVector(x,Math.sin(angle)*Math.cos(a))
        .addScaledVector(y,Math.sin(angle)*Math.sin(a)).toArray();
      if(free(candidate))return candidate;
    }
  }
  return dir;
}

// Cast through the actual surface, including off-centre points for washers.
// Only opaque meshes count. Decorative outlines never block a sight line.
export function sightLines(targets,others){
  const ray=new Raycaster();
  return dir=>{
    const [right,up,normal]=axes(dir);
    return targets.every(({box,meshes})=>{
      const center=box.getCenter(new Vector3()),size=box.getSize(new Vector3());
      const width=v=>.32*(Math.abs(v.x)*size.x+Math.abs(v.y)*size.y+Math.abs(v.z)*size.z);
      for(const [x,y] of [[0,0],[1,0],[-1,0],[0,1],[0,-1]]){
        ray.set(center.clone().addScaledVector(normal,1800)
          .addScaledVector(right,x*width(right)).addScaledVector(up,y*width(up)),normal.clone().negate());
        ray.far=Infinity;
        const surface=ray.intersectObjects(meshes,false)[0];
        if(!surface)continue;
        ray.far=surface.distance-.001;
        if(!others.some(o=>ray.ray.intersectsBox(o.box)&&ray.intersectObjects(o.meshes,false).length))return true;
      }
      return false;
    });
  };
}
