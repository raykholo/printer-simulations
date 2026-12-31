// machine.narrow: an axis that has less room when another stands high, such as an extruder between sloping frame rails.
// {"axis":"x","by":"z","above":[[115,71.6],[140,35.8]],"say":{"by":"...","axis":"..."}}: above 115 mm X keeps within 71.6 mm of its start, above 140 within 35.8.
// Only the slider in use is stopped. Returns what to tell the reader, or "".
export function narrow(spec,moved,hand,start,sliders){
  const {axis,by,above,say}=spec, off=hand[axis]-start, far=Math.abs(off);
  if(moved!==axis&&moved!==by) return "";
  const hit=above.filter(([level,room])=>hand[by]>level&&far>room+1e-6);
  if(!hit.length) return "";
  if(moved===by) hand[by]=Math.min(...hit.map(h=>h[0])); else hand[axis]=start+Math.sign(off)*Math.min(...hit.map(h=>h[1]));
  sliders[moved].slider.value=hand[moved];
  return moved===by?say.by:say.axis;
}
