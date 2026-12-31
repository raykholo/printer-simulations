export function harness(THREE,cables,S,everything,spec){
// Short dark tape bands around the parallel conductors. Use the actual
// tube centres so the wraps turn with the fold at every slider position.
function tapeHarness(names,indices) {
  const members=names.map(name=>cables.find(l=>l.c.name===name));
  const material=new THREE.MeshStandardMaterial({color:0x30363c,roughness:.7});
  const group=new THREE.Group(), bands=indices.map(()=>{
    const band=new THREE.Mesh(new THREE.CylinderGeometry(1,1,1,16),material);
    group.add(band);
    return band;
  });
  S.add(group);
  everything.push({o:group,vis:names[0].startsWith("X stop")?["Wiring","End stops"]:["Wiring"],names:["Harness tape"]});
  const center=(l,k)=>{
    const p=new THREE.Vector3(),v=new THREE.Vector3();
    for(let i=0;i<l.K;i++)p.add(v.fromArray(l.g.attributes.position.array,3*((l.c.bend+k)*l.K+i)));
    return p.divideScalar(l.K);
  };
  return ()=>{
    indices.forEach((k,i)=>{
      const a=center(members[0],k), b=center(members.at(-1),k);
      const y=center(members[0],k+1).sub(center(members[0],k-1)).normalize();
      const x=b.clone().sub(a).normalize(), z=x.clone().cross(y).normalize();
      const band=bands[i];
      band.position.lerpVectors(a,b,.5);
      band.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,y,z));
      band.scale.set(a.distanceTo(b)/2+1,4,1.45);
    });
  };
}
// spec: [{"names": the parallel leads, "at": their points from the bend}]
const wraps=spec.map(s=>tapeHarness(s.names,s.at));
return ()=>wraps.forEach(update=>update());
}
