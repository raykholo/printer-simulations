// A toothed belt clamped at both ends, round four fixed pulleys (routedBelts[] with centres and radii).
// Rebuild the pitch line between moving clamp ends and four fixed pulleys.
function pitch(b,h) {
  const p=b.centres.map(([x,y,moving])=>[x,y+moving*h]);
  const r=b.radii, start=[],end=[], tau=2*Math.PI;
  for(let k=0;k<5;k++){
    const [x,y]=p[k],[u,v]=p[k+1];
    const a=Math.atan2(v-y,u-x)+Math.asin((r[k+1]-r[k])/Math.hypot(u-x,v-y));
    const tangent=([X,Y],R)=>[X-R*Math.sin(a),Y+R*Math.cos(a)];
    start.push(tangent(p[k],r[k]));
    end.push(tangent(p[k+1],r[k+1]));
  }
  const line=[[p[0][0],p[0][1]-31],start[0]];
  for(let k=1;k<=4;k++){
    const [x,y]=p[k], angle=([u,v])=>Math.atan2(v-y,u-x);
    const a=angle(end[k-1]),step=-Math.sign(r[k])*tau;
    const span=((angle(start[k])-a)%step+step)%step;
    const n=Math.max(1,Math.floor(Math.abs(span*r[k])/.5));
    for(let i=0;i<=n;i++){
      const t=a+span*i/n;
      line.push([x+Math.abs(r[k])*Math.cos(t),y+Math.abs(r[k])*Math.sin(t)]);
    }
  }
  line.push(end[4],[p[5][0],p[5][1]+31]);
  return line;
}

export function clampedBelt(b,THREE) {
  const g=new THREE.BufferGeometry(), index=[], stations=[];
  // Installed profile from the 87927 rack. Interpolate back to the
  // free 0.64 mm section beyond the 18 mm captured at each end.
  const pad=[[0,.31,.75]];
  for(let z=.95;z<16;z+=2){
    for(const [offset,r] of b.flank)pad.push([z+offset,r-7.69,.75]);
  }
  pad.push([16.4,.31,.75],[18,.31,.75],[19,.31,.75]);
  stations.push(...pad);
  for(let t=22.1;t<b.length-23.5;t+=2)
    stations.push([t,.18],[t+.3,.71],[t+.95,.71],[t+1.25,.18]);
  stations.push([b.length-19,.31,.75],
    ...pad.filter(([s])=>s>0&&s<=18).map(([s,r,f])=>[b.length-18+s,r,f]));
  if(stations.some(([s],i)=>i && s<=stations[i-1][0])) throw Error("Belt stations out of order");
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
  const [x,y]=b.radial;
  mesh.matrixAutoUpdate=false;
  mesh.matrix.makeBasis(new THREE.Vector3(x,y,0),new THREE.Vector3(0,0,1),new THREE.Vector3(y,-x,0));
  mesh.matrixWorldNeedsUpdate=true;
  let last;
  function update(j) {
    const h=j[b.axis];
    if(last===h) return;
    last=h;
    const path=pitch(b,h);
    let length=0;
    for(let k=1;k<path.length;k++) length+=Math.hypot(path[k][0]-path[k-1][0],path[k][1]-path[k-1][1]);
    let i=0, start=0, len=0, ux,uy;
    for(let k=0;k<n;k++) {
      const [s,h,face]=stations[k], t=s<=19?s:s>=b.length-19?length-b.length+s:
        19+(s-19)*(length-38)/(b.length-38);
      while((!len || t>start+len) && i<path.length-1) {
        start+=len;
        const [a,d]=path[i++]; ux=path[i][0]-a; uy=path[i][1]-d;
        len=Math.hypot(ux,uy); ux/=len; uy/=len;
      }
      const a=path[i-1][0]+ux*(t-start), d=path[i-1][1]+uy*(t-start);
      for(let side=0;side<4;side++) {
        const r=(face!==undefined?(side<2?face:h):(side<2?h:-.46))*b.sign, z=b.z+(side===1||side===2?3:-3);
        for(const q of [2*side,(2*side+7)%8]) P.setXYZ(k*8+q,a-uy*r,d+ux*r,z);
      }
    }
    P.needsUpdate=true;
    g.computeVertexNormals();
  }
  return {mesh,update};
}
