export function threaded(material, cuts) {
  const n=cuts.length;
  material.customProgramCacheKey=()=>"mkvs-threads-"+n;
  material.onBeforeCompile=s=>{
    const pack=fn=>({value:new Float32Array(cuts.flatMap(fn))});
    Object.assign(s.uniforms,{
      screwOrigin:pack(t=>[...t.origin,t.radius]),
      screwAxis:pack(t=>[...t.direction,t.pitch]),
      screwEnds:pack(t=>[...t.span,t.starts*(t.left?-1:1),t.internal?-1:1])
    });
    s.vertexShader="varying vec3 screwP; varying mat3 screwFrame;\n"+s.vertexShader.replace("#include <begin_vertex>",
      "#include <begin_vertex>\n screwP=position; screwFrame=normalMatrix;");
    s.fragmentShader=`varying vec3 screwP; varying mat3 screwFrame;
      uniform vec4 screwOrigin[${n}], screwAxis[${n}], screwEnds[${n}];\n`+
      s.fragmentShader.replace("#include <color_fragment>",`#include <color_fragment>
      vec3 screwTilt=vec3(0.);
      for(int j=0;j<${n};++j) {
        vec3 w=screwAxis[j].xyz, p=screwP-screwOrigin[j].xyz;
        vec3 u=normalize(cross(w,abs(w.z)<.9?vec3(0.,0.,1.):vec3(1.,0.,0.)));
        float z=dot(w,p), r=length(p-z*w), pitch=screwAxis[j].w;
        vec4 ends=screwEnds[j];
        float onSurface=step(abs(r-screwOrigin[j].w),.09*screwOrigin[j].w)*step(ends.x,z)*step(z,ends.y);
        float phase=fract(z/pitch-ends.z*atan(dot(p,cross(w,u)),dot(p,u)+1.e-7)/6.2831853);
        float fade=smoothstep(.22,.6,fwidth(z)/pitch);
        float ridge=abs(2.*phase-1.);
        diffuseColor.rgb*=mix(1.,mix(.38+.74*smoothstep(.04,.8,ridge),.76,fade),onSurface);
        screwTilt+=w*ends.w*sign(phase-.5)*smoothstep(.02,.22,ridge)*(1.-smoothstep(.65,.98,ridge))*onSurface*(1.-fade);
      }`).replace("#include <normal_fragment_maps>",`#include <normal_fragment_maps>
      normal=normalize(normal+screwFrame*screwTilt);`);
  };
}
