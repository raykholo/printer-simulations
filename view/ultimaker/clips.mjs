// Find the point on the sleeve polyline at the bore spacing from the tube.
// Of the two intersections take the one with least tilt from the normal plane.
export function frameAt(THREE, a, b, i) {
  const t=a[i+1].clone().sub(a[i-1]).normalize()
  const span=13.5
  let best=Infinity, normal
  const d=new THREE.Vector3(), u=new THREE.Vector3()
  for(let j=1;j<b.length;j++) {
    d.subVectors(a[i], b[j-1])
    u.subVectors(b[j],b[j-1])
    const l=u.length()
    if(!l || d.length()>span+l) continue
    u.divideScalar(l)
    const h=d.dot(u)
    const det=span*span-d.lengthSq()+h*h
    if(det<0) continue
    for(const q of [h-Math.sqrt(det),h+Math.sqrt(det)]) {
      if(q<0 || q>l) continue
      const y=d.clone().addScaledVector(u,-q).normalize()
      const tilt=Math.abs(y.dot(t))
      if(tilt<best) { best=tilt; normal=y }
    }
  }
  if(!normal) throw new Error('Sleeve outside clip at '+i)
  const x=normal.clone().cross(t).normalize()
  const z=x.clone().cross(normal)
  const base=a[i].clone().addScaledVector(normal,-span).sub(z)
  return new THREE.Matrix4().makeBasis(x,normal,z).setPosition(base)
}

export function followClips(THREE, groups, cables, rules) {
  for (const {node,tube,sleeve,index} of rules) {
    const part=groups.get('p'+node)
    const a=cables.find(c=>c.c.name===tube).points
    const b=cables.find(c=>c.c.name===sleeve).points
    const target=frameAt(THREE,a,b,index)
    const home=new THREE.Matrix4().fromArray(part.m)
    part.clipObject.matrix.multiplyMatrices(target,home.invert())
    part.clipObject.matrixWorldNeedsUpdate=true
  }
}
