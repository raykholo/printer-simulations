// The feeler is tangent to a 6 mm rod. Allow 0.02 mm for the tessellation.
export function follower(y) {
  const d=101.625-y, h=418-399.807
  return Math.max(0,12-(Math.atan2(d,h)-Math.asin(3.02/Math.hypot(h,d)))*180/Math.PI)
}

// The inspection views and the browser share the same optional triangles.
export function displayMeshes(rise=0) {
  const result=[], tau=2*Math.PI
  function sweep(group,colour,count,steps,point) {
    const vertices=[], faces=[]
    for(let i=0;i<=steps;i++) for(let j=0;j<count;j++){
      vertices.push(point(i,j*tau/count))
      if(i===steps) continue
      const a=i*count+j,b=i*count+(j+1)%count
      faces.push([a,b,b+count],[a,b+count,a+count])
    }
    result.push({group,colour,vertices,faces})
  }
  const teal=0x008c94, black=0x34373b
  function reel(profile,colour) {
    sweep("Filament",colour,144,profile.length-1,(i,a)=>{
      const [r,y]=profile[i]
      return [r*Math.sin(a),y,144.6+rise/2+r*Math.cos(a)]
    })
  }
  reel([[32.1,185],[32.1,252],[100,252],[100,249],[36,249],[36,188],
        [100,188],[100,185],[32.1,185]].reverse(),black)
  const wind=[[36,188],[88,188]]
  for(let i=0;i<21;i++) for(let j=0;j<=10;j++){
    const a=(j/10-.5)*Math.PI
    wind.push([88+1.425*Math.cos(a),189.5+i*2.89+1.425*Math.sin(a)])
  }
  reel([...wind,[88,249],[36,249],[36,188]],teal)
  // Leave tangentially on the left, straighten into the feeder at X -126.1.
  sweep("Filament",teal,16,97,(i,a)=>{
    if(i===97) return [-126.1+1.425*Math.cos(a),192.25+1.425*Math.sin(a),211.4+rise]
    const t=i/96,u=1-t
    const x=-56*u**3-3*94*u*u*t-126.1*t*t*(3*u+t)
    const z=(77+rise/2)*u**3+3*(108+rise/2)*u*u*t+3*(119+.67*rise)*u*t*t+(143+rise)*t**3
    const theta=Math.atan2(31*u*u+(22+.34*rise)*u*t+(24+.33*rise)*t*t,-38*u*u-64.2*u*t)
    const r=1.425*Math.cos(a)
    return [x+r*Math.sin(theta),189.5+2.75*(1-u**3)+1.425*Math.sin(a),z-r*Math.cos(theta)]
  })
  const wall=Array.from({length:81},(_,i)=>{
    const t=i/80
    return [14+7*Math.sin(t*tau-.4)+3*t,t*38]
  })
  const section=[[0,0],...wall,...wall.slice(3).reverse().map(([r,z])=>[r-1.15,z]),[0,1.425]]
  sweep("Vase",teal,144,section.length-1,(i,a)=>{
    const [r,z]=section[i], fluted=r?r+.72*Math.cos(12*a-z/6):0
    return [65+fluted*Math.cos(a),-81+fluted*Math.sin(a),232.2+rise+z]
  })
  return result
}

export function accessories(T,scene,items,rise) {
  const groups={}
  for(const name of ["Filament","Vase"]){
    const o=groups[name]=new T.Group()
    scene.add(o)
    items.push({o,vis:[name],names:[name]})
  }
  for(const {group,colour,vertices,faces} of displayMeshes(rise)){
    const g=new T.BufferGeometry()
    g.setAttribute("position",new T.Float32BufferAttribute(vertices.flat(),3))
    g.setIndex(faces.flat())
    g.computeVertexNormals()
    groups[group].add(new T.Mesh(g,new T.MeshStandardMaterial({color:colour,roughness:.39,side:T.DoubleSide})))
  }
  return z=>{groups.Vase.position.z=z}
}
