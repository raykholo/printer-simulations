// The film: a studio, and shots as plain functions of time. film.frame(n) draws frame n; the same n always gives the same picture
const {THREE:T,S,R,cam,everything,pose,bed,box,fanAngle}=sim, V=(x,y,z)=>new T.Vector3(x,y,z), clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)), mix=(a,b,k)=>a+(b-a)*k, ease=k=>{k=clamp(k); return k*k*(3-2*k)}, soft=k=>{k=clamp(k); return k*k*k*(k*(6*k-15)+10)};
export const FPS=30; const BG=0x181c1f;
// ---------- studio
for(const o of [...S.children]) if(o.isLight) S.remove(o); S.remove(S.children.find(o=>o.isMesh&&o.material?.isMeshBasicMaterial&&o.material.map));
R.setClearColor(BG,1); S.background=new T.Color(BG); R.toneMappingExposure=1.0; R.shadowMap.enabled=true; R.shadowMap.type=T.VSMShadowMap;
{const E=new T.Scene(); E.background=new T.Color(0x07090b); const panel=(w,h,x,y,z,i)=>{const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color:new T.Color(i,i,i*1.03),side:T.DoubleSide})); m.position.set(x,y,z); m.lookAt(0,0,0); E.add(m)};
 panel(9,5,-2,-4,8,7); panel(3,9,-9,-3,2,5); panel(2.2,9,9,2,2.5,6); panel(9,2,0,9,4,3.5); panel(10,10,0,0,-9,.35); S.environment=sim.pm.fromScene(E,.03).texture; S.environmentIntensity=.55}
const C=box.getCenter(V(0,0,0)), D=box.getSize(V(0,0,0)); const key=new T.DirectionalLight(0xfff6ec,1.9); key.position.copy(C).add(V(-260,-420,640)); key.target.position.copy(C); key.castShadow=true; key.shadow.mapSize.set(4096,4096); key.shadow.radius=5; key.shadow.blurSamples=16; key.shadow.bias=-.0004; key.shadow.normalBias=.6; Object.assign(key.shadow.camera,{left:-330,right:330,top:330,bottom:-330,near:100,far:1500}); S.add(key,key.target);
const rim=new T.DirectionalLight(0xbcd6ff,1.5); rim.position.set(420,520,300); S.add(rim); const low=new T.DirectionalLight(0xffffff,.0); low.position.set(-120,-260,-500); S.add(low);
for(const g of everything) g.o.traverse(o=>{if(o.isMesh&&!o.isInstancedMesh){o.castShadow=o.receiveShadow=true}}); bed.traverse(o=>{if(o.isMesh){o.receiveShadow=true; o.castShadow=true}});
sim.mats.forEach(m=>{const c=m.color, l=.3*c.r+.6*c.g+.1*c.b; m.envMapIntensity=1; if(m.metalness>.3){m.metalness=.9; m.roughness=clamp(m.roughness,.24,.42)} else m.roughness=clamp(m.roughness,.34,.62)}); sim.plastic.roughness=.38;
const floor=new T.Mesh(new T.CircleGeometry(2600,96),new T.MeshStandardMaterial({color:0x23282c,roughness:1,metalness:0,envMapIntensity:.05})); floor.position.set(C.x,C.y,box.min.z-.4); floor.receiveShadow=true; S.add(floor); S.fog=new T.Fog(BG,900,2300);
// ---------- the panels and their screws, each with the way it comes off
const own=n=>everything.filter(g=>n.test(g.names[0])), bb=g=>new T.Box3().setFromObject(g.o,true); for(const g of everything) g.o.visible=true; sim.pose({x:50,y:50,z:60,e:0});
const cover=[[/Side-L v/,V(-1,0,0),.12],[/Side-R v/,V(1,0,0),.2],[/Play Top v/,V(0,0,1),.34],[/Mini Shroud/,V(0,0,1),0]].map(([r,d,at])=>{const g=own(r)[0]; return {g,d,at,b:bb(g),far:760,span:.4}});
const top=cover[2]; for(const g of own(/Spool Holder|Spool holder screw/)) cover.push({g,d:V(0,0,1),at:.42,far:760,span:.4,b:null});
const screws=own(/^(Panel|Shroud) screw/).map((g,i)=>{const b=bb(g), c=b.getCenter(V(0,0,0)), s=b.getSize(V(0,0,0)), e=[s.x,s.y,s.z], q=[0,1,2].sort((a,k)=>Math.abs(e[(a+1)%3]-e[(a+2)%3])-Math.abs(e[(k+1)%3]-e[(k+2)%3]))[0]; let h=null, best=1e9; for(const k of cover.slice(0,4)){const l=k.b.distanceToPoint(c); if(l<best-1e-6){best=l; h=k}} const mid=(/Shroud/.test(g.names[0])?h.b:box).getCenter(V(0,0,0)), d=V(0,0,0); d.setComponent(q,Math.sign(c.getComponent(q)-mid.getComponent(q))||1); return {g,d,at:clamp(h.at+h.span-.02,0,.8)+((i*7)%10)*.008,span:.14,far:110,screw:true}});
const nuts=own(/^(Panel nut|S-M3-1ZI)/); for(const g of nuts){const c=bb(g).getCenter(V(0,0,0)); if(top.b.containsPoint(c)&&c.z>C.z) cover.push({g,d:top.d,at:top.at,span:top.span,far:top.far})}
const M=new T.Matrix4(), base=new Map(); const covers=(k,only)=>{for(const p of [...cover,...screws]){const on=k>=1||k>p.at, s=1-soft((k-p.at)/p.span), l=p.far*s*(p.screw?1:s*.35+.65); p.g.o.visible=on; if(on&&l>.001){M.makeTranslation(p.d.x*l,p.d.y*l,p.d.z*l); p.g.o.matrix.premultiply(M); if(p.screw){} p.g.o.matrixWorldNeedsUpdate=true}}};
const still=new Set(sim.moving.map(m=>m.o)); const reset=()=>{for(const p of [...cover,...screws]) if(!still.has(p.g.o)) p.g.o.matrix.identity()};
const fanOff=everything.filter(g=>/^Lower fan|^Part fan (frame|rotor)/.test(g.names[0])), CH=sim.chapters, at=n=>CH.find(c=>c[1]===n)[0], LT=sim.layers.map(l=>l[0]), LZ=sim.layers.map(l=>l[1]);
// ---------- one frame: where the printer is, how far it is printed, where the camera stands
let sec=0; const look=(target,az,el,dist,fov=30)=>{const h=Math.cos(el); cam.fov=fov; cam.position.set(target.x+dist*h*Math.sin(az),target.y-dist*h*Math.cos(az),target.z+dist*Math.sin(el)); cam.up.set(0,0,1); cam.lookAt(target); cam.near=4; cam.far=6000; cam.updateProjectionMatrix(); cam.updateMatrixWorld()};
const put=(P,t,{cov=0,clear=false,ground=true,under=false}={})=>{reset(); fanAngle["fan-hotend"]=-sec*760; fanAngle["fan-part"]=-sec*690; pose(P); covers(cov); for(const g of fanOff) g.o.visible=!clear; sim.shine(Math.max(1,t)); bed.visible=t>0; sim.beads.count=sim.count(sim.beadT,Math.max(0,t)); if(t>0) sim.grow(sim.beads.count,t,P); floor.visible=ground; low.intensity=under?1.5:0; key.castShadow=!under; S.environmentIntensity=under?.8:.55};
const tipAt=P=>sim.tip(P,V(0,0,0)), D2=Math.PI/180, OPEN={x:50,y:50,z:70,e:0};
const E0=sim.end(), Z1=LZ.at(-1);
const swing=(s,w,a)=>a*Math.sin(s*w*2*Math.PI);
export const SHOTS=[
 ["First layer",3.6,(k,s)=>{const t=at("First layer")+25+s*1.25, P=sim.all(t); put(P,t,{cov:0,clear:true}); const c=tipAt({x:50,y:50,z:P.z}); c.y=-31.5; look(V(c.x+2,c.y,c.z+13),mix(-38,-22,k)*D2,mix(17,21,k)*D2,mix(205,185,k),28)}],
 ["Belt and cable",3,(k,s)=>{const P={x:50+swing(s,.42,44),y:50,z:46+swing(s,.17,9),e:0}; put(P,0,{cov:0}); look(V(-8,10,P.z*0+122),mix(160,136,k)*D2,mix(14,19,k)*D2,mix(330,300,k),30)}],
 ["Wiring",2.8,(k,s)=>{put({x:50,y:50,z:60,e:0},0,{cov:1,ground:false,under:true}); look(V(mix(-52,40,k),mix(8,0,k),-12),mix(-28,8,k)*D2,mix(-52,-60,k)*D2,mix(200,215,k),32)}],
 ["Board",3.2,(k,s)=>{put({x:50,y:50,z:60,e:0},0,{cov:1,ground:false,under:true}); look(V(mix(88,104,k),mix(-4,-10,k),-22),mix(24,-14,k)*D2,mix(-50,-68,k)*D2,mix(190,135,k),32)}],
 ["Open machine, covers on",9.4,(k,s)=>{const m=1-soft((s-7.4)/1.2), P={x:50+swing(s,.3,42)*m,y:50+swing(s+.6,.23,40)*m,z:58+swing(s+.3,.13,34)*m,e:0}; put(P,0,{cov:clamp((s-3.2)/5.4)}); look(V(C.x,C.y,mix(C.z-48,C.z-4,soft((s-2.6)/5.4))),mix(-62,42,k)*D2,mix(20,13,k)*D2,mix(690,1010,soft((s-1.6)/6.4)),30)}],
 ["Print",8,(k,s)=>{const i=clamp(Math.floor(k*LT.length),0,LT.length-1), z=mix(LZ[Math.max(0,i-1)],LZ[i],k*LT.length%1), r=z<16?1:z<35?.62:z<40?.4:.12, P={x:50+swing(s,.55,20*r),y:50+swing(s+.45,.4,11*Math.sqrt(r)),z,e:0}; put(P,LT[i],{cov:0,clear:true}); look(V(0,-31.5,48+z*.35),mix(-46,34,k)*D2,mix(24,16,k)*D2,mix(330,300,k),30)}],
 ["Done",4.4,(k,s)=>{const m=soft(s/2), P={x:mix(48,0,m),y:mix(50,100,m),z:mix(Z1,Z1+14,m),e:0}; put(P,E0,{cov:1}); look(V(mix(0,C.x,soft(k)),mix(-60,C.y,soft(k)),mix(70,C.z-4,soft(k))),mix(18,38,k)*D2,mix(14,16,k)*D2,mix(420,1010,soft(k)),30)}],
];
let n0=0; export const PLAN=SHOTS.map(([name,d])=>{const p={name,from:n0,frames:Math.round(d*FPS)}; n0+=p.frames; return p}); export const FRAMES=n0;
export function frame(n){const i=PLAN.findLastIndex(p=>n>=p.from), p=PLAN[i]; sec=(n-p.from)/FPS; SHOTS[i][2]((n-p.from)/(p.frames-1),sec); R.render(S,cam); return p.name}
