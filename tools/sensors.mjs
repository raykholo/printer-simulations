// Bed sensors (inductive, capacitive) have a threaded barrel. This finds every one in a model and says which are drawn smooth.
//   node tools/sensors.mjs FOLDER      FOLDER holds motion.json and model.glb.gz. Exit 1 when a barrel has no thread.
// A sensor is a round part 8, 12, 18 or 30 mm thick, at least 25 mm long, with a name that says so.
import {readFileSync} from "node:fs";
import {gunzipSync} from "node:zlib";
const NAME=/sensor|probe|induct|proxim|capaciti|\bLJ\d+|\bSN0\d/i, SIZES=[8,12,18,30];
// where the barrel lies in the model along its long axis: "from" and "to" of a thread count there, not in the part's own frame
function spanOf(p,lo,hi){let best=[0,0]; for(let k=0;k<3;k++){let a=1/0,b=-1/0; for(let i=0;i<8;i++){const c=[0,1,2].map(j=>i>>j&1?hi[j]:lo[j]), v=c.reduce((s,x,j)=>s+x*p.m[j*4+k],p.m[12+k]); a=Math.min(a,v); b=Math.max(b,v)} if(b-a>best[1]-best[0]) best=[a,b]} return best}
export function smoothSensors(motion,gltf){
  const T=(motion.machine.threads||[]).map(t=>[new RegExp(t.names),t]), out=[];
  for(const p of motion.parts){ if(!NAME.test(p.name)||/thermistor|lead|wire|cable|core/i.test(p.name)) continue;
    const lo=[1/0,1/0,1/0], hi=[-1/0,-1/0,-1/0]; for(const q of gltf.meshes[gltf.nodes[p.n].mesh].primitives){const a=gltf.accessors[q.attributes.POSITION]; for(let i=0;i<3;i++){lo[i]=Math.min(lo[i],a.min[i]); hi[i]=Math.max(hi[i],a.max[i])}}
    const s=hi.map((v,i)=>(v-lo[i])*Math.hypot(...p.m.slice(i*4,i*4+3))).sort((a,b)=>a-b), d=SIZES.find(d=>Math.abs(s[0]-d)<.35&&Math.abs(s[1]-d)<.35);
    if(!d||s[2]<25) continue; const t=T.find(([r])=>r.test(p.name))?.[1]; const w=s.length&&spanOf(p,lo,hi), on=t?Math.min(w[1],t.to??1e9)-Math.max(w[0],t.from??-1e9):0;
    if(!t||Math.abs(t.d-d)>.35||on<s[2]*.4) out.push(`${p.name}: M${d} barrel without a thread, or with one that covers less than 40 % of it. Add it to "threads" in machine.json (M8, M12 and M18 sensors: pitch 1)`)}
  return out;
}
if(process.argv[1]?.endsWith("sensors.mjs")){const F=process.argv[2]+"/", b=gunzipSync(readFileSync(F+"model.glb.gz")), g=JSON.parse(b.subarray(20,20+b.readUInt32LE(12))), bad=smoothSensors(JSON.parse(readFileSync(F+"motion.json")),g); console.log(bad.join("\n")||"every sensor has its thread"); process.exitCode=bad.length?1:0}
