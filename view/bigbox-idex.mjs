import {path} from './channels.mjs';

export function coupled(axes,x,mode){
  const [lo,hi]=axes.x.limits,[a,b]=axes.u.limits;
  if(hi-lo!==b-a)throw Error('Unequal carriage strokes');
  return mode==='Copy'?a+x-lo:b-(x-lo);
}

export function panel(axes,rows,hand,dirty,params){
  const controls=document.createElement('section');
  document.querySelector('#axes').before(controls);
  controls.innerHTML="<h2>Configuration</h2>";
  for(const [key,row] of Object.entries(rows)){
    const [min,max]=axes[key].limits;
    Object.assign(row.slider,{min,max,step:0.01,value:hand[key]});
  }
  function choice(key,values){
    const select=document.createElement('select');
    select.setAttribute('aria-label',key);
    for(const [id,label] of Object.entries(values))select.add(new Option(label,id));
    if(Object.hasOwn(values,params.get(key)))select.value=params.get(key);
    select.style.cssText='width:100%;padding:.4em;margin-bottom:.45em;border-radius:6px';
    select.onchange=()=>{
      const u=new URL(location.href);
      u.searchParams.set(key,select.value);
      location.assign(u);
    };
    controls.append(select);
  }
  choice('variant',{bowden:'Bowden',direct:'Direct'});
  choice('finish',{white:'White as Greg built it',birch:'Birch',blue:'Acrylic colours · Sapphire',red:'Acrylic colours · Chilli',grey:'Acrylic colours · Slate'});
  const modes=['Single','Copy','Mirror'], buttons=[];
  let mode='Single';
  function link(){
    if(mode!=='Single'){
      hand.u=coupled(axes,hand.x,mode);
      rows.u.slider.value=hand.u;
    }
    dirty();
  }
  for(const label of modes){
    const b=document.createElement('button');
    b.textContent=label;
    b.setAttribute('aria-pressed',String(mode===label));
    b.onclick=()=>{
      mode=label;
      for(const btn of buttons)btn.setAttribute('aria-pressed',String(btn===b));
      rows.u.slider.disabled=mode!=='Single';
      if(mode==='Single')hand.u=rows.u.slider.value=axes.u.start;
      link();
    };
    buttons.push(b);
    controls.append(b);
  }
  rows.x.slider.addEventListener('input',link);
  const guide=document.createElement('a');
  guide.href='../guides/bigbox-idex/';
  guide.textContent='Conversion guide';
  guide.style.cssText='display:block;margin-top:.6em';
  controls.append(guide);
}

export function finish(m,g,key){
  const names='^('+m.panels.map(s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|')+')$';
  const tint={blue:[.02,.14,.64],red:[.68,.035,.02],grey:[.16,.19,.24]};
  if(key!=='birch'){
    m.finishes.unshift(Object.hasOwn(tint,key)?{names,kind:'clear',tone:tint[key]}:{names,kind:'plastic',rough:.26});
    return;
  }
  m.wood={face:[.73,.48,.26],edge:[.38,.18,.06],strength:1,level:true};
  const panels=new Set(m.panels);
  for(const node of g.nodes){
    if(!panels.has(node.name))continue;
    const pr=g.meshes[node.mesh].primitives[0];
    const tone=/ face$/.test(node.name)?m.wood.face:m.wood.edge;
    const material=g.materials.push({pbrMetallicRoughness:{baseColorFactor:[...tone,1],metallicFactor:0}})-1;
    node.mesh=g.meshes.push({primitives:[{...pr,material}]})-1;
  }
}

export function throughChain(points,c,j,Vector3){
  if(!points||!c.carrier)return points;
  const {first,last,channel}=c.carrier,track=path({...chain(channel),offset:twice(channel.offset)},2*j[c.by]).map(p=>p.map(x=>x/2));
  // Fan the leads into the cheeks over the last 24 mm of free wire.
  // Leave both physical terminals fixed even on the short probe tails.
  for(const [start,step] of [[first,-1],[last,1]]){
    const dy=channel.offset[1]-points[start].y;
    let distance=0;
    for(let k=start+step;k>0&&k<points.length-1;k+=step){
      distance+=Math.abs(points[k].x-points[k-step].x)+Math.abs(points[k].z-points[k-step].z);
      if(distance>=24)break;
      const t=distance/24;
      points[k].y+=dy*(1-t*t*(3-2*t));
    }
  }
  for(let k=first;k<=last;k++){
    const t=(k-first)/(last-first)*(track.length-1),i=Math.min(Math.floor(t),track.length-2);
    points[k].fromArray(track[i]).lerp(new Vector3(...track[i+1]),t-i);
  }
  return points;
}

// Move the tooth profile around the common external tangents. The object's
// own transform still carries the complete loop with the gantry.
export function movingLoop(T,mesh,b,parts){
  if(!b.name.startsWith('IDEX X belt '))return;
  const side=b.axis==='x'?'left':'right';
  const drive=parts.find(p=>p.name==='GT2 '+side).spin;
  const end=parts.find(p=>p.name==='X return '+side+' 1').spin.at;
  const [cx,cy]=drive.at, d=Math.abs(end[1]-cy), sign=Math.sign(end[1]-cy);
  const teeth=Math.round(180/Math.abs(drive.rate)),a=teeth/Math.PI,r=6.8;
  const theta=Math.acos((a-r)/d),span=Math.sqrt(d*d-(a-r)**2);
  const arc=2*r*theta,length=2*span+arc+2*a*(Math.PI-theta);
  const count=Math.round(length/2),pitch=length/count;
  const phase=teeth===16 ? .19+(theta-Math.PI/2)*16/(2*Math.PI):0;
  const section=teeth===16?[[.2,.18],[.39,.8],[.61,.8],[.8,.18]]:[[.16,.18],[.35,.8],[.65,.8],[.84,.18]];
  const n=4*count,points=new Float32Array(n*12),indices=[];
  for(let k=0;k<n;k++)for(let i=0;i<4;i++){
    const j=(k+1)%n,p=4*k+i,q=4*k+(i+1)%4;
    indices.push(p,q,4*j+i,q,4*j+(i+1)%4,4*j+i);
  }
  const geometry=new T.BufferGeometry(),station=new T.BufferAttribute(points,3);
  const position=new T.BufferAttribute(new Float32Array(indices.length*3),3);
  geometry.setAttribute('position',position);
  mesh.geometry=geometry;mesh.frustumCulled=false;
  let last;
  return distance=>{
    if(distance===last)return;
    last=distance;
    for(let k=0;k<n;k++){
      const [fraction,depth]=section[k%4];
      const s=((Math.floor(k/4)+fraction+phase)*pitch+distance*Math.sign(drive.rate*drive.axis[2])+length)%length;
      let u=0,radius=a,t=-theta;
      if(s<span){
        u=s*d/span;radius+=s*(r-a)/span;
      }else if(s<span+arc){
        u=d;radius=r;t+=(s-span)/r;
      }else if(s<2*span+arc){
        const f=(s-span-arc)/span;
        u=d*(1-f);radius=r+f*(a-r);t=theta;
      }else t=theta+(s-2*span-arc)/a;
      for(let i=0;i<4;i++){
        const h=radius+(i===0||i===3 ? .55:-depth);
        station.setXYZ(k*4+i,cx-sign*h*Math.sin(t),cy+sign*(u+h*Math.cos(t)),end[2]+(i<2?-3:3));
      }
    }
    for(let i=0;i<indices.length;i++)position.copyAt(i,station,indices[i]);
    position.needsUpdate=true;
    geometry.computeVertexNormals();
  };
}

// Use the shared 20 mm solver in pitch units for the BigBox 10 mm links.
import {pose as solve} from './chains.mjs';
const twice=p=>p.map(x=>2*x);
const scaled=new WeakMap();
function chain(s){
  if(!scaled.has(s))scaled.set(s,{...s,start:twice(s.start),end:twice(s.end),
    links:s.links.map(l=>({...l,a:twice(l.a),b:twice(l.b)}))});
  return scaled.get(s);
}
export function pose(s,d){
  return solve(chain(s),2*d).map(l=>({...l,from:l.from.map(x=>x/2),to:l.to.map(x=>x/2),pin:l.pin.map(x=>x/2)}));
}
export function carriers(T,specs,moving){
  const nodes=new Map(moving.map(p=>[p.name,p.o]));
  return j=>{
    for(const s of specs){
      const u=new T.Vector3(...s.u),v=new T.Vector3(...s.v),axis=u.clone().cross(v);
      const point=([x,y])=>u.clone().multiplyScalar(x).addScaledVector(v,y);
      for(const l of pose(s,j[s.axis])){
        const o=nodes.get(l.name),m=o.matrix.makeRotationAxis(axis,l.rotation);
        m.setPosition(point(l.from).sub(point(l.pin).applyMatrix4(m)));
        o.matrixWorldNeedsUpdate=true;
      }
    }
  };
}
export const fixed=(c,points,j,V)=>throughChain(points,c,j,V);
export const axes=['x','u','y','z'];
export const geometry='model.glb.gz';
export function load(base,packed,q){
  return packed(base+(q.get('variant')==='direct'?'direct':'bowden')+'.json.gz','json');
}
