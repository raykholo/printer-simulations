import {delta as paired} from "./arms.mjs";
// Head coordinates are relative to the saved CAD pose. Parallel rods of a
// tower have the same vector but different pivots, even at the glass centre.
export function delta(T, d) {
  if(d.towers[0].pairs) return paired(T,d);
  const V = T.Vector3, M = T.Matrix4;
  function frame(tangent, z) {
    const y = z.clone().cross(tangent).normalize();
    return new M().makeBasis(y.clone().cross(z), y, z);
  }
  const towers = d.towers.map(({axis, vector, feet}) => {
    const v = new V(...vector), tangent = new V(-v.y, v.x, 0).normalize();
    const inverse = frame(tangent, v.clone().normalize()).transpose();
    return {axis, v, tangent, inverse, feet:feet.map(p=>new V(...p))};
  });
  const rise = (v,x,y) => Math.sqrt(d.rod**2-(v.x-x)**2-(v.y-y)**2);
  return {
    // Keep manual moves on the disc and below all three upper switches.
    limit(p, changed) {
      const other = changed==="x" ? "y" : "x";
      if(changed!=="z") {
        const r = Math.sqrt(Math.max(0,d.radius**2-p[other]**2));
        p[changed] = Math.max(-r,Math.min(r,p[changed]));
      }
      for(const {v} of towers)
        p.z = Math.min(p.z, d.home + v.z - rise(v,p.x,p.y));
    },
    solve(j,turn) {
      const arms = [];
      for(const {axis,v,tangent,inverse,feet} of towers) {
        const h = rise(v,j.x,j.y);
        j[axis] = j.z+h-v.z;
        turn[axis] = j[axis]*d.deg_per_mm;
        const n = new V(v.x-j.x,v.y-j.y,h).normalize();
        // The upper joint swings about its screw, then tilts about
        // the perpendicular hinge. This fixes roll about the tube.
        const rotation = frame(tangent,n).multiply(inverse);
        for(const foot of feet) {
          const shift = foot.clone().sub(foot.clone().applyMatrix4(rotation));
          shift.add(new V(j.x,j.y,j.z));
          arms.push(rotation.clone().setPosition(shift));
        }
      }
      return arms;
    }
  };
}
