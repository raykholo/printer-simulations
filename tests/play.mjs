import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {gunzipSync} from "node:zlib";
import {Vector3, Matrix3, Matrix4} from "../view/lib/three.module.js";
import {attributeReader} from "../view/attributes.js";

const read=name=>readFileSync(new URL("../models/printrbot-play/"+name,import.meta.url));
const {machine:m,parts,cables}=JSON.parse(read("motion.json"));
const packed=read("model.glb.gz"), b=gunzipSync(packed);
assert.ok(packed.length<=4329590,"larger than the previous Play");
const end=20+b.readUInt32LE(12), g=JSON.parse(b.subarray(20,end));
const arr=attributeReader(b,g,end+8);
const normal=new Vector3(), matrix=new Matrix3();
const seen=new Set();
for(const p of parts) {
  const node=g.nodes[p.n];
  assert.equal(node.name,p.name);
  if(seen.has(node.mesh)) continue;
  seen.add(node.mesh);
  matrix.getNormalMatrix(new Matrix4().fromArray(p.m));
  for(const q of g.meshes[node.mesh].primitives){
    const n=arr(q.attributes.NORMAL);
    for(let i=0;i<n.length;i+=3) {
      normal.fromArray(n,i).applyMatrix3(matrix);
      const len=normal.length();
      if(!(len===0 || Math.abs(len-1)<.008)) throw Error(p.name+" invalid normal "+len);
    }
  }
}
const has=name=>assert.ok(parts.some(p=>p.name===name),"missing "+name);
assert.throws(()=>has("missing rotor"),/missing/);
for(const f of Object.values(m.fans)) has(f.rotor);
for(const s of m.switches) {has(s.lever); has(s.button)}
for(const b of m.belts) has(b.name);
for(const l of [...m.lamps,...m.boards,...Object.values(m.views)]) has(l.part);
has("LED 5V");
for(const group of [...Object.values(m.show),m.clear]){
  assert.ok(parts.some(p=>new RegExp(group.names).test(p.name)));
}
assert.deepEqual(cables,JSON.parse(read("cables.json")));
assert.equal(cables.length,2);
for(const c of cables) {
  assert.equal(c.lines.length,17);
  assert.deepEqual([c.at[0],c.at.at(-1)],m.axes[c.by].limits);
  assert.ok(new RegExp(m.show.Wires.names).test(c.name));
}
console.log("Play",seen.size,"meshes,",packed.length,"compressed bytes");
