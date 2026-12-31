// Sample the three excursions in Travel.glb independently. Each joint
// rotates on just one excursion. The X group also translates with Z.
export function sliders(G, motion, read, everything) {
  const tracks=new Map(), anim=G.animations[0];
  for(const {target,sampler} of anim.channels){
    if(!tracks.has(target.node)) tracks.set(target.node,{});
    tracks.get(target.node)[target.path]=read(anim.samplers[sampler].output);
  }
  const parts=new Map(everything.flatMap(e=>e.names.map(n=>[n,e.o])));
  const skins=[], links=[];
  for(const p of motion.parts){
    const node=G.nodes[p.n], o=parts.get(p.name);
    if(p.bone!==undefined) links.push([o,p.bone]);
    if(node.skin===undefined) continue;
    if(o.children.length!==1) throw Error("Expected separate mesh for "+p.name);
    const mesh=o.children[0], {position,normal}=mesh.geometry.attributes;
    mesh.frustumCulled=false;
    const a=G.meshes[node.mesh].primitives[0].attributes;
    skins.push({position,normal,P:position.array.slice(),N:normal.array.slice(),
      ids:read(a.JOINTS_0),weights:read(a.WEIGHTS_0),joints:G.skins[node.skin].joints});
  }
  const axes=Object.entries(motion.frames);
  let previous;
  return j=>{
    const spans=axes.map(([a,steps])=>{
      let i=1;
      while(i<steps.length-1 && steps[i][0]<j[a]) i++;
      const [lo,l]=steps[i-1],[hi,h]=steps[i];
      return [l,h,Math.min(1,Math.max(0,(j[a]-lo)/(hi-lo)))];
    });
    const matrices=new Map();
    function matrix(id){
      if(matrices.has(id)) return matrices.get(id);
      const {translation,rotation}=tracks.get(id)||{};
      function sample(track,n,i,base=0){
        let v=base;
        if(track) for(const [l,h,w] of spans)
          v+=track[n*l+i]*(1-w)+track[n*h+i]*w-base;
        return v;
      }
      let x=sample(rotation,4,0),y=sample(rotation,4,1),z=sample(rotation,4,2),w=sample(rotation,4,3,1);
      const s=2/(x*x+y*y+z*z+w*w);
      const m=[1-s*(y*y+z*z),s*(x*y-z*w),s*(x*z+y*w),sample(translation,3,0),
        s*(x*y+z*w),1-s*(x*x+z*z),s*(y*z-x*w),sample(translation,3,1),
        s*(x*z-y*w),s*(y*z+x*w),1-s*(x*x+y*y),sample(translation,3,2)];
      matrices.set(id,m);
      return m;
    }
    for(const [o,id] of links){
      o.matrix.set(...matrix(id),0,0,0,1);
      o.matrixWorldNeedsUpdate=true;
    }
    if(previous&&axes.every(([a])=>previous[a]===j[a]))return;
    previous={...j};
    for(const {position,normal,P,N,ids,weights,joints} of skins){
      const pose=joints.map(matrix);
      for(let i=0,k=0;i<P.length;i+=3,k+=4){
        const a=pose[ids[k]], b=pose[ids[k+1]], u=weights[k], v=weights[k+1];
        for(let r=0;r<3;r++){
          const h=4*r, x=a[h]*u+b[h]*v, y=a[h+1]*u+b[h+1]*v, z=a[h+2]*u+b[h+2]*v;
          position.array[i+r]=x*P[i]+y*P[i+1]+z*P[i+2]+a[h+3]*u+b[h+3]*v;
          normal.array[i+r]=x*N[i]+y*N[i+1]+z*N[i+2];
        }
      }
      position.needsUpdate=normal.needsUpdate=true;
    }
  };
}


// The shared reader handles all mesh data. The GLB also stores rotations,
// joint numbers and weights as tightly packed four-component vectors.
export function animationReader(bytes,G,start,attribute){
  function read(i){
    const a=G.accessors[i];
    if(a.type!=="VEC4")return attribute(i);
    const view=G.bufferViews[a.bufferView];
    const Type={5126:Float32Array,5123:Uint16Array}[a.componentType];
    if(!Type||view.byteStride||a.normalized)throw Error("Invalid animation accessor "+i);
    return new Type(bytes.buffer,bytes.byteOffset+start+(view.byteOffset||0)+(a.byteOffset||0),4*a.count);
  }
  return read;
}
export function animate(bytes,G,start,attribute,spec,moving){
  return sliders(G,spec,animationReader(bytes,G,start,attribute),moving);
}
