// Birch plywood: grain on the sheets' faces, plies on their cut edges. No picture files, all drawn by the graphics card.
// machine.json: "wood": {"face": [r,g,b], "edge": [r,g,b], "tone": [r,g,b], "strength": 1, "level": true}, linear colours; face and edge as in model.glb (one colour, or a list of them), tone = the face's new colour, strength = how clearly the grain shows. level = on upright sheets the grain runs level, else along the longer side. Take all three from the maker's photo.
const near=(a,b)=>a&&b&&a.every((v,i)=>Math.abs(v-b[i])<.004);
const any=(w,c)=>Array.isArray(w?.[0])?w.some(x=>near(x,c)):near(w,c);      // one colour or a list of them
export function woodMaterials(wood,model){
  const kind=new Map();
  model.materials.forEach((m,i)=>{const c=m.pbrMetallicRoughness?.baseColorFactor?.slice(0,3); if(any(wood.face,c)) kind.set(i,"face"); else if(any(wood.edge,c)) kind.set(i,"edge")});
  return kind;
}
// Which way a sheet lies: its normal is the direction with the most surface, the grain runs along its longer side.
export function sheetFrame(prims,name,THREE,level){
  const areas=new Map(), a=new THREE.Vector3(), b=new THREE.Vector3(), c=new THREE.Vector3(), ax=[0,1,2].map(i=>new THREE.Vector3().setComponent(i,1));
  for(const [P,,I] of prims) for(let k=0;k<I.length;k+=3){a.fromArray(P,I[k]*3); b.fromArray(P,I[k+1]*3).sub(a); c.fromArray(P,I[k+2]*3).sub(a); b.cross(c); const s=b.length(); if(s<1e-6) continue; b.divideScalar(s);
    if((Math.abs(b.x)>.01?b.x:Math.abs(b.y)>.01?b.y:b.z)<0) b.negate(); const key=b.toArray().map(v=>Math.round(v*50)).join(); const e=areas.get(key); if(e) e.s+=s; else areas.set(key,{s,n:b.clone()})}
  const n=[...areas.values()].reduce((p,q)=>q.s>p.s?q:p).n; let u=null, long=-1;
  for(const x of ax){const t=x.clone().addScaledVector(n,-x.dot(n)); if(t.length()<.3) continue; t.normalize(); let lo=1/0, hi=-1/0; for(const [P] of prims) for(let k=0;k<P.length;k+=3){const d=P[k]*t.x+P[k+1]*t.y+P[k+2]*t.z; if(d<lo) lo=d; if(d>hi) hi=d} if(hi-lo>long+.5){long=hi-lo; u=t}}
  if(level&&Math.abs(n.z)<.5) u=new THREE.Vector3(-n.y,n.x,0).normalize();
  let h=7; for(const ch of name) h=(h*31+ch.charCodeAt(0))%9973;
  return {u,v:n.clone().cross(u),n,at:[h%97*41,h%89*37]};      // every sheet is cut from another place
}
export function grainOf(P,f){
  const out=new Float32Array(P.length), dot=(k,q)=>P[k]*q.x+P[k+1]*q.y+P[k+2]*q.z;
  for(let k=0;k<P.length;k+=3){out[k]=dot(k,f.u)+f.at[0]; out[k+1]=dot(k,f.v)+f.at[1]; out[k+2]=dot(k,f.n)}
  return out;
}
const NOISE=`
float wh(vec2 p){p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x*p.y*7.13+p.x*3.7);}
float wn(vec2 p){vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(wh(i),wh(i+vec2(1,0)),f.x),mix(wh(i+vec2(0,1)),wh(i+vec2(1,1)),f.x),f.y);}
`;
const FACE=`
 vec2 g=vGrain.xy; float px=max(length(dFdx(g)),length(dFdy(g)));
 float hill=wn(g*vec2(.0038,.015))*1.0+wn(g*vec2(.010,.045)+9.)*.26+wn(g*vec2(.035,.12)+31.)*.05;      // the growth rings are a landscape, cut level: long waves, and arches at its tops
 float r=hill*17.+g.y*.075, w=fwidth(r), s=fract(r);
 float ring=smoothstep(0.,.72,s)*(1.-smoothstep(.86-min(w,.1),1.,s)); ring=mix(ring,.45,smoothstep(.25,.8,w));      // slowly darker, then a quick step back
 float strong=.45+.9*wn(vec2(floor(r)*7.3,g.x*.006));
 float fibre=mix(wn(g*vec2(.07,2.6)),.5,smoothstep(.12,.5,px)), fleck=smoothstep(.80,.93,wn(g*vec2(.22,1.9)+57.))*(1.-smoothstep(.2,.9,px)), cloud=wn(g*vec2(.007,.02)+77.);
 float dark=ring*strong*.36+(fibre-.5)*.13+fleck*.20+(cloud-.5)*.20;
 diffuseColor.rgb*=mix(vec3(1.06),vec3(.60,.44,.30),clamp(dark*woodStrength+.06,0.,1.));
`;
const EDGE=`
 float ply=vGrain.z/1.3, pw=fwidth(ply), odd=smoothstep(.5-pw,.5+pw,abs(fract(ply*.5)*2.-1.));
 float burn=wn(vGrain.xy*.35)*.5+wn(vGrain.xy*vec2(.05,.05)+5.)*.5;
 diffuseColor.rgb*=mix(1.,mix(.8,1.45,odd),1.-smoothstep(.3,1.,pw))*(.75+.6*burn);
`;
export function woodLook(material,kind,wood){
  if(kind==="face"&&wood.tone) material.color.setRGB(...wood.tone); if(kind==="face") material.roughness=.72;
  material.customProgramCacheKey=()=>"wood "+kind;
  material.onBeforeCompile=s=>{
    s.vertexShader="attribute vec3 grain; varying vec3 vGrain;\n"+s.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\n vGrain=grain;");
    s.uniforms.woodStrength={value:wood.strength??1}; s.fragmentShader="varying vec3 vGrain; uniform float woodStrength;\n"+NOISE+s.fragmentShader.replace("#include <color_fragment>","#include <color_fragment>\n{"+(kind==="face"?FACE:EDGE)+"}");
  };
}
