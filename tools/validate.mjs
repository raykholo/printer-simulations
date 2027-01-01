// Read the same accessors as the viewer, including the padding on packed normals.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {gunzipSync} from "node:zlib";
import {createHash} from "node:crypto";
import {attributeReader} from "../view/attributes.js";
import {smoothSensors} from "./sensors.mjs";

const read=file=>readFileSync(new URL("../"+file,import.meta.url));
const json=file=>JSON.parse(read(file));
const index=json("simulations.json");
const machines=new Map();

function mesh(reader,p) {
  const x=reader(p.attributes.POSITION), n=reader(p.attributes.NORMAL), f=reader(p.indices);
  assert.ok(x.length>0 && x.length%3===0 && n.length===x.length);
  assert.ok(f.length>0 && f.length%3===0);
  for(const i of f) if(i*3>=x.length) throw Error("index outside mesh");
  for(const a of [x,n]) for(const v of a) if(!Number.isFinite(v)) throw Error("invalid vertex");
}
assert.throws(()=>mesh(i=>i, {attributes:{POSITION:[0,0,0],NORMAL:[0,0,1]},indices:[0,0,1]}),/outside/);
for(const {model} of index.models) {
  const base="models/"+model+"/";
  const stub=json(base+"motion.json");
  // the BigBox IDEX keeps one motion file for each way to build it
  const builds=stub.machine.special==="bigbox-idex"?["bowden","direct"].map(v=>JSON.parse(gunzipSync(read(base+v+".json.gz")))):[stub];
  // A model is a recreation (the maker's parts exactly as the maker made them) or a mod with a name on it. See ADDING.md, "Recreation or mod".
  let origin; try{origin=json(base+"origin.json")}catch{throw Error(model+": no origin.json. Run the maker check first")}
  assert.ok(["recreation","mod"].includes(origin.kind) && origin.title && origin.maker && origin.check, model+": origin.json is incomplete");
  if(origin.kind==="mod") assert.ok(origin.of && origin.by, model+": a mod says whose, and of what");
  assert.equal(createHash("sha256").update(read(base+"model.glb.gz")).digest("hex"),origin.check.model_sha256,model+": model.glb.gz changed after the maker check. Run it again");
  for(const d of origin.check.differences) assert.ok(d.part && d.what && d.evidence, model+": a difference without evidence: "+d.part);
  const b=gunzipSync(read(base+"model.glb.gz"));
  assert.equal(b.toString("ascii",0,4),"glTF");
  assert.equal(b.readUInt32LE(8),b.length);
  const end=20+b.readUInt32LE(12);
  const gltf=JSON.parse(b.subarray(20,end));
  const reader=attributeReader(b,gltf,end+8);
  for(const m of gltf.meshes) for(const p of m.primitives) mesh(reader,p);
  for(const {machine,parts} of builds) {
  assert.deepEqual(smoothSensors({machine,parts},gltf),[],model+": a sensor without its thread");
  for(const p of parts) {
    assert.ok(gltf.meshes[gltf.nodes[p.n].mesh],model+" "+p.name);
    for(const axis of p.slide) assert.ok(machine.axes[axis],axis);
  }
  machines.set(model,machine);
  console.log(model,parts.length,"parts");
  }
}
for(const {sim} of index.simulations) {
  const base="sims/"+sim+"/";
  const {model}=json(base+"sim.json"), machine=machines.get(model);
  const run=JSON.parse(gunzipSync(read(base+"run.json.gz")));
  assert.ok(machine && run.end>0 && gunzipSync(read(base+"print.gcode.gz")).length);
  for(const [axis,[dt,dp]] of Object.entries(run.axes)) {
    assert.ok((machine.axes[axis] || (machine.tools && /^e\d+$/.test(axis))) && dt.length && dt.length===dp.length,axis);
  }
  for(const signal of Object.keys(run.leds||{})) assert.ok(machine.lamps.some(l=>l.signal===signal),signal);
  console.log(sim,run.end,"seconds");
}
