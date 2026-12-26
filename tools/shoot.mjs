// node shoot.mjs URL OUT.png TIME [WIDTHxHEIGHT] [JS to run first]    needs PW = a folder with playwright-core and CHROME = a browser
import {resolve,extname,sep} from "node:path";
import {createRequire} from "module"; const {chromium}=createRequire((process.env.PW||process.cwd())+"/")("playwright-core"); const [url,out,t,size="1440x900",js]=process.argv.slice(2), [width,height]=size.split("x").map(Number);
const b=await chromium.launch({executablePath:process.env.CHROME||undefined,args:["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"]}), p=await b.newPage({viewport:{width,height},colorScheme:process.env.DARK?"dark":"light"}); p.on("console",m=>{if(m.type()==="error") console.log("page:",m.text())}); p.on("pageerror",e=>console.log("ERROR",e.message));
// Serve an isolated fixture inside Playwright, without opening a listening socket.
if(process.env.SHOOT_ROOT) {
  const root=resolve(process.env.SHOOT_ROOT)+sep;
  await p.route("**/*",route=>{
    const u=new URL(route.request().url());
    const path=resolve(root,"."+u.pathname+(u.pathname.endsWith("/")?"index.html":""));
    if(u.origin!=="https://viewer.invalid" || !path.startsWith(root)) return route.abort();
    const type={".html":"text/html; charset=utf-8",".css":"text/css",".js":"text/javascript",
                ".json":"application/json",".gz":"application/octet-stream"}[extname(path)];
    return route.fulfill({path,contentType:type});
  });
}
await p.addInitScript("window.hold=1"); await p.goto(url); await p.waitForFunction("window.sim",null,{timeout:150000}); if(js) console.log(JSON.stringify(await p.evaluate(js))); await p.waitForTimeout(700); if(t!=="-") await p.evaluate(t=>sim.show(t),+t); await p.waitForTimeout(400); await p.screenshot({path:out}); await b.close();
