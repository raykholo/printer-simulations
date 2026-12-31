// Two small things a model can ask for in machine.json. Without these fields nothing happens.
//   "rotors": [{"part","by","axis","at","radius","rate"}]   parts that turn by a fan or a motor ("fan-part", "e").
//        With "radius" the part is one mesh of frame and rotor: what lies inside that circle round the axis becomes a part of its own that turns, the rest stays.
//   "modelOnly": "names"   parts that only dress the model, such as a sample print on the bed: gone while a recording plays. A show group with "modelOnly": true goes with them.
export function prepare(mm,motion,playing){
  if(playing && mm.modelOnly){
    const r=new RegExp(mm.modelOnly); motion.parts=motion.parts.filter(p=>!r.test(p.name));
    for(const k in mm.show||{}) if(mm.show[k].modelOnly) delete mm.show[k];
  }
  for(const {part,by,axis,at,radius,rate=1} of mm.rotors||[]){
    const p=motion.parts.find(p=>p.name===part); if(!p) continue; const spin={by,axis,at,rate};
    if(!radius){p.spin=spin; continue}
    const inside=(P,I,want)=>{const out=[]; for(let k=0;k<I.length;k+=3) if((Math.min(far(P,I[k]),far(P,I[k+1]),far(P,I[k+2]))<radius)===want) out.push(I[k],I[k+1],I[k+2]); return out};
    const far=(P,i)=>{const d=[P[i*3]-at[0],P[i*3+1]-at[1],P[i*3+2]-at[2]], h=d[0]*axis[0]+d[1]*axis[1]+d[2]*axis[2]; return Math.hypot(d[0]-h*axis[0],d[1]-h*axis[1],d[2]-h*axis[2])};
    p.only=(P,I)=>inside(P,I,false); motion.parts.push({...p,spin,only:(P,I)=>inside(P,I,true)});
  }
}
