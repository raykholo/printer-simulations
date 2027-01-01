// CAD frame in mm. Chain pins lie on a pair of tangent quarter circles.
// The Z return has a short flat so the last link reaches the upper limit.
export function track(bed,d,s){
  const r=bed?18:15.7, flat=bed?12:0, turn=Math.PI*r
  const first=(400-turn-flat+(bed?169+d:142.56-d))/2
  const t=s-first, bridge=Math.max(0,Math.min(flat,t-turn/2))
  const a=Math.min(Math.PI,Math.max(0,(t-bridge)/r))
  const h=Math.sin(a), c=Math.cos(a)
  const u=Math.min(s,first)+r*h-Math.max(0,t-turn-flat)
  const v=r*(1-c)+bridge
  return bed ? {x:36.3-v,z:269.54+u,dx:-h,dz:c}
             : {x:47-u,z:640+v,dx:-c,dz:h}
}

export function bedFrame(T,id,z){
  const {x,z:h,dx,dz}=track(true,z,id*10-5)
  return new T.Matrix4().set(dx,-dz,0,x, 0,0,-1,221.48, dz,dx,0,h, 0,0,0,1)
}

// Index into the archived samples just outside each anchor. Keep the
// fixed tail and translate the moving tail rigidly, including its crimp.
const lanes={
  'Wire X 1':[166,246,-36.57], 'Wire X 2':[167,247,-35.07],
  'Wire X 3':[167,249,-33.57], 'Wire X 4':[168,250,-32.07],
  'Wire Y stop 1':[176,256,-30.57], 'Wire Y stop 2':[175,256,-29.07],
  'Wire HB-OUT 1':[117,237,217], 'Wire HB-OUT 2':[119,239,220],
  'Wire THB 1':[122,242,223], 'Wire THB 2':[122,242,225.5]
}
export function chainLine(c,j,V,state){
  const bed=c.by==='z', d=j[c.by]
  if(state.last===d) return
  state.last=d
  const [start,end,y]=lanes[c.name], home=c.lines[c.at.indexOf(0)]
  const P=home.map(([x,y,z],i)=>new V(x+(i>end&&!bed?d:0),y,z+(i>end&&bed?d:0)))
  const turn=Math.PI*(bed?18:15.7), flat=bed?12:0
  const first=(400-turn-flat+(bed?169+d:142.56-d))/2
  // Fixed chord count on both arcs. Changing the straight lengths then
  // leaves even the polygonal centreline length unchanged.
  const stops=[0,first,first+turn/2,first+turn/2+flat,first+turn+flat,400]
  const counts=bed?[65,10,4,10,31]:[end-start-32,8,0,8,16]
  let i=start
  for(let k=0;k<5;k++) for(let n=0;n<counts[k];n++){
    const s=stops[k]+(stops[k+1]-stops[k])*n/counts[k]
    const q=track(bed,d,s)
    P[i++].set(q.x,y,q.z)
  }
  const q=track(bed,d,400)
  P[end].set(q.x,y,q.z)
  return P
}

const lengths=new WeakMap()
export function lower(c,P,j){
  if(!P) return
  if(!lengths.has(c)){
    const line=c.lines[c.grid[0].at.indexOf(0)][c.grid[1].at.indexOf(0)]
    lengths.set(c,line.slice(1).reduce((sum,p,i)=>sum+Math.hypot(...p.map((v,k)=>v-line[i][k])),0))
  }
  // Leave both exits upright. Lay slack over towards the door above
  // the head and solve the horizontal excursion for the cut length.
  const peak=Math.max(...P.map(p=>p.z))
  const rise=Math.max(1,peak-800)
  const low=Math.min(rise*.96,c.name==='PTFE feed tube'?51:44)
  const tube=c.name==="PTFE feed tube"
  const weight=P.map((p,i)=>{
    const t=Math.max(0,p.z-800)/rise
    if(t>0) p.z=800+low*t
    if(tube && i>190){
      const h=Math.sin(Math.PI*(i-190)/68)**2*Math.min(1,Math.max(0,(rise-80)/50))
      p.x-=32*h
      p.y-=6*h
    }
    return t*t
  })
  const angle=Math.atan2(87+j.x,177-j.y)-.43
  const dy=Math.sin(angle)
  const dx=-Math.cos(angle)
  let base=0
  const terms=[]
  for(let i=1;i<P.length;i++){
    const a=P[i-1],b=P[i],w=weight[i]-weight[i-1]
    if(w===0){base+=a.distanceTo(b);continue}
    terms.push([a.distanceToSquared(b),2*w*((b.x-a.x)*dx+(b.y-a.y)*dy),w*w])
  }
  const target=lengths.get(c)-base
  let lo=0,hi=350
  for(let k=0;k<25;k++){
    const mid=(lo+hi)/2
    let length=0
    for(const [a,b,d] of terms) length+=Math.sqrt(a+mid*(b+d*mid))
    if(length<target) lo=mid
    else hi=mid
  }
  for(let i=0;i<P.length;i++){
    P[i].x+=dx*lo*weight[i]
    P[i].y+=dy*lo*weight[i]
  }
  return P
}
import {sampleCable as blend} from './routes.js'
export function route(c,j,V,state){
  if(!c.grid)return chainLine(c,j,V,state)
  if(!state.reference){
    const home=blend(c,{x:0,y:0},V,{}).map(p=>p.toArray())
    state.reference={name:c.name,grid:[{at:[0]},{at:[0]}],lines:[[home]]}
  }
  const line=lower(state.reference,blend(c,j,V,state),j)
  if(line)state.points=line
  return line
}
export function carriers(T,chains,moving){
  const links=moving.filter(p=>p.name.match(/^(X|Bed) chain link /)).map(p=>{
    const bed=p.name.startsWith('Bed'),id=Number(p.name.split(' ').at(-1))
    function frame(d){
      if(bed)return bedFrame(T,id,d)
      const {x,z,dx,dz}=track(false,d,id*10-5)
      return new T.Matrix4().makeRotationY(Math.atan2(dz,-dx)).setPosition(x,-32.82,z)
    }
    return {bed,frame,o:p.o,home:frame(0).invert()}
  })
  return j=>{
    for(const p of links){
      p.o.matrix.multiplyMatrices(p.frame(p.bed?j.z:j.y),p.home)
      p.o.matrixWorldNeedsUpdate=true
    }
  }
}

// Bundle stations are distances from the rear spine and tool ties, independently
// of how much wire continues beyond either tie. Expose the coloured ends.
export function wraps(T,scene,objects,cables){
  const material=new T.MeshStandardMaterial({color:0x282931,roughness:.84,side:T.DoubleSide})
  const sleeves=[0,1].map(side=>{
    const members=cables.filter(({c})=>c.wrap?.side===side)
    const mesh=new T.Mesh(new T.BufferGeometry(),material)
    mesh.frustumCulled=false
    scene.add(mesh)
    objects.push({o:mesh,vis:['Cables'],names:['Harness sleeve '+side]})
    return {members,mesh}
  })
  let last
  return ()=>{
    if(!sleeves[0].members[0].points||last===sleeves[0].members[0].points)return
    last=sleeves[0].members[0].points
    for(const {members,mesh} of sleeves){
      const centers=[]
      for(let j=0;j<=60;j++){
        const center=new T.Vector3()
        for(const {c,points} of members){
          const u=c.wrap.start+(c.wrap.end-c.wrap.start)*j/60
          const i=Math.floor(u)
          center.add(points[i].clone().lerp(points[i+1],u-i))
        }
        centers.push(center.divideScalar(members.length))
      }
      mesh.geometry.dispose()
      mesh.geometry=new T.TubeGeometry(new T.CatmullRomCurve3(centers),84,6.6,16,false)
    }
  }
}
