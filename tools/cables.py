#!/usr/bin/env python3
"""cables.py DESIGN.sc JOBS.json OUT.json: the shape of every live cable (a SolidCraft route with a length) over the travel of the axis that bends it.

JOBS.json: [{"name": body, "by": axis, "joint": motor joint, "deg_per_mm": n, "from": mm, "to": mm, "rides": [axes that carry it whole],
             "start": [point, direction], "end": point, "start_moves": true if the start moves with "by", else the end, "length": mm, "radius": mm}]
SolidCraft solves each shape; this traces the middle of the tube it draws. Needs numpy and trimesh."""
import json,subprocess,sys,tempfile
import numpy as np,trimesh
sc,jobs,out=sys.argv[1:4]; N,STEPS=49,17; UNIT={"x":0,"y":1,"z":2}; res=[]
def ring(s,t):
    "of all closed cuts through the plane (a looped cable is cut more than once), the one round the point t"
    K,i=np.unique(s.reshape(-1,3).round(4),axis=0,return_inverse=True); i=i.reshape(-1,2); from_=np.arange(len(K))
    while True:                                          # segments that share an end belong to one cut
        lo=np.minimum(from_[i[:,0]],from_[i[:,1]]); new=from_.copy(); np.minimum.at(new,i[:,0],lo); np.minimum.at(new,i[:,1],lo); new=new[new]
        if (new==from_).all(): break
        from_=new
    g=from_[i[:,0]]; return min((s[g==k] for k in np.unique(g)),key=lambda q:np.linalg.norm(q.mean((0,1))-t))
def trace(f,p,d,end,L,near):
    m=trimesh.load(f,force="mesh"); V=m.vertices*1000; m=trimesh.Trimesh(np.c_[V[:,0],-V[:,2],V[:,1]],m.faces); m.merge_vertices(); P=[p]; d=d/np.linalg.norm(d); run=0
    while run<L-2:                                       # cut the tube 1 mm further on, take the middle of the cut
        t=P[-1]+d; s=trimesh.intersections.mesh_plane(m,d,t); s=ring(s,t) if len(s) else s; s=s[np.linalg.norm(s.mean(1)-t,axis=1)<near] if len(s) else s
        if len(s)<4: raise SystemExit(f"{f}: lost the tube after {run:.0f} mm")
        w=np.linalg.norm(s[:,1]-s[:,0],axis=1); c=(s.mean(1)*w[:,None]).sum(0)/w.sum(); q=c-P[-1]; run+=np.linalg.norm(q); d=q/np.linalg.norm(q)*.7+d*.3; d/=np.linalg.norm(d); P.append(c)
    P=np.array(P+[end]); l=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))]
    if abs(l[-1]-L)>3: print(f"{f}: traced {l[-1]:.1f} mm of {L}")
    return np.c_[[np.interp(np.linspace(0,l[-1],N),l,P[:,k]) for k in range(3)]].T
with tempfile.TemporaryDirectory() as T:
    for n,j in enumerate(json.load(open(jobs))):
        at=np.linspace(j["from"],j["to"],STEPS); C=[]
        for i,v in enumerate(at): C+=[{"command":"joint.drive","params":{"joint":j["joint"],"values":[v*j["deg_per_mm"]]}}]*2+[{"command":"file.export","params":{"path":f"{T}/{n}-{i}.glb","format":"glb","chord":.03,"bodies":[j["name"]]}}]
        json.dump({"commands":C},open(f"{T}/run.json","w")); r=subprocess.run(["solidcraft-cli","run",f"{T}/run.json","--in",sc],capture_output=True,text=True)
        if r.returncode: sys.exit(r.stderr[-900:])
        L=[]
        for i,v in enumerate(at):
            o=np.eye(3)[UNIT[j["by"]]]*v; a,b=np.array(j["start"][0],float),np.array(j["end"],float); a,b=(a+o,b) if j["start_moves"] else (a,b+o)
            L.append(trace(f"{T}/{n}-{i}.glb",a,np.array(j["start"][1],float),b,j["length"],j["radius"]*1.6).round(2).tolist())
        res.append({"name":j["name"],"by":j["by"],"slide":j["rides"],"radius":j["radius"],"colour":j.get("colour","#1b1b1d"),"at":at.round(3).tolist(),"lines":L}); print(j["name"],"done")
json.dump(res,open(out,"w"),separators=(",",":"))
