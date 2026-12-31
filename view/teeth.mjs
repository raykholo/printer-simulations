// Each phase is the displacement of the native inner contour in CAD mm.
// Adjacent phases interpolate until a full pitch repeats at the same location.
export function makeDrive(b, group, read) {
  if (!group || group.children.length !== 1 || b.phases.length !== 7)
    throw new Error("Incomplete belt " + b.name);
  const mesh=group.children[0], position=mesh.geometry.attributes.position;
  const home=position.array.slice(), poses=[new Float32Array(home.length),...b.phases.map(read)];
  if (poses.some(p=>p.length!==home.length)) throw new Error("Belt vertex count");
  mesh.frustumCulled=false;
  let last;
  return {
    update(j) {
      const phase=((j[b.axis]*b.rate*4)%8+8)%8;
      if (phase===last) return;
      last=phase;
      // Phase 3 to 4 crosses the profile seam. Wrap by one pitch.
      const k=Math.floor(phase), t=k===3?+(phase>3.5):phase-k;
      const a=poses[k], c=poses[(k+1)%8];
      for(let i=0;i<home.length;i++) position.array[i]=home[i]+(1-t)*a[i]+t*c[i];
      position.needsUpdate=true;
    }
  };
}
