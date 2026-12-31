// The 2014 assembly already has teeth. Carry those vertices round the
// two tangent runs and both half circles in the belt's local XY plane.
export function loop(T,g){
  const long=g.name==='GT2 1189', span=long?283.5:82.35;
  const pitch=(long?610:200), radius=(pitch-2*span)/(2*Math.PI);
  const half=Math.PI*radius;
  const world=new T.Matrix4().fromArray(g.m), local=world.clone().invert();
  const axis=Math.abs(g.m[10])<.01&&Math.abs(g.m[9])>.9?'x':'y';
  // Positive travel follows the upper X run and the lower Y run.
  const sign=long?(axis==='x'?g.m[0]:-g.m[1])*g.m[6]:axis==='x'?-1:1;
  const mesh=g.clipObject.children[0],{position,normal}=mesh.geometry.attributes;
  mesh.frustumCulled=false;
  const v=new T.Vector3(),n=new T.Vector3();
  const records=new Float64Array(position.count*7);
  for(let i=0;i<position.count;i++){
    v.fromBufferAttribute(position,i).applyMatrix4(local);
    n.fromBufferAttribute(normal,i).transformDirection(local);
    const dx=v.x-Math.max(0,Math.min(span,v.x));
    const a=Math.atan2(dx,v.y);
    const s=v.x<0?pitch+a*radius:v.x>span?span+a*radius:
      v.y>=0?v.x:2*span+half-v.x;
    const c=Math.cos(a),b=Math.sin(a);
    records.set([s,Math.hypot(dx,v.y),v.z,c*n.x-b*n.y,b*n.x+c*n.y,n.z,i],7*i);
  }
  let prior;
  return j=>{
    const shift=j[axis]*sign;
    if(prior===shift)return;
    prior=shift;
    for(let k=0;k<records.length;k+=7){
      const s=((records[k]+shift)%pitch+pitch)%pitch;
      let x,a;
      if(s<span){x=s;a=0;}
      else if(s<span+half){x=span;a=(s-span)/radius;}
      else if(s<2*span+half){x=2*span+half-s;a=Math.PI;}
      else{x=0;a=(s-pitch)/radius;}
      const c=Math.cos(a),b=Math.sin(a),r=records[k+1],i=records[k+6];
      v.set(x+b*r,c*r,records[k+2]).applyMatrix4(world);
      n.set(c*records[k+3]+b*records[k+4],-b*records[k+3]+c*records[k+4],records[k+5]).transformDirection(world);
      position.setXYZ(i,v.x,v.y,v.z);
      normal.setXYZ(i,n.x,n.y,n.z);
    }
    position.needsUpdate=normal.needsUpdate=true;
  };
}
