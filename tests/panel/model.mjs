// Build an original little Cartesian test rig. Only the run supplies LCD data.
// node tests/panel/model.mjs OUTPUT_SITE
import * as T from "../../view/lib/three.module.js";
import {readFileSync,writeFileSync,mkdirSync,copyFileSync,cpSync} from "node:fs";
import {gzipSync} from "node:zlib";
import {join} from "node:path";
const out=process.argv[2], model=join(out,"models/panel"), sim=join(out,"sims/panel");
for(const path of [model,sim]) mkdirSync(path,{recursive:true});
cpSync(new URL("../../view",import.meta.url),join(out,"view"),{recursive:true});
const machine=JSON.parse(readFileSync(new URL("machine.json",import.meta.url)));
const parts=[], data=[], gltf={asset:{version:"2.0"},scene:0,scenes:[{nodes:[]}],
  nodes:[],meshes:[],materials:[],accessors:[],bufferViews:[],buffers:[{byteLength:0}]};
function put(attr) {
  const i=data.length, buffer=gltf.buffers[0], bytes=Buffer.from(attr.array.buffer);
  data.push(bytes);
  gltf.bufferViews.push({buffer:0,byteOffset:buffer.byteLength,byteLength:bytes.length});
  buffer.byteLength+=bytes.length;
  gltf.accessors.push({bufferView:i,count:attr.count,componentType:attr.itemSize===1?5123:5126,
    type:attr.itemSize===1?"SCALAR":"VEC3"});
  return i;
}
function part(name,xyz,slide,shapes) {
  const n=parts.length, m=new T.Matrix4().makeTranslation(...xyz).toArray();
  parts.push({name,n,m,slide:[...slide]});
  gltf.scenes[0].nodes.push(n);
  gltf.nodes.push({name,mesh:n,matrix:m});
  const primitives=shapes.map(([shape,colour])=>{
    const material=gltf.materials.length;
    gltf.materials.push({pbrMetallicRoughness:{baseColorFactor:[...new T.Color(colour).toArray(),1],metallicFactor:.25}});
    return {material,attributes:{POSITION:put(shape.attributes.position),NORMAL:put(shape.attributes.normal)},indices:put(shape.index)};
  });
  gltf.meshes.push({primitives});
}
const box=(...s)=>new T.BoxGeometry(...s), dark=0x283340, steel=0x8493a3, orange=0xf27a26;
part("FASCIA",[43,33,-29],"",[[box(134,102,54),dark]]);
part("BED",[43,42,-1],"",[[box(94,94,2),steel]]);
for(const x of [-15,101]) part("POST",[x,43,32],"",[[box(9,10,68),steel]]);
part("RAIL",[43,0,26],"yz",[[box(126,7,7),steel]]);
part("HEAD",[0,0,0],"xyz",[[box(18,18,18).translate(0,0,15),orange],
  [new T.CylinderGeometry(4,.4,6,24).rotateX(Math.PI/2).translate(0,0,3),0xd6a54b]]);
part("LCD GLASS",[27,-19,-29],"",[[box(83,2,44),0x101828]]);
part("KNOB",[90,-23,-28],"",[[new T.CylinderGeometry(12,12,10,36),0x667380],
  [box(2,1,8).translate(0,-5,7),orange]]);
const json=Buffer.from(JSON.stringify(gltf)), header=(...items)=>{
  const b=Buffer.alloc(4*items.length);
  items.forEach((x,i)=>b.writeUInt32LE(x,4*i));
  return b;
};
const padded=Buffer.concat([json,Buffer.alloc(-json.length&3,32)]), size=gltf.buffers[0].byteLength;
const glb=Buffer.concat([header(0x46546c67,2,28+padded.length+size,padded.length,0x4e4f534a),padded,
  header(size,0x004e4942),...data]);
writeFileSync(join(model,"model.glb.gz"),gzipSync(glb));
writeFileSync(join(model,"motion.json"),JSON.stringify({machine,parts}));
writeFileSync(join(sim,"sim.json"),JSON.stringify({title:machine.title,model:"panel",speed:1,
  colour:"#f68c30",about:"A small SD print with the simulated 8-bit board running Creality 1.1.6."}));
for(const file of ["print.gcode.gz","run.json.gz"]) copyFileSync(new URL(file,import.meta.url),join(sim,file));
