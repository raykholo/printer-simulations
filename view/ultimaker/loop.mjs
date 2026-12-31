// Coordinates in the loop plane. The advancing straight is at negative
// transverse coordinate. Only the running face receives a tread.
export function timing(material, T, loop) {
  const a=new T.Vector3(...loop.a), u=new T.Vector3(...loop.b).sub(a)
  const length=u.length()
  u.normalize()
  const v=new T.Vector3(...loop.axis).cross(u)
  const phase={value:0}
  const compile=material.onBeforeCompile
  material.customProgramCacheKey=()=> 'um3-running-face'
  material.onBeforeCompile=(s,renderer)=>{
    compile.call(material,s,renderer)
    Object.assign(s.uniforms,{
      beltA:{value:a},beltU:{value:u},beltV:{value:v},
      beltSpan:{value:length},beltMove:phase
    })
    s.vertexShader='uniform vec3 beltA,beltU,beltV; varying vec2 beltXY;\n'+s.vertexShader.replace(
      '#include <begin_vertex>',`#include <begin_vertex>
      beltXY=vec2(dot(position-beltA,beltU),dot(position-beltA,beltV));`)
    s.fragmentShader='varying vec2 beltXY; uniform float beltSpan,beltMove;\n'+s.fragmentShader.replace(
      '#include <color_fragment>',`#include <color_fragment>
      {
        float x=beltXY.x,y=beltXY.y,l=beltSpan;
        float r=length(vec2(x-clamp(x,0.,l),y));
        // Ten teeth around either half pulley. Round the number on the
        // two straights together to keep the pattern continuous at home.
        float n=floor(l+.5);
        float t=(y<0.?x:l*2.-x)*.5*n/l+(y<0.?0.:10.);
        if(x>l)t=n*.5+atan(x-l,-y)*3.18309886;
        if(x<0.)t=n+10.+atan(-x,y)*3.18309886;
        float crest=smoothstep(-.45,.45,cos(6.2831853*(t-.5*beltMove)));
        float fade=1.-smoothstep(.35,1.3,length(fwidth(beltXY)));
        diffuseColor.rgb*=mix(1.,mix(.32,1.6,crest),fade*(1.-smoothstep(6.2,6.45,r)));
      }`)
  }
  return j=>{phase.value=j[loop.driver]}
}
