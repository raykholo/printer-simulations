// Run from site/ via tests/panel/shoot.sh. No server or external requests.
import {createRequire} from "node:module";
import {resolve,sep} from "node:path";
import assert from "node:assert/strict";
const {chromium}=createRequire(process.env.PW+"/")("playwright-core");
const root=resolve(process.env.SHOOT_ROOT)+sep;
const browser=await chromium.launch({executablePath:process.env.CHROME,
  args:["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
try {
 for(const name of process.argv.slice(2)) {
  const errors=[], panel=name==="panel";
  const page=await browser.newPage({viewport:{width:1280,height:640}});
  page.on("pageerror",e=>errors.push(e.message));
  page.on("console",m=>{if(m.type()==="error") errors.push(m.text())});
  await page.route("**/*",route=>{
    const u=new URL(route.request().url()), path=resolve(root,"."+u.pathname);
    if(u.origin!=="https://viewer.invalid" || !path.startsWith(root)) return route.abort();
    return route.fulfill({path});
  });
  await page.evaluate(()=>console.error("test error"));
  assert.deepEqual(errors.splice(0),["test error"]);
  await page.addInitScript(()=>{
    window.hold=1;
    const request=window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame=fn=>{
      if(fn.name==="frame") { window.renderFrame=fn; return 0; }
      return request(fn);
    };
  });
  await page.goto("https://viewer.invalid/view/index.html?sim="+name);
  await page.waitForFunction(()=>window.sim || document.querySelector("#load div").hidden,null,{timeout:150000});
  assert.deepEqual(errors,[]);
  await page.evaluate(panel=>{
    const button=document.querySelector("#sound");
    if (!!button!==panel || (button && button.getAttribute("aria-pressed")!=="false"))
      throw Error("unexpected sound control");
    if(!panel) return;
    // Drive the real frame loop through the first click. Count calls to
    // Web Audio, including a pulse shorter than one video frame.
    let starts=0;
    const start=OscillatorNode.prototype.start;
    OscillatorNode.prototype.start=function(...args){starts++; return start.apply(this,args)};
    const edge=sim.run.events.find(e=>e[1]==="beep")[0];
    let now=performance.now();
    for(const audible of [false,true]) {
      if(audible) button.click();
      sim.show(edge-.15);
      window.hold=0;
      window.renderFrame(now+=100);
      window.renderFrame(now+=100);
      window.hold=1;
      if(sim.now()<=edge || starts!==Number(audible)) throw Error("buzzer playback failed");
    }
    button.click();
    OscillatorNode.prototype.start=start;
    const lcd=sim.screens.get("lcd"), ctx=lcd.mesh.material.map.image.getContext("2d");
    for(const t of [190,0,12,10.8]) {
      sim.show(t);
      const data=ctx.getImageData(0,0,1040,528).data;
      const bits=atob(sim.run.screens.lcd.frames.findLast(f=>f[0]<=t)?.[1]||"");
      for(let i=0;i<8192;i++) {
        const white=data[4*((12+8*(i>>7))*1040+12+8*(i%128))]>200;
        if(white!==!!(bits.charCodeAt(i>>3)&(128>>(i&7)))) throw Error("wrong dot "+i+" at "+t);
      }
    }
  },panel);
  for(const [width,height] of [[1440,800],[1280,640],[390,844]]) {
    await page.setViewportSize({width,height});
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));
    for(const theme of ["light","dark"]) {
      await page.emulateMedia({colorScheme:theme});
      await page.waitForFunction(t=>document.documentElement.dataset.theme===t,theme);
      const result=await page.evaluate(({panel,theme})=>{
        const dark=theme==="dark", $=s=>document.querySelector(s);
        const bar=$("#bar"), side=$("#left .in"), sound=$("#sound");
        const overflow=()=>bar.scrollWidth>bar.clientWidth || bar.getBoundingClientRect().right>innerWidth;
        bar.style.paddingRight="2000px";
        if(!overflow()) throw Error("missed overflow");
        bar.style.paddingRight="";
        sim.setPlay(!dark);
        if(sound && sound.getAttribute("aria-pressed")!==String(dark)) sound.click();
        const t=panel?(dark?12:190):(dark?980:1900);
        $("#seek").value=t;
        $("#seek").dispatchEvent(new Event("input"));
        if(sim.now()!==t) throw Error("seek failed");
        if(panel) [...document.querySelectorAll("#views button")].find(b=>b.textContent===(dark?"LCD":"Whole")).click();
        sim.show(t);
        return [document.documentElement.dataset.theme,overflow(),side.scrollHeight-side.clientHeight,$("#speed b").textContent];
      },{panel,theme});
      const label=[name,width,height,theme].join("-");
      console.log(label,result);
      await page.screenshot({animations:"disabled",path:resolve(root,"..",label+".png"),timeout:150000});
      if(result[0]!==theme || result[1] || width>=1280 && result[2] || result[3]!=="1×") process.exitCode=1;
      assert.deepEqual(errors,[]);
    }
  }
  await page.close();
 }
} finally { await browser.close() }
