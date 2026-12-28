#!/usr/bin/env python3
"""pack_run.py EVENTS.jsonl PRINT.gcode OUT_DIR [--e-scale F] [--on FAN]: a recorded run for the viewer.

EVENTS.jsonl: one JSON object a line from the simulator, "t" in seconds and "kind":
  axis {axis: x|y|z|e, pos}   heater {heater, temp, duty}   fan {name, duty}   endstop {name, pressed}   motor {motor, on}   serial {dir: to|from, text}
Writes run.json.gz (motor positions, states, screen pictures (tools/SCREENS.md), and the time of every G-code line) and print.gcode.gz.
The 8-bit simulator's log (axes "X", "closed" switches, every serial line) is read too.
--e-scale: the firmware's E steps/mm over the machine's own, if they differ (the motor then turns more than the file says).
--on: a fan wired to the power, turning from the start.
--signals: comma-separated names of active-high signal events to keep under run.leds.
A line's time is when the nozzle reached its end: the extruder motor tells roughly when, the X, Y and Z motors tell exactly. Needs numpy."""
import json,sys,gzip,re
from pathlib import Path
import numpy as np
EV,GC,OUT=map(Path,sys.argv[1:4]); tr={a:([],[]) for a in "xyze"}; ev=[]
opt=dict(zip(sys.argv[4::2],sys.argv[5::2])); ESC=float(opt.get("--e-scale",1))
signals={name:[] for name in opt.get("--signals","").split(",") if name}
if "--on" in opt: ev.append([0.0,"fan",opt["--on"],1.0])
SW={"x_min":"x","x_max":"x","y_min":"y","y_max":"y","z_probe":"z","z_min":"z"}; said={}; heat={}; screens={}; knob=[]; last_time=0
def eight_bit(e):
    "one event of the 8-bit simulator in the names used below, or None"
    k=e["kind"]; t=e["t"]
    if k=="axis" and "axis" in e: e["axis"]=e["axis"].lower()
    elif k=="motor" and "axis" in e: e["motor"]=e["axis"].lower()
    elif k=="endstop" and "closed" in e: e["name"],e["pressed"]=SW.get(e["name"],e["name"]),e["closed"]
    elif k=="heater" and "power" in e:
        e["heater"]={"nozzle":"extruder"}.get(e["name"],e["name"]); e["duty"]=min(1.0,e["power"])
        was=heat.get(e["heater"])
        if was and abs(was[0]-e["temp"])<.5 and (was[1]>0)==(e["duty"]>0): return None
        heat[e["heater"]]=(e["temp"],e["duty"])
    elif k=="serial" and "line" in e:
        text=e["line"].strip(); d={"in":"to","out":"from"}.get(e["dir"])
        if d=="to":
            m=re.match(r"M10[49] S([\d.]+)",text)
            if m: ev.append([t,"target","extruder",float(m[1])])
            if not text or re.match(r"(G0|G1|G92|M105)\b|;",text): return None
        elif text=="ok" or re.match(r"(ok )?T:|echo:  |echo:[A-Z][A-Za-z ()/]*[:=]",text): return None
        if d is None: return None
        said[d]=said.get(d,0)+1; e["dir"],e["text"]=d,text
    return e
for e in map(json.loads,open(EV)):
    last_time=max(last_time,e["t"])
    e=eight_bit(e)
    if e is None: continue
    k=e["kind"]; t=e["t"]
    if k=="axis" and e["axis"] in tr: q=tr[e["axis"]]; q[0].append(t); q[1].append(e["pos"])
    elif k=="heater": ev.append([t,"heater",e["heater"],round(e["temp"],1),round(e.get("duty",0),2)])
    elif k=="fan": ev.append([t,"fan",e["name"],round(e["duty"],2)])
    elif k=="signal" and e.get("name") in signals:
        signals[e["name"]].append([t,max(0,min(1,float(e["value"])))])
    elif k=="endstop": ev.append([t,"switch",e["name"],int(e["pressed"])])
    elif k=="motor": ev.append([t,"motor",e["motor"],int(e["on"])])
    elif k=="screen" and "frame" in e:
        if e["name"] not in screens:
            palette={} if e.get("format")=="rgb565be" else dict(colourSource="assumed",on="#f0f6ff",off="#183cc8")
            screens[e["name"]]={**{x:e[x] for x in ("w","h","cell","format") if x in e},
                                **palette,"frames":[]}
        screens[e["name"]]["frames"].append([t,e["frame"]])
    elif k=="note" and e.get("text")=="knob pressed": knob.append([t,0])
    elif k=="note" and re.fullmatch(r"knob turn -?[1-9]\d*",e.get("text","")): knob.append([t,int(e["text"].split()[-1])])
    elif k=="beep": ev.append([t,"beep",int(e["on"]),e["hz"]])
    elif k=="serial" and e["dir"]!="check":
        m=re.match(r"T0:[\d.]+ /([\d.]+)",e["text"])
        ev.append([t,"target","extruder",float(m[1])] if m else [t,"say",e["dir"],e["text"][:300]])
ev.sort(key=lambda e:e[0])
tr={a:(np.array(q[0]),np.array(q[1])) for a,q in tr.items()}; tend=max(q[0][-1] for q in tr.values())
def hold(q):
    "the axis stood still between two reports far apart: say so with a point"
    T,X=q; T2,X2=[T[0]-.04],[X[0]]
    for i in range(len(T)):
        if T[i]-T2[-1]>.06 and abs(X[i]-X2[-1])>1e-6: T2.append(T[i]-.04); X2.append(X2[-1])
        T2.append(T[i]); X2.append(X[i])
    return np.array(T2),np.array(X2)
start={a:float(q[1][0]) for a,q in tr.items()}; tr={a:hold(q) for a,q in tr.items()}
def thin(T,X,tol):
    "fewest points so that the straight lines between them stay within tol"
    keep=[0]; i=0; n=len(T)
    while i<n-1:
        lo,hi=-np.inf,np.inf; j=i+1; best=j
        while j<n:
            dt=T[j]-T[i]
            if dt<=0: best=j; j+=1; continue
            s=(X[j]-X[i])/dt
            if lo-1e-12<=s<=hi+1e-12: best=j
            lo=max(lo,(X[j]-tol-X[i])/dt); hi=min(hi,(X[j]+tol-X[i])/dt)
            if lo>hi: break
            j+=1
        i=best; keep.append(i)
    return T[keep],X[keep]
# ---- the G-code: every line's place and filament
L=GC.read_text().splitlines(); st=dict(X=None,Y=None,Z=None); e=0.; acc=0.; rel=False; relE=False; mv=[]
for i,l in enumerate(L):
    c=l.split(";")[0].split()
    if not c: continue
    g=c[0].upper(); w={x[0].upper():x[1:] for x in c[1:]}
    if g=="G92" and "E" in w: e=float(w["E"])
    elif g=="G90": rel=False
    elif g=="G91": rel=True
    elif g=="M82": relE=False
    elif g=="M83": relE=True
    elif g in("G0","G1"):
        a=dict(st)
        for k in "XYZ":
            if k in w: st[k]=(st[k] or 0)+float(w[k]) if rel else float(w[k])
        de=0
        if "E" in w: v=float(w["E"]); de=v if rel or relE else v-e; e=e+de
        acc+=de; d=0 if None in(a["X"],a["Y"]) else float(np.hypot(st["X"]-a["X"],st["Y"]-a["Y"])+abs((st["Z"] or 0)-(a["Z"] or 0))); mv.append((i,de,acc,d,st["X"],st["Y"],st["Z"]))
A=np.array([m[2] for m in mv])*ESC; T,E=tr["e"]; hw=np.maximum.accumulate(E); off=hw[-1]-A.max()
# the most filament ever pushed only grows, in the file and at the motor: no retraction can lead the match astray
# firmware rounds at every G92 E: over a long print that adds up (0.06 mm on the Ultimaker Original), so the shift grows from the start's to the end's
M=np.maximum.accumulate(A); off0=float(E[0]); off=off0+(off-off0)*np.clip(M/max(M[-1],1e-9),0,1) if abs(off-off0)<.3 else np.full(len(M),off)
W=off+M; new=np.concatenate([[W[0]>off[0]+.004],np.diff(W)>1e-6])
up=np.concatenate([[True],np.diff(hw)>1e-9]); up[1:]|=np.concatenate([up[2:],[True]]); HT,HE=T[up],hw[up]+np.arange(up.sum())*1e-12
def when(w): return np.interp(w,HE,HT)
de=(np.array([m[1] for m in mv])*ESC).clip(1e-6); t1,t0=when(W-np.minimum(.001,.2*de)),when(W-np.minimum(.015,.7*de)); t1=np.where(t1-t0>.4,t0+.01,t1)            # its last bit came after a pause only because a report missed the peak
prev0=float(T[np.flatnonzero(E>off[0]+.02)[0]])-2
tl=[float(t1[k]) if new[k] and mv[k][1]>0 else None for k in range(len(mv))]; now=prev0
for k in range(len(tl)):
    if tl[k] is not None: now=tl[k]=max(now,tl[k])
# moves without filament share the time between two such lines, by their length
n=0; prev=prev0
while n<len(mv):
    if tl[n] is not None: prev=tl[n]; n+=1; continue
    m=n
    while m<len(mv) and tl[m] is None: m+=1
    end=tl[m] if m<len(mv) else min(tend,prev+3); ds=[mv[k][3]+.01 for k in range(n,m)]; own=mv[m][3] if m<len(mv) else 0; tot=sum(ds)+own; s=0
    for k in range(n,m): s+=ds[k-n]; tl[k]=prev+(end-prev)*s/tot
    n=m
def ends(name):
    Xs,Ys=(np.interp(tl,*tr[a]) for a in "xy"); ok=[k for k in range(len(mv)) if mv[k][1]>0 and mv[k][3]>0]; err=np.array([np.hypot(Xs[k]-mv[k][4],Ys[k]-mv[k][5]) for k in ok]); print(f"{name}: {len(ok)} printed lines; nozzle from the line's end at its end time: median {np.median(err):.3f}, 95 % within {np.percentile(err,95):.3f}, 99.9 % within {np.percentile(err,99.9):.2f}, worst {err.max():.2f} mm"); return ok,err
ends("by the extruder motor")
# ---- the nozzle's own path: for every line the moment it passes the line's end, all of them in order (the best rising row of times within WIN seconds of the extruder's)
STEP,WIN,VMAX=.004,1.6,250; t0=min(tl)-WIN-1; g=np.arange(t0,tend+WIN+1,STEP); N=[np.interp(g,*tr[a]) for a in "xyz"]; H=int(WIN/STEP); W2=2*H+1; pen=1e-3*(np.arange(-H,H+1)*STEP)**2
c0=[int(round((t-t0)/STEP)) for t in tl]; back=np.empty((len(mv),W2),np.int16); idx=np.arange(W2); best=None
for k,m in enumerate(mv):
    a=slice(c0[k]-H,c0[k]+H+1); cost=pen.copy()
    if None not in(m[4],m[5],m[6]): cost+=np.minimum((N[0][a]-m[4])**2+(N[1][a]-m[5])**2+25*(N[2][a]-m[6])**2,400)
    if best is None: best=cost; back[k]=0; continue
    lo=np.minimum.accumulate(best); at=np.maximum.accumulate(np.where(best<=lo,idx,0)); gap=max(int(m[3]/VMAX/STEP),1 if m[3]>.05 else 0); j=np.clip(idx+c0[k]-c0[k-1]-gap,-1,W2-1); back[k]=np.where(j<0,0,at[j]); best=cost+np.where(j<0,1e9,lo[j])
i=int(best.argmin()); edge=0
for k in range(len(mv)-1,-1,-1): tl[k]=t0+(c0[k]-H+i)*STEP; edge+=i<2 or i>W2-3; i=int(back[k][i])
if edge: print("  at the edge of the search:",edge,"lines")
# ---- does the machine stand where the G-code says, at those times?
ok,err=ends("by the nozzle's path"); [print('  far off: line',mv[ok[k]][0]+1,'at',round(tl[ok[k]],2),'s,',round(float(err[k]),1),'mm') for k in np.argsort(-err)[:4] if err[k]>2]
print("printed lines longer than 0.05 mm that share a time with the one before:",sum(1 for k in ok if k and mv[k][3]>.05 and tl[k]-tl[k-1]<.001))
line=np.full(len(L),np.nan)
for k,m in enumerate(mv): line[m[0]]=tl[k]
first=next(i for i in range(len(L)) if not np.isnan(line[i])); cur=line[first]; out=np.zeros(len(L))
for i in range(len(L)): 
    if not np.isnan(line[i]): cur=line[i]
    out[i]=cur
ms=np.round(out*1000).astype(int); D=lambda v:[int(v[0]),*np.diff(v).astype(int).tolist()]
pack={"v":1,"end":round(float(tend),2),"print":[round(float(out[first]),2),round(float(out[-1]),2)],"start":start,"lines":D(ms),"axes":{},"events":[e if e[1]=="beep" else [round(e[0],2),*e[1:]] for e in ev]}
for a,q in tr.items():
    x,y=thin(*q,.012); pack["axes"][a]=[D(np.round(x*1000)),D(np.round(y*100))]; print(a,len(q[0]),"->",len(x))
if knob: pack["knob"]=knob
if any(signals.values()): pack["leds"]={k:sorted(v,key=lambda x:x[0]) for k,v in signals.items() if v}
if screens:
    pack["end"]=max(tend,last_time)
    pack["screens"]=screens
    for name,track in screens.items():
        data=json.dumps(track,separators=(",",":")).encode()
        print(f"{name}: {len(track['frames'])} pictures, {len(data)} -> {len(gzip.compress(data,9,mtime=0))} bytes gzipped")
OUT.mkdir(parents=True,exist_ok=True); (OUT/"run.json.gz").write_bytes(gzip.compress(json.dumps(pack,separators=(",",":")).encode(),9,mtime=0)); (OUT/"print.gcode.gz").write_bytes(gzip.compress("\n".join(L).encode(),9,mtime=0))
print({f.name:round(f.stat().st_size/1e6,2) for f in OUT.iterdir()},"MB")
