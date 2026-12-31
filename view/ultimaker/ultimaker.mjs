import {loop} from './loops.mjs';
import {followClips} from './clips.mjs';
import {accessories,follower} from './load.mjs';
import {reflections} from './reflections.mjs';
import {braidLook} from './braid.mjs';

export function family(T,mm){
  const plus=mm.ultimaker.plus, rise=mm.ultimaker.rise;
  return {
    separate:p=>p.name.startsWith('GT2 ')||mm.clips.some(r=>r.node===p.n) ||
      (plus && /^(221[123]-|Bed logo |Plus 190 |Extended\+ 190 |1154-)/.test(p.name)),
    materials(G,mats){
      for(const [i,source] of G.materials.entries()){
        const m=mats[i];
        if(source.emissiveFactor)m.emissive.fromArray(source.emissiveFactor);
        if(source.name!=='Frosted side')continue;
        m.side=T.FrontSide;
        m.depthWrite=false;
        m.emissive.setRGB(.32,.34,.38);
        m.onBeforeCompile=shader=>{
          shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
            float rim = 1.0 - abs(dot(normal, normalize(vViewPosition)));
            diffuseColor.a += .24 * rim * rim;
            #include <opaque_fragment>
          `);
        };
      }
    },
    routes(cables){
      const tube=cables.find(c=>c.name==='1266-C Bowden');
      return tube?[...cables,{...tube,name:'Loaded PLA',radius:1.425,colour:'#008c94'}]:cables;
    },
    finish(c,mesh,n,K){
      if(c.name.endsWith('Bowden'))Object.assign(mesh.material,{transparent:true,opacity:.58,depthWrite:false});
      if(c.name.endsWith(' braid'))braidLook(T,mesh,n,K,650);
    },
    setup(scene,items,groups){
      if(plus)reflections(T,groups,rise);
      const loops=[...groups.values()].filter(g=>g.name.startsWith('GT2 ')).map(g=>loop(T,g));
      const lift=plus && accessories(T,scene,items,rise);
      return (j,cables)=>{
        for(const move of loops)move(j);
        if(lift)lift(j.z);
        followClips(T,groups,cables,mm.clips);
      };
    },
    follower
  };
}
