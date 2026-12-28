// Screw threads, drawn on the smooth shaft by the graphics card. The model stays a plain cylinder.
// machine.json: "threads": [{"names": "^Lead screw$", "d": 8, "pitch": 2, "starts": 4, "axis": "z", "from": 10, "to": 300, "left": false}]
// names = the parts, d = outside diameter in mm, pitch = from one crest to the next. starts (1), axis (the part's longest side), from and to (the whole part, in the model's mm along that axis) and left (right-handed) only where they differ.
export function threadFrame(prims,t){
  const lo=[1/0,1/0,1/0], hi=[-1/0,-1/0,-1/0]; for(const [P] of prims) for(let k=0;k<P.length;k++){const i=k%3; if(P[k]<lo[i]) lo[i]=P[k]; if(P[k]>hi[i]) hi[i]=P[k]}
  const size=hi.map((v,i)=>v-lo[i]), w=t.axis?"xyz".indexOf(t.axis):size.indexOf(Math.max(...size)), u=(w+1)%3, v=(w+2)%3;
  return {u,v,w,cu:t.at?.[u]??(lo[u]+hi[u])/2,cv:t.at?.[v]??(lo[v]+hi[v])/2};
}
export function threadCoords(P,f){const out=new Float32Array(P.length); for(let k=0;k<P.length;k+=3){out[k]=P[k+f.u]-f.cu; out[k+1]=P[k+f.v]-f.cv; out[k+2]=P[k+f.w]} return out}
export function threadLook(material,t,f){
  const axis=[0,0,0]; axis[f.w]=1; const n=t.starts||1;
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
