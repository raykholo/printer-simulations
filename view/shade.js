// Soft shade in corners, gaps and around screw heads, so parts of one colour stay apart. Measured from the depth of the picture, then laid over it.
// Only solid parts of the machine count (layer 1); glass, glows, lamps and the printed part are left as they are.
import * as THREE from "three";
const quadV=`varying vec2 vUv; void main(){vUv=uv; gl_Position=vec4(position.xy,0.,1.);}`;
const POS=`uniform sampler2D tDepth; uniform vec2 px; uniform vec2 lens; uniform float near, far; varying vec2 vUv;
float dz(vec2 u){float d=texture2D(tDepth,u).x; return near*far/(far-d*(far-near));}      // millimetres in front of the eye
vec3 at(vec2 u){float z=dz(u); return vec3((u*2.-1.)*lens*z,-z);}`;
const AO=POS+`
float hash(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
float ring(vec3 P,vec3 N,float R,float turn){float s=0.; vec2 k=R/(-P.z*lens*2.);
 for(int i=0;i<11;i++){float a=(float(i)+turn)/11., t=a*18.85+turn*6.2832; vec3 v=at(vUv+vec2(cos(t),sin(t))*k*sqrt(a))-P; float d=dot(v,v), f=max(0.,1.-d/(R*R*1.6)); s+=f*max(0.,dot(v,N)/sqrt(d+1e-6)-.10);}
 return s/11.;}
vec3 face(vec2 u,vec3 P){vec3 l=P-at(u-vec2(px.x,0)), r=at(u+vec2(px.x,0))-P, b=P-at(u-vec2(0,px.y)), t=at(u+vec2(0,px.y))-P; return normalize(cross(abs(l.z)<abs(r.z)?l:r,abs(b.z)<abs(t.z)?b:t));}
float bend(vec2 o,vec3 P){vec3 a=at(vUv-o), b=at(vUv+o); if(max(abs(a.z-P.z),abs(b.z-P.z))>-P.z*.006) return 0.; return dot(face(vUv+o,b)-face(vUv-o,a),vec3(sign(o),0.));}      // how far the surface turns away on both sides
void main(){float d=texture2D(tDepth,vUv).x; if(d>=1.){gl_FragColor=vec4(1.,0.,0.,1.); return;}
 vec3 P=at(vUv), N=face(vUv,P); float edge=smoothstep(.7,1.4,max(bend(vec2(px.x*2.,0),P),bend(vec2(0,px.y*2.),P)));   // whole pixels: half a pixel lies between two and drew stripes over flat plates
 float turn=hash(gl_FragCoord.xy), z=-P.z;
 float small=ring(P,N,clamp(z*.0075,.35,9.),turn), big=ring(P,N,clamp(z*.034,1.5,45.),fract(turn+.5));
 gl_FragColor=vec4(clamp(1.-small*1.55,0.,1.)*clamp(1.-big*1.25,0.,1.),edge,0.,1.);}`;
const LAY=POS+`uniform sampler2D tShade; uniform float strength;
void main(){float d=texture2D(tDepth,vUv).x; if(d>=1.) discard; float z=dz(vUv), s=0., w=0.;
 for(int y=-2;y<=2;y++) for(int x=-2;x<=2;x++){vec2 u=vUv+vec2(x,y)*px; float k=exp(-abs(dz(u)-z)/(z*.0025)); s+=k*texture2D(tShade,u).r; w+=k;}
 float a=mix(1.,s/w,strength), e=texture2D(tShade,vUv).g; gl_FragColor=vec4(pow(vec3(a),vec3(1.,.97,.94))*(.5+.045*e),1.);}      // laid on twice (see blending), so .5 leaves the picture as it is and an outer edge can catch some light`;
export function shader(R,S,cam,strength=.95){
  const mk=(f,u,more)=>new THREE.ShaderMaterial({vertexShader:quadV,fragmentShader:f,uniforms:u,depthTest:false,depthWrite:false,toneMapped:false,...more}), common={tDepth:{value:null},px:{value:new THREE.Vector2()},lens:{value:new THREE.Vector2()},near:{value:cam.near},far:{value:cam.far}};
  const ao=mk(AO,common), lay=mk(LAY,{...common,tShade:{value:null},strength:{value:strength}},{transparent:true,blending:THREE.CustomBlending,blendSrc:THREE.DstColorFactor,blendDst:THREE.SrcColorFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor});
  const flat=new THREE.MeshBasicMaterial({side:THREE.DoubleSide,colorWrite:false}), Q=new THREE.Scene(), eye=new THREE.OrthographicCamera(-1,1,1,-1,0,1), full=new THREE.Mesh(new THREE.PlaneGeometry(2,2),ao); full.frustumCulled=false; Q.add(full);
  const size=new THREE.Vector2(); let deep=null, out=null, cost=0, slow=false;
  const room=()=>{R.getSize(size); const k=Math.min(1.5,R.getPixelRatio()), w=Math.max(1,Math.round(size.x*k)), h=Math.max(1,Math.round(size.y*k)); if(deep?.width===w&&deep.height===h) return; deep?.dispose(); out?.dispose();
    deep=new THREE.WebGLRenderTarget(w,h); deep.depthTexture=new THREE.DepthTexture(w,h,THREE.UnsignedIntType); out=new THREE.WebGLRenderTarget(w,h,{depthBuffer:false}); common.tDepth.value=deep.depthTexture; lay.uniforms.tShade.value=out.texture; common.px.value.set(1/w,1/h)};
  // moving = more pictures follow at once. A slow computer gets the shade only when the picture stands still.
  return (moving,dt)=>{
    if(moving&&dt){cost=cost*.9+dt*.1; if(!slow&&cost>.055) slow=true} R.render(S,cam); if(slow&&moving) return;
    room(); const h=Math.tan(cam.fov*Math.PI/360); common.lens.value.set(h*cam.aspect,h); common.near.value=cam.near; common.far.value=cam.far;
    const mask=cam.layers.mask, clear=R.autoClear, over=S.overrideMaterial; cam.layers.set(1); S.overrideMaterial=flat; R.setRenderTarget(deep); R.clear(); R.render(S,cam); cam.layers.mask=mask; S.overrideMaterial=over;
    full.material=ao; R.setRenderTarget(out); R.render(Q,eye); full.material=lay; R.setRenderTarget(null); R.autoClear=false; R.render(Q,eye); R.autoClear=clear;
  };
}
