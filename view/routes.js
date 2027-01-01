import {follow} from "./follow.mjs";
import {path} from "./channels.mjs";
import {bowline} from "./bowline.mjs";
import {clampedBelt} from "./clamped.mjs";
import {serviceBow} from "./service.mjs";
// Grid order is outer axis first. Preserve the single-axis lerp (including
// its floating point operation order) for existing recordings.
export function sampleCable(c,j,Vector3,state) {
  if(c.bow!==undefined) return bowline(c,j,Vector3,state);
  
  if(c.route){
    const key=c.byAxes.map(a=>j[a]).join();
    if(state.was===key) return;
    state.was=key;
    return follow(c,j,c.channels).map(p=>new Vector3(...p));
  }
  if(c.channel){
    const d=j[c.by];
    if(state.was===d) return;
    state.was=d;
    return path(c.channel,d).map(p=>new Vector3(...p));
  }
  if(c.offsets) return sampleOffsets(c,j,Vector3,state);
  const axes=c.grid||[c], values=axes.map(a=>Math.max(a.at[0],Math.min(a.at.at(-1),j[a.by])));
  if(c.guide) values.push(j.x,j.y);
  if(state.was && values.every((v,k)=>Math.abs(v-state.was[k])<.02)) return;
  state.was=values;
  function blend(lines,k) {
    const {at}=axes[k], v=values[k];
    let i=1;
    while(i<at.length-1 && at[i]<v) i++;
    const s=(v-at[i-1])/(at[i]-at[i-1]);
    const row=n=>k+1===axes.length ? lines[n].map(p=>new Vector3(...p)) : blend(lines[n],k+1);
    const A=row(i-1), B=row(i);
    return A.map((p,m)=>p.lerp(B[m],s));
  }
  const P=blend(c.lines,0);
  // A tube to a delta's nozzle: only the free span below the first eye goes along.
  if(c.guide) for(let k=0;k<c.guide;k++) {
    const f=k/c.guide, w=1-f*f*(3-2*f);
    P[k].x+=j.x*w; P[k].y+=j.y*w;
  }
  return c.service?serviceBow(P,c.service,Vector3):P;
}

// A toothed belt between two clamps. The CAD supplies the pitch line at
// rest and which points translate. Distance from the first clamp labels
// the same tooth through all seven wraps, even as the straight runs change.
export function routedBelt(b,THREE) {
  if(b.centres) return clampedBelt(b,THREE);
  const g=new THREE.BufferGeometry(), index=[], stations=[[0,.18]];
  for(let t=.3;t<b.length-1.4;t+=2)
    stations.push([t,.18],[t+.3,.83],[t+.95,.83],[t+1.25,.18]);
  stations.push([b.length,.18]);
  // Four sides of the strip with separate normals at the edges.
  const n=stations.length;
  for(let i=0;i<n-1;i++) for(let s=0;s<8;s+=2) {
    const a=i*8+s;
    index.push(a,a+1,a+9,a,a+9,a+8);
  }
  for(const a of [0,(n-1)*8]) index.push(a,a+2,a+4,a,a+4,a+6);
  const P=new THREE.BufferAttribute(new Float32Array(24*n),3);
  g.setAttribute("position",P); g.setIndex(index);
  const mesh=new THREE.Mesh(g,new THREE.MeshStandardMaterial({color:b.colour,side:THREE.DoubleSide}));
  mesh.frustumCulled=false;
  let lastX,lastY;
  function update({x,y}) {
    if(lastX===x && lastY===y) return;
    lastX=x; lastY=y;
    const path=b.path.map(([u,v,dx,dy])=>[u+dx*x,v+dy*y]);
    let i=0, start=0, len=0, ux,uy;
    for(let k=0;k<n;k++) {
      const [t,h]=stations[k];
      while((!len || t>start+len) && i<path.length-1) {
        start+=len;
        const [a,d]=path[i++]; ux=path[i][0]-a; uy=path[i][1]-d;
        len=Math.hypot(ux,uy); ux/=len; uy/=len;
      }
      const a=path[i-1][0]+ux*(t-start), d=path[i-1][1]+uy*(t-start);
      for(let side=0;side<4;side++) {
        const r=(side<2?h:-.62)*b.sign, z=b.z+(side===1||side===2?3:-3);
        for(const q of [2*side,(2*side+7)%8]) P.setXYZ(k*8+q,a-uy*r,d+ux*r,z);
      }
    }
    P.needsUpdate=true;
    g.computeVertexNormals();
  }
  return {mesh,update};
}

// The other way to write a lead that bends with two axes: its shape along
// the first axis, plus offsets from that shape along a second one.
function sampleOffsets(c,j,Vector3,state) {
  const tracks=[c,c.offsets], values=tracks.map(a=>Math.max(a.at[0],Math.min(a.at.at(-1),j[a.by])));
  if(state.was && values.every((v,k)=>Math.abs(v-state.was[k])<.02)) return;
  state.was=values;
  const [P,D]=tracks.map(({at,lines},k)=>{
    let i=1;
    while(i<at.length-1 && at[i]<values[k]) i++;
    const s=(values[k]-at[i-1])/(at[i]-at[i-1]);
    return lines[i-1].map((p,m)=>new Vector3(...p).lerp(new Vector3(...lines[i][m]),s));
  });
  return P.map((p,k)=>p.add(D[k]));
}
