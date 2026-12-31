// Solve a U bend of constant-pitch links between the measured end pins.
// The straight portions share the remaining length as the carriage travels.
function angles(n, middle, width) {
  return Array.from({length:n}, (_,i) =>
    Math.PI*Math.max(0, Math.min(1, .5+(i+.5-middle)/width)));
}
const add = (a,b) => [a[0]+b[0], a[1]+b[1]];
const sub = (a,b) => [a[0]-b[0], a[1]-b[1]];
const unit = a => [Math.cos(a), Math.sin(a)];
const angle = ([x,y]) => Math.atan2(y,x);
export function pose(spec, d) {
  const {links, start, end, sign, startMoves} = spec;
  const shift = [sign*d,0];
  const from = startMoves ? add(start,shift) : start;
  const to = startMoves ? end : add(end,shift);
  const lengths = links.map(l => Math.hypot(...sub(l.b,l.a)));
  const n=links.length, [u,v]=sub(to,from);
  const total = a => a.map((x,i)=>unit(x).map(q=>q*lengths[i])).reduce(add,[0,0]);
  let middle=(n+u/20)/2, width=Math.PI*v/40;
  // Ease out small deviations from a semicircle in the parked assembly.
  const weight=Math.max(0,1-Math.abs(d)/30);
  const prior=links.map(l=>angle(sub(l.b,l.a)));
  const nominal=angles(n,(n+(end[0]-start[0])/20)/2,Math.PI*(end[1]-start[1])/40);
  const correction=prior.map((a,i)=>weight*angle(unit(a-nominal[i])));
  const shape=(m,w)=>angles(n,m,w).map((a,i)=>a+correction[i]);
  for(let k=0;k<14;k++){
    const a=shape(middle,width), sum=total(a);
    const [dx,dy]=sub([u,v],sum);
    if(Math.hypot(dx,dy)<.00001){
      let p=from;
      return links.map((link,i)=>{
        const q=add(p,unit(a[i]).map(x=>x*lengths[i]));
        const item={name:link.name,from:p,to:q,rotation:a[i]-prior[i],pin:link.a};
        p=q;
        return item;
      });
    }
    const h=.0001;
    const [x,y]=sub(total(shape(middle+h,width)),sum);
    const [z,w]=sub(total(shape(middle,width+h)),sum);
    const det=x*w-y*z;
    if(Math.abs(det)<1e-12) break;
    middle+=h*(w*dx-z*dy)/det;
    width+=h*(x*dy-y*dx)/det;
  }
  throw Error('Carrier cannot reach '+spec.axis+' '+d);
}

export function carriers(THREE, specs, moving) {
  const nodes=new Map(moving.map(p=>[p.name,p.o]));
  const vector=(s,xy)=>new THREE.Vector3(...s.u).multiplyScalar(xy[0])
    .addScaledVector(new THREE.Vector3(...s.v),xy[1]);
  return j=>{
    for(const s of specs){
      const axis=new THREE.Vector3(...s.u).cross(new THREE.Vector3(...s.v));
      for(const l of pose(s,j[s.axis])){
        const o=nodes.get(l.name), m=o.matrix;
        m.makeRotationAxis(axis,l.rotation);
        const offset=vector(s,l.from).sub(vector(s,l.pin).applyMatrix4(m));
        if(s.axis==='x') offset.z+=j.z;
        m.setPosition(offset);
        o.matrixWorldNeedsUpdate=true;
      }
    }
  };
}
