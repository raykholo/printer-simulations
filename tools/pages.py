#!/usr/bin/env python3
"""pages.py [--check]: every simulation and every model gets its own page, sims/NAME/ and models/NAME/, so a link to it shows its own picture and
title in Discord, Slack and the like (those read the page without running it, so ?sim=NAME can't do that). The start page and the viewer get
the site's card. Written from simulations.json and view/index.html: run it after changing either, or a card. --check only says what is out of date.
The pictures, card.jpg, come from tools/cards.mjs."""
import hashlib,html,json,re,sys
from pathlib import Path
from functools import lru_cache
R=Path(__file__).resolve().parent.parent; SITE="https://raykholo.github.io/printer-simulations/"; J=json.loads((R/"simulations.json").read_text()); view=(R/"view/index.html").read_text(); stale=[]; A,Z="<!--card-->","<!--/card-->"
def card(title,about,url,pic):
    f=R/pic; v=hashlib.sha1(f.read_bytes()).hexdigest()[:8] if f.exists() else sys.exit(f"{pic} is missing: run tools/cards.mjs"); e=lambda s:html.escape(s,quote=True); p=f"{SITE}{pic}?v={v}"      # a new picture gets a new address, else the old one stays cached
    m=[("name","description",about),("property","og:type","website"),("property","og:site_name","Printer simulations"),("property","og:title",title),("property","og:description",about),("property","og:url",SITE+url),("property","og:image",p),("property","og:image:type","image/jpeg"),("property","og:image:width","1200"),("property","og:image:height","630"),("property","og:image:alt",title),("name","twitter:card","summary_large_image"),("name","twitter:title",title),("name","twitter:description",about),("name","twitter:image",p),("name","theme-color","#e8792b")]
    return A+"".join(f'<meta {k}="{n}" content="{e(c)}">' for k,n,c in m)+f'<link rel="canonical" href="{SITE+url}">'+Z
def put(path,text):
    f=R/path
    if f.exists() and f.read_text()==text: return
    stale.append(path)
    if "--check" not in sys.argv: f.write_text(text)
def withcard(s,c): return re.sub(re.escape(A)+".*?"+re.escape(Z),lambda _:c,s,flags=re.S) if A in s else s.replace("</title>","</title>"+c,1)
HOME=("Printer simulations","3D printers in their own CAD, moved by their real firmware. Watch a print, turn the printer around and take its covers off, in your browser.","","card.jpg")
def paired(s):      # the viewer's files get an address with their own fingerprint, so a browser never mixes an old one with a new one
    # Module workers have no page import map. Stamp relative imports and
    # new URL() assets from the leaves up, including the worker URL itself.
    # Hash the proposed contents also in --check mode (no writes).
    @lru_cache(None)
    def h(name):
        path=R/"view"/name
        data=path.read_bytes()
        if name.startswith("live/") and name.endswith(".mjs"):
            def stamp(m):
                return m[1]+m[2]+"?v="+h("live/"+m[2])
            source=re.sub(r"""(["']\./)([\w.-]+\.(?:mjs|css|gco))(?:\?v=\w+)?(?=["'])""",stamp,data.decode())
            put("view/"+name,source)
            data=source.encode()
        return hashlib.sha1(data).hexdigest()[:8]
    s=re.sub(r'(src|href)="(start\.js|theme\.js|viewer\.js|style\.css)(\?v=\w+)?"',lambda m:f'{m[1]}="{m[2]}?v={h(m[2])}"',s)
    s=re.sub(r'import\("\./viewer\.js(\?v=\w+)?"\)',lambda m:f'import("./viewer.js?v={h("viewer.js")}")',s)
    m=re.search(r'(<script type="importmap">)(.*?)(</script>)',s); j=json.loads(m[2]); j["imports"].update({f"./{n}":f"./{n}?v={h(n)}" for n in ("screens.js","board.js","attributes.js","routes.js","delta.js","wood.js","finish.js","shade.js","thread.js","chains.mjs","channels.mjs","follow.mjs","teeth.mjs","tape.mjs","sleeve.mjs","narrow.mjs","arms.mjs","bowline.mjs","clamped.mjs","service.mjs","bigbox-idex.mjs","bigbox.mjs","live/viewer.mjs","live/events.mjs","build.js","bridge.js","detail.js","framing.js","guidance.js","place.js","qr.js","rotors.js")})
    return s[:m.start(2)]+json.dumps(j,separators=(",",":"))+s[m.end(2):]
view=paired(view)
put("index.html",withcard((R/"index.html").read_text(),card(*HOME))); view=withcard(view,card(*HOME))
# view/?sim=NAME can only ever show the site's card, so it goes on to that printer's own page and whatever stands in the address bar shares the right picture.
GO="<!--own page--><script>(function(){var P="+json.dumps({k:[x[k] for x in J[k+"s" if k=="model" else "simulations"]] for k in ("sim","model")}|{"build":[x["build"] for x in J["guides"]]},separators=(",",":"))+",q=new URLSearchParams(location.search),k=q.get('sim')?'sim':q.get('build')?'build':'model',n=q.get(k);if(!q.has('embed')&&!q.has('site')&&P[k].indexOf(n)>=0){q.delete(k);var s=q.toString();location.replace('../'+(k=='build'?'guide':k)+'s/'+n+'/'+(s?'?'+s:'')+location.hash)}})()</script><!--/own page-->"
view=re.sub("<!--own page-->.*?<!--/own page-->","",view,flags=re.S); put("view/index.html",view.replace('<meta charset="utf-8">','<meta charset="utf-8">'+GO,1))
def page(kind,name,title,about):
    d=f"{kind}s/{name}/"; s=withcard(view,card(title,about,d,d+"card.jpg")); s=re.sub("<title>.*?</title>",lambda _:f"<title>{html.escape(title)}</title>",s,count=1)
    put(d+"index.html",s.replace('<meta charset="utf-8">','<meta charset="utf-8"><base href="../../view/">',1).replace('<link rel="stylesheet"',f"<script>window.SIM_PAGE={json.dumps({"build" if kind=="guide" else kind:name})}</script><link rel=\"stylesheet\"",1))
for s in J["simulations"]: page("sim",s["sim"],s.get("card",s["title"]),f"{s['firmware']} on {s['board']}, simulated down to the motor pulses. {s['length']}. Play it, turn the printer around, take the covers off.")
def origin(name):      # no page for a model nobody checked against the maker's own files (ADDING.md, "Recreation or mod")
    f=R/"models"/name/"origin.json"
    if not f.exists(): sys.exit(f"{name}: no origin.json. Run the maker check first")
    o=json.loads(f.read_text())
    if hashlib.sha256((R/"models"/name/"model.glb.gz").read_bytes()).hexdigest()!=o["check"]["model_sha256"]: sys.exit(f"{name}: model.glb.gz changed after the maker check. Run it again")
    return o["title"]
for m in J["models"]: page("model",m["model"],m["title"],f"{origin(m['model'])}. {m['about'].rstrip('.')}. The whole printer in CAD, in your browser.")
for g in J["guides"]: page("guide",g["build"],g["title"],g["card"])      # the build data is in models/NAME/
print("out of date: "+", ".join(stale) if stale and "--check" in sys.argv else f"{len(stale)} pages written" if stale else "all pages up to date"); sys.exit(bool(stale) and "--check" in sys.argv)
