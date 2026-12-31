// Real surfaces: bare and brushed aluminium, powder coat, anodised, printed plastic with its layers. No picture files, all drawn by the graphics card.
// machine.json: "finishes": [{"names": "^Side", "colours": [[r,g,b]], "kind": "aluminium", "tone": [r,g,b], "along": "z", "strength": 1}], linear colours.
// names (a pattern) and colours (as in model.glb) say which parts; give one or both. The first entry that fits a part's colour wins.
// kind: aluminium (plain bare metal, no lines), brushed (lines along `along`, only where a photo of the real part shows them), polished, anodised, powder, printed (layers across `along`, `layer` mm high), rubber.
// clear = see-through acrylic, stronger where it is seen from the side. plastic = smooth moulded plastic, steel = plain steel.
// tone = the new colour. Every entry needs a photo of the real machine behind it.
const near=(a,b)=>a&&b&&a.every((v,i)=>Math.abs(v-b[i])<.004), KINDS={
  aluminium:{metal:.92,rough:.42,cloud:1}, brushed:{metal:.92,rough:.38,lines:1.7}, polished:{metal:.95,rough:.16}, anodised:{metal:.65,rough:.46,grain:.5},
  powder:{metal:0,rough:.52,grain:1}, printed:{metal:0,rough:.5,layers:1}, rubber:{metal:0,rough:.93,grain:.6},
  clear:{metal:0,rough:.06}, plastic:{metal:0,rough:.42}, steel:{metal:.9,rough:.30}};
export function finishes(list,model){
  const all=list.map(f=>{if(!KINDS[f.kind]) throw new Error(`finishes: no kind "${f.kind}"`); return {...f,is:f.names&&new RegExp(f.names)}});
  return (name,m)=>{const c=model.materials[m]?.pbrMetallicRoughness?.baseColorFactor?.slice(0,3); return all.findIndex(f=>(!f.is||f.is.test(name))&&(!f.colours||f.colours.some(x=>near(x,c)))&&(f.is||f.colours))};
}
const HEAD=`varying vec3 vHome; varying vec3 vHomeN; uniform vec3 fAlong; uniform float fStrength, fLayer;
float fh(vec2 p){p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x*p.y*7.13+p.x*3.7);}
float fn(vec2 p){vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(fh(i),fh(i+vec2(1,0)),f.x),mix(fh(i+vec2(0,1)),fh(i+vec2(1,1)),f.x),f.y);}
float fTone=1., fRough=0.; vec3 fTilt=vec3(0.);
`;
// q: millimetres on the part's own face. q.x runs along the lines, q.y across them.
const FACE=`
 vec3 fa=abs(vHomeN), fu, fv;
 if(fa.z>fa.x&&fa.z>fa.y){fu=vec3(1,0,0); fv=vec3(0,1,0);} else if(fa.x>fa.y){fu=vec3(0,1,0); fv=vec3(0,0,1);} else {fu=vec3(1,0,0); fv=vec3(0,0,1);}
 if(abs(dot(fv,fAlong))>.5){vec3 t=fu; fu=fv; fv=t;}
 vec2 q=vec2(dot(vHome,fu),dot(vHome,fv)); float px=max(length(dFdx(q)),length(dFdy(q)));
`;
const LINES=`
 float fine=mix(fn(vec2(q.x*.09,q.y*13.)),.5,smoothstep(.03,.12,px)), mid=mix(fn(vec2(q.x*.02+7.,q.y*3.1)),.5,smoothstep(.12,.6,px)), wide=fn(vec2(q.x*.006+3.,q.y*.22)), cloud=fn(q*.013+41.);
 float far=smoothstep(.15,.7,px);      // close up only the fine lines of the tool show, from afar the sheet's broad ones
 float l=((fine-.5)*.17+(mid-.5)*.08+(wide-.5)*.075*far+(cloud-.5)*.12)*fStrength;
 fTone=1.+l; fRough=(mid-.5)*.12+(wide-.5)*.05+(cloud-.5)*.10; fTilt=fv*((fine-.5)*.11+(mid-.5)*.03+(wide-.5)*.05*far)*fStrength+fu*(cloud-.5)*.05;
`;
// plain bare metal: only a very faint unevenness, so that a big plate does not look like a mirror or like plastic
const CLOUD=`
 float c=fn(q*.013+41.)-.5; fTone=1.+c*.05*fStrength; fRough=c*.05*fStrength;
`;
const GRAIN=`
 float e=.12, fade=1.-smoothstep(.10,.45,px); vec2 s=q*1.9;
 float h0=fn(s)+.5*fn(s*2.3+9.), hx=fn(s+vec2(e,0))+.5*fn((s+vec2(e,0))*2.3+9.), hy=fn(s+vec2(0,e))+.5*fn((s+vec2(0,e))*2.3+9.);
 fTilt=-(fu*(hx-h0)+fv*(hy-h0))*.55*fade*fStrength; fTone=1.+((h0-.75)*.05*fade+(fn(q*.02+5.)-.5)*.035)*fStrength; fRough=(h0-.75)*.10*fade;
`;
const LAYERS=`
 float up=dot(vHome,fAlong), flat_=smoothstep(.75,.95,abs(dot(normalize(vHomeN),fAlong)));
 vec2 r=vec2(q.x+q.y,q.x-q.y)*.7071; float side=up/fLayer, top=r.x/.45, c=mix(side,top,step(.5,flat_)), w=fwidth(c), see=1.-smoothstep(.25,.8,w);
 float row=fh(vec2(floor(c),3.)), band=fn(vec2(up*.55,1.)), wave=cos(6.2832*c);
 fTone=1.+(-.13*(.5+.5*wave)*see+(row-.5)*.10*see+(band-.5)*.07*(1.-flat_))*fStrength; fRough=(row-.5)*.18*see;
 fTilt=mix(fAlong,fu*.7071,step(.5,flat_))*sin(6.2832*c)*.32*see*fStrength;
`;
export function finishLook(material,f){
  const k=KINDS[f.kind]; if(f.tone) material.color.setRGB(...f.tone); material.metalness=k.metal; material.roughness=f.rough??k.rough; material.side=2;
  if(f.opacity!=null){material.opacity=f.opacity; material.transparent=true; material.depthWrite=false}
  if(f.kind==="clear"){material.transparent=true; material.depthWrite=false; material.opacity=1; if(!f.tone) material.color.setRGB(.86,.93,.96);
    material.customProgramCacheKey=()=>"finish clear"; material.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace("#include <normal_fragment_maps>","#include <normal_fragment_maps>\n {float g=1.-abs(dot(normalize(normal),normalize(vViewPosition))); diffuseColor.a=mix(.13,.62,g*g*g);}")}; return}
  const body=k.lines?LINES:k.layers?LAYERS:k.grain?GRAIN:k.cloud?CLOUD:"", a=f.along||(k.layers?"z":"");
  material.customProgramCacheKey=()=>"finish "+(k.lines?"lines":k.layers?"layers":k.grain?"grain":k.cloud?"cloud":"plain");
  material.onBeforeCompile=s=>{
    s.uniforms.fAlong={value:[+(a==="x"),+(a==="y"),+(a==="z")]}; s.uniforms.fStrength={value:(f.strength??1)*(k.lines||k.grain||1)}; s.uniforms.fLayer={value:f.layer??.3};
    s.vertexShader="varying vec3 vHome; varying vec3 vHomeN;\n"+s.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\n vHome=position; vHomeN=normal;");
    s.fragmentShader=HEAD+s.fragmentShader.replace("#include <color_fragment>","#include <color_fragment>\n{"+FACE+body+"}\n diffuseColor.rgb*=fTone;")
      .replace("#include <roughnessmap_fragment>","#include <roughnessmap_fragment>\n roughnessFactor=clamp(roughnessFactor+fRough,.08,1.);")
      .replace("#include <normal_fragment_maps>","#include <normal_fragment_maps>\n normal=normalize(normal+(viewMatrix*vec4(fTilt,0.)).xyz);");
  };
}
