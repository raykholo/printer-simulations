// Screw threads, drawn on the smooth shaft by the graphics card. The model stays a plain cylinder.
// machine.json: "threads": [{"names": "^Lead screw$", "d": 8, "pitch": 2, "starts": 4, "axis": "z", "from": 10, "to": 300, "left": false}]
// names = the parts, d = outside diameter in mm, pitch = from one crest to the next. starts (1), axis (the part's longest side), from and to (the whole part, in the model's mm along that axis) and left (right-handed) only where they differ.
// a slanted one: "direction": [x,y,z] and "at": a point on its middle line, instead of axis; from and to count along that direction.
export function threadFrame(prims,t){
  if(t.direction){const l=Math.hypot(...t.direction), W=t.direction.map(x=>x/l), i=W.map(Math.abs).indexOf(Math.min(...W.map(Math.abs))), e=[0,1,2].map(k=>+(k===i)), X=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]], c=X(W,e), m=Math.hypot(...c), U=c.map(x=>x/m), V=X(W,U), at=t.at, dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]; return {U,V,W,cu:dot(at,U),cv:dot(at,V)}}      // a slanted screw
  const lo=[1/0,1/0,1/0], hi=[-1/0,-1/0,-1/0]; for(const [P] of prims) for(let k=0;k<P.length;k++){const i=k%3; if(P[k]<lo[i]) lo[i]=P[k]; if(P[k]>hi[i]) hi[i]=P[k]}
  const size=hi.map((v,i)=>v-lo[i]), w=t.axis?"xyz".indexOf(t.axis):size.indexOf(Math.max(...size)), u=(w+1)%3, v=(w+2)%3;
  return {u,v,w,tilt:t.tilt,cu:t.at?.[u]??(lo[u]+hi[u])/2,cv:t.at?.[v]??(lo[v]+hi[v])/2};
}
export function threadCoords(P,f){const out=new Float32Array(P.length); if(f.W){const {U,V,W}=f; for(let k=0;k<P.length;k+=3){const x=P[k],y=P[k+1],z=P[k+2]; out[k]=x*U[0]+y*U[1]+z*U[2]-f.cu; out[k+1]=x*V[0]+y*V[1]+z*V[2]-f.cv; out[k+2]=x*W[0]+y*W[1]+z*W[2]} return out}
  if(f.tilt){
    const a=f.tilt,b=Math.sqrt(1-a*a);
    for(let k=0;k<P.length;k+=3){
      out[k]=b*P[k]+a*P[k+2]-f.cu;
      out[k+1]=P[k+1]-f.cv;
      out[k+2]=b*P[k+2]-a*P[k];
    }
    return out;
  }
  for(let k=0;k<P.length;k+=3){out[k]=P[k+f.u]-f.cu; out[k+1]=P[k+f.v]-f.cv; out[k+2]=P[k+f.w]} return out}
export function threadLook(material,t,f){
  const axis=f.W||[0,0,0]; if(!f.W) axis[f.w]=1; if(f.tilt){axis[0]=-f.tilt; axis[2]=Math.sqrt(1-f.tilt*f.tilt)} const n=t.starts||1;
  material.customProgramCacheKey=()=>"thread";
  material.onBeforeCompile=s=>{
    Object.assign(s.uniforms,{threadAxis:{value:axis},threadSize:{value:[t.d/2,t.pitch]},threadStarts:{value:t.left?-n:n},threadEnds:{value:[t.from??-1e6,t.to??1e6]}});
    s.vertexShader="attribute vec3 grain; uniform vec3 threadAxis; varying vec3 vThread, vAxis;\n"+s.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\n vThread=grain; vAxis=mat3(modelViewMatrix)*threadAxis;");
    s.fragmentShader="varying vec3 vThread, vAxis; uniform vec2 threadSize, threadEnds; uniform float threadStarts; float threadOn, threadP, threadFar;\n"+s.fragmentShader
      .replace("#include <color_fragment>",`#include <color_fragment>
 { float z=vThread.z, r=length(vThread.xy); threadFar=smoothstep(.22,.6,length(vec2(dFdx(z),dFdy(z)))/threadSize.y);
   threadP=fract(z/threadSize.y-threadStarts*atan(vThread.y,vThread.x)/6.2831853);
   threadOn=step(abs(r-threadSize.x),threadSize.x*.09)*step(threadEnds.x,z)*step(z,threadEnds.y);
   float deep=1.-abs(threadP*2.-1.); diffuseColor.rgb*=mix(1.,mix(mix(1.12,.38,smoothstep(.25,.95,deep)),.76,threadFar),threadOn); }`)
      .replace("#include <normal_fragment_maps>",`#include <normal_fragment_maps>
 { vec3 a=normalize(vAxis); float flat_=1.-abs(dot(normal,a)); float side=threadP<.5?1.:-1.; float crest=smoothstep(.12,.2,min(threadP,1.-threadP))*(1.-smoothstep(.42,.49,min(threadP,1.-threadP)));
   normal=normalize(normal+a*side*crest*1.1*threadOn*(1.-threadFar)*step(.5,flat_)); }`);
  };
}
