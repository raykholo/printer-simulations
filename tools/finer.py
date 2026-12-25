#!/usr/bin/env python3
"""finer.py OUT.glb COARSE.glb SIZE=FINE.glb [SIZE=FINE.glb ...]: one model from exports of the same design at several chords.
A mesh no longer than SIZE mm comes from that finer export (the first that fits), the others stay coarse: round holes, screw heads and lugs
get smooth edges without the big parts growing. Then use OUT.glb as model.glb for build_model.py. Needs numpy."""
import json,struct,sys
import numpy as np
def read(p): b=open(p,"rb").read(); n=struct.unpack("<I",b[12:16])[0]; return json.loads(b[20:20+n]),b[28+n:]
T={5126:np.float32,5125:np.uint32,5123:np.uint16}; K={"SCALAR":1,"VEC3":3}
def acc(G,B,i): a=G["accessors"][i]; v=G["bufferViews"][a["bufferView"]]; return np.frombuffer(B,T[a["componentType"]],a["count"]*K[a["type"]],v.get("byteOffset",0)+a.get("byteOffset",0)).reshape(-1,K[a["type"]])
G,B=read(sys.argv[2]); F=[(float(s),*read(p)) for s,p in (a.split("=",1) for a in sys.argv[3:])]
for _,g,_b in F: assert [n.get("name") for n in g["nodes"][1:]]==[n.get("name") for n in G["nodes"][1:]],"not the same design"
node={n["mesh"]:k for k,n in reversed(list(enumerate(G["nodes"]))) if "mesh" in n}   # a mesh is found again by the part that uses it
out=bytearray(); views=[]; accs=[]; used={}
def put(x,a0):
    while len(out)%4: out.append(0)
    views.append({"buffer":0,"byteOffset":len(out),"byteLength":x.nbytes}); a={"bufferView":len(views)-1,"componentType":{v:k for k,v in T.items()}[x.dtype.type],"count":len(x),"type":a0["type"]}
    if a0["type"]=="VEC3": a["min"]=[float(v) for v in x.min(0)]; a["max"]=[float(v) for v in x.max(0)]
    out.extend(x.tobytes()); accs.append(a); return len(accs)-1
for i,m in enumerate(G["meshes"]):
    if i not in node: continue
    P=np.vstack([acc(G,B,q["attributes"]["POSITION"]) for q in m["primitives"]]); L=float(np.linalg.norm(np.ptp(P,axis=0)))
    s,g,b=next(((s,g,b) for s,g,b in F if L<=s),(0,G,B)); used[s]=used.get(s,0)+1; m["primitives"]=[{**q,"attributes":{k:put(acc(g,b,j),g["accessors"][j]) for k,j in q["attributes"].items() if k in("POSITION","NORMAL")},"indices":put(acc(g,b,q["indices"]),g["accessors"][q["indices"]])} for q in g["meshes"][g["nodes"][node[i]]["mesh"]]["primitives"]]
while len(out)%4: out.append(0)
G["accessors"],G["bufferViews"],G["buffers"]=accs,views,[{"byteLength":len(out)}]; j=json.dumps(G,separators=(",",":")).encode(); j+=b" "*(-len(j)%4)
open(sys.argv[1],"wb").write(struct.pack("<4sII",b"glTF",2,28+len(j)+len(out))+struct.pack("<I4s",len(j),b"JSON")+j+struct.pack("<I4s",len(out),b"BIN\0")+bytes(out)); print("meshes from each export, by size limit (0 = coarse):",used,"%.1f MB"%((28+len(j)+len(out))/1e6))
