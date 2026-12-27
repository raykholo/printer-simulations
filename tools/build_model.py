#!/usr/bin/env python3
"""build_model.py POSES_DIR MACHINE.json OUT_DIR: a model for the viewer, from the CAD program's own answers.

POSES_DIR has model.glb (the machine at home) and poses.json (tools/poses.py made both: every part's place with each motor turned a bit).
Writes OUT_DIR/model.glb.gz and OUT_DIR/motion.json (one rule per part: which axis slides it, which motor spins it) and checks every rule
against the CAD program's own places. Then tools/wire_ends.py looks whether every wire reaches its part at both ends ("wires" in machine.json); if one doesn't, there is no
model.glb.gz, only model.glb.gz.refused, and the exit code is 1. Parts in "replace" get a plain shape of our own instead of the mesh. Needs numpy."""
import json,struct,sys,collections,gzip,re
from pathlib import Path
import numpy as np
D,MF,OUT=Path(sys.argv[1]),sys.argv[2],Path(sys.argv[3]); P=json.loads((D/"poses.json").read_text()); M=json.load(open(MF))
# no defaults: a guessed direction or ratio would look right and move wrong
_bad=[f'axes.{k}: "{f}" is missing ({w})' for k,x in (M.get("axes") or {}).items() if k!="e" for f,w in (("dir","the direction the part slides, such as [1, 0, 0]"),("deg_per_mm","degrees the motor's pulley or screw turns per mm")) if not x.get(f) and not (f=="deg_per_mm" and M.get("delta"))]
if not M.get("axes"): _bad=['"axes" is missing (x, y and z, each with dir and deg_per_mm)']
if _bad: sys.exit(f"{MF} isn't complete, see machine.axes in ADDING.md:\n  "+"\n  ".join(_bad))
b=(D/"model.glb").read_bytes(); n=struct.unpack("<I",b[12:16])[0]; G=json.loads(b[20:20+n]); BIN=b[28+n:]; N=G["nodes"]
def mat(x):
    if "matrix" in x: return np.array(x["matrix"],float).reshape(4,4).T
    a,b,c,w=x.get("rotation",[0,0,0,1]); m=np.eye(4)
    m[:3,:3]=[[1-2*(b*b+c*c),2*(a*b-c*w),2*(a*c+b*w)],[2*(a*b+c*w),1-2*(a*a+c*c),2*(b*c-a*w)],[2*(a*c-b*w),2*(b*c+a*w),1-2*(a*a+b*b)]]
    m[:3,:3]*=np.array(x.get("scale",[1,1,1])); m[:3,3]=x.get("translation",[0,0,0]); return m
def worlds(N):
    "path of names -> (index, place in mm, Z up); node 0 only turns the model for glTF"
    up={c:i for i,x in enumerate(N) for c in x.get("children",[])}; W={0:np.eye(4)}; seen=collections.Counter(); out={}
    def w(i):
        if i not in W: W[i]=w(up[i])@mat(N[i])
        return W[i]
    for i in range(1,len(N)):
        p=[]; j=i
        while j in up: p.append(N[j]["name"]); j=up[j]
        k="/".join(reversed(p)); seen[k]+=1; out[f"{k}#{seen[k]}"]=(i,w(i))
    return out
H=worlds(N); poses=[(p["axis"],p["v"],worlds(p["nodes"])) for p in P["poses"] if p["v"]]; first={}
for a,v,_ in poses: first.setdefault(a,v)               # the small turn that shows each turning axis; the others check it
def vec(R):
    a=np.arccos(np.clip((np.trace(R)-1)/2,-1,1)); v=np.array([R[2,1]-R[1,2],R[0,2]-R[2,0],R[1,0]-R[0,1]]); return np.degrees(a),v/np.linalg.norm(v)
def turn(d):
    g,u=vec(d[:3,:3]); t=d[:3,3]; t=t-u*(t@u); return g,u.round(9).tolist(),((t+np.cross(u,t)/np.tan(np.radians(g)/2))/2).round(5).tolist()
def spun(s,d):
    "the place after turning d degrees round this rule's axis"
    th=np.radians(d); u=np.array(s["axis"]); K=np.array([[0,-u[2],u[1]],[u[2],0,-u[0]],[-u[1],u[0],0]]); R=np.eye(3)+np.sin(th)*K+(1-np.cos(th))*K@K; c=np.array(s["at"]); T=np.eye(4); T[:3,:3]=R; T[:3,3]=c-R@c; return T
def moved(a,v): T=np.eye(4); T[:3,3]=np.array(M["axes"][a]["dir"])*v/M["axes"][a]["deg_per_mm"] if a!="e" else 0; return T
def rolling(k,W0,a):
    "the rule of a part that turns with axis a: standing still or riding along (a roller on its carriage), whichever fits the CAD at every pose"
    L=[(v,w[k][1]@np.linalg.inv(W0)) for b,v,w in poses if b==a and k in w]; best=None
    for ride in ([False,True] if a!="e" else [False]):
        D=[(v,np.linalg.inv(moved(a,v))@d if ride else d) for v,d in L]; g,u,c=turn(D[0][1]); s={"by":a,"axis":u,"at":c,"rate":g/D[0][0]}
        for v,d in sorted(D[1:],key=lambda t:abs(t[0])):  # a longer turn gives the ratio more exactly
            f=s["rate"]*v; R=spun(s,f)[:3,:3].T@d[:3,:3]; rest=np.degrees(np.arctan2(np.dot([R[2,1]-R[1,2],R[0,2]-R[2,0],R[1,0]-R[0,1]],u)/2,(np.trace(R)-1)/2)); s["rate"]=(f+rest)/v
        s["rate"]=round(float(s["rate"]),9); e=max(np.abs((spun(s,v*s["rate"])@W0-d@W0)[:3,3]).max()+np.abs((spun(s,v*s["rate"])-d)[:3,:3]).max()*5 for v,d in D)
        if best is None or e<best[0]-1e-3: best=(e,s,ride)
    return best[1:]
print("each axis moves, per unit of its joint:",{a:next((((w[k][1]-W0)[:3,3]/v).round(6).tolist() for k,(i,W0) in H.items() if "mesh" in N[i] and k in w and np.allclose(w[k][1][:3,:3],W0[:3,:3],atol=1e-5) and np.abs((w[k][1]-W0)[:3,3]).max()>.01),None) for a,v,w in poses if v==first[a]})
CAB=Path(MF).with_name("cables.json"); CAB=json.loads(CAB.read_text()) if CAB.exists() else []; live={c["name"] for c in CAB}   # cables that bend (tools/cables.py): the viewer draws them
parts=[]; worst=0; count=collections.Counter(); names={}
for k,(i,W0) in H.items():
    if "mesh" not in N[i]: continue
    name=N[i]["name"]; rides=M.get("rides",{}).get(name)   # a lead the CAD redraws at each pose, tied to what moves with these axes
    if name in live: continue
    if rides is None: rides=next((axes for pat,axes in M.get("ride_groups",{}).items() if re.search(pat,name)),None)
    r={"n":i,"name":name,"m":[round(float(v),6) for v in W0.T.ravel()],"slide":[]}
    if name.startswith(("Fan rotor","Fan frame")): r["name"]=name=k.split("/")[-3].split(":")[0]+name[3:9]      # the library fan: PLACE/Fan rotor:1/Fan rotor
    for f in M.get("fans",{}).values():                  # a rotor turns round its own Z (the export doesn't show joints inside a linked part)
        if f["rotor"]==name: r["spin"]={"by":f["by"],"axis":W0[:3,2].round(9).tolist(),"at":W0[:3,3].round(5).tolist(),"rate":1}
    # A known screw lead or a rotor split from a housing at export time.
    explicit=M.get("spins",{}).get(name)
    if explicit: r["spin"]=explicit
    SW=M.get("switches",[]); lever=next((s for s in SW if s["lever"]==name),None); button=next((s for s in SW if s["button"]==name),None)
    if button: r["button"]=SW.index(button)
    drawn=k in M.get("belongs_to_z",[])                  # redrawn by the CAD at each pose, not moved (a belt)
    if drawn: r["slide"]=["z"]
    if rides is not None: r["slide"]=list(rides); drawn=True
    for a,v,w in poses:
        if k not in w or rides is not None: continue
        d=w[k][1]@np.linalg.inv(W0); t=not np.allclose(d[:3,:3],np.eye(3),atol=1e-5)
        if not t and a in M["axes"] and a!="e" and np.abs(d[:3,3]).max()>.01 and a not in r["slide"] and not button: r["slide"].append(a)
        if t and v==first[a] and not lever and not explicit:
            s,ride=rolling(k,W0,a)
            if ride and a not in r["slide"]: r["slide"].append(a)
            if "spin" in r: r["spin"].setdefault("also",{})[a]=round(s["rate"]*float(np.sign(np.dot(s["axis"],r["spin"]["axis"]))),9)   # turned by a second axis too (CoreXY)
            else: r["spin"]=s
    if lever:
        a,v,w=next(p for p in poses if p[0]==lever["axis"] and p[1]<0 and not np.allclose(p[2][k][1],W0,atol=1e-5)); g,u,c=turn(w[k][1]@np.linalg.inv(W0)); r["spin"]={"by":f"lever{SW.index(lever)}","axis":u,"at":c,"rate":1}; r["slide"]=lever["rides"]
    if button: r["slide"]=button["rides"]
    path=re.sub(r"( ?\(\d+\)|[:#]\d+)+(?=/|$)","",k)      # without copy numbers
    if M.get("occurrence_names") and re.search(M["occurrence_names"],path): r["name"]=path.split("/")[-2]       # a shared body takes the name of its place: a screw of the removable fan and one of the frame
    if any("paths" in g for g in M.get("show",{}).values()): r["show"]=[n for n,g in M["show"].items() if re.search(g["paths"],path)]
    r["path"]=path; parts.append(r); count["+".join(r["slide"])+("/spin "+r["spin"]["by"] if "spin" in r else "")]+=1
    for a,v,w in poses:                                  # this rule against the CAD's own place at every pose
        if k not in w or lever or button or drawn or a not in M["axes"]: continue
        s=r.get("spin"); n8=s and (s["rate"] if s["by"]==a else s.get("also",{}).get(a)); T=spun(s,v*n8) if n8 else np.eye(4)
        if a in r["slide"]: T=moved(a,v)@T
        q=np.abs((T@W0-w[k][1])@np.array([[0,5,0,0],[0,0,5,0],[0,0,0,5],[1,1,1,1]]))[:3].max(); worst=max(worst,q)     # its own zero point and 5 mm out along each side
        if q>.02: print("differs",k,a,v,round(q,3))
# ---- a clean file: only meshes, no names from the CAD, plain shapes of our own for the parts in "replace"
def acc(i):
    a=G["accessors"][i]; v=G["bufferViews"][a["bufferView"]]
    if a["componentType"]==5120 and a.get("normalized") and a["type"]=="VEC3":
        raw=np.ndarray((a["count"],3),np.int8,BIN,v.get("byteOffset",0)+a.get("byteOffset",0),(v["byteStride"],1))
        return np.maximum(-1,raw.astype(np.float32)/127)
    T={5121:np.uint8,5126:np.float32,5125:np.uint32,5123:np.uint16}[a["componentType"]]; k={"SCALAR":1,"VEC3":3}[a["type"]]
    return np.frombuffer(BIN,T,a["count"]*k,v.get("byteOffset",0)+a.get("byteOffset",0)).reshape(-1,k)
def lathe(axis,rings,seg=32):
    "a closed turned shape; rings = (along the axis, radius) round its cross-section"
    A=np.linspace(0,2*np.pi,seg,endpoint=False); o=[(axis+1)%3,(axis+2)%3]; pos=[]; nor=[]; idx=[]
    for (z0,r0),(z1,r1) in zip(rings,rings[1:]+rings[:1]):
        if abs(z0-z1)+abs(r0-r1)<1e-9 or (r0==0 and r1==0): continue
        s=len(pos); nr,nz=(z1-z0),-(r1-r0); L=np.hypot(nr,nz); nr/=L; nz/=L
        for z,r in ((z0,r0),(z1,r1)):
            for a in A:
                p=[0]*3; p[axis]=z; p[o[0]]=r*np.cos(a); p[o[1]]=r*np.sin(a); q=[0]*3; q[axis]=nz; q[o[0]]=nr*np.cos(a); q[o[1]]=nr*np.sin(a); pos.append(p); nor.append(q)
        for j in range(seg):
            a,b_=s+j,s+(j+1)%seg; idx+=[a,b_,b_+seg,a,b_+seg,a+seg]
    return np.array(pos,np.float32),np.array(nor,np.float32),np.array(idx,np.uint32)
out=bytearray(); g2={"asset":{"version":"2.0","generator":"printer-simulations"},"scene":0,"scenes":[{"nodes":[]}],"nodes":[],"meshes":[],"materials":[],"accessors":[],"bufferViews":[],"buffers":[]}
for m in G["materials"]: m=dict(m); m.pop("name",None); g2["materials"].append(m)
def linear(h): return [round((c/12.92 if c<=.04045 else ((c+.055)/1.055)**2.4),4) for c in (int(h[i:i+2],16)/255 for i in (1,3,5))]
PAINT=[]                                                 # "paint" gives colours to a CAD file that has none: the first rule whose path matches
for c in M.get("paint",[]): PAINT.append((re.compile(c["paths"]),len(g2["materials"]))); g2["materials"].append({"pbrMetallicRoughness":{"baseColorFactor":linear(c["colour"])+[c.get("alpha",1)],"metallicFactor":c.get("metal",0),"roughnessFactor":c.get("rough",.6)}})
# Opt in per machine. Keep positions as floats for the viewer and wire measurements.
pack_normals=M.get("pack_normals",False)
if pack_normals:
    g2["extensionsUsed"]=g2["extensionsRequired"]=["KHR_mesh_quantization"]
def put(x,target,typ,normal=False):
    while len(out)%4: out.append(0)
    packed=normal and pack_normals
    if packed:
        # Normalized signed bytes, one padding byte per vertex (glTF alignment).
        x=np.pad(np.rint(x.clip(-1,1)*127).astype("i1"),((0,0),(0,1)))
    g2["bufferViews"].append({"buffer":0,"byteOffset":len(out),"byteLength":x.nbytes,"target":target}); a={"bufferView":len(g2["bufferViews"])-1,"componentType":{"int8":5120,"float32":5126,"uint32":5125,"uint16":5123}[str(x.dtype)],"count":len(x) if x.ndim>1 else x.size,"type":typ}
    if packed:
        g2["bufferViews"][-1]["byteStride"]=4
        a["normalized"]=True
    elif target==34962 and typ=="VEC3": a["min"]=[float(v) for v in x.min(0)]; a["max"]=[float(v) for v in x.max(0)]
    out.extend(x.tobytes()); g2["accessors"].append(a); return len(g2["accessors"])-1
# "join": the many small bodies of a bought part (a control board, a plug) become one part named by the rule's group; "keep" stays apart (an LED)
JOIN=M.get("join"); joined={}
if JOIN:
    rest=[]
    for p in parts:
        g=re.search(JOIN["paths"],p["path"]); ok=g and p["name"] not in JOIN.get("keep",[]) and not p["slide"] and "spin" not in p
        (joined.setdefault(g[1],[]) if ok else rest).append(p)
    parts[:]=rest
cache={}; replaced=collections.Counter()
for p in parts:
    me=N[p["n"]]["mesh"]; ink=next((i for x,i in PAINT if x.search(p["path"])),None); rule=next((r for r in M.get("replace",[]) if re.fullmatch(r["match"],p["name"]) and re.search(r.get("path",""),p["path"])),None); p.pop("path")
    if rule: p["name"]=rule["name"]; replaced[rule["name"]]+=1
    if (me,ink) not in cache:
        prims=[]
        for q in G["meshes"][me]["primitives"]:
            if rule: x,nn,ix=lathe(rule["axis"],[tuple(z) for z in rule["rings"]])
            else: x,nn,ix=acc(q["attributes"]["POSITION"]),acc(q["attributes"]["NORMAL"]),acc(q["indices"]).ravel()
            if ix.max()<65536: ix=ix.astype(np.uint16)
            prims.append({"attributes":{"POSITION":put(x,34962,"VEC3"),"NORMAL":put(nn,34962,"VEC3",normal=True)},"indices":put(ix,34963,"SCALAR"),"material":q.get("material",0) if ink is None else ink})
            if rule: break
        g2["meshes"].append({"primitives":prims}); cache[me,ink]=len(g2["meshes"])-1
    g2["nodes"].append({"name":p["name"],"mesh":cache[me,ink],"matrix":p["m"]}); p["n"]=len(g2["nodes"])-1
baked={}
for board in M.get("boards",[]):                         # "artwork": copper, mask and print of a real board as pictures (view/board.js) instead of its flat faces; the colours' numbers change with every export
    if not (art:=board.get("artwork")): continue
    ids=lambda f:{q["material"] for p in joined[board["part"]] if f(p["name"]) for q in G["meshes"][N[p["n"]]["mesh"]]["primitives"]}
    face,pad=tuple(art.pop("faces",["PCB","Silk"])),("Gold pads",); surface,pads,rest_=ids(lambda n:n.startswith(face)),ids(lambda n:n.startswith(pad)),ids(lambda n:not n.startswith(face+pad))
    if len(pads)!=1 or not surface or surface&(rest_|pads): sys.exit("artwork: the board's face, pads and components must have colours of their own")
    if art.pop("omit_faces",False):
        baked[board["part"]]=surface
    art.update(replaceMaterials=sorted(surface),padMaterial=pads.pop())
for name,ps in joined.items():
    by=collections.OrderedDict()
    for p in ps:
        T=np.array(p["m"]).reshape(4,4).T
        for q in G["meshes"][N[p["n"]]["mesh"]]["primitives"]:
            if name in baked and q["material"] in baked[name]: continue
            x,nn,ix=acc(q["attributes"]["POSITION"]),acc(q["attributes"]["NORMAL"]),acc(q["indices"]).ravel(); L=by.setdefault(q.get("material",0),[[],[],[],0])
            L[0].append((x@T[:3,:3].T+T[:3,3]).astype(np.float32)); L[1].append((nn@T[:3,:3].T).astype(np.float32)); L[2].append(ix.astype(np.uint32)+L[3]); L[3]+=len(x)
    prims=[{"attributes":{"POSITION":put(np.vstack(x),34962,"VEC3"),"NORMAL":put(np.vstack(nn),34962,"VEC3",normal=True)},"indices":put((lambda i:i.astype(np.uint16) if i.max()<65536 else i)(np.concatenate(ix)),34963,"SCALAR"),"material":k} for k,(x,nn,ix,_) in by.items()]
    g2["meshes"].append({"primitives":prims}); I=np.eye(4).ravel().tolist(); g2["nodes"].append({"name":name,"mesh":len(g2["meshes"])-1,"matrix":I}); r={"n":len(g2["nodes"])-1,"name":name,"m":I,"slide":[]}
    if "show" in ps[0]: r["show"]=ps[0]["show"]
    parts.append(r)
up=[1,0,0,0, 0,0,-1,0, 0,1,0,0, 0,0,0,1]; scale=[v*(.001 if k<12 else 1) for k,v in enumerate(up)]      # glTF wants metres, Y up
g2["nodes"].append({"name":M["title"],"matrix":scale,"children":list(range(len(parts)))}); g2["scenes"][0]["nodes"]=[len(g2["nodes"])-1]
while len(out)%4: out.append(0)
g2["buffers"]=[{"byteLength":len(out)}]; j=json.dumps(g2,separators=(",",":")).encode(); j+=b" "*(-len(j)%4)
glb=struct.pack("<4sII",b"glTF",2,28+len(j)+len(out))+struct.pack("<I4s",len(j),b"JSON")+j+struct.pack("<I4s",len(out),b"BIN\0")+bytes(out)
OUT.mkdir(parents=True,exist_ok=True); (OUT/"model.glb.gz").write_bytes(gzip.compress(glb,9,mtime=0)); M2={k:v for k,v in M.items() if k not in("spins","pack_normals","replace","paint","rides","ride_groups","join","wires","occurrence_names")}
(OUT/"motion.json").write_text(json.dumps({"machine":M2,"parts":parts,**({"cables":CAB} if CAB else {})},separators=(",",":")))
print(dict(count)); print(f"{len(parts)} parts, {len(poses)} poses; largest difference from the CAD {worst:.4f} mm; own shapes: {dict(replaced)}; {len(glb)/1e6:.1f} MB, packed {(OUT/'model.glb.gz').stat().st_size/1e6:.1f} MB")
sys.path.insert(0,str(Path(__file__).resolve().parent)); import wire_ends
bad=wire_ends.check(OUT,M)
if bad: (OUT/"model.glb.gz").rename(OUT/"model.glb.gz.refused"); sys.exit("REFUSED, wires that end in the air:\n"+"\n".join(bad))
