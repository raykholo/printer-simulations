// The page selects this optional sleeve implementation with its import map.
import {move} from './layers.mjs'
import {timing} from './loop.mjs'

export function headSleeve(T,scene,items,model,read,spec){
  const item=name=>items.find(g=>g.names.includes(name)).o
  const tube=item('Bowden 3').children[0], sleeve=item('2187 sleeve').children[0]
  for(const name of ['Bowden 3','Bowden 91']){
    const m=item(name).children[0].material
    Object.assign(m,{transparent:true,opacity:.31,depthWrite:false})
  }
  const lights=items.find(g=>g.names.some(n=>/^198[56]_/.test(n))).o
  for(const [x,z] of [[-134,194],[134,150],[0,352]]){
    const light=new T.PointLight(0xdbe6ff,16500,455,2)
    light.position.set(x,-145,z+(x===0?spec.rise:spec.rise/2))
    lights.add(light)
  }
  // Finish rules attach separate materials to the dial and diffuser.
  for(const mesh of lights.children){
    if(!mesh.isMesh)continue
    mesh.material.emissive.copy(mesh.material.color)
    mesh.material.emissiveIntensity=1.15
  }
  const dial=item('1245')
  for(const mesh of dial.children){
    const m=mesh.material
    if(m?.color && Math.abs(m.color.r-.55834)<.0001){
      m.emissive.copy(m.color)
      m.emissiveIntensity=1.35
    }
  }
  const drive=Object.entries(spec.loops).flatMap(([name,path])=>item(name).children.map(mesh=>{
    mesh.material=mesh.material.clone()
    return timing(mesh.material,T,path)
  }))
  // Each cross-section in the shared cable renderer has twelve sides.
  function centre(mesh,i){
    const p=mesh.geometry.attributes.position
    return new T.Vector3().fromBufferAttribute(p,12*i)
      .lerp(new T.Vector3().fromBufferAttribute(p,12*i+6),.5)
  }
  const seat=new T.Vector3(4.925,0,-14.035857)
  const offset=new T.Vector3(0,0,-5.8).sub(seat)
  const clips=spec.clips.map(({name,index,m})=>({
    o:item(name),i:index,inverse:new T.Matrix4().fromArray(m).invert()
  }))
  const hand={...spec.start}
  document.querySelector('#axes').addEventListener('input',e=>{
    const k=[...document.querySelectorAll('#axes input')].indexOf(e.target)
    if(k>=0&&k<3)e.target.value=move(spec.layers,hand,'xyz'[k],+e.target.value)
  },true)
  return j=>{
    for(const update of drive)update(j)
    for(const {o,i,inverse} of clips){
      const a=centre(tube,i),d=centre(sleeve,i).sub(a).normalize()
      const t=centre(tube,i+1).sub(centre(tube,i-1)).normalize()
      const cross=t.cross(d).normalize()
      const x=cross.clone().multiplyScalar(offset.z).addScaledVector(d,offset.x).normalize()
      const y=d.clone().cross(cross),z=x.clone().cross(y)
      const target=new T.Matrix4().makeBasis(x,y,z)
      target.setPosition(a.sub(seat.clone().applyMatrix4(target)))
      o.matrix.multiplyMatrices(target,inverse)
      o.matrixWorldNeedsUpdate=true
    }
  }
}
