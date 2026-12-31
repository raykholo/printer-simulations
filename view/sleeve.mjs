// Update the shared guide sleeve in millimetres from the home position.
export function headSleeve(T,scene,items,model,read,spec){
  if(!spec)return ()=>{};
  const prim=model.meshes[model.nodes[spec.node].mesh].primitives[0];
  const g=new T.BufferGeometry(), home=read(prim.attributes.POSITION);
  const p=new T.BufferAttribute(home.slice(),3);
  g.setAttribute("position",p);
  g.setIndex(new T.BufferAttribute(read(prim.indices),1));
  const o=new T.Mesh(g,new T.MeshStandardMaterial({color:0x2c3136,roughness:.85,side:T.DoubleSide}));
  o.frustumCulled=false;
  scene.add(o);
  items.push({o,vis:["Wiring"],names:["Head sleeve"]});
  return j=>{
    for(let i=0;i<p.count;i++){
      const r=Math.floor(i/18);
      for(let a=0;a<2;a++){
        const k=i*3+a+1;
        p.array[k]=home[k]+spec.x[r][a]*j.x+spec.z[r][a]*j.z;
      }
    }
    p.needsUpdate=true;
    g.computeVertexNormals();
  };
}
