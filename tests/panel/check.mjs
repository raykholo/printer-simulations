// node tests/panel/check.mjs [events.jsonl] — run without a server or GPU.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {gunzipSync} from "node:zlib";
import {Group,Matrix4,NearestFilter,LinearMipmapLinearFilter} from "../../view/lib/three.module.js";
import {display,knob,buzzer} from "../../view/screens.js";
const read=name=>readFileSync(new URL(name,import.meta.url));
const machine=JSON.parse(read("machine.json")), run=JSON.parse(gunzipSync(read("run.json.gz")));
const spec=machine.screens[0], track=run.screens.lcd, tones=run.events.filter(e=>e[1]==="beep");
assert.equal(track.frames.length,198);
assert.equal(track.colourSource,"assumed");
assert.equal(track.on,spec.on);
assert.equal(track.off,spec.off);
assert.deepEqual(run.knob.map(e=>e[1]),[0,1,-1,0]);
assert.equal(tones.length,4);
assert.ok(tones[1][0]>tones[0][0] && tones[1][0]-tones[0][0]<.003);
if(process.argv[2]) {
  const log=readFileSync(process.argv[2],"utf8").trim().split("\n").map(line=>JSON.parse(line));
  assert.deepEqual(track.frames,log.filter(e=>e.kind==="screen").map(e=>[e.t,e.frame]));
  assert.deepEqual(tones,log.filter(e=>e.kind==="beep").map(e=>[e.t,"beep",+e.on,e.hz]));
}

// Check the dot coordinates actually handed to the canvas against the firmware bytes.
let dots=[];
const ctx={fillRect(x,y,w,h) {
  if(this.fillStyle===spec.off) dots=[];
  else { assert.equal(w,7); assert.equal(h,7); dots.push([x,y]); }
}};
globalThis.document={createElement:()=>({getContext:()=>ctx}),addEventListener(){}};
const part={m:new Matrix4().makeTranslation(27,-19,-29).toArray()}, group=new Group();
const lcd=display(spec,part,group,track), map=lcd.mesh.material.map;
assert.equal(lcd.mesh.parent,group);
assert.equal(map.magFilter,NearestFilter);
assert.equal(map.minFilter,LinearMipmapLinearFilter);
assert.deepEqual([...lcd.mesh.geometry.attributes.position.array].slice(0,3).map(Math.round),[-12,-20,-9]);
const verify=(t,frame)=>{
  lcd.show(t);
  const expected=[];
  if(frame) for(const [i,byte] of Buffer.from(frame,"base64").entries())
    for(let j=0;j<8;j++) if(byte&(128>>j)) expected.push([8*(1+i%16*8+j),8*(1+(i>>4))]);
  assert.deepEqual(dots,expected);
};
assert.throws(()=>verify(12,null),assert.AssertionError);
verify(0,null);
for(const [t,frame] of track.frames) verify(t,frame);
for(const [t,frame] of track.frames.slice().reverse()) verify(t,frame);
const version=map.version;
lcd.show(track.frames[0][0]+.01);
assert.equal(version,map.version);
verify(0,null);
const character=display(spec,part,group,{w:100,h:32,cell:[5,8],frames:[]});
character.show(0);
assert.equal(dots.length,3200);
assert.deepEqual(dots[5],[56,8]);
assert.deepEqual(dots[800],[8,80]);
assert.equal(character.mesh.material.map.image.width,968);

const wheel=new Group(), dial=knob(machine.knob,wheel,run.knob);
dial.show(10.1);
assert.equal(wheel.matrix.elements[13],1.5);
dial.show(12);
assert.ok(Math.abs(wheel.matrix.elements[0]-Math.cos(Math.PI/10))<1e-6);
dial.show(14.5);
assert.ok(wheel.matrix.equals(new Matrix4()));
dial.show(0);
assert.ok(wheel.matrix.equals(new Matrix4()));

let started=0,stopped=0,contexts=0;
globalThis.AudioContext=class {
  constructor(){ contexts++; this.currentTime=1; }
  resume(){}
  createGain(){return {gain:{},connect(){}};}
  createOscillator(){return {frequency:{},connect:g=>g,start(){started++},stop(){stopped++}};}
};
const button={setAttribute(){}}, sound=buzzer(button,tones);
sound.show(9,true,1); sound.show(11,true,1);
assert.equal(contexts,0);
button.onclick();
sound.show(9,true,1); sound.show(11,true,1);
assert.deepEqual([started,stopped],[1,1]);
sound.stop(); sound.show(14,true,1);
assert.equal(started,1);
sound.show(13,true,1); sound.show(tones[2][0],true,1);
button.onclick();
assert.deepEqual([started,stopped],[2,2]);
sound.show(0,true,1); sound.show(14,true,1);
assert.equal(started,2);
console.log("198 pictures forward and back, character gaps, knob and buzzer passed");

let rgba;
ctx.createImageData=(w,h)=>({data:new Uint8ClampedArray(w*h*4)});
ctx.putImageData=image=>{rgba=[...image.data]};
const colour=display(spec,part,group,{w:3,h:1,format:"rgb565be",
  frames:[[1,Buffer.from("f80007e0001f","hex").toString("base64")]]});
colour.show(1);
assert.deepEqual(rgba,[255,0,0,255,0,255,0,255,0,0,255,255]);
colour.show(0);
assert.deepEqual(rgba,[0,0,0,255,0,0,0,255,0,0,0,255]);
console.log("RGB565 colour and rewind passed");
