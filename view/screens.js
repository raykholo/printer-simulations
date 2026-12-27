// The LCD is a child of the same motion/visibility group as its glass.
import * as THREE from "./lib/three.module.js";

export const count=(L,t)=>{let a=0,b=L.length; while(a<b){const m=a+b>>1; L[m]<=t?a=m+1:b=m} return a};

export function display(spec, part, parent, track) {
  const {w,h,cell,frames} = track, times = frames.map(f => f[0]);
  // The model can replace the assumed palette with colours from a lit photo.
  const {on=track.on??"#f0f6ff", off=track.off??"#183cc8", dot=.92, brightness=1} = spec;
  const S = 8, size = Math.max(1, Math.min(S, Math.round(S*dot)));
  const place = (k,a) => S * (1 + k + (cell ? Math.floor(k/cell[a]) : 0));
  const canvas = document.createElement("canvas");
  const colour = track.format==="rgb565be";
  canvas.width = colour ? w : place(w-1,0) + 2*S;
  canvas.height = colour ? h : place(h-1,1) + 2*S;
  const ctx = canvas.getContext("2d", {alpha:false});
  const pixels = colour && ctx.createImageData(w,h);
  const dim = new THREE.Color(off).convertLinearToSRGB()
    .lerp(new THREE.Color(on).convertLinearToSRGB(), .25).convertSRGBToLinear().getStyle();
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.magFilter = THREE.NearestFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(spec.corners.flat(),3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute([0,1, 1,1, 1,0, 0,0],2));
  geo.setIndex([0,3,2, 0,2,1]);
  geo.applyMatrix4(new THREE.Matrix4().fromArray(part.m));
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
    map, color:new THREE.Color().setScalar(brightness), toneMapped:false,
    polygonOffset:true, polygonOffsetFactor:-1, polygonOffsetUnits:-1
  }));
  parent.add(mesh);
  let last;
  function show(t) {
    const i = count(times,t)-1;
    if (last === i) return;
    last = i;
    const bits = i < 0 ? null : atob(frames[i][1]);
    if (colour) {
      if (bits && bits.length!==w*h*2) throw Error("Invalid RGB565 frame");
      for (let j=0; j<w*h; ++j) {
        const v=bits ? bits.charCodeAt(j*2)*256+bits.charCodeAt(j*2+1) : 0;
        pixels.data[4*j]=(v>>11)*255/31;
        pixels.data[4*j+1]=((v>>5)&63)*255/63;
        pixels.data[4*j+2]=(v&31)*255/31;
        pixels.data[4*j+3]=255;
      }
      ctx.putImageData(pixels,0,0);
      map.needsUpdate=true;
      return;
    }
    ctx.fillStyle = off;
    ctx.fillRect(0,0,canvas.width,canvas.height);
    for (let y=0; y<h; ++y) for (let x=0; x<w; ++x) {
      const lit = bits && (bits.charCodeAt(y*Math.ceil(w/8)+(x>>3)) & (128>>(x&7)));
      if (lit || cell) {
        ctx.fillStyle = lit ? on : dim;
        ctx.fillRect(place(x,0),place(y,1),size,size);
      }
    }
    map.needsUpdate = true;
  }
  return {show, mesh, append(e) { if(times.length>=128) { times.splice(0,64); frames.splice(0,64); last=undefined; } times.push(e.t); frames.push([e.t,e.frame]); }};
}

// A click can be shorter than one animation frame. Play every crossed pulse,
// including one whose two edges were delivered together. A seek never plays history.
export function buzzer(button, events, activeHz=2000) {
  const times = events.map(e => e[0]);
  let audio, voice, enabled=false, last=null;
  function stop() {
    if (voice) { voice.stop(); voice=null; }
    last=null;
  }
  document.addEventListener("visibilitychange",stop);
  button.onclick = () => {
    enabled = !enabled;
    button.setAttribute("aria-pressed",enabled);
    button.title = enabled ? "Mute buzzer" : "Hear buzzer";
    if (enabled) {
      audio ??= new AudioContext();
      audio.resume();
    } else stop();
  };
  function show(t,running,rate) {
    if (!enabled || !running || document.hidden) { stop(); return; }
    const end = count(times,t);
    const start = last===null || t<last ? end : count(times,last);
    last=t;
    const now=audio.currentTime;
    if (voice && start<end) { voice.stop(now+.003); voice=null; }
    for (let i=start; i<end; i++) {
      const [time,,on,hz] = events[i];
      if (!on) continue;
      const osc=audio.createOscillator(), gain=audio.createGain();
      osc.type="square";
      osc.frequency.value=hz || activeHz;
      gain.gain.value=.035;
      osc.connect(gain).connect(audio.destination);
      osc.start(now);
      if (i+1<end) osc.stop(now+Math.max(.003,(times[i+1]-time)/rate));
      else voice=osc;
    }
  }
  return {show,stop,append(e) { if(times.length>=128) { times.splice(0,64); events.splice(0,64); } times.push(e.t); events.push([e.t,"beep",e.on,e.hz]); }};
}

// A turn lasts 0.2 seconds per detent, a press lasts 0.15 seconds (avrsim).
export function knob(spec, group, steps) {
  const times=[], angles=[];
  let angle=0;
  function append(t,n) {
    times.push(t);
    angles.push(angle);
    angle+=n*spec.degrees;
  }
  for (const [t,n] of steps) append(t,n);
  const axis=new THREE.Vector3(...spec.axis).normalize(), pivot=new THREE.Vector3(...spec.at);
  const offset=new THREE.Vector3();
  function show(t) {
    const i=count(times,t)-1, n=i<0?0:steps[i][1], elapsed=t-times[i];
    const turned=n ? Math.sign(n)*Math.min(Math.abs(n),elapsed/.2) : 0;
    const a=(angles[i]||0)+turned*spec.degrees;
    const depth=!n && elapsed<.15 ? spec.travel : 0;
    group.matrix.makeRotationAxis(axis,a*Math.PI/180);
    offset.copy(pivot).applyMatrix4(group.matrix).negate().add(pivot).addScaledVector(axis,-depth);
    group.matrix.setPosition(offset);
    group.matrixWorldNeedsUpdate=true;
  }
  return {show, append(t,n) { if(times.length>=128) for(const a of [times,angles,steps]) a.splice(0,64); steps.push([t,n]); append(t,n); }};
}
