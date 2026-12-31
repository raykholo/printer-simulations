// A delta whose paired arms have their own pivots, pins and tower offsets (machine.delta.towers[].pairs). First built for the SeeMeCNC Orion.
// Inverse kinematics in the factory frame. The sliders read bed coordinates.
export function delta(T,d) {
  const V=T.Vector3, M=T.Matrix4, up=new V(0,0,1);
  function basis(x,z) {
    const a=x.clone().normalize(), b=z.clone().cross(x).normalize();
    return new M().makeBasis(a,b,a.clone().cross(b));
  }
  function about(r,p,offset) {
    return r.setPosition(p.clone().add(offset).sub(p.clone().applyMatrix4(r)));
  }
  function height(t,x,y) {
    return t.offset[2]+d.glass+Math.sqrt(d.rod**2-(x+t.offset[0])**2-(y+t.offset[1])**2);
  }
  return {
    limit(p,axis) {
      if(axis!=="z") {
        const other=axis==="x"?"y":"x";
        const bound=Math.floor(10*Math.sqrt(Math.max(0,d.radius**2-p[other]**2)))/10;
        p[axis]=Math.min(bound,Math.max(-bound,p[axis]));
      }
      let lo=d.low, hi=d.high;
      for(const t of d.towers) {
        const h=height(t,p.x,p.y);
        lo=Math.max(lo,t.limits[0]-h);
        hi=Math.min(hi,t.limits[1]-h);
      }
      p.z=Math.max(Math.ceil(lo*10)/10,Math.min(p.z,Math.floor(hi*10)/10));
    },
    solve(j,turn) {
      const q=new V(j.x,j.y,j.z), nozzle=q.clone().add(new V(...d.tip)), arms=[];
      for(const t of d.towers) {
        const h=nozzle.z-d.glass+height(t,nozzle.x,nozzle.y);
        j[t.axis]=turn[t.axis]=h;
        const lift=up.clone().multiplyScalar(h);
        for(const a of t.pairs) {
          const l=new V(...a.lower), u=new V(...a.upper), v=u.clone().sub(l);
          const w=v.clone().add(lift).sub(q), shaft=new V(...a.shaft).normalize();
          const pin=new V(...a.pin).projectOnPlane(shaft).normalize();
          const projected=w.clone().projectOnPlane(shaft);
          const sine=v.dot(pin)/projected.length();
          const side=Math.sign(v.clone().cross(shaft).dot(pin));
          projected.normalize();
          const rotated=projected.clone().cross(shaft).multiplyScalar(side*Math.sqrt(1-sine*sine))
            .addScaledVector(projected,sine);
          const bar=basis(w,rotated).multiply(basis(v,pin).transpose());
          const joint=basis(shaft,rotated).multiply(basis(shaft,pin).transpose());
          arms.push(about(bar,l,q),about(joint.clone(),l,q),about(joint,u,lift));
        }
      }
      return arms;
    }
  };
}
