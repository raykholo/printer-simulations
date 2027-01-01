import {bridgeKey,connect} from './bridge.js';
import {frameBoxes,sides,nearestFree,sightLines} from './framing.js';
import {catalog,directionWords,guideAPI,registerWebMCP} from './guidance.js';
import {places,encodePlace,navigation} from './place.js';
import {qr} from './qr.js';
import {magnifier,screwLook,screwProfile} from './detail.js';

// Integral of constant angular velocity with a linear brake in the last
// tenth. Positive remaining angle decreases clockwise as seen from the head.
export function spinPose(t,start,from,spin,part,gap=[0,0,0]){
  const u=Math.max(0,Math.min(1,(t-spin.start)/(spin.end-spin.start)));
  const turns=spin.turns*(u<.9?.95-u:5*(1-u)**2)/.95;
  const straight=start<spin.start && t<spin.start?Math.min(1,(spin.start-t)/(spin.start-start)):0;
  const place=part.axis.map((x,i)=>{
    const offset=gap[i]+x*part.pitch*turns;
    return offset+(from[i]-offset)*straight;
  });
  return {place,angle:turns*2*Math.PI};
}

// The same part can be on a bench in one frame and installed in another.
// Compare settled world boxes, including temporary offsets, never fly-in paths.
export function neighbours(parts,state,override){
  if(Array.isArray(override))return new Set(override);
  const active=[],built=[],near=new Set(),radius=15;
  for(const n in state){
    const s=state[n];
    if(s.drawn==='hidden')continue;
    const {center,size}=parts[n],offset=s.place;
    const box={id:+n,size,center:offset?center.map((x,i)=>x+offset[i]):center};
    (s.now?active:built).push(box);
  }
  for(const a of built)for(const b of active){
    let distance=0;
    for(let i=0;i<3;i++){
      const gap=Math.abs(a.center[i]-b.center[i])-(a.size[i]+b.size[i])/2;
      if(gap>0)distance+=gap*gap;
      if(distance>radius*radius)break;
    }
    if(distance<=radius*radius){near.add(a.id);break}
  }
  return near;
}

// Projected extents relative to the camera target, in mm. Keep a clear
// corner when possible. Otherwise reserve a strip on the longer dimension.
export function layout(w,h,inset,span,boxes,manual=false){
  const gap=Math.min(inset+20,Math.min(w,h)*.8);
  let scale=span/Math.min(w,h);
  if(!manual)for(const b of boxes)scale=Math.max(scale,2.1*b.x/w,2.1*b.y/h);
  for(const side of [1,-1]){
    if(boxes.every(b=>side*b.cx+b.rx<(w/2-gap)*scale||b.cy+b.ry<(h/2-gap)*scale))
      return {side,scale,x:0,y:0};
  }
  const x=w>=h?gap:0,y=x?0:gap;
  if(manual)return {side:1,scale,x,y};
  scale=Math.max(scale,span/Math.max(1,Math.min(w-x,h-y)));
  for(const b of boxes)scale=Math.max(scale,2.1*b.x/(w-x),2.1*b.y/(h-y));
  return {side:1,scale,x,y};
}

// Each frame stores settled state. Reconstruct the transient part solely from t.
export function player(timeline) {
  const {frames,parts}=timeline;
  const states=[];
  // Seek from the nearest full snapshot or the last cached frame.
  function settled(i){
    if(i<0||states[i])return states[i];
    let j=i;
    while(j>0&&!states[j-1]&&!frames[j].full)j--;
    for(;j<=i;j++)states[j]??={...(!frames[j].full&&states[j-1]),...frames[j].delta};
    return states[i];
  }
  const nearby=[];
  const amount=(t,start,end)=>end<=start?1:Math.max(0,Math.min(1,(t-start)/(end-start)));
  const mix=(a,b,w)=>a.map((x,i)=>x+(b[i]-x)*w);
  // Interpolate the shortest orbit, including opposite front and back views.
  function orbit(a,b,w){
    const az=d=>Math.atan2(d[1],d[0]),el=d=>Math.atan2(d[2],Math.hypot(d[0],d[1]));
    const delta=az(b)-az(a);
    const angle=az(a)+w*Math.atan2(Math.sin(delta),Math.cos(delta));
    const tilt=el(a)+w*(el(b)-el(a));
    return [Math.cos(tilt)*Math.cos(angle),Math.cos(tilt)*Math.sin(angle),Math.sin(tilt)];
  }
  return function at(t,reduced=false){
    let i=frames.findLastIndex(f=>f.start<=t);
    if(i<0)i=0;
    const f=frames[i],state={...settled(i)},c=f.camera;
    const u=reduced?1:amount(t,c.start,c.end), w=u*u*(3-2*u);
    const camera={center:mix(c.from.center,c.to.center,w),span:c.from.span+(c.to.span-c.from.span)*w,
      dir:orbit(c.from.dir,c.to.dir,w)};
    for(const n in state){
      const v=state[n];
      if(v.aligned)state[n]={...v,...v.aligned,angle:v.aligned.degrees*Math.PI/180,place:[0,0,0]};
    }
    let detail;
    for(const track of f.tracks){
      const p=amount(t,track.start,track.end),remaining=reduced?0:(1-p)**3;
      for(const n of track.parts){
        if(f.act==='align'||f.act==='lock'){
          const spin=track.rotations[n], fraction=reduced?1:p;
          state[n]={...state[n],...spin,place:[0,0,0],
            angle:spin.degrees*Math.PI/180*(f.act==='align'?fraction:1-fraction)};
        }else if(!reduced && t<track.start && state[n].now==='arriving'){
          state[n]=settled(i-1)?.[n]||{there:'not_yet',drawn:'hidden'};
        }else if(track.spin?.[n]){
          const spin=track.spin[n];
          if(!reduced && t<spin.end){
            state[n]={...state[n],...spinPose(t,track.start,track.from,spin,parts[n],state[n].place)};
            if(t>=spin.start)detail??=n;
          }
        }else if(track.spin && !reduced && !track.rotations?.[n]){
          // A washer follows its screw to the hole, then stays on the face.
          const engage=Object.values(track.spin)[0].start;
          if(t<engage)state[n]={...state[n],place:mix(track.from,track.to,amount(t,track.start,engage))};
        }else if(track.strip && !reduced && p<1){
          state[n]={...state[n],portion:p};
        }else if(track.route && !reduced && track.route.indexOf(n)>p*(track.route.length-1)){
          state[n]={there:'not_yet',drawn:'hidden'};
        }else if(remaining && (track.path||track.turns[n]||track.from.some(Boolean))){
          const spin=track.rotations?.[n];
          const points=[...track.path||[track.from],track.to];
          // A nut that rolls into its slot goes in on edge, turns, then slides under the lips.
          const q=spin?.slide?Math.min(1,p/.85):p, seat=spin?.seat||track.seat;
          const u=(points.length-1)*(track.rotations?1-(1-Math.min(1,q/.75))**3:1-remaining);
          const leg=Math.min(points.length-2,Math.floor(u));
          const rotation=spin||track.tilt;
          const fraction=spin?Math.min(1,4*(1-q)):Math.min(1,points.length-1-u);
          const angle=rotation?rotation.degrees*fraction*Math.PI/180:(track.turns[n]||0)*remaining*2*Math.PI;
          const place=mix(points[leg],points[leg+1],u-leg);
          if(seat)seat.forEach((x,j)=>place[j]+=x*Math.min(1,4*(1-q)));
          if(spin?.slide)spin.slide.forEach((x,j)=>place[j]+=x*Math.min(1,(1-p)/.15));
          state[n]={...state[n],place,angle,
            axis:rotation?.axis,pivot:rotation?.pivot};
        }
        if(state[n].now==='arriving'&&t>=track.start&&!reduced){
          state[n]={...state[n],tint:Math.max(0,1-2*Math.abs(t-track.end))};
        }
      }
    }
    // A preparation tray is a preview only. Preserve the relative placement
    // of each stack without moving any of its parts in subsequent frames.
    if(f.act==='prepare' && f.tracks.length>1 &&
        f.tracks.every(tr=>tr.parts.every(n=>state[n].there==='not_yet'))){
      const cols=Math.ceil(Math.sqrt(f.tracks.length*1.5)),rows=Math.ceil(f.tracks.length/cols);
      const spacing=1.5*Math.max(...f.tracks.flatMap(tr=>tr.parts.map(n=>Math.max(...parts[n].size))));
      for(const [n,s] of Object.entries(state))if(s.drawn!=='hidden')state[n]={...s,drawn:'hidden'};
      f.tracks.forEach(({parts:ids},i)=>{
        const target=[(i%cols-(cols-1)/2)*spacing,0,((rows-1)/2-Math.floor(i/cols))*spacing];
        const offset=target.map((x,j)=>x-parts[ids[0]].center[j]);
        for(const n of ids)state[n]={...state[n],drawn:'yes',place:offset};
      });
      Object.assign(camera,{center:[0,0,0],span:1.25*spacing*cols,dir:[.65,-1,.4]});
    }
    nearby[i]??=neighbours(parts,states[i],timeline.steps?.[f.page]?.neighbours);
    return {camera,state,frame:f,detail,near:nearby[i]};
  };
}

// The first piece on an empty bench may still be off camera. Hold the
// previous settled view, even on a random seek. Never encode an empty canvas.
export function filmFrame(at,time,paint,sample=at(time)){
  const {frame}=sample;
  if(paint(sample))return frame;
  if(frame.start && paint(at(frame.start-.00001)))return frame;
  if(paint(at(frame.end-.00001)))return frame;
  throw Error('No visible model at '+frame.id+' '+time);
}

export function picturePNG(source,canvas){
  canvas.width=Math.min(900,source.width);
  canvas.height=Math.max(1,Math.round(source.height*canvas.width/source.width));
  const ctx=canvas.getContext('2d',{alpha:false});
  ctx.fillStyle='#e8eef3';
  ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.drawImage(source,0,0,canvas.width,canvas.height);
  return canvas.toDataURL('image/png');
}

export async function start(){
  const url=new URL(location.href);
  const session=bridgeKey(url);
  if(session)history.replaceState(null,'',url);
  if(!url.searchParams.get('build')&&window.SIM_PAGE?.build)url.searchParams.set('build',window.SIM_PAGE.build);
  let name=url.searchParams.get('build');
  let fallback=false;
  const valid=/^[\w-]+$/.test(name);
  const response=valid?await fetch('../models/'+name+'/timeline.json.gz'):null;
  if(!response?.ok){
    name=(await (await fetch('../models/builds.json')).json()).default;
    fallback=true;
    url.searchParams.set('build',name);
    url.searchParams.delete('step');
    url.hash='';
  }
  const film=url.searchParams.get('film')==='1';
  const base='../models/'+name+'/';
  if(!/^[\w-]+$/.test(name))throw Error('Invalid build name');
  async function unpack(file,as){
    const r=file==='timeline.json'&&!fallback?response:await fetch(base+file+'.gz');
    if(!r.ok)throw Error('No build available for this model');
    return new Response(r.body.pipeThrough(new DecompressionStream('gzip')))[as]();
  }
  const machine=fetch(base+'machine.json').then(r=>r.json());
  // "guide_model":"model" in machine.json: the guide uses the printer's own file. Without it, stock.glb.gz holds the guide's copy.
  const [T,{OrbitControls},{RoomEnvironment},{attributeReader},finish,t,buffer,settings]=await Promise.all([
    import('three'),import('orbit'),import('room'),import('./attributes.js'),import('./finish.js'),
    unpack('timeline.json','json'),machine.then(m=>unpack(m.guide_model==='model'?'model.glb':'stock.glb','arrayBuffer')),machine]);
  document.title=t.title;
  const css=document.createElement('style');
  css.textContent=`
    #guide{display:grid;grid-template-columns:1fr 355px;height:100dvh;background:var(--paper,#e8eef3);color:#1c3144;font:16px/1.38 system-ui}
    [data-theme=dark] #guide{background:#17232f;color:#edf3fb}
    #assembly{position:relative;min-width:0;min-height:0;background:radial-gradient(ellipse,#fff9,transparent)}
    #assembly canvas{position:absolute;inset:0;width:100%;height:100%}
    #guide aside{display:flex;flex-direction:column;gap:12px;padding:22px 22px 0;min-height:0;overflow-y:auto;scroll-padding-bottom:240px;scrollbar-width:none;background:#ffffffdb;box-shadow:0 0 20px #16293512}
    [data-theme=dark] #guide aside{background:#202e3c}
    #guide :is(h2,p){margin:0}
    #guide h2{font-size:1.45em;letter-spacing:-.03em;color:inherit}
    #guide :is(button,select){background:#7899ad1f;border:1px solid #8197a955;border-radius:9px;min-height:38px;color:inherit;font:600 14px system-ui;padding:6px;cursor:pointer}
    #guide option{background:white;color:#20354b}
    #guide :focus-visible{outline:3px solid #e79828}
    #guide button:disabled{opacity:.5}
    #guide nav{display:flex;gap:6px;align-items:center}
    #guide nav>*{flex:1;min-width:0}
    #guide nav:last-child button{font-size:18px;min-height:48px}
    #guide #next{background:#046879;color:white}
    #guide #source{font-size:12px;opacity:.8}
    #guide #warning{border-left:3px solid #db7622;padding-left:10px;font-size:.91em}
    #guide p:empty{display:none}
    #guide #parts{display:grid;grid-template-columns:repeat(2,1fr);gap:5px}
    #guide #parts button{text-align:left;display:flex;align-items:center;font-size:13px;line-height:1.2}
    #parts canvas{width:45px;height:45px;flex:none;background:#c3d0d9;border-radius:6px;margin-right:6px}   /* white cables and black screws both show on it */
    #parts strong{font-size:1.24em}
    #guide #overview{position:absolute;right:12px;top:12px;width:clamp(80px,16vw,155px);aspect-ratio:1;padding:0;background:#edf2f7ed;border:1px solid #708894;overflow:hidden}
    #overview i{position:absolute;transform:translate(-50%,-50%);border:2px solid #00697c;box-shadow:0 0 0 2px white;border-radius:50%;width:22%;aspect-ratio:1}
    #parts small{display:block;font-weight:400}
    #guide #parts:has(button:nth-child(7)){grid-template-columns:repeat(3,1fr)}
    #guide #parts:has(button:nth-child(7)) button{font-size:11px;min-width:0;overflow-wrap:anywhere}
    #guide #parts:has(button:nth-child(7)) canvas{width:25px;height:25px}
    #guide #speed{display:block}
    #guide #review{color:#a34419;font-weight:700}
    [data-theme=dark] #guide #review{color:#ffbb86}
    #guide #tools,#guide #missing{font-size:.87em}
    #guide #help{font-size:13px;min-height:30px;padding:4px 10px;text-align:left;color:#04606f}
    [data-theme=dark] #guide #help{color:#8fd6e2}
    #guide #answers{border:0;border-radius:12px;padding:16px;background:#fff;color:#193449;width:min(92vw,460px);max-height:90dvh;overflow:auto}
    #answers h3{margin:0 0 4px;font-size:16px}
    #guide #answers p{margin:0 0 16px}
    #guide #status{letter-spacing:.08em;text-transform:uppercase;font-weight:700;font-size:12px}
    #guide input{width:100%;accent-color:#168ea2}
    /* The buttons stay in sight. A step with much to say is set tighter, in up to four grades (fit below).
       Only with a very large font of the reader's own, or a tiny window, do the words scroll under the buttons. */
    #guide footer{margin-top:auto;display:grid;gap:8px;position:sticky;bottom:0;z-index:4;padding:8px 0 22px;background:#fbfcfd;box-shadow:0 -9px 9px -6px #fbfcfd}
    [data-theme=dark] #guide footer{background:#202e3c;box-shadow:0 -9px 9px -6px #202e3c}
    #guide #photos{display:grid;grid-template-columns:repeat(3,1fr);gap:5px;order:1}
    #guide aside>:is(#warning,#parts,#tools,#verify,#help,#missing,#source,footer){order:2}
    #guide #photos button{padding:0;overflow:hidden;position:relative;aspect-ratio:4/3;min-height:0;background:#fff}
    #guide #photos:has(button:only-of-type){grid-template-columns:2fr 1fr}
    #guide #photos:has(button:nth-of-type(4)){grid-template-columns:repeat(4,1fr)}
    #photos img{width:100%;height:100%;object-fit:cover;display:block}
    #photos b{position:absolute;right:3px;bottom:3px;background:#16303fd9;color:#fff;border-radius:6px;padding:0 6px;font-size:12px;display:none}
    #guide #photos small{grid-column:1/-1;font-size:11px;opacity:.8}
    #guide #large{border:0;border-radius:12px;padding:12px;background:#fff;color:#193449;width:min(96vw,1240px);max-width:none;max-height:96dvh;overflow:auto}
    #large::backdrop,#answers::backdrop{background:#0b1720b8}
    #large img{display:block;width:100%;max-height:74dvh;object-fit:contain}
    #guide #large p{margin:8px 0;font-size:14px}
    #guide #large #credit{font-size:12px;opacity:.8}
    #assembly small{position:absolute;bottom:8px;left:14px;font-size:11px;pointer-events:none}
    @media(max-width:750px){#guide{grid-template-columns:auto;grid-template-rows:46% minmax(0,1fr);font-size:14px}
      #guide aside{gap:5px;padding:10px 14px 0;max-height:64dvh}#guide h2{font-size:1.3em}#guide footer{gap:4px;padding:4px 0 10px}
      #guide #parts button{font-size:12px;padding:1px 4px}#parts canvas{width:36px;height:36px}}
    #guide #transfer{position:fixed;inset:0;margin:auto;width:min(92vw,390px);height:fit-content;max-height:95dvh;
      overflow:auto;z-index:5;border-radius:12px;background:white;color:#193449;padding:16px;box-shadow:0 8px 80px #0005}
    #transfer canvas{width:min(100%,36dvh);image-rendering:pixelated;display:block;margin:auto}
    #guide [hidden]{display:none!important}
    #guide #include{width:auto}
    #guide #guided{position:absolute;top:8px;left:8px;z-index:3;background:#fff;color:#174155;
      padding:4px 8px;border-radius:8px;font-size:13px}
    #guide #take{font-size:12px}
    #guide #jump{max-width:52%}
    #guide #move{font-size:12px}
    #guide #guided button{min-width:44px}
    #guide nav:has(#accept[hidden]){display:none}
    @media(max-width:750px){
      #guide{grid-template-columns:minmax(0,1fr)}
      #guide #status{font-size:11px}
      #guide #parts button{min-width:0;overflow-wrap:anywhere}
      #guide nav button,#guide nav select{padding:4px;font-size:13px}
    }
    @media(max-width:750px){
      /* One small photo beside the words. The others are one tap further, so the model keeps its room. */
      #guide aside{display:block}
      #guide aside>*+*{margin-top:5px}
      #guide #photos{display:block;float:right;width:100px;margin:0 0 4px 10px}
      #guide #photos button{width:100%}
      #guide #photos button:not(:first-of-type){display:none}
      #photos b{display:block}
      #guide #photos small{display:block;font-size:9px;line-height:1.15}
      #guide aside>:is(#parts,footer){clear:both}
    }
    #guide #notice,#guide #progress{font-size:12px}
    @media(min-width:751px){
      #guide aside[data-fit]{gap:9px}
      #guide aside[data-fit] #photos:has(button:only-of-type){grid-template-columns:repeat(3,1fr)}
      #guide aside:is([data-fit="2"],[data-fit="3"],[data-fit="4"]){gap:7px;padding-top:14px;font-size:15px}
      #guide aside:is([data-fit="2"],[data-fit="3"],[data-fit="4"]) #photos:has(button:nth-of-type(5)){grid-template-columns:repeat(6,1fr)}
      #guide aside:is([data-fit="3"],[data-fit="4"]) #parts canvas{width:32px;height:32px}
      #guide aside:is([data-fit="3"],[data-fit="4"]) footer{gap:5px;padding-bottom:12px}
      #guide aside[data-fit="4"]{gap:5px;font-size:14px}
    }
    @media(max-width:750px){
      #guide aside[data-fit]>*+*{margin-top:3px}
      #guide aside[data-fit]{line-height:1.27}
      #guide aside:is([data-fit="2"],[data-fit="3"],[data-fit="4"]) #parts canvas{width:28px;height:28px}
      #guide aside:is([data-fit="2"],[data-fit="3"],[data-fit="4"]) #parts button{min-height:32px}
      #guide aside:is([data-fit="2"],[data-fit="3"],[data-fit="4"]) #photos{width:84px}
      #guide aside:is([data-fit="3"],[data-fit="4"]){font-size:13px;padding-top:6px}
      #guide aside:is([data-fit="3"],[data-fit="4"]) footer{gap:3px;padding-bottom:6px}
      #guide aside:is([data-fit="3"],[data-fit="4"]) :is(#tools,#missing,#source){font-size:11.5px}
      #guide aside[data-fit="4"]{font-size:12.5px;line-height:1.2;max-height:66dvh}
      #guide aside[data-fit="4"] #parts{grid-template-columns:repeat(3,1fr)}
      #guide aside[data-fit="4"] #parts canvas{display:none}
    }
    @media(max-width:750px){
      #guide aside[data-fit="4"] #parts canvas{display:block}
      #guide aside footer{position:static}
      #guide aside footer nav:last-child{position:fixed;bottom:0;left:0;right:0;
        padding:6px 14px max(6px,env(safe-area-inset-bottom));background:var(--paper,#e8eef3);z-index:4}
      [data-theme=dark] #guide aside footer nav:last-child{background:#202e3c}
      #guide aside{padding-bottom:calc(66px + env(safe-area-inset-bottom))}
    }
    #guide #printer{align-self:flex-start;color:inherit;font-weight:600;font-size:.86em}
    #guide #solid[aria-pressed=true]{background:#046879;color:white}
    #guide #accept{background:#076479;color:white}
    #guide.film{display:block}
    .film #assembly{height:100%;pointer-events:none}
    .film aside,.film #overview{display:none!important}
    .film #caption{position:absolute;top:2%;left:2%;max-width:96%;font:600 3vmin system-ui;
      background:#ffffffe6;color:#1c3144;padding:.35em .6em;border-radius:.4em}
  `;
  document.head.append(css);
  document.body.innerHTML=`<main id="guide"><div id="assembly"><div hidden id="guided">guided by AI <button id="stopAI">Stop</button></div><button id="overview" aria-label="Show the whole machine"><canvas width="310" height="310"></canvas><i></i></button><small></small></div>
    <aside><nav><span id="status"></span><select aria-label="All steps" id="jump"></select></nav>
    ${t.printer?`<a id="printer" href="../models/${encodeURIComponent(name)}/">← The printer</a>`:''}<h2 aria-live="polite"></h2><p id="review"></p><p id="hold"></p><div id="photos" hidden></div><p id="instruction"></p><p id="warning" role="alert"></p>
    <div id="parts"></div><p id="tools"></p><p id="verify"></p><button id="help" hidden></button><p id="missing"></p><p id="source"></p>
    <footer><p id="notice" role="status"></p>
    <p id="conflict" role="status"></p><nav><button hidden id="accept">Use this as my place</button><button hidden id="return">My saved place</button></nav>
    <nav><button id="solid" aria-pressed="false">Show solid</button><button id="done">I've done this</button><button id="take">Take my place along</button></nav>
    <dialog id="large" aria-label="Photo by the maker"><img alt=""><p id="shows"></p><p id="credit"></p><nav><button id="before">Previous photo</button><button id="after">Next photo</button><button id="shut">Close</button></nav></dialog>
    <dialog id="answers" aria-label="Help with this step"><div></div><nav><button id="enough">Close</button></nav></dialog>
    <section hidden id="transfer" aria-label="Share place"><p id="progress"></p>
    <label>My note<input id="note" maxlength="120"></label>
    <label><input type="checkbox" id="include"> Include my note in the link</label>
    <canvas id="qr" aria-label="QR code for this place"></canvas>
    <input aria-label="Place link" id="carry" readonly><button id="close">Close</button></section>
    <input type="range" aria-label="Build time" min="0" step=".01" id="scrub" list="marks"><datalist id="marks"></datalist>
    <nav><button id="again">Again</button><button id="move">Next move</button><button id="view">View</button><button id="play">Play all</button>
    <select aria-label="Speed" id="speed"><option value=".5">½×</option><option value="1" selected>1×</option><option value="2">2×</option><option value="5">5×</option></select></nav>
    <nav><button id="back">Back</button><button id="next">Next</button></nav></footer></aside></main>`;
  window.simStart?.();
  const $=s=>document.querySelector('#guide '+s), stage=$('#assembly');

  $('small').textContent=t.credit||'';
  const caption=document.createElement('div');
  if(film){
    document.querySelector('#guide').classList.add('film');
    caption.id='caption';
    stage.append(caption);
  }
  const renderer=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:film});
  renderer.setPixelRatio(Math.min(1.6,devicePixelRatio));
  renderer.toneMapping=T.ACESFilmicToneMapping;
  stage.prepend(renderer.domElement);
  const scene=new T.Scene(), cam=new T.OrthographicCamera(-1,1,1,-1,1,6000);
  cam.up.set(0,0,1);
  const controls=new OrbitControls(cam,renderer.domElement);
  scene.environment=new T.PMREMGenerator(renderer).fromScene(new RoomEnvironment(),.04).texture;
  scene.environmentIntensity=.39;
  const light=new T.DirectionalLight(0xffffff,1.25);
  light.position.set(-3,-4,2);
  scene.add(light,new T.HemisphereLight(0xffffff,0x909aaa,.56));
  const len=new DataView(buffer).getUint32(12,true);
  const gltf=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,20,len)));
  const array=attributeReader(new Uint8Array(buffer),gltf,len+28);
  const finishOf=finish.finishes(settings.finishes||[],gltf);
  const edges=new Map(), edgeInk=new T.LineBasicMaterial({color:0x314457,transparent:true,opacity:.66});
  const edgeNew=new T.LineBasicMaterial({color:0x006f86,toneMapped:false});
  const geometry=new Map(),materials=new Map(),objects=new Map();
  const grey=new T.MeshStandardMaterial({color:0xc6cfd6,roughness:.8,side:T.DoubleSide});
  const lightened=new Map();
  const white=new T.Color(0xffffff),teal=new T.Color(0x58c4df);
  const variant=base=>Object.assign(base.clone(),{
    onBeforeCompile:base.onBeforeCompile,customProgramCacheKey:base.customProgramCacheKey});
  let solid=false;
  const family=new Map();
  for(const [n,p] of Object.entries(t.parts)){
    if(p.parent===undefined)continue;
    if(!family.has(p.parent))family.set(p.parent,[]);
    family.get(p.parent).push(+n);
  }
  const expand=n=>[n,...family.get(n)||[]];
  function object(n){
    if(objects.has(n))return objects.get(n);
    const p=t.parts[n], group=new T.Group(), home=new T.Matrix4().fromArray(p.matrix);
    for(const pr of gltf.meshes[p.mesh].primitives){
      if(!geometry.has(pr)){
        const g=new T.BufferGeometry();
        g.setAttribute('position',new T.BufferAttribute(array(pr.attributes.POSITION),3));
        g.setAttribute('normal',new T.BufferAttribute(array(pr.attributes.NORMAL),3));
        g.setIndex(new T.BufferAttribute(array(pr.indices),1));
        geometry.set(pr,g);
      }
      const g=geometry.get(pr);
      if(p.kind==='screw' && p.pitch && p.axis && p.diameter){
        const profile=g.userData.profile??=screwProfile(T,p,g.attributes.position.array);
        if(!g.attributes.grain)g.setAttribute('grain',new T.BufferAttribute(profile.grain,3));
        group.userData.profile=profile;
      }
      const m=pr.material||0, f=finishOf(gltf.nodes[n].name,m);
      const key=m+'-'+f+(group.userData.profile?'-'+g.id:'');
      if(!materials.has(key)){
        const a=gltf.materials[m].pbrMetallicRoughness, c=a.baseColorFactor;
        const mat=new T.MeshStandardMaterial({color:new T.Color(...c.slice(0,3)),side:T.DoubleSide,
          roughness:a.roughnessFactor??.6,metalness:a.metallicFactor??.2,transparent:c[3]<1,opacity:c[3]});
        if(f>=0)finish.finishLook(mat,settings.finishes[f]);
        if(group.userData.profile)screwLook(mat,group.userData.profile);
        materials.set(key,mat);
      }
      const mesh=new T.Mesh(geometry.get(pr),materials.get(key));
      mesh.userData.base=mesh.material;
      mesh.applyMatrix4(home);
      mesh.position.sub(new T.Vector3(...p.center));
      // The group moves. The primitive stays fixed in its local frame.
      mesh.updateMatrix();
      mesh.matrixAutoUpdate=false;
      group.add(mesh);
    }
    whole.add(group);
    objects.set(n,group);
    return group;
  }
  const strokes=[1.3,2.8,3.5,1].map((width,i)=>new T.ShaderMaterial({
    side:T.BackSide,uniforms:{width:{value:width},viewport:{value:new T.Vector2()}},
    vertexShader:`uniform float width;uniform vec2 viewport;
      void main(){vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);
      vec2 n=(normalMatrix*normal).xy;
      p.xy+=2.*width*n/max(.1,length(n))/viewport*p.w;gl_Position=p;}`,
    fragmentShader:'void main(){gl_FragColor=vec4('+(i===3?'.31,.39,.46':'.016,.408,.475')+',1.);}'
  }));
  const at=player(t), reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const jump=$('#jump'), scrub=$('#scrub'), key='guide-'+name;
  const mini=new T.WebGLRenderer({alpha:true,antialias:true});
  mini.setSize(96,96);
  const studio=new T.Scene(),lens=new T.OrthographicCamera(-1,1,1,-1,.1,5000);
  studio.environment=new T.PMREMGenerator(mini).fromScene(new RoomEnvironment(),.04).texture;
  studio.add(light.clone(),new T.HemisphereLight(0xffffff,0x999999,1));
  lens.up.set(0,0,1);
  let thumbnails=[],lastThumb=0;
  const byId=new Map(Object.values(t.parts).map(p=>[p.id,p.name]));
  // The maker's photos. Each file is asked for only when its step opens.
  let shown=[],large=0;
  function photos(list){
    shown=list;
    const box=$('#photos');
    box.replaceChildren();
    box.hidden=!list.length;
    if(!list.length)return;
    list.forEach((photo,i)=>{
      const button=document.createElement('button'),img=document.createElement('img');
      img.alt=photo.alt;
      img.src=base+photo.file;
      button.setAttribute('aria-label','Larger photo: '+photo.alt);
      button.append(img);
      if(!i && list.length>1){
        const more=document.createElement('b');
        more.textContent='1 of '+list.length;
        button.append(more);
      }
      button.onclick=()=>{enlarge(i);$('#large').showModal()};
      box.append(button);
    });
    const credit=document.createElement('small');
    credit.textContent=t.photo_credit;
    box.append(credit);
  }
  function enlarge(i){
    large=(i+shown.length)%shown.length;
    const photo=shown[large],img=$('#large img');
    img.src=base+photo.file;
    img.alt=photo.alt;
    $('#shows').textContent=photo.alt;
    $('#credit').textContent=t.photo_credit;
    $('#before').hidden=$('#after').hidden=shown.length<2;
  }
  $('#before').onclick=()=>enlarge(large-1);
  $('#after').onclick=()=>enlarge(large+1);
  $('#help').onclick=()=>$('#answers').showModal();
  $('#enough').onclick=()=>$('#answers').close();
  $('#answers').onclick=e=>{if(e.target===$('#answers'))$('#answers').close()};
  $('#shut').onclick=()=>$('#large').close();
  $('#large').onclick=e=>{if(e.target===$('#large'))$('#large').close()};
  // The loosest setting in which everything stands above the buttons without scrolling.
  const words=$('aside');
  function fit(){
    delete words.dataset.fit;
    for(let k=1;k<5&&words.scrollHeight>words.clientHeight+1;k++)words.dataset.fit=k;
  }
  function show(i,frame){
    const page=t.steps[i],chapter=t.chapters.find(c=>c.id===page.chapter);
    $('#review').textContent=page.review?'Draft · Check this step':'';
    $('#hold').textContent=page.held?'hold it · '+[...new Set(page.held.map(id=>byId.get(id)))].join(', '):'';
    $('#status').textContent=chapter.title+' · '+(i+1)+' / '+t.steps.length;
    $('h2').textContent=page.title;
    $('#instruction').textContent=page.text;
    photos(page.photo||[]);
    $('#warning').textContent=page.warn.join(' ');
    $('#verify').textContent=page.check?'✓ '+page.check:'';
    // One line names the first trouble or difference. A tap opens them all with their answers.
    const help=page.help||[];
    $('#help').hidden=!help.length;
    $('#help').textContent=help.length?'? '+help[0].see+(help.length>1?'  +'+(help.length-1):''):'';
    $('#answers div').replaceChildren(...help.flatMap(h=>{
      const see=document.createElement('h3'),answer=document.createElement('p');
      see.textContent=h.see;answer.textContent=h.do;
      return [see,answer];
    }));
    $('#missing').textContent=page.not_shown||'';
    $('#source').textContent=page.source.map(s=>{const x=t.sources.find(x=>x.id===s.doc);return x.own?x.by:x.by+' · '+s.doc.slice(1)+' / '+s.steps.join(', ');}).join(' · ');
    const movements=t.frames.filter(x=>x.page===i);
    const supplies=movements.flatMap(x=>x.use||[]);
    const tools=new Set([...(page.tools||[]),...movements.map(m=>m.tool).filter(Boolean)]);
    $('#tools').textContent=[...[...tools].map(k=>t.tools[k].name),...supplies.map(k=>'◈ '+t.supplies[k].name)].join(' · ');
    $('#back').disabled=i===0;
    $('#next').disabled=i===t.steps.length-1;
    jump.value='';
    const kinds=new Map();
    // A complete bench module has already had its own parts list. Show
    // its assembled thumbnail here, without listing every internal screw.
    let boxes=page.kits||page.box.map(n=>({name:t.parts[n].name,nodes:[n]}));
    if(new Set(boxes.map(k=>k.name)).size>6){
      const moving=new Set(frame.tracks.flatMap(tr=>tr.parts));
      boxes=boxes.filter(kit=>kit.nodes.some(n=>moving.has(n)));
    }
    const kits=new Map();
    for(const kit of boxes)if(kit.nodes.length>1)kits.set(kit.nodes[0],kit);
    for(const n of new Set(boxes.map(k=>k.nodes[0]))){
      const p=t.parts[n];
      const label=kits.get(n)?.name||(p.size_needed?p.name.replace(p.size_shown,p.size_needed):p.name);
      if(!kinds.has(label))kinds.set(label,[]);
      kinds.get(label).push(n);
    }
    const box=$('#parts');
    box.replaceChildren();
    thumbnails=[];
    for(const [label,ns] of kinds){
      const button=document.createElement('button'), canvas=document.createElement('canvas');
      canvas.width=canvas.height=96;
      const text=document.createElement('span');
      const size=label.match(/^M[0-9]+\s*[x×]\s*[0-9]+/);
      text.append(ns.length+' × ');
      if(size){
        const strong=document.createElement('strong');
        strong.textContent=size[0];
        text.append(strong,label.slice(size[0].length));
      }else text.append(label);
      const part=t.parts[ns[0]];
      if(!kits.has(ns[0]) && part.size_shown && part.size_shown!==part.size_needed){
        const note=document.createElement('small');
        const shorter=parseFloat(part.size_shown.split('×')[1])<parseFloat(part.size_needed.split('×')[1]);
        note.textContent=(shorter?'drawn shorter':'drawn longer')+' · '+part.size_shown;
        text.append(note);
      }
      if(t.part_numbers?.[label]){
        const number=document.createElement('small');
        number.textContent=t.part_numbers[label];
        text.append(number);
      }
      button.append(canvas,text);
      const members=n=>(kits.get(n)?.nodes||[n]).flatMap(expand);
      button.onclick=()=>spotlight(place.show?.includes(label)?undefined:label);
      box.append(button);
      const group=new T.Group();
      const ids=members(ns[0]);
      const wire=ids.some(n=>t.parts[n].kind==='wire');
      for(const n of ids)for(const child of object(String(n)).children){
        if(child.isMesh&&!child.userData.stroke){
          const copy=new T.Mesh(child.geometry,child.userData.base);
          copy.position.copy(child.position).add(new T.Vector3(...t.parts[n].center));copy.quaternion.copy(child.quaternion);copy.scale.copy(child.scale);
          group.add(copy);
        }
      }
      const bounds=new T.Box3().setFromObject(group);
      group.position.copy(bounds.getCenter(new T.Vector3())).negate();
      // Centre inside a separate pivot so exaggeration affects copies only.
      // Keep the long axis across the picture even while spinning.
      const extent=bounds.getSize(new T.Vector3());
      const [long,wide,thin]=['x','y','z'].sort((a,b)=>extent[b]-extent[a]);
      const slender=extent[long]>8*extent[wide];
      const pivot=new T.Group();
      pivot.add(group);
      if(slender){
        const scale=Math.min(8,.23*extent[long]/extent[wide]);
        pivot.scale[wide]=pivot.scale[thin]=scale;
        extent.multiply(pivot.scale);
      }
      thumbnails.push({group:pivot,canvas,wire,size:extent.length(),long:slender&&long,wide,thin});
    }
  }
  function thumbs(time){
    for(const {group,canvas,wire,size,long,wide,thin} of thumbnails){
      studio.add(group);
      lens.zoom=1.85/size;
      lens.updateProjectionMatrix();
      const a=reduced.matches ? .6 : time*.00065;
      lens.up.set(0,0,1);
      if(long){
        lens.up.set(0,0,0)[long]=1;
        lens.position[long]=180;
        lens.position[wide]=900*Math.sin(a);
        lens.position[thin]=900*Math.cos(a);
        lens.up[wide]=.65*Math.cos(a);
        lens.up[thin]=-.65*Math.sin(a);
      }else lens.position.set(900*Math.sin(a),-900*Math.cos(a),480);
      lens.lookAt(0,0,0);
      mini.render(studio,lens);
      const ctx=canvas.getContext('2d');
      ctx.clearRect(0,0,96,96);
      // Curved leads can span all three axes yet be subpixel thin.
      if(wire)for(const [x,y] of [[-1,0],[1,0],[0,-1],[0,1]])
        ctx.drawImage(mini.domElement,x,y,96,96);
      ctx.drawImage(mini.domElement,0,0,96,96);
      studio.remove(group);
    }
  }
  // A single still from the stock geometry gives context even while a
  // module is on the bench. Reuse the thumbnail context on small screens.
  const overview=$('#overview'), marker=$('#overview i');
  const overviewCam=lens.clone();
  const whole=new T.Group();
  for(const [id,p] of Object.entries(t.parts)){
    // Render the settled groups once before adding animation and strokes.
    object(id).position.fromArray(p.center);
  }
  const bounds=new T.Box3().setFromObject(whole), center=bounds.getCenter(new T.Vector3());
  const span=bounds.getSize(new T.Vector3()).length()*1.06;
  overviewCam.position.set(800,-1600,840).add(center);
  overviewCam.lookAt(center);
  overviewCam.zoom=2/span;
  overviewCam.updateProjectionMatrix();
  mini.setSize(310,310);
  studio.add(whole);
  mini.render(studio,overviewCam);
  $('#overview canvas').getContext('2d').drawImage(mini.domElement,0,0);
  for(const part of whole.children)part.visible=false;
  // The studio and main scene share an identity root. Keep the matrices
  // from the overview and update moving groups once for all camera passes.
  scene.updateMatrixWorld();
  scene.matrixWorldAutoUpdate=false;
  scene.add(whole);
  mini.setSize(96,96);
  const detail=magnifier(T,stage,renderer.domElement,mini,studio.environment,scene);
  for(const light of scene.children)if(light.isLight)light.layers.enableAll();
  let time=0,stop=0,last=0,current=-1,link='',dirty=true;
  function draw(now,sample=at(time,reduced.matches)){
    const {state,frame}=sample;
    const camera=film?sample.camera:place.view||sample.camera;
    if(!film && (frame.page!==current || (link!==frame.id && t.steps[current].kits?.length>6))){
      current=frame.page;
      show(current,frame);
      fit();
    }
    if(!film && link!==frame.id){
      const copies=[...new Set(t.frames.filter(x=>x.page===current).map(x=>x.bench))];
      const chapter=t.chapters.find(c=>c.id===t.steps[current].chapter);
      $('#status').textContent=chapter.title+' · '+(current+1)+' / '+t.steps.length+
        (copies.length>1?' · '+(copies.indexOf(frame.bench)+1)+' of '+copies.length:'');
      link=frame.id;
      url.searchParams.set('step',link);
      if(!preview)history.replaceState({guide:name},'',url);
    }
    const w=stage.clientWidth,h=stage.clientHeight;
    {
      if(!film)applying=true;
      const scale=camera.span/(2*Math.max(1,Math.min(w,h)));
      Object.assign(cam,{left:-w*scale,right:w*scale,bottom:-h*scale,top:h*scale,zoom:1});
      cam.updateProjectionMatrix();
      controls.target.fromArray(camera.center);
      cam.position.fromArray(camera.dir).normalize().multiplyScalar(1800).add(controls.target);
      controls.update();
      if(!film)applying=false;
    }
    const spot=new T.Vector3(...camera.center).project(overviewCam);
    marker.style.left=(spot.x+1)*50+'%';
    marker.style.top=(1-spot.y)*50+'%';
    const lastPage=frame.page===t.steps.length-1;
    overview.hidden=lastPage;
    const boxes=[];
    cam.updateMatrixWorld();
    const right=new T.Vector3().setFromMatrixColumn(cam.matrixWorld,0);
    const up=new T.Vector3().setFromMatrixColumn(cam.matrixWorld,1);
    const old=new Set(frame.earlier);
    const focus=new Set();
    if(!film && place.show){
      for(const term of place.show){
        try{
          for(const n of inventory.select(term,t.steps[frame.page]))for(const k of expand(n))focus.add(k);
        }catch{ /* A part may have been renamed in a newer guide. */ }
      }
    }
    const fade=!solid&&!lastPage;
    const layers=new Set();
    const delta=new T.Vector3();
    for(const n in state){
      const s=state[n];
      const selected=focus.has(+n);
      if(!selected && s.drawn==='hidden'){
        if(objects.has(n))objects.get(n).visible=false;
        continue;
      }
      const p=t.parts[n],o=object(n);
      o.visible=true;
      const moved=!!(s.place||s.angle);
      if(moved||o.userData.moved){
        o.position.fromArray(p.center);
        if(s.place)o.position.add(new T.Vector3(...s.place));
        o.quaternion.identity();
        if(s.angle){
          o.quaternion.setFromAxisAngle(new T.Vector3(...s.axis||p.axis),s.angle);
          if(s.pivot){
            const r=new T.Vector3(...p.center).sub(new T.Vector3(...s.pivot));
            o.position.add(r.clone().applyQuaternion(o.quaternion)).sub(r);
          }
        }
        o.updateMatrixWorld(true);
        o.userData.moved=moved;
      }
      const strip=s.portion===undefined?null:frame.tracks.find(tr=>tr.parts.includes(+n)).strip;
      const stroke=focus.size?(selected?2:-1):lastPage?-1:s.now?1:old.has(+n)?0:-1;
      const context=fade&&stroke<0;
      const near=context&&sample.near.has(+n);
      const layer=!fade?0:!context?4:near?3:2;
      layers.add(layer);
      if(!film&&!lastPage&&stroke>=0){
        const d=delta.subVectors(o.position,controls.target);
        const half=v=>{
          const a=v.clone().applyQuaternion(o.quaternion.clone().invert());
          return (Math.abs(a.x)*p.size[0]+Math.abs(a.y)*p.size[1]+Math.abs(a.z)*p.size[2])/2;
        };
        const cx=d.dot(right),cy=d.dot(up),rx=half(right),ry=half(up);
        boxes.push({cx,cy,rx,ry,x:Math.abs(cx)+rx,y:Math.abs(cy)+ry});
      }
      for(const mesh of o.children){
        if(strip){
          if(!mesh.userData.strip){
            const original=mesh.geometry,indices=original.index.array;
            const ordered=strip.flatMap(i=>[indices[3*i],indices[3*i+1],indices[3*i+2]]);
            const geometry=original.clone();
            geometry.setIndex(ordered);
            mesh.userData.strip={original,geometry};
          }
          mesh.geometry=mesh.userData.strip.geometry;
          mesh.geometry.setDrawRange(0,3*Math.floor(strip.length*s.portion));
        }else if(mesh.userData.strip)mesh.geometry=mesh.userData.strip.original;
        const base=mesh.userData.base;
        mesh.material=base;
        if(context){
          if(near){
            if(!lightened.has(base)){
              const pale=variant(base);
              pale.color.lerp(white,.09);
              lightened.set(base,pale);
            }
            mesh.material=lightened.get(base);
          }else mesh.material=grey;
        }else if(s.tint&&fade){
          const tint=mesh.userData.tint??=variant(base);
          tint.color.copy(base.color).lerp(teal,.32*s.tint);
          mesh.material=tint;
        }
        // A back-face shell gives the silhouette without triangulation.
        // Transparent faces need crease lines instead of a filled shell.
        const clear=mesh.material.transparent;
        // The overview uses bare geometry. Defer creases until a visible
        // step uses the full primitive, never the temporary strip.
        if(!strip&&(p.kind==='plate'||clear&&stroke>=0)&&!mesh.userData.crease){
          if(!edges.has(mesh.geometry))edges.set(mesh.geometry,new T.EdgesGeometry(mesh.geometry,30));
          const line=new T.LineSegments(edges.get(mesh.geometry),edgeInk);
          line.matrixAutoUpdate=false;
          mesh.userData.crease=line;
          mesh.add(line);
          line.updateMatrixWorld(true);
        }
        const pen=stroke>=0?stroke:context?3:-1;
        if(pen>=0&&!clear&&!mesh.userData.outline){
          const line=new T.Mesh(mesh.geometry,strokes[pen]);
          line.matrixAutoUpdate=false;
          line.userData.stroke=true;
          mesh.userData.outline=line;
          mesh.add(line);
          line.updateMatrixWorld(true);
        }
        // Layer zero is the complete assembly for the screw close-up.
        mesh.layers.set(0);
        mesh.layers.enable(layer);
        for(const line of mesh.children){
          line.layers.mask=mesh.layers.mask;
          if(line.isLineSegments){
            line.visible=!strip&&(p.kind==='plate'||clear&&stroke>=0);
            line.material=stroke>=0?edgeNew:edgeInk;
          }else{
            line.visible=pen>=0&&!clear;
            line.geometry=mesh.geometry;
            if(line.visible)line.material=strokes[pen];
          }
        }
      }
    }
    if(!film&&!lastPage&&w&&h){
      const fit=layout(w,h,overview.offsetWidth,camera.span,boxes,!!place.view);
      overview.style.right=fit.side===1?'12px':'auto';
      overview.style.left=fit.side===1?'auto':'12px';
      const k=fit.scale/2;
      Object.assign(cam,{left:(fit.x-w)*k,right:(fit.x+w)*k,bottom:(fit.y-h)*k,top:(fit.y+h)*k});
      cam.updateProjectionMatrix();
    }
    // A distant cover must not hide a seat or an arriving screw. Preserve
    // depth within each group. Solid mode puts everything on layer zero.
    if(!layers.size)layers.add(0);
    for(const layer of [0,2,3,4]){
      if(!layers.has(layer))continue;
      cam.layers.set(layer);
      if(!renderer.autoClear)renderer.clearDepth();
      renderer.render(scene,cam);
      renderer.autoClear=false;
    }
    cam.layers.set(0);
    renderer.autoClear=true;
    // Films show the machine only. The close-up circle belongs to the page.
    detail(film||reduced.matches?undefined:sample.detail,objects,t.parts,frame,cam,w,h);
    scrub.value=time;
    $('#play').textContent=stop?'Pause':'Play all';
  }
  function resize(){
    fit();
    const w=stage.clientWidth,h=stage.clientHeight;
    renderer.setSize(w,h,false);
    for(const m of strokes)m.uniforms.viewport.value.set(w,h);
    dirty=true;
  }
  if(film){
    const gl=renderer.getContext();
    let pixels;
    function paint(sample){
      draw(0,sample);
      // Only the model writes alpha. The CSS background and caption cannot
      // mask a blank view, clipped work or an empty routing strip.
      const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;
      if(pixels?.length!==4*w*h)pixels=new Uint8Array(4*w*h);
      gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
      if(gl.isContextLost())throw Error('Lost graphics context');
      let count=0;
      for(let i=3;i<pixels.length;i+=4)if(pixels[i] && ++count>=16)return true;
      return false;
    }
    window.buildFilm={input:t.input,at(seconds){
      time=seconds;
      const sample=at(seconds),{frame}=sample,page=t.steps[frame.page];
      caption.textContent=(frame.page+1)+' · '+page.title+(page.held?' · hold it':'');
      filmFrame(at,seconds,paint,sample);
      return frame.id;
    }};
    resize();
    window.buildFilm.at(0);
    new ResizeObserver(()=>{resize();window.buildFilm.at(time)}).observe(stage);
    return;
  }
  const book=places(t),inventory=catalog(t);
  const shared=new URLSearchParams(url.hash.slice(1)).get('p');
  const target=history.state?.guide===name?null:url.searchParams.get('step');
  const entry=book.initial(()=>localStorage,key,shared,target);
  if(fallback){entry.place=book.position(t.frames[0],0);entry.notice='Unknown build. Showing the first guide.';entry.preview=true;entry.local=entry.place}
  let place=entry.place,preview=entry.preview,finishMove=null,interrupted=false;
  if(shared&&!preview){
    url.hash='';
    history.replaceState({guide:name},'',url);
  }
  let driving=false,disabled=false;
  const notice=$('#notice');
  notice.textContent=entry.notice;
  const frameNow=()=>book.get(place.at);
  const pageNow=()=>t.steps[frameNow().page];
  function save(){
    $('#done').textContent=place.done===pageNow().id?'✓ Done':"I've done this";
    $('#done').title='Built through '+(place.done||'no steps');
    $('#progress').textContent='Built through '+(place.done||'no steps');
    $('#conflict').textContent=place.linkDone?'Here: '+place.done+', in the link: '+place.linkDone+'.':'';
    $('#accept').hidden=!preview&&!place.linkDone;
    $('#accept').textContent=place.linkDone?'Use '+place.linkDone:'Use this as my place';
    $('#return').hidden=!preview;
    if(preview)return;
    try{localStorage.setItem(key,JSON.stringify(place))}catch{}
  }
  function interrupt(reader=false){
    if(reader && driving)interrupted=true;
    stop=0;
    if(finishMove){
      finishMove();
      finishMove=null;
    }
    dirty=true;
  }
  function setView(view){
    if(view)place.view=view;
    else delete place.view;
    dirty=true;
    save();
  }
  function restore(next){
    interrupt();
    place=next;
    time=book.seconds(place);
    $('#note').value=place.note||'';
    save();
  }
  function seek(seconds){
    time=Math.min(t.length,Math.max(0,seconds));
    place=book.atTime(time,place);
    save();
    dirty=true;
  }
  function play(start,end){
    interrupt();
    const direction=place.view?.dir;
    delete place.view;
    delete place.show;
    seek(start);
    if(!end)return;
    stop=end;
    last=performance.now();
    return new Promise(resolve=>{
      finishMove=()=>{
        // Keep the authored close-up at rest. Only refit a reader-chosen angle.
        if(time>=end-.000001&&direction)fitStanding(direction);
        resolve();
      };
    });
  }
  const go=navigation(book,()=>place,play,restore,message=>{notice.textContent=message});
  function done(step){
    if(!t.steps.some(s=>s.id===step))throw Error('Unknown step');
    delete place.linkDone;
    place.done=step;
    if(preview)return accept(place);
    save();
  }
  function visibleObjects(sample){
    // Synchronise with a seek or selection even before the next animation tick.
    draw(performance.now(),sample);
    const list=[];
    for(const [id,o] of objects)if(o.visible){
      list.push({id:+id,box:new T.Box3().setFromObject(o),meshes:o.children});
    }
    return list;
  }
  function fitStanding(dir,span){
    const sample=at(time,reduced.matches);
    const boxes=visibleObjects(sample).filter(o=>sample.state[o.id].drawn!=='hidden').map(o=>o.box);
    if(!boxes.length)return setView();
    const fit=frameBoxes(boxes,dir,stage.clientWidth,stage.clientHeight,false,true);
    if(span!==undefined)fit.span=Math.min(1e6,Math.max(.1,span));
    setView(fit);
  }
  function view(from){
    const camera=place.view||at(time,reduced.matches).camera;
    if(from==='step'){
      delete place.show;
      fitStanding(at(time,reduced.matches).camera.dir);
    }else if(sides.has(from))fitStanding(sides.get(from));
    else if(['closer','wider'].includes(from)){
      fitStanding(camera.dir,camera.span*(from==='closer' ? .6 : 1/.6));
    }else throw Error('Unknown view');
  }
  overview.onclick=()=>setView({dir:[800,-1600,840],center:center.toArray(),span});
  let applying=false;
  controls.addEventListener('start',()=>interrupt(true));
  controls.addEventListener('change',()=>{
    if(applying)return;
    setView({dir:cam.position.clone().sub(controls.target).normalize().toArray(),
      center:controls.target.toArray(),span:Math.min(cam.right-cam.left,cam.top-cam.bottom)/cam.zoom});
  });
  function tick(now){
    if(stop){
      const elapsed=Math.max(0,now-last)*.001, speed=Number($('#speed').value);
      let next=time+elapsed*speed;
      if(!reduced.matches){
        // Even at 5x or after a dropped frame, never skip a socket facet.
        for(const f of t.frames){
          if(f.start>=next)break;
          if(f.end<=time)continue;
          for(const tr of f.tracks)if(tr.spin && tr.end>time && tr.start<next){
            next=Math.min(next,Math.max(time,tr.start)+Math.min(1/30,elapsed*Math.min(1,speed)));
          }
        }
      }
      if(next>=stop){
        seek(stop-.000001);
        interrupt();
      }else seek(next);
    }
    last=now;
    if(dirty){
      draw(now);
      dirty=false;
    }
    if(now-lastThumb>100){thumbs(now);lastThumb=now}
    requestAnimationFrame(tick);
  }
  new ResizeObserver(resize).observe(stage);
  // A reader action always takes priority over remote playback.
  const readerAction=()=>{if(driving)interrupt(true)};
  document.querySelector('#guide').addEventListener('pointerdown',readerAction,true);
  document.querySelector('#guide').addEventListener('click',readerAction,true);
  document.querySelector('#guide').addEventListener('keydown',readerAction,true);
  $('#next').onclick=()=>go('next');
  $('#back').onclick=()=>go('back');
  $('#solid').onclick=()=>{
    solid=!solid;
    $('#solid').setAttribute('aria-pressed',String(solid));
    dirty=true;
  };
  $('#again').onclick=()=>go('again');
  $('#move').onclick=()=>go('next-move');
  $('#view').onclick=()=>view('step');
  $('#done').onclick=()=>done(pageNow().id);
  $('#play').onclick=()=>stop?interrupt():play(time>=t.length-.000001?0:time,t.length);
  jump.add(new Option('All steps',''));
  t.steps.forEach((s,i)=>{
    jump.add(new Option((i+1)+' · '+s.title,s.id));
    if(s.chapter!==t.steps[i-1]?.chapter)$('#marks').append(new Option(s.chapter,s.start));
  });
  jump.onchange=()=>{if(jump.value)go(jump.value)};
  scrub.max=t.length;
  scrub.oninput=()=>{interrupt(true);delete place.show;seek(+scrub.value)};
  addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey||e.target.closest('select,input,textarea,dialog,[contenteditable]')||
       !$('#transfer').hidden)return;
    const action=e.key==='ArrowLeft'?'back':e.key==='ArrowRight'?'next':e.key===' '?'again':null;
    if(action){
      e.preventDefault();
      if(!e.repeat){interrupt(true);go(action)}
    }
  });
  let x,y;
  $('aside').addEventListener('touchstart',e=>{x=e.touches[0].clientX;y=e.touches[0].clientY});
  $('aside').addEventListener('touchend',e=>{
    const d=e.changedTouches[0].clientX-x;
    if(!e.target.matches('select,input')&&Math.abs(d)>65&&Math.abs(e.changedTouches[0].clientY-y)<45)
      go(d<0?'next':'back');
  });
  function spotlight(part){
    interrupt();
    if(!part){
      delete place.show;
      fitStanding(place.view?.dir||at(time,reduced.matches).camera.dir);
      notice.textContent='';
      return {cleared:true};
    }
    const nodes=inventory.select(part,pageNow());
    const sample=at(time,reduced.matches),original=place.view?.dir||sample.camera.dir;
    const focus=new Set(nodes.flatMap(expand));
    place.show=[part];
    const list=visibleObjects(sample);
    const targets=list.filter(o=>focus.has(o.id));
    const blockers=list.filter(o=>!focus.has(o.id)&&sample.state[o.id].drawn==='yes')
      .map(o=>({...o,meshes:o.meshes.filter(m=>!m.userData.base.transparent)}));
    const free=sightLines(targets,blockers);
    const dir=nearestFree(original,free);
    const message=dir!==original?'Part hidden. Turned to the nearest clear view, '+directionWords(dir)+'.':
      !free(dir)?'No clear side found. Foreground parts made transparent.':'';
    notice.textContent=message;
    setView(frameBoxes(targets.map(o=>o.box),dir,stage.clientWidth,stage.clientHeight,true));
    return {...inventory.describe(nodes,pageNow(),part),...(message?{notice:message}:{})};
  }
  const {api,call}=guideAPI({
    start(name){
      if(disabled)throw Error('Guidance stopped by reader');
      $('#guided').hidden=false;
      if(name==='go'&&!driving)interrupted=false;
    },
    where:()=>inventory.where(place,frameNow(),interrupted,place.view||at(time,reduced.matches).camera),
    async go(to){
      if(driving)throw Error('A movement is in progress');
      driving=true;
      try{return await go(to)}finally{driving=false}
    },
    done,show:spotlight,find:inventory.find,
    view(from){interrupt();view(from)},
    picture(){
      draw(performance.now());
      return picturePNG(renderer.domElement,document.createElement('canvas'));
    }
  });
  const disconnect=session?connect(session,call):null;
  $('#stopAI').onclick=()=>{
    disconnect?.();
    interrupt(true);
    disabled=true;
    $('#guided').hidden=true;
    notice.textContent='Guidance stopped. Reload to allow it again.';
  };
  window.buildGuide=api;
  registerWebMCP(navigator.modelContext,call);
  function share(){
    const link=new URL(location.pathname,location.origin);
    link.searchParams.set('build',name);
    link.hash='p='+encodePlace(place,$('#include').checked);
    $('#carry').value=link.href;
    const canvas=$('#qr');
    try{
      const rows=qr(link.href);
      canvas.width=canvas.height=(rows.length+8)*4;
      const ctx=canvas.getContext('2d');
      ctx.fillStyle='white';
      ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.fillStyle='black';
      rows.forEach((row,y)=>row.forEach((bit,x)=>{if(bit)ctx.fillRect((x+4)*4,(y+4)*4,4,4)}));
      canvas.hidden=false;
    }catch(e){canvas.hidden=true;notice.textContent=e.message}
  }
  $('#take').onclick=()=>{
    interrupt(true);
    $('#include').checked=false;
    $('#transfer').hidden=false;
    share();
    $('#carry').select();
  };
  $('#include').onchange=share;
  $('#note').oninput=()=>{place.note=$('#note').value;save();share()};
  $('#close').onclick=()=>{$('#transfer').hidden=true};
  function accept(next){
    preview=false;
    url.hash='';
    url.searchParams.set('step',next.at);
    history.replaceState({guide:name},'',url);
    notice.textContent='';
    restore(next);
  }
  $('#accept').onclick=()=>place.linkDone?done(place.linkDone):accept(place);
  $('#return').onclick=()=>accept(entry.local);
  async function awake(){
    if(document.visibilityState==='visible'){
      try{await navigator.wakeLock?.request('screen')}catch{}
    }
  }
  document.addEventListener('visibilitychange',awake);
  awake();
  restore(place);
  if(!shared&&!preview&&target&&!entry.notice)go(target);
  requestAnimationFrame(tick);
}
