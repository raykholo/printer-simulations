import {carriers} from "./chains.mjs";
// A printer's CAD model, moved by a recording of its real firmware on a simulated board, or by hand.
//   ?sim=NAME      ../sims/NAME/      a recorded print
//   ?model=NAME    ../models/NAME/    only the machine, with a slider for each axis
//   The pages sims/NAME/ and models/NAME/ (tools/pages.py) are this viewer with the name set, and a link card of their own; the rest goes after a ?
//   &theme=light|dark|auto   (theme.js)
//   &clear=1       starts with a clear view of the nozzle
//   &embed=1       inside another page: starts with the left panel only      &t=SECONDS &speed=N   where and how fast to start
import {sampleCable as laidCable,routedBelt} from "./routes.js";
import {attributeReader} from "./attributes.js";
import {display,buzzer,knob,count} from "./screens.js";
import * as THREE from "three"; import {OrbitControls} from "orbit"; import {RoomEnvironment} from "room";
const $=s=>document.querySelector(s), q=new URLSearchParams(location.search), clamp=(v,a,b)=>Math.min(b,Math.max(a,v)), el=(h)=>{const t=document.createElement("template"); t.innerHTML=h.trim(); return t.content.firstChild}, esc=s=>s.replace(/[&<>]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;"}[c]));
// A browser can hold on to a page from before an update and pair it with this newer program (12-27: it stopped at "Loading the printer"). Such a page has no start.js: get the new page, once.
if(!window.simStart&&!window.SIM_LIVE){let again=false; try{again=!sessionStorage.getItem("sim-again"); sessionStorage.setItem("sim-again","1")}catch{} if(again){await fetch(location.href,{cache:"reload"}).catch(()=>{}); location.reload(); await new Promise(()=>{})}}
let LIVE=window.SIM_LIVE||null;
const word=s=>/^[\w.-]+$/.test(s||"")&&!s.includes("..")?s:null, PAGE=window.SIM_PAGE||{}, simName=word(q.get("sim")||!q.get("model")&&PAGE.sim), embed=q.get("embed")==="1", app=$("#app"); document.body.classList.toggle("embed",embed);
const fail=m=>{$("#load").hidden=false; $("#what").textContent=m; $("#load div").hidden=true; throw new Error(m)};
let got=0; async function packed(u,kind){const r=await fetch(u,{cache:"no-cache"}); if(!r.ok) fail(`Could not load ${u.split("/").slice(-2).join("/")} (${r.status}).`); const b=await new Response(r.body.pipeThrough(new DecompressionStream("gzip")))[kind](); $("#load i").style.width=(got+=33)+"%"; return b}
const meta=LIVE||(simName?await fetch(`../sims/${simName}/sim.json`,{cache:"no-cache"}).then(r=>r.ok?r.json():fail("There is no simulation with this name.")):{model:word(q.get("model")||PAGE.model)}); if(!meta.model) fail("This address names no simulation. Go back to the list and pick one.");
const base=`../models/${meta.model}/`, manifest=await fetch(base+"motion.json",{cache:"no-cache"}).then(r=>r.ok?r.json():fail("There is no model with this name."));
const extension=manifest.machine.special==="bigbox-idex"?await import("./bigbox-idex.mjs"):null;
const motion=extension?await extension.load(base,packed,q):manifest, mm=motion.machine, AX=mm.axes, manual=!simName&&!LIVE, available=!embed&&!LIVE&&meta.model==="printrbot-play", XYZ=["x","y","z"].filter(a=>AX[a]), HEAD=mm.head||["x","z"], BED=XYZ.filter(a=>!HEAD.includes(a));      // the axes that move the nozzle; the others move the bed
if(mm.ultimaker) await (await import("./ultimaker/cable-lines.mjs")).unpackLines(motion,await fetch(base+"lines.bin.gz",{cache:"no-cache"}));
if(mm.siblings){const box=document.createElement("label"), pick=document.createElement("select"); box.className="siblings"; box.append("Model ",pick); for(const [k,t] of Object.entries(mm.siblings)) pick.add(new Option(t,k,false,k===meta.model)); pick.onchange=()=>location.assign("../view/?model="+pick.value); $("#title").after(box);}
const OWN=extension|| (mm.special==="bigbox"?await import("./bigbox.mjs"):mm.special==="kossel"?await import("./kossel/kossel.mjs"):mm.special==="tiny-m"?await import("./tiny-m.mjs"):null), sampleCable=(c,...a)=>{const P=laidCable(c,...a); return OWN?OWN.fixed(c,P,...a):P};      // one printer's own rules
const delta=mm.delta&&(await import("./delta.js")).delta(THREE,mm.delta); if(delta&&OWN?.floor) OWN.floor(delta,mm.delta);      // three towers and tilting rods
const [glb,run,gtext]=await Promise.all([packed(base+(extension?.geometry||"model.glb.gz"),"arrayBuffer").then(b=>new Uint8Array(b)),simName?packed(`../sims/${simName}/run.json.gz`,"json"):null,simName?packed(`../sims/${simName}/print.gcode.gz`,"text"):null]);
// Tool offsets are in G-code coordinates, relative to the reference tip.
const multi=!!run?.tools && mm.tools?.length>1, changes=multi?run.tools.map(q=>q[0]):[];
const activeAt=t=>multi?run.tools[Math.max(0,count(changes,t)-1)][1]:0;
const feeds=multi?mm.tools.map(({nozzle},i)=>({
  nozzle, axis:"e"+(i||""), heat:"extruder"+(i||""),
  colour:new THREE.Color(meta.colours?.[i]||meta.colour||"#e8792b")
})):[];
let MODEL=manual; document.body.classList.toggle("model",MODEL); document.body.classList.toggle("live",!!LIVE);
const origin=LIVE?null:await fetch(base+"origin.json",{cache:"no-cache"}).then(r=>r.ok?r.json():null).catch(()=>null);      // recreation of the maker's machine, or somebody's mod of it
const title=meta.title||mm.title; document.title=title; $("#title").textContent=$("#badge h1").textContent=title;
if(origin) $("#kind").textContent=origin.title;
$("#foot").innerHTML=[origin&&esc(`${origin.title}. ${origin.check.unchanged_parts} of the maker's parts are measured to be unchanged.`)+(origin.check.differences.length?` <a href="${base}origin.json" target="_blank" rel="noopener">What differs, and why</a>`:""),meta.about&&esc(meta.about),mm.note&&esc(mm.note),mm.credit&&esc(mm.credit),`<a href="https://github.com/raykholo/printer-simulations" target="_blank" rel="noopener">Source on GitHub</a>`].filter(Boolean).join("<br><br>");
if(meta.firmwarePage){
  const link=document.createElement("a");
  link.href=`../sims/${simName}/firmware.html`;
  link.textContent="Boards and firmware";
  $("#foot").prepend(link," · ");
}
// ---------- scene
const stage=$("#stage"), R=new THREE.WebGLRenderer({antialias:true,alpha:true,powerPreference:"high-performance"}); R.setPixelRatio(Math.min(devicePixelRatio,innerWidth<800?1.6:2)); R.toneMapping=THREE.ACESFilmicToneMapping; R.toneMappingExposure=1.05; stage.prepend(R.domElement);
const S=new THREE.Scene(), pm=new THREE.PMREMGenerator(R); S.environment=pm.fromScene(new RoomEnvironment(),.04).texture; S.environmentIntensity=.62;
const cam=new THREE.PerspectiveCamera(32,1,5,6000); cam.up.set(0,0,1); const ctl=new OrbitControls(cam,R.domElement); ctl.minDistance=20; ctl.maxDistance=2500;
S.add(new THREE.HemisphereLight(0xffffff,0x8a8f99,.55)); for(const [x,y,z,i] of [[350,-500,700,1.7],[-600,-150,250,.6]]){const l=new THREE.DirectionalLight(0xffffff,i); l.position.set(x,y,z); S.add(l)}
// ---------- the machine: SolidCraft's export, parts that move alike in one mesh
const dv=new DataView(glb.buffer), jl=dv.getUint32(12,true), G=JSON.parse(new TextDecoder().decode(glb.subarray(20,20+jl))), B0=28+jl;
extension?.finish(mm,G,q.get("finish"));
const arr=attributeReader(glb,G,B0);
const mats=G.materials.map(m=>{const p=m.pbrMetallicRoughness||{}, c=p.baseColorFactor||[.6,.6,.6,1]; return new THREE.MeshStandardMaterial({color:new THREE.Color(c[0],c[1],c[2]),metalness:Math.min(.75,p.metallicFactor??0),roughness:clamp(p.roughnessFactor??.6,.32,.9),transparent:c[3]<1,opacity:c[3],side:THREE.DoubleSide,...(c[3]<1&&{polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})})});      // glass that lies on a plate wins over the plate's top
const um=mm.ultimaker?(await import("./ultimaker/ultimaker.mjs")).family(THREE,mm):null;
um?.materials(G,mats);
const WOOD=mm.wood&&await import("./wood.js"), wooden=WOOD?WOOD.woodMaterials(mm.wood,G):new Map(); for(const [i,k] of wooden) WOOD.woodLook(mats[i],k,mm.wood);
const SHADE=await import("./shade.js"), FINISH=mm.finishes&&await import("./finish.js"), finishOf=FINISH&&FINISH.finishes(mm.finishes,G), finished=new Map();
const THREAD=mm.threads&&await import("./thread.js"), threads=(mm.threads||[]).filter(t=>!t.ribbon).map(t=>({...t,is:new RegExp(t.names)}));
if(mm.rotors||mm.modelOnly) (await import("./rotors.js")).prepare(mm,motion,!!run||!!LIVE);      // turning parts inside one mesh, and parts that only dress the model
const sets=[...Object.entries(mm.show||{}).map(([k,v])=>[k,v.names&&new RegExp(v.names)]),...(mm.clear?.names?[["~clear",new RegExp(mm.clear.names)]]:[])], groups=new Map(), prim=new Map(), box=new THREE.Box3();
const artByPart = new Map();
for (const board of mm.boards || []) {
  if (!board.artwork) continue;
  const {artwork} = await import("./board.js");
  artByPart.set(board.part, await artwork(board, base));
}
const looked=new Set(Object.values(mm.views||{}).map(v=>v.part)), boxes={};
if(!mm.switches) for(const p of motion.parts){if(p.spin?.by==="lever") p.spin.by="lever0"; if(p.button) p.button=0}      // a file from before both switches moved
for(const p of motion.parts){const own=um?.separate(p)||p.carrier||p.name===mm.knob?.part||p.spin||p.button!==undefined||(mm.belts||[]).some(b=>b.name===p.name), vis=sets.filter(([k,r])=>p.show&&k!=="~clear"?p.show.includes(k):r?.test(p.name)).map(([k])=>k).join(), key=extension&&p.carrier?"link"+p.carrier:p.arm!=null?"arm"+p.arm+"|"+vis:own?"p"+p.n:p.slide.join("+")+"|"+vis; let g=groups.get(key); if(!g) groups.set(key,g={...p,names:[],vis,by:new Map()}); g.names.push(p.name);
  const art = artByPart.get(p.name);
  if (art) (g.art ||= []).push(art.group);
  const seen=looked.has(p.name)?(boxes[p.name]??=new THREE.Box3()):null, home=new THREE.Matrix4().fromArray(p.m), nm=new THREE.Matrix3().getNormalMatrix(home), V=new THREE.Vector3();
  const sheet=[], fresh=new Set();
  for(const pr of G.meshes[G.nodes[p.n].mesh].primitives){const id=pr.attributes.POSITION+"|"+pr.attributes.NORMAL+"|"+pr.indices; if(!prim.has(id)) prim.set(id,[arr(pr.attributes.POSITION),arr(pr.attributes.NORMAL),arr(pr.indices)]); const [P,N,I]=prim.get(id), P2=new Float32Array(P.length), N2=new Float32Array(N.length);
    for(let k=0;k<P.length;k+=3){V.fromArray(P,k).applyMatrix4(home).toArray(P2,k); box.expandByPoint(V); seen?.expandByPoint(V); V.fromArray(N,k).applyMatrix3(nm).normalize().toArray(N2,k)} let m=pr.material??0; if(art?.omit.has(m)) continue;
    const f=finishOf&&!wooden.has(m)?finishOf(p.name,m):-1; if(f>=0){const key=m+"|"+f; if(!finished.has(key)){finished.set(key,mats.push(mats[m].clone())-1); if(mm.palettes) mats.at(-1).userData.palette=mm.finishes[f].palette; OWN?.surface?.(mats.at(-1),p.name,mm.finishes[f],THREE); FINISH.finishLook(mats.at(-1),mm.finishes[f])} m=finished.get(key)} if(!g.by.has(m)) g.by.set(m,[]); const piece=[P2,N2,art ? art.indices(m,P2,I) : p.only ? p.only(P2,I) : I]; g.by.get(m).push(piece); fresh.add(piece); if(wooden.has(m)) sheet.push(piece)}
  if(OWN?.spans) OWN.spans(threads,p.name,g.by,fresh,mats);
  const cut=(mm.special==="bigbox"&&p.thread)||!OWN?.spans&&threads.find(t=>t.is.test(p.name)); if(cut){const own=[...g.by].map(([m,L])=>[m,L,L.filter(q=>fresh.has(q))]).filter(([,,q])=>q.length), f=THREAD.threadFrame(own.flatMap(([,,q])=>q),cut);
    for(const [m,L,mine] of own){const k=mats.push(mats[m].clone())-1, rest=L.filter(q=>!fresh.has(q)); THREAD.threadLook(mats[k],cut,f); for(const q of mine) q[3]=THREAD.threadCoords(q[0],f); g.by.set(k,mine); if(rest.length) g.by.set(m,rest); else g.by.delete(m)}}
  if(sheet.length){const f=WOOD.sheetFrame(sheet,p.name,THREE,mm.wood.level); for(const q of sheet) q[3]=WOOD.grainOf(q[0],f)}}
const moving=[], everything=[];
for(const g of groups.values()){const o=new THREE.Group(); o.matrixAutoUpdate=false; for(const [m,L] of g.by){let np=0,ni=0; for(const [P,,I] of L){np+=P.length; ni+=I.length} const P=new Float32Array(np), N=new Float32Array(np), I=new Uint32Array(ni), Q=L[0][3]&&new Float32Array(np); let a=0,b=0; for(const [p,n,i,q] of L){P.set(p,a); N.set(n,a); if(Q) Q.set(q,a); for(let k=0;k<i.length;k++) I[b+k]=i[k]+a/3; a+=p.length; b+=i.length}
    const e=new THREE.BufferGeometry(); e.setAttribute("position",new THREE.BufferAttribute(P,3)); e.setAttribute("normal",new THREE.BufferAttribute(N,3)); if(Q) e.setAttribute("grain",new THREE.BufferAttribute(Q,3)); e.setIndex(new THREE.BufferAttribute(I,1)); o.add(new THREE.Mesh(e,mats[m]))}
  for (const layer of g.art || []) o.add(layer);
  if(um)g.clipObject=o; S.add(o); everything.push({o,vis:g.vis.split(",").filter(Boolean),names:g.names}); if(g.carrier||g.arm!=null||g.slide.length||g.spin||g.button!==undefined) moving.push({o,arm:g.arm,name:(extension||mm.special==="bigbox")&&g.carrier||g.name,names:g.names,slide:g.slide,button:g.button,by:g.spin?.by,rate:g.spin?.rate,also:Object.entries(g.spin?.also||{}),u:g.spin&&new THREE.Vector3(...g.spin.axis),c:g.spin&&new THREE.Vector3(...g.spin.at)})}
prim.clear();
const roll=mm.miniSkin?(await import("./skinned.mjs")).animate(glb,G,B0,arr,mm.miniSkin,moving):(OWN?.carriers||carriers)(THREE,mm.chains||[],moving);
// a lead above the machine counts for the camera too, in every place of both its axes
for(const c of motion.cables||[]) {const p=new THREE.Vector3(), d=new THREE.Vector3(); if(c.offsets) for(const l of c.lines) for(const o of c.offsets.lines) l.forEach((q,k)=>box.expandByPoint(p.fromArray(q).add(d.fromArray(o[k])))); else if(c.guide&&!c.grid) for(const l of c.lines) for(const q of l) box.expandByPoint(p.fromArray(q))}
// belts: the clamped ends go with the carriage or the bed, the rest runs round the pulleys. The teeth are drawn, 2 mm apart
const routed=(mm.routedBelts||[]).map(b=>{
  const belt=routedBelt(b,THREE);
  S.add(belt.mesh);
  everything.push({o:belt.mesh,vis:sets.filter(([,r])=>r?.test(b.name)).map(([k])=>k),names:[b.name]});
  return belt;
});
// a belt with "phases" has its real teeth in the mesh: teeth.mjs moves them
const toothed=(mm.belts||[]).filter(b=>b.phases), DRIVE=toothed.length&&await import("./teeth.mjs"), drives=toothed.map(b=>DRIVE.makeDrive(b,everything.find(e=>e.names[0]===b.name)?.o,arr));
const belts=(mm.belts||[]).filter(b=>!b.phases).map(b=>{const g=everything.find(e=>e.names[0]===b.name); if(!g) return null; const u={shift:{value:0}}, L=[]; for(const m of g.o.children){const P=m.geometry.attributes.position, I=[]; for(let i=0;i<P.count;i++){const v=P.array[i*3+b.along]; if((b.only==null||P.array[i*3+b.across]>b.only)&&b.ends.some(([lo,hi])=>v>=lo&&v<=hi)) I.push([i*3+b.along,v])} m.frustumCulled=false; L.push({P,I}); if(b.string) continue;      // a plain string drive has no teeth to draw
   const c="xyz"[b.along], q="xyz"[b.across]; m.material=m.material.clone(); const frame=b.frame?"mat3("+b.frame.map(x=>x.toFixed(8)).join(",")+")*":""; m.material.customProgramCacheKey=()=>JSON.stringify(b); m.material.onBeforeCompile=s=>{s.uniforms.shift=u.shift; s.vertexShader="varying vec3 vAt,vN0;\n"+s.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\nvAt="+frame+"position; vN0="+frame+"normal;"); s.fragmentShader="varying vec3 vAt,vN0; uniform float shift;\n"+s.fragmentShader.replace("#include <color_fragment>",`#include <color_fragment>
    float run=vAt.${c}+((vAt.${q}>${b.back[0].toFixed(1)}&&vAt.${q}<${b.back[1].toFixed(1)})?shift:-shift), blur=fwidth(vAt.${c})*1.2, tooth=smoothstep(-.25-blur,.25+blur,sin(run*${(2*Math.PI/(b.pitch||2)).toFixed(8)})); float back=step(.5,vN0.${q}*sign(vAt.${q}-(${b.middle.toFixed(1)})));
    diffuseColor.rgb*=mix(1.,mix(.55,3.2,tooth),(1.-back)*clamp(1.6-blur,0.,1.));`)}}
  return {b,L,u,was:0,loop:extension?.movingLoop(THREE,g.o.children[0],b,motion.parts)}}).filter(Boolean);
// lamps on parts, down to a 1 mm LED on a board. All lamps of a part are three draws: the lens, the light on the surface round it, the halo
const lampSets=[], lampAll=(mm.lamps||[]).map(l=>({l,v:-1,set:null,i:0}));
{const by=new Map(), pxl={value:.001}; for(const q of lampAll){const g=everything.find(e=>e.names.includes(q.l.part)); if(!g) continue; const k=(q.l.size?"box":"ball"); let m=by.get(g); if(!m) by.set(g,m={}); (m[k]??=[]).push(q)}
 const PRE={transparent:true,depthWrite:false,toneMapped:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor};      // light is added, and covers a little, so it also shows on white
 const soft=(vertex,fragment,extra)=>new THREE.ShaderMaterial({...PRE,...extra,uniforms:{pxl},vertexShader:"attribute vec4 lamp; attribute vec3 tint,face; attribute float lit; uniform float pxl; varying vec2 vP; varying vec3 vT; varying float vL;\nvoid main(){vP=position.xy; vT=tint; vL=lit; float r=lamp.w;"+vertex+"}",fragmentShader:"varying vec2 vP; varying vec3 vT; varying float vL;\nvoid main(){float d=length(vP); if(d>=1.||vL<.001) discard; float e=1.-d;"+fragment+"\n#include <colorspace_fragment>\n}"});
 // the halo: drawn before the lens, so it lies round it and not on it. 4.5 lamp sizes wide, but never under 3 or over 48 pixels; it lies just in front of the lamp
 const halo=soft("vec4 c=modelViewMatrix*vec4(lamp.xyz,1.); float px=-c.z*pxl, h=clamp(r*4.5,3.*px,max(48.*px,r*1.6)); c.xyz+=normalize(-c.xyz)*min(h,r*4.5)*.8; c.xy+=position.xy*h; gl_Position=projectionMatrix*c;","float a=vL*(.5*e*e*e+.4*pow(e,8.)); gl_FragColor=vec4(mix(vT,vec3(1.),.1*pow(e,8.))*a,a*.6);",{});
 const pool=soft("vec3 u=normalize(abs(face.z)>.9?cross(face,vec3(0.,1.,0.)):cross(face,vec3(0.,0.,1.))), w=cross(face,u); gl_Position=projectionMatrix*modelViewMatrix*vec4(lamp.xyz+(u*position.x+w*position.y)*r*5.,1.);","float a=vL*.55*e*e/(1.+10.*d*d); gl_FragColor=vec4(vT*a,a*.45);",{side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4});
 const lens=new THREE.MeshStandardMaterial({roughness:.3,toneMapped:false,transparent:true}); lens.onBeforeCompile=s=>{s.vertexShader="attribute float lit; attribute vec3 tint; varying float vL; varying vec3 vT,vC;\n"+s.vertexShader.replace("#include <project_vertex>","#include <project_vertex>\nvL=lit; vT=tint; vC=vec3((mvPosition.xy-(modelViewMatrix*vec4(instanceMatrix[3].xyz,1.)).xy)/max(length(instanceMatrix[0]),max(length(instanceMatrix[1]),length(instanceMatrix[2]))),0.);");
  s.fragmentShader="varying float vL; varying vec3 vT,vC;\n"+s.fragmentShader.replace("#include <opaque_fragment>",`#include <opaque_fragment>
   {float core=exp(-9.*dot(vC,vC)); vec3 t=vT/max(.001,max(vT.r,max(vT.g,vT.b))); gl_FragColor.rgb=gl_FragColor.rgb*mix(vec3(1.),t,min(1.,vL*4.))*(1.-vL)+vL*mix(vT,vec3(1.),.45*core);}`)};
 const ball=new THREE.SphereGeometry(1,20,14), chip=new THREE.SphereGeometry(1,24,16); {const P=chip.attributes.position, N=chip.attributes.normal, f=(v,e)=>Math.sign(v)*Math.abs(v)**e, v=new THREE.Vector3(); for(let i=0;i<P.count;i++){const c=[P.getX(i),P.getY(i),P.getZ(i)], m=(Math.abs(c[0])**8+Math.abs(c[1])**8+Math.abs(c[2])**8)**(1/8); c.forEach((x,k)=>c[k]=x/m); P.setXYZ(i,...c); v.set(...c.map(x=>f(x,7))).normalize(); N.setXYZ(i,v.x,v.y,v.z)}}      // a box with soft edges
 const quad=new THREE.PlaneGeometry(2,2), up=new THREE.Vector3(), M=new THREE.Matrix4(), col=new THREE.Color();
 for(const [g,kinds] of by) for(const kind in kinds){const L=kinds[kind], n=L.length, lit=new THREE.InstancedBufferAttribute(new Float32Array(n),1), tint=new THREE.InstancedBufferAttribute(new Float32Array(n*3),3), at=new Float32Array(n*4), foot=[], set={lit,glow:[]}; lit.setUsage(THREE.DynamicDrawUsage);
  const body=new THREE.InstancedMesh((kind==="box"?chip:ball).clone(),lens,n); L.forEach((q,i)=>{const {l}=q, z=l.size?l.size.map(v=>v/2+.02):[l.radius,l.radius,l.radius], r=l.size?Math.max(...z):l.radius; q.set=set; q.i=i; M.makeScale(...z).setPosition(...l.at); body.setMatrixAt(i,M); col.set(l.colour).multiplyScalar(l.strength??1).toArray(tint.array,i*3); body.setColorAt(i,l.off?new THREE.Color(l.off).multiplyScalar(.85):new THREE.Color(l.colour).lerp(new THREE.Color("#e8e6dc"),l.size?.72:0).multiplyScalar(l.size?.8:.13)); at.set([...l.at,r],i*4);
   if(l.up){up.set(...l.up).normalize(); const h=Math.abs(up.x)*z[0]+Math.abs(up.y)*z[1]+Math.abs(up.z)*z[2]-.03; foot.push([i,[l.at[0]-up.x*h,l.at[1]-up.y*h,l.at[2]-up.z*h,r],up.toArray()])}});
  body.geometry.setAttribute("lit",lit); body.geometry.setAttribute("tint",tint); body.frustumCulled=false; body.renderOrder=4; g.o.add(body);
  const flat=(mat,lamp,face,l,t,k,order)=>{const G=new THREE.InstancedBufferGeometry(); G.index=quad.index; G.setAttribute("position",quad.attributes.position); G.setAttribute("lamp",new THREE.InstancedBufferAttribute(lamp,4)); if(face) G.setAttribute("face",new THREE.InstancedBufferAttribute(face,3)); G.setAttribute("tint",t); G.setAttribute("lit",l); G.instanceCount=k; const m=new THREE.Mesh(G,mat); m.frustumCulled=false; m.raycast=()=>{}; m.renderOrder=order; m.visible=false; m.onBeforeRender=()=>pxl.value=2*Math.tan(cam.fov*Math.PI/360)/R.domElement.clientHeight; g.o.add(m); set.glow.push(m)};
  if(foot.length===n) flat(pool,new Float32Array(foot.flatMap(f=>f[1])),new Float32Array(foot.flatMap(f=>f[2])),lit,tint,n,2);
  flat(halo,at,null,lit,tint,n,3); lampSets.push(set)}}
function run2(j){for(const e of belts){const d=j[e.b.axis]; e.loop?.(d); if(Math.abs(d-e.was)<.002) continue; e.was=d; e.u.shift.value=d*(e.b.rate??1); for(const {P,I} of e.L){for(const [i,v] of I) P.array[i]=v+d; P.needsUpdate=true}}}
let floorShade;      // the soft shade under the machine, gone when the machine itself is hidden
{const c=document.createElement("canvas"); c.width=c.height=128; const x=c.getContext("2d"), g=x.createRadialGradient(64,64,8,64,64,64); g.addColorStop(0,"rgba(0,0,0,.42)"); g.addColorStop(.55,"rgba(0,0,0,.2)"); g.addColorStop(1,"rgba(0,0,0,0)"); x.fillStyle=g; x.fillRect(0,0,128,128); const s=box.getSize(new THREE.Vector3()), m=new THREE.Mesh(new THREE.PlaneGeometry(s.x*1.5,s.y*1.5),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(c),transparent:true,depthWrite:false})); m.position.set((box.min.x+box.max.x)/2,(box.min.y+box.max.y)/2,box.min.z-.5); S.add(m); floorShade=m}
const joint=(a,p)=>AX[a].zero+AX[a].sign*p, back=(a,j)=>(j-AX[a].zero)/AX[a].sign, dir={}; for(const a in AX) if(AX[a].dir) dir[a]=new THREE.Vector3(...AX[a].dir);
const off=new THREE.Vector3(), M1=new THREE.Matrix4(), fanAngle={}, SW=mm.switches||(mm.lever?[{axis:"x",...mm.lever,press:mm.button}]:[]), swv={}
// ---------- cables that bend: SolidCraft's own shapes at some places of the axis, and between them a blend
const cables=(um?um.routes(motion.cables):motion.cables||[]).map(c=>{c.channels=motion.channels; const n=c.route?sampleCable(c,{x:0,y:0,z:0},THREE.Vector3,{}).length:(c.grid||[c]).reduce(l=>l[0],c.lines).length, K=um?64:12, g=new THREE.BufferGeometry(), I=[]; for(let i=0;i<n-1;i++) for(let k=0;k<K;k++){const a=i*K+k, b=i*K+(k+1)%K; I.push(a,b,b+K,a,b+K,a+K)}
  for(const s of ["position","normal"]) g.setAttribute(s,new THREE.BufferAttribute(new Float32Array(n*K*3),3)); g.setIndex(I); const mesh=new THREE.Mesh(g,new THREE.MeshStandardMaterial({color:c.colour,roughness:.75,side:THREE.DoubleSide})), o=new THREE.Group(); if(c.stripe){
    const rgb=new Float32Array(n*K*3);
    for(let i=0;i<n*K;i++) rgb.set(i%K<4?[.92,.68,.02]:[.01,.29,.07],3*i);
    g.setAttribute("color",new THREE.BufferAttribute(rgb,3));
    mesh.material.color.set(0xffffff); mesh.material.vertexColors=true;
  }
  mesh.frustumCulled=false; o.matrixAutoUpdate=false; o.add(mesh); S.add(o);
  um?.finish(c,mesh,n,K);
  everything.push({o,vis:sets.filter(([,r])=>r?.test(c.name)).map(([k])=>k),names:[c.name]}); return {c,o,g,n,K,was:null}});
function bend(j){for(const L of cables){const {c,o,g,n,K}=L; off.set(0,0,0); for(const a of c.slide) off.addScaledVector(dir[a],j[a]); o.matrix.makeTranslation(off.x,off.y,off.z); o.matrixWorldNeedsUpdate=true;
  const P=(OWN?.route||sampleCable)(c,j,THREE.Vector3,L);
  if(!P) continue; if(um)L.points=P;
  const X=g.attributes.position.array, N=g.attributes.normal.array;
  const t=new THREE.Vector3(), u=new THREE.Vector3(), w=new THREE.Vector3(); t.subVectors(P[1],P[0]).normalize(); u.set(Math.abs(t.x)<.8?1:0,Math.abs(t.x)<.8?0:1,0);
  for(let k=0,m=0;k<n;k++){t.subVectors(P[Math.min(n-1,k+1)],P[Math.max(0,k-1)]).normalize(); u.addScaledVector(t,-u.dot(t)).normalize(); w.crossVectors(t,u); for(let q=0;q<K;q++,m+=3){const a=q/K*2*Math.PI, x=Math.cos(a), y=Math.sin(a); for(const [d,e] of [[0,"x"],[1,"y"],[2,"z"]]){N[m+d]=u[e]*x+w[e]*y; X[m+d]=P[k][e]+c.radius*N[m+d]}}}
  g.attributes.position.needsUpdate=g.attributes.normal.needsUpdate=true}}
const sleeve=mm.sleeve&&(await import(mm.sleeve.loops?"./ultimaker/um3.mjs":"./sleeve.mjs")).headSleeve(THREE,S,everything,G,arr,mm.sleeve), taped=mm.tape&&(await import("./tape.mjs")).harness(THREE,cables,S,everything,mm.tape);
const wrap=OWN?.wraps?.(THREE,S,everything,cables);      // spiral wrap round a bundle that bends
const updateUM=um?.setup(S,everything,groups);
function pose(P){const j={}; for(const a of extension?.axes||XYZ) j[a]=joint(a,P[a]); SW.forEach((w,i)=>{const a=swv["lever"+i]=clamp(w.per_mm*j[w.axis]+w.offset,0,w.max); swv["b"+i]=clamp(w.press.per_deg*a+w.press.offset,0,w.press.max)});
  const turn={feeler:um?.follower(j.y),e:AX.e?P.e*AX.e.deg_per_mm:0,...swv,...fanAngle}; for(const a of extension?.axes||XYZ) turn[a]=j[a]*(AX[a].deg_per_mm||0); for(const {axis} of feeds) turn[axis]=P[axis]*(AX[axis]||AX.e).deg_per_mm;
  if(AX.b?.conveyor) turn.b=(P.b||0)*AX.b.deg_per_mm;
  const arms=delta?.solve(j,turn);
  for(const p of moving){off.set(0,0,0); for(const a of p.slide) off.addScaledVector(dir[a],j[a]); if(p.button!==undefined) off.addScaledVector(new THREE.Vector3(...SW[p.button].press.dir),swv["b"+p.button]); const m=p.o.matrix;
    if(p.arm!=null) m.copy(arms[p.arm]); else if(p.u){let w=(turn[p.by]||0)*p.rate; for(const [a,k] of p.also) w+=turn[a]*k; m.makeRotationAxis(p.u,w*Math.PI/180); const c=p.c.clone().applyMatrix4(m); m.setPosition(off.x+p.c.x-c.x,off.y+p.c.y-c.y,off.z+p.c.z-c.z)} else m.makeTranslation(off.x,off.y,off.z); p.o.matrixWorldNeedsUpdate=true}
  roll(j); if(cables.length) bend(j); wrap?.(); updateUM?.(j,cables); if(belts.length) run2(j); for(const d of drives) d.update(j); taped?.(); sleeve?.(j); for(const belt of routed) belt.update(j);
  off.set(0,0,0); for(const a of BED) off.addScaledVector(dir[a],j[a]);
  if(meta.conveyor?.ramp&&P.b>0) carry(P.b); else {if(meta.conveyor) off.addScaledVector(dir.y,-(P.b||0)); bed.matrix.makeTranslation(off.x,off.y,off.z)} bed.matrixWorldNeedsUpdate=true; return j}
// a conveyor carries the part over its front roller and down the slope behind it: sim.json conveyor.ramp {axle:[y,z], lift:[from,to,mm], tip:[from,to], angle, out}, all in mm of belt travel
const eased=(d,[lo,hi])=>{const u=clamp((d-lo)/(hi-lo),0,1); return u*u*(3-2*u)}, tipM=new THREE.Matrix4();
function carry(d){const r=meta.conveyor.ramp, [y,z]=r.axle, tip=eased(d,r.tip); bed.matrix.makeTranslation(off.x,off.y+y,off.z+z).multiply(tipM.makeRotationX(tip*r.angle*Math.PI/180)).multiply(tipM.makeTranslation(0,-d-y,eased(d,r.lift)*r.lift[2]+tip*r.out-z))}
// ---------- the plastic: every printed line of the file, on the CAD's bed, shown once the extruder motor has pushed it
const bed=new THREE.Group(); bed.matrixAutoUpdate=false; S.add(bed); const place=(x,y,z,o)=>{const q={x,y,z}; o.fromArray(mm.nozzle||[0,0,0]); for(const a of XYZ) o.addScaledVector(dir[a],HEAD.includes(a)?joint(a,q[a]):-joint(a,q[a])); return o}, tip=(P,o,t)=>{o.fromArray(mm.nozzle);
  if(multi) feeds[activeAt(t)].nozzle.forEach((d,i)=>{const a="xyz"[i]; if(d) o.addScaledVector(dir[a],d*AX[a].sign*(HEAD.includes(a)?1:-1))});
  for(const a of HEAD) o.addScaledVector(dir[a],joint(a,P[a])); return o};
const bar=()=>{const c=[[-.34,0],[-.5,.5],[-.34,1],[.34,1],[.5,.5],[.34,0]], P=[],N=[],I=[]; for(let k=0;k<5;k++){const [y0,z0]=c[k],[y1,z1]=c[k+1], l=Math.hypot(y1-y0,z1-z0), ny=-(z1-z0)/l*-1, nz=(y1-y0)/l, s=P.length/3; for(const x of [-.5,.5]) for(const [y,z] of [[y0,z0],[y1,z1]]){P.push(x,y,z-1); N.push(0,k<2?-Math.abs(ny):k>2?Math.abs(ny):0,k===2?1:nz)} I.push(s,s+2,s+1,s+1,s+2,s+3)} const g=new THREE.BufferGeometry(); g.setAttribute("position",new THREE.Float32BufferAttribute(P,3)); g.setAttribute("normal",new THREE.Float32BufferAttribute(N,3)); g.setIndex(I); return g};
const plastic=new THREE.MeshStandardMaterial({color:multi?0xffffff:meta.colour||"#e8792b",roughness:.42,side:THREE.DoubleSide}), pix={value:.001}, topZ={value:0};
// seen from far off a pixel covers several layers, and their edges make ripples and speckles. There each line is shaded like the whole surface: walls by the side that faces us, the rest upward.
// infill and the solid layers under it lie inside the part: the deeper below the layer being printed, the less light reaches them (wall<0). Without it they look like one flat face from far off
plastic.onBeforeCompile=s=>{s.uniforms.pix=pix; s.uniforms.topZ=topZ; s.fragmentShader="varying float vDeep;\n"+s.fragmentShader.replace("#include <color_fragment>","#include <color_fragment>\n  diffuseColor.rgb*=vDeep;"); s.vertexShader="attribute float wall; uniform float pix, topZ; varying float vDeep;\n"+s.vertexShader.replace("#include <project_vertex>",`#include <project_vertex>
  {vec3 side=normalize(normalMatrix*(mat3(instanceMatrix)*vec3(0.,1.,0.))), up=normalize(normalMatrix*vec3(0.,0.,1.)); side*=sign(dot(side,-mvPosition.xyz)); vNormal=normalize(mix(vNormal,wall>.5?side:up,smoothstep(.025,.1,-mvPosition.z*pix)));}
  vDeep=wall<-.5?mix(.42,1.,exp(-max(0.,topZ-(instanceMatrix[3].z+(position.z+.5)*instanceMatrix[2].z))/.9)):1.;`)}; let beads=null, beadT=new Float32Array(0), lines=[], wallOf=[], moves=[], lineT=new Float64Array(0), layers=[];
const beadAt=(A,C,w,h,M)=>{const dx=C.x-A.x, dy=C.y-A.y, l=Math.hypot(dx,dy), c=dx/l, s=dy/l, L=l+w*.55; M.set(c*L,-s*w,0,(A.x+C.x)/2, s*L,c*w,0,(A.y+C.y)/2, 0,0,h,(A.z+C.z)/2, 0,0,0,1)};
if(run){lines=gtext.split("\n"); lineT=new Float64Array(run.lines.length); let c=0; run.lines.forEach((d,i)=>lineT[i]=(c+=d)/1000);
  let dcOn=false;
  const mv=[]; let tool=0,x=null,y=null,z=0,e=0,w=.45,h=.2,rel=false,relE=false,wall=true; const n=lines.length;
  for(let i=0;i<n;i++){const l=lines[i]; if(l[0]===";"){if(l.startsWith(";WIDTH:")) w=+l.slice(7); else if(l.startsWith(";HEIGHT:")) h=+l.slice(8); else if(l.startsWith(";TYPE:")) wall=/perimeter|wall/i.test(l)?1:/:(internal infill|sparse infill|solid infill|internal solid infill|bottom surface)/i.test(l)?-1:0; else if(l.startsWith(";LAYER_CHANGE")) layers.push([lineT[i],z]); else if(l.startsWith(";Z:")&&layers.length) layers.at(-1)[1]=+l.slice(3); continue}
    if(multi && /^T\d+\b/.test(l)) tool=parseInt(l.slice(1),10);
    const g=/^([GM]\d+)/.exec(l)?.[1]; if(!g) continue;
    if(meta.dcExtruder && (g==="M101"||g==="M102"||g==="M103")) dcOn=g==="M101";
    if(g==="G90") rel=false; else if(g==="G91") rel=true; else if(g==="M82") relE=false; else if(g==="M83") relE=true; else if(g==="G92"){const m=/E(-?[\d.]+)/.exec(l); if(m) e=+m[1]} else if(g==="G0"||g==="G1"){let X=x,Y=y,Z=z,E=e; for(const m of l.split(";")[0].matchAll(/([XYZE])(-?[\d.]+)/g)){const v=+m[2]; if(m[1]==="X") X=rel?(x||0)+v:v; else if(m[1]==="Y") Y=rel?(y||0)+v:v; else if(m[1]==="Z") Z=rel?z+v:v; else E=rel||relE?e+v:v}
      if((dcOn||E>e+1e-6)&&x!=null&&Math.hypot(X-x,Y-y)>(multi?0:.01)) mv.push([lineT[i],x,y,X,Y,Z,w,h,+wall,i?lineT[i-1]:0,tool]); x=X; y=Y; z=Z; e=E}}
  beads=new THREE.InstancedMesh(bar(),plastic,mv.length); beadT=new Float32Array(mv.length); const A=new THREE.Vector3(), C=new THREE.Vector3(); mv.forEach((m,i)=>{place(m[1],m[2],m[5],A); place(m[3],m[4],m[5],C); beadAt(A,C,m[6],m[7],M1); beads.setMatrixAt(i,M1); if(multi) beads.setColorAt(i,feeds[m[10]].colour); beadT[i]=m[0]}); wallOf=mv.map(m=>m[8]); moves=mv}
else beads=new THREE.InstancedMesh(bar(),plastic,LIVE?120000:1);
{const n=beads.instanceMatrix.count, a=new Float32Array(n).fill(1); if(run) wallOf.forEach((v,i)=>a[i]=v); beads.geometry.setAttribute("wall",new THREE.InstancedBufferAttribute(a,1)); beads.onBeforeRender=()=>{pix.value=2*Math.tan(cam.fov*Math.PI/360)/R.domElement.height; topZ.value=beads.count?beads.instanceMatrix.array[beads.count*16-2]:0}}
beads.frustumCulled=false; beads.count=0; bed.add(beads);
// the line under the nozzle now: as long as the nozzle has come along it
const now1=new THREE.InstancedMesh(beads.geometry.clone(),plastic,1), wall1=new THREE.InstancedBufferAttribute(new Float32Array([1]),1); now1.geometry.setAttribute("wall",wall1); now1.frustumCulled=false; now1.count=0; bed.add(now1); const pA=new THREE.Vector3(), pC=new THREE.Vector3();
const grow=(k,t,P)=>{const m=moves[k]; now1.count=0; if(!m||t<=m[9]) return;
  if(multi){
    if(m[10]!==activeAt(t)) return;
    const {nozzle:[x,y],colour}=feeds[m[10]];
    P={x:P.x+x,y:P.y+y};
    now1.setColorAt(0,colour); now1.instanceColor.needsUpdate=true;
  }
  const dx=m[3]-m[1], dy=m[4]-m[2], f=clamp(((P.x-m[1])*dx+(P.y-m[2])*dy)/(dx*dx+dy*dy),0,1); if(f*Math.hypot(dx,dy)<.02) return; place(m[1],m[2],m[5],pA); place(m[1]+dx*f,m[2]+dy*f,m[5],pC); beadAt(pA,pC,m[6],m[7],M1); now1.setMatrixAt(0,M1); now1.instanceMatrix.needsUpdate=true; if(wall1.array[0]!==m[8]){wall1.array[0]=m[8]; wall1.needsUpdate=true} now1.count=1};
// ---------- what the firmware did
const tr={}; let ev=[]; let tEnd=0; for(const a in AX) tr[a]={t:[-1],p:[run?run.start[a]:AX[a].start]};
for(const {axis} of feeds) tr[axis]={t:[-1],p:[run.start[axis]??0]};
if(run){tEnd=run.end; const un=(L,k)=>{const o=new Float64Array(L.length); let c=0; L.forEach((d,i)=>o[i]=(c+=d)/k); return o}; for(const a in run.axes) tr[a]={t:un(run.axes[a][0],1000),p:un(run.axes[a][1],100)}; for(const e of run.events) if(e[1]!=="beep") ev.push(e)}
const dialGroup=mm.knob && everything.find(g=>g.names.includes(mm.knob.part));
const dial=dialGroup && knob(mm.knob,dialGroup.o,run?.knob||[]);
const screens=new Map();
function attach(spec,track) {
  const part=motion.parts.find(p=>p.name===spec.part);
  const group=everything.find(g=>g.names.includes(spec.part));
  if(!part || !group) fail("Missing screen part: "+spec.part);
  screens.set(spec.name,display(spec,part,group.o,track));
}
for(const spec of mm.screens||[]) {
  const track=run?.screens?.[spec.name];
  if(track) attach(spec,track);
}
const tones=run?.events.filter(e=>e[1]==="beep")||[];
let sound;
if(tones.length || LIVE && mm.screens?.length) {
  const button=el(`<button class="chip icon" id="sound" aria-label="Buzzer" aria-pressed="false" title="Hear buzzer"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 9h4l5-4v14l-5-4H3z"/><path class="mute" d="m16 9 6 6m-6 0 6-6"/><path class="waves" d="M15 8q4 4 0 8m3-11q7 7 0 14"/></svg></button>`);
  $(".tog").prepend(button);
  sound=buzzer(button,tones,mm.buzzerHz);
}
const at=(a,t)=>{if(LIVE?.latest) return LIVE.latest.position[a]??AX[a].start??0; const k=tr[a], i=count(k.t,t); if(!i) return k.p[0]; if(i>=k.t.length) return k.p[i-1]; const s=k.t[i]-k.t[i-1]; return k.p[i-1]+(k.p[i]-k.p[i-1])*(s>0?(t-k.t[i-1])/s:1)}, all=t=>Object.fromEntries(Object.keys(multi?tr:AX).map(a=>[a,at(a,t)]));
// ---------- the state at a time, and the panel that shows it
const st={heater:{},target:{},fan:{},switch:{},motor:{},say:[]}; let ei=0, rest=0; const names={switch:[],motor:[]}; const hist={};
const reset=()=>{ei=0; for(const k of ["heater","target","fan","switch","motor"]) for(const n in st[k]) delete st[k][n]; for(const k in hist) hist[k]=[]; st.say=[]; if(!LIVE) for(const n of first) apply([-60,"switch",n,1])};
// a switch that was pressed from the start is only reported once the firmware asks for it
const first=run?XYZ.filter(a=>{const e=run.events.find(e=>e[1]==="switch"&&e[2]===a); return e&&e[3]&&Math.abs(at(a,e[0])-at(a,0))<.03}):[];
// how bright every lamp is: its own list of [time, brightness 0 to 1] in run.leds, or an end switch's signal. A brightness lasts until the next one
const track=()=>({t:[-1e4],v:[0],s:[0]}), put1=(k,t,v)=>{const i=k.t.length-1; if(v===k.v[i]) return; k.s.push(k.s[i]+k.v[i]*(t-k.t[i])); k.t.push(t); k.v.push(v); if(LIVE?.latest && k.t.length>256) for(const a of [k.t,k.v,k.s]) a.splice(0,128)}, area=(k,t)=>{const i=Math.max(0,count(k.t,t)-1); return k.s[i]+k.v[i]*(t-k.t[i])}; let sigs={};
for(const {l} of lampAll) {
  const n=l.signal||"switch "+l.switch;
  if(sigs[n]) continue;
  const k=sigs[n]=track();
  if(l.always) put1(k,-60,1);
  else if(run?.leds?.[l.signal]) for(const [t,v] of run.leds[l.signal]) put1(k,t,clamp(v,0,1));
  else if(l.heater && run) {
    for(const [t,kind,name,,duty] of run.events)
      if(kind==="heater" && (name===l.heater || (l.heater==="hotend" && name==="extruder")))
        put1(k,t,clamp(duty,0,1));
  } else if(l.switch) {
    if(first.includes(l.switch)) put1(k,-60,1);
    for(const e of run?.events||[]) if(e[1]==="switch"&&e[2]===l.switch) put1(k,e[0],+!!e[3]);
  } else if(!run) put1(k,-1,l.rest??0);
}
// played fast, a lamp shows its mean over the last 60 ms of our time, as an eye would: no flicker. Paused or stepped it shows that very moment
function shine(t){const w=(play||LIVE)&&!MODEL?.06*(LIVE?1:rate):0; for(const q of lampAll){if(!q.set) continue; const k=sigs[q.l.signal||"switch "+q.l.switch]; let v=w?(area(k,t)-area(k,t-w))/w:k.v[Math.max(0,count(k.t,t)-1)]; v=v<.002?0:Math.min(1,v); if(Math.abs(v-q.v)<.001&&(v>0)===(q.v>0)) continue; q.v=v; q.set.lit.array[q.i]=v; q.set.lit.needsUpdate=true; const on=q.set.lit.array.some(x=>x>0); for(const m of q.set.glow) m.visible=on}}
function apply(e){const [t,k,n,v,w]=e; if(k==="heater") st.heater[n]=[v,w]; else if(k==="say"){st.say.push([n,v]); if(st.say.length>400) st.say.shift()} else st[k][n]=v; if(k==="switch"){(hist[n]??=[]).push([t,v]); if(hist[n].length>200) hist[n].shift()}}
const flame='<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-4 2-7 2 1 3 2 3 4 1-2 2-5 1-9z"/></svg>', rotor='<svg viewBox="0 0 40 40"><rect x="1.5" y="1.5" width="37" height="37" rx="6" fill="none" stroke="currentColor" stroke-width="2"/><g class="r" fill="currentColor">'+[...Array(7)].map((_,i)=>`<path transform="rotate(${i*360/7} 20 20)" d="M20 14.5C21 9 24 6 28.5 6.5C27 10.5 25 13 23.5 15.8z"/>`).join("")+'<circle cx="20" cy="20" r="5.2"/></g></svg>';
const H={},F={},X={},W={};
for(const [i,f] of feeds.entries()){
  const row=el(`<div class="feed num"><b>T${i}</b><span title="Nozzle temperature"></span><span title="Heater power"></span><span title="Filament pushed"></span></div>`);
  row.style.setProperty("--filament",f.colour.getStyle());
  $("#heaters div").append(row);
  f.row=row;
}
for(const [k,h] of Object.entries(mm.heaters||{})){if(feeds.some(f=>f.heat===k)) continue;const o=el(`<div class="heat">${flame}<div>${esc(h.label)}<div class="dim num"></div></div><b class="num"></b><div class="gauge"><i></i><u></u></div></div>`); $("#heaters div").append(o); H[k]={o,b:o.querySelector("b"),d:o.querySelector(".dim"),i:o.querySelector("i"),u:o.querySelector("u"),max:h.max}}
for(const [k,f] of Object.entries(mm.fans||{})){const o=el(`<div class="fan">${rotor}<span>${esc(f.label)}<b class="num"></b></span></div>`); $("#fans .fans").append(o); F[k]={o,b:o.querySelector("b"),r:o.querySelector(".r"),by:f.by,a:0,v:0,glow:[]}; if(MODEL){o.style.cursor="pointer"; o.tabIndex=0; o.setAttribute("role","button"); const q=mm.fans[k].signal||k, f=()=>{st.fan[q]=st.fan[q]?0:1; dirty=true}; o.onclick=f; o.onkeydown=e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault(); f()}}}}
// Power rails supply some fans directly. Both the panel and the
// animated rotor must use the same duty cycle, including after a seek.
const fanDuty=k=>!MODEL && mm.fans[k].always ? 1 : (st.fan[mm.fans[k].signal||k]||0);
let spinning=!!mm.spinFans;
// a fan that runs: a thin cool rim of light round its opening, and a trace of it on the blade tips. The hub and the blades keep their own colour
{const c=document.createElement("canvas"); c.width=c.height=256; const x=c.getContext("2d"), g=x.createRadialGradient(128,128,0,128,128,128), E=1/1.24; for(const [r,a] of [[0,0],[E*.8,0],[E*.93,.15],[E*1.01,1],[E*1.06,.35],[1,0]]) g.addColorStop(r,`rgba(140,195,255,${a})`); x.fillStyle=g; x.fillRect(0,0,256,256); const map=new THREE.CanvasTexture(c); map.colorSpace=THREE.SRGBColorSpace;
 for(const f of Object.values(F)) for(const p of moving) if(p.by===f.by){const b=new THREE.Box3(), z=new THREE.Vector3(0,0,1); for(const m of p.o.children) if(m.geometry.attributes.normal){m.geometry.computeBoundingBox(); b.union(m.geometry.boundingBox)}
  const s=b.getSize(new THREE.Vector3()), d=Math.max(s.x,s.y,s.z), mid=b.getCenter(new THREE.Vector3()), on={value:0}, deep=Math.abs(s.dot(new THREE.Vector3(Math.abs(p.u.x),Math.abs(p.u.y),Math.abs(p.u.z)))); f.glow.push(v=>on.value=v);
  for(const m of [...p.o.children]){m.material=m.material.clone(); m.material.onBeforeCompile=s=>{s.uniforms.on=on; s.uniforms.mid={value:mid}; s.uniforms.ax={value:p.u}; s.vertexShader="varying vec3 vAt;\n"+s.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\nvAt=position;"); s.fragmentShader="varying vec3 vAt; uniform vec3 mid,ax; uniform float on;\n"+s.fragmentShader.replace("#include <emissivemap_fragment>",`#include <emissivemap_fragment>
   totalEmissiveRadiance+=vec3(.25,.55,1.)*on*.045*smoothstep(.6,1.,length(cross(vAt-mid,ax))/${(d/2).toFixed(3)});`)}}
  for(const k of [-1,1]){const h=new THREE.Mesh(new THREE.PlaneGeometry(d*1.24,d*1.24),new THREE.MeshBasicMaterial({map,transparent:true,depthWrite:false,side:THREE.DoubleSide,toneMapped:false})); h.raycast=()=>{}; h.quaternion.setFromUnitVectors(z,p.u); h.position.copy(mid).addScaledVector(p.u,k*(Math.min(deep,d*.4)/2+.4)); p.o.add(h); f.glow.push(v=>{h.visible=v>.004; h.material.opacity=v*.5})}}}
const hand=Object.fromEntries(Object.keys(AX).map(a=>[a,AX[a].start||0])), rowsOf=MODEL?[...(extension?.axes||XYZ),...(AX.e?.limits?["e"]:[]),...(AX.b?.conveyor?["b"]:[])]:XYZ; let dirty=true; const span=a=>AX[a].limits.map(l=>back(a,l)).sort((p,r)=>p-r);
let narrowText=""; const NARROW=MODEL&&mm.narrow&&await import("./narrow.mjs");
for(const a of rowsOf){const [lo,hi]=span(a), o=el(`<div class="axis"><b title="${esc(AX[a].label||"")}">${a.toUpperCase()}</b>${MODEL?`<input type="range" min="${lo.toFixed(1)}" max="${hi.toFixed(1)}" step="0.1" value="${hand[a]}" aria-label="${esc(AX[a].label||a.toUpperCase())} position">`:'<div class="rail"><i></i></div>'}<span class="num"></span></div>`); $("#axes div").append(o); X[a]={o,slider:o.querySelector("input"),i:o.querySelector(".rail i"),n:o.querySelector("span"),lo,hi}; if(MODEL) X[a].slider.oninput=e=>{hand[a]=+e.target.value; for(const k of mm.put_away||[]) if(vis[k]!==false) showing(k,false); if(NARROW) narrowText=NARROW.narrow(mm.narrow,a,hand,AX[mm.narrow.axis].start,X); if(delta){delta.limit(hand,a); for(const k of XYZ) X[k].slider.value=hand[k]} dirty=true}}
if(MODEL) extension?.panel(AX,X,hand,()=>{dirty=true},q);
if(!MODEL&&!multi){const o=el(`<div class="axis"><b>E</b><span class="dim">Filament pushed</span><span class="num"></span></div>`); $("#axes div").append(o); X.e={o,n:o.querySelector(".num")}}
if(MODEL){for(const h of document.querySelectorAll("#axes h2,#fans h2")) h.className=""; $("#axes h2").textContent="Move it"; $("#switches").hidden=$("#heaters").hidden=true; $("#phase").hidden=true; $("#fans h2").textContent="Fans, press to switch"}
if(!multi&&!Object.keys(H).length) $("#heaters").hidden=true; if(!Object.keys(F).length) $("#fans").hidden=true;
const T30=30, wave=(L,t)=>{if(!L||!L.length) return "M0 17H100"; const x=s=>clamp((s-(t-T30))/T30*100,0,100), y=v=>v?3:17; let v=0; for(const [s,p] of L) if(s<=t-T30) v=p; let d=`M0 ${y(v)}`; for(const [s,p] of L) if(s>t-T30&&s<=t){d+=`H${x(s).toFixed(1)}V${y(p)}`} return d+"H100"};
const put=(o,s)=>{if(o.textContent!==s) o.textContent=s}, hms=t=>{t=Math.max(0,Math.round(t)); const h=t/3600|0, m=(t%3600)/60|0, s=String(t%60).padStart(2,"0"); return h?`${h}:${String(m).padStart(2,"0")}:${s}`:`${m}:${s}`};
const doneT=run?Math.max(...(beadT.length?[beadT[beadT.length-1]]:[run.print[1]])):0;
function phase(t){if(LIVE) return ["print","Live"]; const L=layers.length; if(t<Math.min(run.print[0],lay[0]??1e9)){const h=st.heater.extruder, g=st.target.extruder; return g&&h&&h[0]<g-2&&h[1]>.3?["heat","Heating the nozzle"]:st.motor.x||st.motor.z?["home","Homing and probing the bed"]:["","Starting"]} if(meta.conveyor && t>=meta.conveyor.start && t<meta.conveyor.end) return ["print","Ejecting on the conveyor"]; if(t>=doneT-.05) return cooling?["heat","Finished, cooling down"]:["","Finished"]; const n=count(lay,t); return ["print",n?`Printing layer ${n} of ${L}`:"Printing"]}
const lay=layers.map(l=>l[0]); let sayN=-1, cooling=false;
function panel(t,P,j){while(ei<ev.length&&ev[ei][0]<=t+rest) apply(ev[ei++]); if(rest) cooling=chill(t+rest);
  for(const [i,{row,axis,heat}] of feeds.entries()){
    const [temp,power]=st.heater[heat]||[0,0], mm=P[axis];
    row.classList.toggle("active",activeAt(t)===i);
    row.setAttribute("aria-current",String(activeAt(t)===i));
    put(row.children[1],Math.round(temp)+" °C");
    put(row.children[2],Math.round(power*100)+" %");
    put(row.children[3],mm>=1000?(mm/1000).toFixed(2)+" m":mm.toFixed(1)+" mm");
  }
  for(const k in H){const h=st.heater[k]||[22,0], g=st.target[k]||0, o=H[k], held=h[1]>.005||g>0&&run&&t<run.print[1]; o.o.classList.toggle("on",h[1]>.02); put(o.b,`${Math.round(h[0])} °C`); put(o.d,held?`${g?`of ${Math.round(g)}, `:""}power ${Math.round(h[1]*100)} %`:rest&&cooling?`off, cooling, shown ${Math.max(rate,REST)}× as fast`:"off"); o.i.style.width=clamp(h[0]/o.max*100,0,100)+"%"; o.u.style.left=g/o.max*100+"%"; o.u.hidden=!g||!held}
  for(const k in F){const d=fanDuty(k); F[k].o.classList.toggle("on",d>0); put(F[k].b,d>0 || (mm.fans[k].showDuty && run && t>=run.print[0] && t<=run.print[1])?`${Math.round(d*100)} %`:"off")}
  for(const a of rowsOf){const o=X[a]; o.o.classList.toggle("on",MODEL||!!st.motor[a]); put(o.n,P[a].toFixed(a==="z"?2:1).replace(/^-(0\.?0*)$/,"$1")+" mm"); if(o.slider&&LIVE) o.slider.value=P[a]; if(o.i) o.i.style.left=clamp((P[a]-o.lo)/(o.hi-o.lo)*100,0,100)+"%"} if(X.e&&!MODEL){X.e.o.classList.toggle("on",!!st.motor.e); put(X.e.n,P.e>=1000?(P.e/1000).toFixed(2)+" m":P.e.toFixed(1)+" mm")}
  if(!MODEL) for(const k of mm.switchAxes||XYZ){if(!W[k]){const o=el(`<div class="sw"><i></i><span></span><svg viewBox="0 0 100 20" preserveAspectRatio="none"><path/></svg></div>`); $("#switches div").append(o); W[k]={o,n:o.querySelector("span"),p:o.querySelector("path")}} const on=!!st.switch[k]; W[k].o.classList.toggle("on",on); put(W[k].n,`${k.toUpperCase()} ${on?"on":"off"}`); W[k].p.setAttribute("d",wave(hist[k],t))}
  const out=narrowText||XYZ.filter(a=>j[a]<AX[a].limits[0]-.1||j[a]>AX[a].limits[1]+.1).map(a=>`${a.toUpperCase()} is ${Math.max(AX[a].limits[0]-j[a],j[a]-AX[a].limits[1]).toFixed(1)} mm past the end of its travel in the CAD model.`).join(" "); $("#warn").hidden=!out; put($("#warn"),out);
  if(!MODEL){const [c,s]=phase(t); if($("#phase").className!==c) $("#phase").className=c; put($("#phase span"),s); put($("#badge small"),s)}
  if(!$("#say").hidden&&sayN!==ei){sayN=ei; $("#say").innerHTML=st.say.map(([d,s])=>`<p class="${d}">${d==="to"?"&gt; ":""}${esc(s)}</p>`).join("")||'<p class="dim">Nothing said yet.</p>'; $("#say").scrollTop=1e7}}
// ---------- G-code list: only the visible lines exist
const code=$("#code"), rows=$("#rows"), LH=20; let follow=true, cur=-1, shown="", mine=0; $("#tall").style.height=lines.length*LH+"px";
const paint=s=>{const i=s.indexOf(";"), c=i<0?s:s.slice(0,i), r=i<0?"":s.slice(i); return esc(c).replace(/^([A-Z_]+\d*)/,"<q>$1</q>").replace(/\b([XYZEFS])(-?[\d.]+)/g,"$1<var>$2</var>")+(r?`<em>${esc(r)}</em>`:"")};
// while it plays, the lines would race past: then the panel shows what is being printed, section by section, and the lines when it stands still
const parts=[]; for(let i=0,L=-1;i<lines.length;i++){const l=lines[i]; if(l[0]!==";") continue; if(l.startsWith(";LAYER_CHANGE")) L++; else if(l.startsWith(";TYPE:")){const n=l.slice(6), p=parts.at(-1); if(!p||p.L!==L||p.n!==n) parts.push({i,L,n,t:lineT[i]})}} const partT=parts.map(p=>p.t);
const PLAIN={"External perimeter":"Outer wall","Perimeter":"Inner wall","Internal infill":"Infill","Solid infill":"Solid layer","Top solid infill":"Top surface","Skirt/Brim":"Skirt","Overhang perimeter":"Overhang wall","Bridge infill":"Bridge","Gap fill":"Gap filling"}; let calm=null, calmL="";
function outline(t){const k=Math.max(0,count(partT,t)-1), P=parts[k], now=P&&t>=P.t, L=now?P.L:-1; const all=parts.filter(p=>p.L===L), key=L+"/"+all.length, box=$("#calm"); if(key!==calmL){calmL=key; const z=layers[L]; box.innerHTML=now?`<h3>Layer ${L+1} of ${layers.length}</h3><p class="dim num">${z[1].toFixed(2)} mm high</p>`+all.map(p=>`<div data-p="${p.i}"><span>${esc(PLAIN[p.n]||p.n)}</span></div>`).join(""):`<h3>${esc(phase(t)[1])}</h3>`}
  if(now) for(const d of box.querySelectorAll("div")){const i=+d.dataset.p; d.className=i<P.i?"past":i===P.i?"cur":""}}
function list(t){if(!run||!app.classList.contains("R")||$("#codebox").hidden||code.offsetParent===null&&$("#calm").offsetParent===null) return; const c=play&&T<tEnd; if(c!==calm){calm=c; $("#calmbox").hidden=!c; code.hidden=c; $("#follow").hidden=c||follow; shown=""; calmL=""} if(c){outline(t); return}
  cur=Math.min(count(lineT,t),lines.length-1); if(cur>=0) while(cur>0&&!lines[cur]) cur--; if(follow){const y=Math.max(0,cur*LH-code.clientHeight*.4); if(Math.abs(code.scrollTop-y)>1){mine=performance.now(); code.scrollTop=y}}
  const a=Math.max(0,(code.scrollTop/LH|0)-3), b=Math.min(lines.length,a+Math.ceil(code.clientHeight/LH)+7), k=a+"/"+b+"/"+cur; if(k===shown) return; shown=k; let h=""; for(let i=a;i<b;i++) h+=`<div class="ln${i===cur?" cur":i<cur?" past":""}" data-i="${i}"><s>${i+1}</s><span>${paint(lines[i])}</span></div>`; rows.innerHTML=h; rows.style.transform=`translateY(${a*LH}px)`}
const loose=()=>{follow=false; $("#follow").hidden=false}; for(const e of ["wheel","touchmove"]) code.addEventListener(e,loose,{passive:true}); code.addEventListener("pointerdown",e=>{if(e.target===code||e.target.id==="tall") loose()}); code.onkeydown=e=>{if(/^(Arrow|Page|Home|End)/.test(e.key)) loose()}; code.onscroll=()=>{shown=""; dirty=true};
$("#follow").onclick=()=>{follow=true; $("#follow").hidden=true; dirty=true}; rows.onclick=e=>{const r=e.target.closest(".ln"); if(r){jump((lineT[+r.dataset.i-1]||0)+.001); $("#follow").onclick()}};
const tab=n=>{$("#t1").setAttribute("aria-selected",n===1); $("#t2").setAttribute("aria-selected",n===2); $("#codebox").hidden=n!==1; $("#say").hidden=n!==2; sayN=-1; shown=""; dirty=true; fold()}; $("#t1").onclick=()=>tab(1); $("#t2").onclick=()=>tab(2);
// ---------- panels: both on a wide screen, one on a middling one. A phone held upright has none: the printer keeps its size, everything else lies under it, and two parts unfold downwards
const room=()=>{const w=innerWidth,h=innerHeight; return w<600&&h>w?"sheet":h<=480||w<900?"tight":w<1150?"one":"both"}, store={get:k=>{try{return localStorage.getItem(k)}catch{return null}},set:(k,v)=>{try{localStorage.setItem(k,v)}catch{}}};
function open(k,on,keep){app.classList.toggle(k,on); if(on&&!["both","sheet"].includes(room())){const o=k==="L"?"R":"L"; app.classList.remove(o)} for(const s of ["L","R"]) $("#t"+s).setAttribute("aria-pressed",app.classList.contains(s)); fold(); if(keep) store.set("panels-"+room(),["L","R"].filter(s=>app.classList.contains(s)).join("")||"-"); shown=""; dirty=true}
const firmware=available?el('<button class="fold" id="fFirmware" aria-expanded="false">Firmware</button>'):null;
function fold(){
  const right=app.classList.contains("R");
  $("#fS").setAttribute("aria-expanded",app.classList.contains("L"));
  $("#fR").setAttribute("aria-expanded",right&&(!firmware||$("#say").hidden));
  firmware?.setAttribute("aria-expanded",right&&!$("#say").hidden)
}
for(const [id,k] of [["#fS","L"],["#fR","R"]]) $(id).onclick=()=>open(k,!app.classList.contains(k),!embed);
if(MODEL){$("#fR").hidden=true; $("#fS").textContent="Move it by hand"} if(LIVE){$("#fR").textContent="What the firmware says"; $("#t1").hidden=true; tab(2)}
// inside another page the frame grows with what is unfolded: the page is told the height it needs, or 0 for "as you like"
if(embed&&parent!==self){let last=-1; const tell=()=>{const n=room()==="sheet"?app.offsetHeight:0; if(n!==last) parent.postMessage({type:"viewer-height",height:last=n},"*")}; new ResizeObserver(tell).observe(app); addEventListener("resize",tell)}
let was=null; const lay0=()=>{const r=room(); if(r===was) return; was=r;  const s=embed?null:store.get("panels-"+r), want=s??(embed&&r!=="sheet"?(innerWidth>=600&&innerHeight>480?"L":"-"):{both:"LR",one:"L",tight:"-",sheet:MODEL?"L":"-"}[r]); app.classList.remove("L","R"); for(const k of ["L","R"]) if(want.includes(k)&&!(MODEL&&!available&&k==="R")) open(k,true); fold()}; $("#tL").onclick=()=>open("L",!app.classList.contains("L"),true); $("#tR").onclick=()=>open("R",!app.classList.contains("R"),true); $("#full").onclick=()=>{const f=app.classList.toggle("F"); $("#full").textContent=f?"Half height":"Full height"; shown=""};
// ---------- views: from as near as the whole box still fits
// The high point of a suspended loop can lie well above the rigid frame.
for(const {c} of cables) if(c.grid) {
  const v=new THREE.Vector3();
  for(const line of c.lines.flat(c.grid.length-1)) for(const p of line) box.expandByPoint(v.fromArray(p));
}
const mid=box.getCenter(new THREE.Vector3()), size=box.getSize(new THREE.Vector3()), dist=(v="Whole printer")=>{const d=new THREE.Vector3(...VIEWS[v]).normalize(), u=new THREE.Vector3(0,0,1).addScaledVector(d,-d.z).normalize(), w=u.clone().cross(d), f=Math.tan(cam.fov*Math.PI/360)*.9, c=new THREE.Vector3(); let L=0; for(let i=0;i<8;i++){c.set(i&1?1:-1,i&2?1:-1,i&4?1:-1).multiply(size).multiplyScalar(.5); L=Math.max(L,c.dot(d)+Math.max(Math.abs(c.dot(u))/f,Math.abs(c.dot(w))/f/cam.aspect))} return L}; let chase=false, fly=null; const tipV=new THREE.Vector3(), tip0=new THREE.Vector3();
const goto=(d,at,l,now)=>{const p=at.clone().addScaledVector(d.clone().normalize(),l); if(now||matchMedia("(prefers-reduced-motion:reduce)").matches){cam.position.copy(p); ctl.target.copy(at)} else fly={p0:cam.position.clone(),t0:ctl.target.clone(),p,t:at.clone(),k:0}};
const VIEWS={"Whole printer":mm.ultimaker?[-.32,-1,.07]:[.42,-1,.36],"Front":[0,-1,.06],"Side":[1,-.02,.08],"Top":[.001,-.05,1]}; {const f=(mm.front||0)*Math.PI/180; for(const v of Object.values(VIEWS)) [v[0],v[1]]=[v[0]*Math.cos(f)-v[1]*Math.sin(f),v[0]*Math.sin(f)+v[1]*Math.cos(f)]} ctl.maxDistance=Math.max(2500,size.length()*4); cam.far=ctl.maxDistance*2.5; for(const k in VIEWS){const b=el(`<button title="${k}">${k.split(" ")[0]}</button>`); b.onclick=()=>{chase=false; nz.setAttribute("aria-pressed",false); goto(new THREE.Vector3(...VIEWS[k]),mid,dist(k))}; $("#views").append(b)}
const nz=el(`<button class="check" aria-pressed="false" title="The camera travels with it">${esc(mm.follow||"Follow nozzle")}</button>`); nz.onclick=()=>{chase=!chase; nz.setAttribute("aria-pressed",chase); if(chase){tip0.copy(tipV); goto(new THREE.Vector3(1,-.62,.34).applyAxisAngle(cam.up,(mm.front||0)*Math.PI/180),tipV,200)} else {fly=null; touched=true}}; $("#hint").textContent=(matchMedia("(pointer:coarse)").matches?"One finger turns, two fingers move and zoom.":"Two fingers move, Shift and two fingers turn, pinch zooms. With a mouse: drag turns, middle button moves, wheel zooms.");
// a view of one part, such as the control board under the base; it can put away what covers the part
for(const [k,v] of Object.entries(mm.views||{})){const B=boxes[v.part]; if(!B) continue; const b=el(`<button>${esc(k)}</button>`), c=B.getCenter(new THREE.Vector3()), l=B.getSize(new THREE.Vector3()).length()/2; b.onclick=()=>{chase=false; nz.setAttribute("aria-pressed",false); for(const h of v.hide||[]) showing(h,false); goto(new THREE.Vector3(...v.dir),c,l/Math.sin(cam.fov*Math.PI/360)/Math.min(1,cam.aspect)*(v.back||.8))}; $("#views").append(b)}
const fit=()=>{lay0(); const w=stage.clientWidth,h=stage.clientHeight; if(!w||!h) return; R.setSize(w,h); cam.aspect=w/h; cam.updateProjectionMatrix(); shown=""; dirty=true; if(!touched&&!chase) goto(new THREE.Vector3(...(mm.opening?.dir||VIEWS["Whole printer"])),...(mm.opening?.center?[new THREE.Vector3(...mm.opening.center),Math.max(mm.opening.height,mm.opening.depth+mm.opening.width/cam.aspect)]:[mid,dist()]),true)}; let touched=false; ctl.addEventListener("start",()=>{touched=true; fly=null}); new ResizeObserver(fit).observe(stage); addEventListener("resize",fit);
// Put the printed plastic away with the machine for a board close-up.
// Leave the user's independent Printed part toggle alone.
const printed=new THREE.Group(); S.add(printed); printed.add(bed);
const showing=(k,on)=>{if(k===mm.printGroup) printed.visible=floorShade.visible=on;sets.forEach(([n],i)=>{if(n===k) vis[k]=on}); for(const g of everything) g.o.visible=g.vis.every(v=>vis[v]!==false); document.querySelector(`[data-show="${k}"]`)?.setAttribute("aria-pressed",on); dirty=true}, vis={}; for(const k in mm.show||{}){const b=el(`<button class="check" data-show="${k}">${esc(mm.show[k].label||k)}</button>`); b.onclick=()=>{showing(k,!vis[k]); if(vis[k]&&clear?.on&&mm.clear.hide?.includes(k)) clear.set(false)}; $("#show").append(b); showing(k,mm.show[k].on)}
// a clear view of the nozzle: whatever this printer has in front of it goes (machine.clear), and comes back as it was. The camera only moves if the nozzle is out of sight, far away or seen from behind
let clear=null; if(mm.clear&&mm.nozzle){const b=el(`<button class="check" data-clear aria-pressed="false" title="Puts away whatever is in front of the nozzle">Clear nozzle view</button>`); let had={};
 clear={on:false,set(on){if(on===clear.on) return; clear.on=on; b.setAttribute("aria-pressed",on); if(on){for(const k of mm.clear.hide||[]){had[k]=vis[k]; showing(k,false)} showing("~clear",false);
   show(Math.max(0,T)); const f=new THREE.Vector3(...VIEWS.Front).setZ(0).normalize(), d=cam.position.clone().sub(tipV), n=tipV.clone().project(cam), l=d.length(); d.normalize(); if(chase) return; if(l>300||Math.max(Math.abs(n.x),Math.abs(n.y))>.85||n.z>1||d.dot(f)<.25||d.z>.8||d.z<0) goto(d.dot(f)<.25||d.z>.8||d.z<0?f.clone().applyAxisAngle(cam.up,.35).setZ(.3):d,tipV,170/Math.min(1,cam.aspect))}
  else {showing("~clear",true); for(const k in had) if(had[k]) showing(k,true); had={}}}}; b.onclick=()=>clear.set(!clear.on); clear.b=b; if(q.get("clear")==="1") setTimeout(()=>clear.set(true))}
{const b=el(`<button class="check" aria-pressed="true">Printed part</button>`); b.onclick=()=>{bed.visible=!bed.visible; b.setAttribute("aria-pressed",bed.visible); dirty=true}; if(!MODEL) $("#show").append(b)}
if(Object.keys(F).length){const b=el(`<button class="check" data-spin aria-pressed="${spinning}">Fans turning</button>`); b.onclick=()=>{spinning=!spinning; b.setAttribute("aria-pressed",spinning); dirty=true}; $("#show").append(b)}
if(clear) $("#show").append(clear.b); if(mm.nozzle) $("#show").append(nz); if(mm.palettes) (await import("./palettes.mjs")).paletteButtons(mm,mats,$("#show"),()=>{dirty=true});
// ---------- hands: the same gestures as SolidCraft. Two fingers move, Shift + two fingers turn, a pinch or a mouse wheel zooms at the pointer, a twist (Safari) turns; right or left drag turns, middle drag moves
{const cv=R.domElement, UP=new THREE.Vector3(0,0,1), o=new THREE.Vector3(), a=new THREE.Vector3(), b=new THREE.Vector3(), ray=new THREE.Raycaster(), P=new THREE.Vector2(), flat=new THREE.Plane(); ctl.mouseButtons={LEFT:THREE.MOUSE.ROTATE,MIDDLE:THREE.MOUSE.PAN,RIGHT:THREE.MOUSE.ROTATE};
 const hold=()=>{touched=true; fly=null; dirty=true}, turn=(yaw,pitch)=>{hold(); o.subVectors(cam.position,ctl.target); const l=o.length(), th=Math.atan2(o.y,o.x)-yaw, ph=clamp(Math.acos(clamp(o.z/l,-1,1))-pitch,1e-4,Math.PI-1e-4); cam.position.set(ctl.target.x+l*Math.sin(ph)*Math.cos(th),ctl.target.y+l*Math.sin(ph)*Math.sin(th),ctl.target.z+l*Math.cos(ph)); cam.lookAt(ctl.target)};
 const move=(dx,dy)=>{hold(); const k=2*cam.position.distanceTo(ctl.target)*Math.tan(cam.fov*Math.PI/360)/cv.clientHeight; a.setFromMatrixColumn(cam.matrix,0).multiplyScalar(-dx*k); b.setFromMatrixColumn(cam.matrix,1).multiplyScalar(dy*k); a.add(b); cam.position.add(a); ctl.target.add(a)};
 let pin=null, pinT=0, px=0, py=0; const under=(x,y,t)=>{if(pin&&t-pinT<250&&Math.hypot(x-px,y-py)<4){pinT=t; return pin} px=x; py=y; pinT=t; const q=cv.getBoundingClientRect(); P.set((x-q.left)/q.width*2-1,1-(y-q.top)/q.height*2); cam.updateMatrixWorld(); ray.setFromCamera(P,cam); const h=ray.intersectObjects(everything.filter(g=>g.o.visible).map(g=>g.o),true)[0]; pin=new THREE.Vector3(); if(h) pin.copy(h.point); else {flat.setFromNormalAndCoplanarPoint(o.subVectors(cam.position,ctl.target).normalize(),ctl.target); if(!ray.ray.intersectPlane(flat,pin)) pin.copy(ctl.target)} return pin};
 const zoom=(f,at)=>{hold(); const l=cam.position.distanceTo(ctl.target); f=clamp(l*f,ctl.minDistance,ctl.maxDistance)/l; cam.position.sub(at).multiplyScalar(f).add(at); ctl.target.sub(at).multiplyScalar(f).add(at)};
 let last=-1e9, wheel=false; stage.addEventListener("wheel",e=>{e.preventDefault(); e.stopPropagation(); const t=performance.now(), u=e.deltaMode===1?40:e.deltaMode===2?cv.clientHeight:1, x=e.deltaX*u, y=e.deltaY*u, w=e.wheelDeltaY||0;
   if(e.ctrlKey){zoom(Math.exp(y*(u===1&&Math.abs(y)<60?.01:.0015)),under(e.clientX,e.clientY,t)); last=t; wheel=false; return}
   if(t-last>150) wheel=e.deltaMode!==0||(w!==0&&w%120===0&&Math.abs(w+3*y)>1e-6)||(Math.abs(y)>=40&&!x); last=t;      // the pad and the wheel look alike to a page: decided once for each scroll
   if(wheel) zoom(Math.exp((y||x)*.0015),under(e.clientX,e.clientY,t)); else if(e.shiftKey) turn(-x*.008,-y*.008); else move(-x,-y)},{capture:true,passive:false});
 let g0=null; stage.addEventListener("gesturestart",e=>{e.preventDefault(); g0=[1,0]},{passive:false}); stage.addEventListener("gesturechange",e=>{e.preventDefault(); if(!g0) return; zoom(g0[0]/e.scale,under(e.clientX,e.clientY,performance.now())); turn(-(e.rotation-g0[1])*Math.PI/180,0); g0=[e.scale,e.rotation]},{passive:false}); stage.addEventListener("gestureend",e=>{e.preventDefault(); g0=null},{passive:false});
 stage.addEventListener("pointerdown",e=>{if(e.pointerType==="mouse"&&(e.ctrlKey||e.metaKey)) for(const k of ["ctrlKey","metaKey"]) Object.defineProperty(e,k,{value:false})},true); cv.addEventListener("contextmenu",e=>e.preventDefault()); new ResizeObserver(()=>ctl.rotateSpeed=.008*cv.clientHeight/(2*Math.PI)).observe(cv)}
// ---------- after the end: the run stops, the hot end does not. It cools on along the curve the simulated heater was on, faster than real so that it is worth watching
const cool={}; if(run) for(const k in mm.heaters||{}){const L=ev.filter(e=>e[1]==="heater"&&e[2]===k), z=L.at(-1); if(!z||z[4]>.005) continue; const room=Math.min(...L.map(e=>e[3])), a=L.findLast(e=>e[0]<z[0]-1.5&&e[4]<=.005); const tau=a&&a[3]>z[3]?(z[0]-a[0])/Math.log((a[3]-room)/(z[3]-room)):250; cool[k]={t:z[0],v:z[3],room,tau:clamp(tau,60,900)}}
const chill=t=>{let hot=false; for(const k in cool){const c=cool[k]; if(t>c.t){const v=c.room+(c.v-c.room)*Math.exp((c.t-t)/c.tau); st.heater[k]=[v,0]; if(v>c.room+.6) hot=true; else st.heater[k]=[c.room,0]} else hot=true} return hot}, REST=60;
// ---------- time
const RATES=[.25,.5,1,2,5,10,20,50,100,200,500]; let T=0, play=!matchMedia("(prefers-reduced-motion:reduce)").matches, rate=+q.get("speed")||meta.speed||1, base0=null; const I=["M7 4l13 8-13 8z","M6 4h4v16H6zM14 4h4v16h-4z"];
const ppShow=()=>{$("#pp").innerHTML=`<svg viewBox="0 0 24 24" fill="currentColor"><path d="${I[+play]}"/></svg>`; $("#pp").setAttribute("aria-label",play?"Pause":"Play")}; $("#pp").onclick=()=>{if(!play&&T>=tEnd) jump(run.print[0]); play=!play; ppShow(); dirty=true}; ppShow();
const sp=$("#speed input"); rate=RATES.reduce((b,v)=>Math.abs(Math.log(v/rate))<Math.abs(Math.log(b/rate))?v:b); sp.max=RATES.length-1; sp.value=RATES.indexOf(rate); $("#speed i").innerHTML="<u></u>".repeat(RATES.length);
const spShow=()=>{rate=RATES[+sp.value]; $("#speed b").textContent=rate+"×"; sp.setAttribute("aria-valuetext",rate+" times real speed"); $("#slower").disabled=+sp.value<=0; $("#faster").disabled=+sp.value>=RATES.length-1; $("#speed").querySelectorAll("u").forEach((u,i)=>u.classList.toggle("past",i<=+sp.value))}; sp.oninput=spShow; for(const [id,d] of [["#slower",-1],["#faster",1]]) $(id).onclick=e=>{e.preventDefault(); sp.value=+sp.value+d; spShow()}; spShow();
// step by step: a tenth of a second for a click, on and on while held; Shift for a whole second
{const by=d=>{if(LIVE||!run) return; play=false; ppShow(); jump(Math.round((T+d)*10)/10)}; for(const [id,s] of [["#back1",-1],["#fwd1",1]]){const b=$(id); let h=0; const stop=()=>{clearTimeout(h); clearInterval(h); h=0}; b.onpointerdown=e=>{if(e.button) return; const d=s*(e.shiftKey?1:.1); by(d); stop(); h=setTimeout(()=>{h=setInterval(()=>by(d),100)},350)}; for(const n of ["pointerup","pointerleave","pointercancel","blur"]) b.addEventListener(n,stop); b.onkeydown=e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault(); by(s*(e.shiftKey?1:.1))}}; b.oncontextmenu=e=>e.preventDefault()}
 addEventListener("keydown",e=>{if(/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return; if(e.key===","||e.key==="<") by(e.shiftKey?-1:-.1); else if(e.key==="."||e.key===">") by(e.shiftKey?1:.1)})}
function jump(t){sound?.stop(); T=clamp(t,0,tEnd); rest=0; cooling=false; reset(); dirty=true} const seek=$("#seek"); if(run){seek.max=tEnd; seek.oninput=()=>jump(+seek.value); T=q.has("t")?+q.get("t")||0:meta.start??0; reset()}
// chapters: named in sim.json by the height where they begin, or else the quarters of the print
const CH=[]; if(run&&beadT.length){const L=lay.length, at=(n,i)=>{if(i>0&&i<L) CH.push([lay[i],n])}; CH.push([0,"Homing and heating"],[lay[0],"First layer"]); if(L>1) CH.push([lay[1],meta.body||"Building up"]); if(meta.chapters) for(const [n,mm] of meta.chapters) at(n,layers.findIndex(l=>l[1]>=mm-1e-6)); else if(L>11) for(const [n,f] of [["A quarter",.25],["Half way",.5],["Three quarters",.75]]) at(n,Math.floor(L*f)); CH.push([doneT,"Print done"]); if(meta.conveyor) CH.push([meta.conveyor.start,"Eject"]); CH.sort((a,b)=>a[0]-b[0]); $("#ticks").innerHTML=CH.slice(1).map(c=>`<i style="left:${c[0]/tEnd*100}%"></i>`).join("")}
const chapter=t=>count(CH.map(c=>c[0]),t+.05)-1, skip=s=>{if(!CH.length) return; const c=chapter(T); if(s>0) jump(c+1<CH.length?CH[c+1][0]:tEnd); else jump(CH[Math.max(0,T-CH[c][0]>Math.max(2,rate*1.5)?c:c-1)][0])};
$("#chB").onclick=()=>skip(-1); $("#chF").onclick=()=>skip(1); if(!CH.length) for(const b of document.querySelectorAll(".chap")) b.hidden=true;
{const tip=$("#tip"); seek.addEventListener("pointermove",e=>{if(!CH.length||e.pointerType==="touch"&&!e.buttons) return; const r=seek.getBoundingClientRect(), f=clamp((e.clientX-r.left-8)/(r.width-16),0,1), t=f*tEnd; let c=chapter(t); const near=CH.findIndex(k=>Math.abs(k[0]-t)/tEnd*(r.width-16)<5); if(near>=0) c=near; tip.textContent=`${CH[c][1]}, ${hms(near>=0?CH[c][0]:t)}`; tip.hidden=false; const w=tip.offsetWidth/2; tip.style.left=clamp(e.clientX-r.left,w,r.width-w)+"px"}); for(const n of ["pointerleave","pointerup","pointercancel"]) seek.addEventListener(n,()=>tip.hidden=true)}
addEventListener("keydown",e=>{if(LIVE||!run||/INPUT|SELECT|BUTTON/.test(e.target.tagName)||e.target===code) return; if(e.key===" "){e.preventDefault(); $("#pp").click()} else if(e.key==="ArrowRight") e.shiftKey?skip(1):jump(T+10); else if(e.key==="ArrowLeft") e.shiftKey?skip(-1):jump(T-10)});
function scene(){
  return {tr,ev,sigs,put1,all,apply,dial,screens,mm,attach,sound,
    beads,beadAt,place,pA,pC,M1,
    clock(t,say,first){
      if(LIVE.latest){tEnd=t; if(say) sayN=-1; return}
      tEnd=Math.max(tEnd,t); const n=performance.now()/1000-t;
      if(first&&LIVE.stepped) T=tEnd; base0=first?n:Math.min(base0,n)
    }}
}
if(LIVE){
  $("#bar").prepend(LIVE.controls(st));
  (await import("./live/events.mjs")).connect(LIVE,scene())
} else if(available){
  const entry=el(`<section id="firmware"><p>Simulate a Play with a Rev F Play 1.0 HEX file built from <a href="https://github.com/Printrbot/printrboardmodernmarlin" target="_blank" rel="noopener">Printrbot’s repository</a> (Play/source). Your files stay in this browser.</p><button class="btn">Run the real firmware</button></section>`);
  document.body.classList.add("capable");
  $("#say").before(entry);
  $("#right").ariaLabel=manual?"Firmware":"G-code and firmware";
  $("#fR").after(firmware);
  // Phone folds share the desktop tab contents. Switching folds keeps the printer in place.
  for(const [button,n] of [[$("#fR"),1],[firmware,2]]) button.onclick=()=>{
    const expand=button.getAttribute("aria-expanded")!=="true";
    tab(n); open("R",expand,true)
  };
  $("#foot").insertAdjacentHTML("beforeend",'<br>AVR simulator and viewer · <a href="../LICENSE">MIT</a> · <a href="lib/LICENSE-three">Three.js (MIT)</a>');
  if(MODEL){$("#tR").title=$("#tR").ariaLabel="Firmware"; $("#t1").hidden=true; tab(2)}
  entry.lastChild.onclick=async function(){
    this.disabled=true;
    try {
      const {start}=await import("./live/viewer.mjs");
      tab(2); open("R",true);
      start(entry,meta.model,()=>({T,tEnd,play,rest,ev,sigs,beads,fan:st.fan}),state=>{
        ({T,tEnd,play,rest,ev,sigs,beads,LIVE=null,MODEL=manual}=state);
        st.fan={}; reset(); Object.assign(st.fan,state.fan);
        now1.count=0; window.sim.beads=beads;
        dirty=true; sayN=-1; sound?.stop(); return scene()
      })
    } catch {this.textContent="Could not load the simulator. Try again."}
    finally {this.disabled=false}
  }
}
let prev=performance.now(), slow=0; function show(t,dt=0){const P=MODEL?hand:all(t);
  let spin=false; for(const k in F){const f=F[k], d=fanDuty(k), e=(d-f.v)*Math.min(1,dt*4); f.v+=e; if(Math.abs(d-f.v)>.002) spin=true; else f.v=d; for(const g of f.glow) g(f.v); if(spinning&&f.v>.004){spin=true; f.a=(f.a+f.v*1300*dt)%360; fanAngle[f.by]=-f.a; f.r.setAttribute("transform",`rotate(${f.a.toFixed(1)} 20 20)`)}}      // a running fan glows; turning is a choice, and slower than a real one
  dial?.show(t);
  for(const lcd of screens.values()) lcd.show(t);
  sound?.show(t,!!LIVE || play && !window.hold,LIVE?1:rate);
  if(lampAll.length) shine(t); const j=pose(P); if(run&&!LIVE){beads.count=count(beadT,t); grow(beads.count,t,P)} if(mm.nozzle) tip(P,tipV,t); if(chase&&!fly){cam.position.add(tipV).sub(tip0); ctl.target.add(tipV).sub(tip0)} if(fly&&chase){fly.p.add(tipV).sub(tip0); fly.t.add(tipV).sub(tip0)} tip0.copy(tipV);
  if(fly){fly.k=Math.min(1,fly.k+dt*1.8); const s=fly.k*fly.k*(3-2*fly.k); cam.position.lerpVectors(fly.p0,fly.p,s); ctl.target.lerpVectors(fly.t0,fly.t,s); if(fly.k===1) fly=null}
  slow+=dt; if(dirty||slow>.06||!dt){slow=0; panel(t,P,j); list(t); if(run&&!LIVE){seek.value=t; seek.setAttribute("aria-valuetext",hms(t)); $("#clock").innerHTML=`<b>${play?hms(t):hms(Math.floor(t+1e-6))+"."+Math.floor((t+1e-6)%1*10)}</b> <span class="dim">of ${hms(tEnd)}</span>`; const n=count(lay,t); const c=chapter(t); document.querySelectorAll("#ticks i").forEach((o,i)=>o.classList.toggle("past",i<c)); put($("#marks"),t>=doneT-.05||!n?phase(t)[1]:n===1?`First layer of ${lay.length}`:`${CH.length?CH[c][1]+", layer":"Layer"} ${n} of ${lay.length}`)}}
  dirty=false; const m=ctl.update(); return spin||m||fly}
for(const {o} of everything) o.traverse(m=>{if(m.isMesh&&!m.isInstancedMesh&&!m.material.transparent&&m.material.isMeshStandardMaterial) m.layers.enable(1)});
const draw=SHADE.shader(R,S,cam);
let still=0; ctl.addEventListener("change",()=>{still=0});      // a drag turns the camera between two frames: without this a paused print is not drawn again
function frame(now){const dt=clamp((now-prev)/1000,0,.1); prev=now; if(LIVE){if(LIVE.latest) T=LIVE.latest.draw(); else if(base0!=null) T=LIVE.stepped?Math.min(tEnd,T+dt):now/1000-base0-.35} else if(run&&play){T+=dt*rate; if(T>=tEnd){T=tEnd; play=false; ppShow(); dirty=true}} if(run&&!LIVE&&!play&&T>=tEnd&&(cooling||!rest)&&Object.keys(cool).length) rest+=dt*Math.max(rate,REST); const d=dirty, busy=show(Math.max(0,T),dt); if(busy||d||play&&!MODEL||LIVE) still=0; else still++; if(still<3) draw(still===0,dt); if(!window.hold) requestAnimationFrame(frame)}
fit(); $("#load").hidden=true; window.simStart?.(); window.sim={chapters:CH,skip,rest:s=>{rest=s; panel(T,all(T),pose(all(T)))},show:t=>{window.hold=1; if(run) jump(t); for(let i=0;i<8;i++) show(t,.1); draw()},showing,setPlay:v=>{play=v; ppShow(); dirty=true},cam,ctl,moving,cables,all,goto,VIEWS,mid,now:()=>T,moves,beads,now1,lamps:lampAll,screens,end:()=>tEnd,run,THREE,R}; requestAnimationFrame(frame);
OWN?.choices?.(window.sim,document);
