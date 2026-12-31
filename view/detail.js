import {threadFrame,threadCoords,threadLook} from './thread.js';

// Grain lives in stock coordinates. Repeated fasteners share one mesh even
// when installed on different faces, and the helix turns with the socket.
export function screwProfile(T,part,positions){
  const inverse=new T.Matrix4().fromArray(part.matrix).invert();
  const direction=new T.Vector3(...part.axis).transformDirection(inverse).toArray();
  const at=new T.Vector3(...part.center).applyMatrix4(inverse).toArray();
  const frame=threadFrame(null,{direction,at});
  const grain=threadCoords(positions,frame);
  const origin=new T.Vector3(...at).dot(new T.Vector3(...direction));
  let shoulder=Infinity,head=-Infinity,radius=0;
  for(let i=0;i<grain.length;i+=3){
    const r=Math.hypot(grain[i],grain[i+1]),z=grain[i+2];
    if(r>part.diameter*.55)shoulder=Math.min(shoulder,z);
    head=Math.max(head,z);
    radius=Math.max(radius,r);
  }
  // The face the fastener lands on: under a flat or button head, level with
  // the top of a countersunk one, whose cone starts narrow at the shoulder.
  let flat=0;
  for(let i=0;i<grain.length;i+=3)if(Math.abs(grain[i+2]-shoulder)<part.diameter*.03)
    flat=Math.max(flat,Math.hypot(grain[i],grain[i+1]));
  const seat=(Number.isFinite(shoulder)&&flat>.8*radius?shoulder:head)-origin;
  return {frame,grain,head:head-origin,seat,radius,top:head,
    thread:{d:part.diameter,pitch:part.pitch,to:Math.min(shoulder,head)-.001}};
}

export function screwLook(material,profile){
  const finish=material.onBeforeCompile,key=material.customProgramCacheKey();
  threadLook(material,profile.thread,profile.frame);
  const thread=material.onBeforeCompile;
  material.customProgramCacheKey=()=>key+' screw';
  material.onBeforeCompile=(shader,renderer)=>{
    finish(shader,renderer);
    thread(shader);
    // Shade the recessed walls and floor of the CAD drive. The studio
    // environment would otherwise light them as brightly as the rim.
    shader.uniforms.headTop={value:profile.top};
    shader.fragmentShader='uniform float headTop;\n'+shader.fragmentShader.replace(
      '#include <opaque_fragment>',`
        float depthInHead=headTop-vThread.z;
        if(length(vThread.xy)<threadSize.x && depthInHead<threadSize.x*1.6)
          outgoingLight*=mix(1.,.18,smoothstep(.0,.32,depthInHead/threadSize.x));
        #include <opaque_fragment>`);
  };
}

// Try the four corners inside the drawing, above the credit and below
// controls or captions. Prefer clear ground and keep the active holes free.
export function corner(w,h,top,bottom,targets,ink){
  const size=Math.min(210,.33*Math.min(w,h),h-top-bottom-12);
  let best,score=Infinity;
  for(const scale of [1,.8,.6]){
    const r=size*scale/2;
    if(r<24)break;
    for(const y of [h-bottom-r-6,top+r+6])for(const x of [w-r-6,r+6]){
      if(targets.some(p=>Math.hypot(x-p.x,y-p.y)<r+p.r+5))continue;
      const cost=ink(x,y,r)+.45*(1-scale);
      if(cost<score){score=cost;best={x,y,r}}
    }
  }
  return best;
}

export function magnifier(T,stage,main,mini,environment,scene){
  const overlay=document.createElement('canvas'),ctx=overlay.getContext('2d');
  overlay.style.pointerEvents='none';
  overlay.setAttribute('aria-hidden','true');
  stage.append(overlay);
  const mask=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
  const lens=new T.OrthographicCamera();
  let previous,spot;
  return function draw(id,objects,parts,frame,cam,w,h){
    overlay.hidden=true;
    if(id===undefined||!w||!h){
      if(previous)mini.setSize(96,96);
      previous=null;
      return;
    }
    const object=objects.get(String(id)),part=parts[id],profile=object.userData.profile;
    const axis=new T.Vector3(...part.axis);
    const pixels=w/(cam.right-cam.left);
    const diameter=profile?2*profile.radius:Math.max(...part.size);
    if(diameter*pixels>=60)return;
    // Look at the hole, not at the screw: the camera stands still while the
    // screw turns down into its place.
    const home=new T.Vector3(...part.center);
    const head=home.clone().addScaledVector(axis,profile?.head||0);
    const seat=home.clone().addScaledVector(axis,profile?.seat??-Math.min(...part.size)/2);
    function project(point){
      const v=point.clone().project(cam);
      return {x:(1+v.x)*w/2,y:(1-v.y)*h/2};
    }
    const target=project(head);
    const key=[frame.id,w,h,cam.position.toArray(),cam.right,stage.querySelector('#guided').hidden].join();
    if(key!==previous){
      if(!previous)mini.setSize(384,384);
      previous=key;
      const rect=stage.getBoundingClientRect();
      const top=Math.max(...[...stage.querySelectorAll('#guided,#overview,#caption')]
        .map(el=>el.getBoundingClientRect().bottom-rect.top),0);
      const bottom=stage.querySelector('small').offsetHeight+10;
      const targets=frame.tracks.flatMap(tr=>tr.parts.map(n=>{
        const p=parts[n];
        return {...project(new T.Vector3(...p.center)),r:Math.hypot(...p.size)*pixels/2};
      }));
      // Read a small alpha mask only once per camera, never on every spin tick.
      mask.canvas.width=80;mask.canvas.height=Math.max(1,Math.round(80*h/w));
      mask.drawImage(main,0,0,80,mask.canvas.height);
      const rgba=mask.getImageData(0,0,80,mask.canvas.height).data;
      spot=corner(w,h,top,bottom,targets,(x,y,r)=>{
        let total=0,sum=0;
        for(let i=0;i<rgba.length/4;i++){
          if(Math.hypot((i%80+.5)*w/80-x,((i/80|0)+.5)*w/80-y)<=r){
            total++;sum+=rgba[i*4+3];
          }
        }
        return sum/(255*Math.max(1,total));
      });
    }
    if(!spot)return;
    const {x,y,r}=spot;
    const side=new T.Vector3(Math.abs(axis.z)>.9?1:0,0,Math.abs(axis.z)>.9?0:1);
    const dir=axis.clone().addScaledVector(side,1.05).normalize();
    const center=head.clone().addScaledVector(axis,-.48*diameter);
    const half=diameter*.93;
    lens.up.copy(axis);
    lens.position.copy(center).addScaledVector(dir,10*diameter);
    lens.lookAt(center);
    Object.assign(lens,{top:half,bottom:-half,left:-half,right:half,
      near:9.15*diameter,far:13*diameter});
    lens.updateProjectionMatrix();
    // Use the thumbnail context and its own environment. Cut away distant
    // foreground. The first pass hides the shank inside the hole. The second
    // one draws only what still stands above the seat over any near obstacle.
    const saved=scene.environment;
    scene.environment=environment;
    mini.render(scene,lens);
    mini.autoClear=false;
    mini.clearDepth();
    mini.clippingPlanes=[new T.Plane().setFromNormalAndCoplanarPoint(axis,seat)];
    lens.layers.set(1);
    for(const mesh of object.children)mesh.layers.enable(1);
    for(const light of scene.children)if(light.isLight)light.layers.enable(1);
    mini.render(scene,lens);
    for(const mesh of object.children)mesh.layers.disable(1);
    lens.layers.set(0);
    mini.clippingPlanes=[];
    mini.autoClear=true;
    scene.environment=saved;
    if(overlay.width!==main.width||overlay.height!==main.height){
      overlay.width=main.width;overlay.height=main.height;
    }
    ctx.setTransform(overlay.width/w,0,0,overlay.height/h,0,0);
    ctx.clearRect(0,0,w,h);
    ctx.beginPath();ctx.moveTo(target.x,target.y);ctx.lineTo(x,y);
    ctx.lineWidth=3;ctx.strokeStyle='#ffffffcc';ctx.stroke();
    ctx.lineWidth=1.25;ctx.strokeStyle='#095e72';ctx.stroke();
    ctx.beginPath();ctx.arc(x,y,r,0,2*Math.PI);
    ctx.fillStyle='#edf3f8';ctx.fill();
    ctx.save();ctx.clip();ctx.drawImage(mini.domElement,x-r,y-r,2*r,2*r);ctx.restore();
    ctx.lineWidth=2;ctx.stroke();
    overlay.hidden=false;
  };
}
