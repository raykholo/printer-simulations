import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {Vector3} from "../view/lib/three.module.js";
import {sampleCable} from "../view/routes.js";

// Compare every Play ring centre with the original one-axis renderer.
function original(c,v) {
  let i=1;
  while(i<c.at.length-1&&c.at[i]<v) i++;
  const s=(v-c.at[i-1])/(c.at[i]-c.at[i-1]), A=c.lines[i-1], B=c.lines[i];
  return A.map((p,k)=>new Vector3(...p).lerp(new Vector3(...B[k]),s));
}
const play=JSON.parse(readFileSync(new URL("../models/printrbot-play/cables.json",import.meta.url)));
function same(c,k) {
  const v=c.at[0]+(c.at.at(-1)-c.at[0])*k/64;
  assert.deepEqual(sampleCable(c,{[c.by]:v},Vector3,{}),original(c,v));
}
const grid={grid:[{by:"x",at:[0,10]},{by:"y",at:[0,20]}],
  lines:[[[[0,0,0]],[[0,20,0]]],[[[10,0,0]],[[10,20,4]]]]};
const state={},sample=(x,y)=>sampleCable(grid,{x,y},Vector3,state)?.[0].toArray();
assert.throws(()=>assert.deepEqual(sample(5,5),[5,5,2]),assert.AssertionError);
assert.deepEqual(sample(5,10),[5,10,1]);
assert.deepEqual(sample(5,20),[5,20,2]);
assert.deepEqual(sample(80,-1),[10,0,0]);
assert.equal(play.length,2);
for(const c of play) for(let k=0;k<=64;k++) same(c,k);
console.log("Play cable geometry identical at 65 positions per cable. Grid blend and limits passed.");
