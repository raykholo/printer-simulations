#!/usr/bin/env python3
"""clear_view.py models/NAME: which parts stand between the eye and the nozzle, for "clear" in machine.json.

Looks at the nozzle tip and the 12 mm above it from 45 places in front (up to 50 degrees to each side, 5 to 40 degrees from above) and counts how
often each part is the thing in the way. Parts that move with the nozzle are listed first: they are always there, so they belong in "clear".
Then put what you want gone in machine.json and run build_model.py again:

    "clear": {"hide": ["Covers"], "names": "^(Lower fan|Part fan)"}      groups of "show" to switch off, and more parts by name

--without "REGEX" leaves parts out, to see what is still in the way. Needs numpy."""
import argparse,collections,gzip,json,re,struct
from pathlib import Path
import numpy as np
a=argparse.ArgumentParser(description=__doc__,formatter_class=argparse.RawDescriptionHelpFormatter); a.add_argument("model",type=Path); a.add_argument("--without",default="(?!)"); a.add_argument("--front",default="0,-1",help="direction of the front in the model, x,y"); o=a.parse_args()
d=json.loads((o.model/"motion.json").read_text()); m=d["machine"]; tip=np.array(m["nozzle"],float)
b=gzip.decompress((o.model/"model.glb.gz").read_bytes()); n=struct.unpack("<I",b[12:16])[0]; G=json.loads(b[20:20+n]); B=b[28+n:]
T={5126:np.float32,5125:np.uint32,5123:np.uint16}; K={"SCALAR":1,"VEC3":3}
def acc(i): c=G["accessors"][i]; v=G["bufferViews"][c["bufferView"]]; return np.frombuffer(B,T[c["componentType"]],c["count"]*K[c["type"]],v.get("byteOffset",0)+c.get("byteOffset",0)).reshape(-1,K[c["type"]])
V,F,own,at=[],[],[],0
bounds=[]
for k,p in enumerate(d["parts"]):
    if re.search(o.without,p["name"]): continue
    N=G["nodes"][p["n"]]; M=np.array(N.get("matrix",np.eye(4).ravel()),float).reshape(4,4).T
    for q in G["meshes"][N["mesh"]]["primitives"]:
        x=acc(q["attributes"]["POSITION"])@M[:3,:3].T+M[:3,3]; f=acc(q["indices"]).reshape(-1,3).astype(int); bounds.append((x.min(0)-1e-6,x.max(0)+1e-6,len(own),len(own)+len(f))); V.append(x); F.append(f+at); own+= [k]*len(f); at+=len(x)
V=np.vstack(V).astype(float); F=np.vstack(F); A=V[F[:,0]]; E1=V[F[:,1]]-A; E2=V[F[:,2]]-A; own=np.array(own); fx,fy=map(float,o.front.split(",")); yaw0=np.arctan2(fy,fx); O,D=[],[]
for yaw in np.radians(np.linspace(-50,50,9)):
    for up in np.radians(np.linspace(5,40,5)):
        e=np.array([np.cos(up)*np.cos(yaw0+yaw),np.cos(up)*np.sin(yaw0+yaw),np.sin(up)])
        for h in (.3,4,8,12): O.append(tip+[0,0,h]+e*1000); D.append(-e)
O=np.array(O); block=collections.defaultdict(set)
lo,hi,first,last=map(np.array,zip(*bounds))
for r,(e,g) in enumerate(zip(O,D)):      # one look against every triangle (Moller-Trumbore)
    # Reject whole primitives before testing triangles. Clip the ray to
    # each bounding box, leaving parallel directions unconstrained inside.
    parallel=g==0
    a,b=(lo-e)/np.where(parallel,1,g),(hi-e)/np.where(parallel,1,g)
    near=np.maximum(0,np.where(parallel,-np.inf,np.minimum(a,b)).max(1))
    far=np.minimum(994,np.where(parallel,np.inf,np.maximum(a,b)).min(1))
    hits=(near<=far)&~(parallel&((lo>e)|(hi<e))).any(1)
    if not hits.any(): continue
    ix=np.concatenate([np.arange(i,j) for i,j in zip(first[hits],last[hits])])
    h=np.cross(g,E2[ix]); a_=(E1[ix]*h).sum(1); ok=np.abs(a_)>1e-12; f=np.where(ok,1/np.where(ok,a_,1),0); s_=e-A[ix]; u=f*(s_*h).sum(1); q=np.cross(s_,E1[ix]); v=f*(q@g); t=f*(E2[ix]*q).sum(1)
    for k in set(own[ix][ok&(u>=0)&(v>=0)&(u+v<=1)&(t>0)&(t<1000-6)]): block[k].add(r)      # 6 mm: the nozzle and the heater block themselves are what we want to see
seen=lambda s:len(s)/len(O)
free=set(range(len(O)))-set().union(*block.values()) if block else set(range(len(O))); print(f"{len(O)} looks; nothing in the way in {100*len(free)/len(O):.0f} %")
for k,s in sorted(block.items(),key=lambda x:("x" not in d["parts"][x[0]]["slide"],-len(x[1]))):
    if seen(s)>.02: print(f"  {100*seen(s):4.0f} %  {'with the nozzle' if 'x' in d['parts'][k]['slide'] else 'stands or rides'}  {d['parts'][k]['name']}")
