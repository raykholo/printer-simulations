#!/usr/bin/env python3
"""cables.py DESIGN.sc JOBS.json OUT.json: the shape of every live cable (a SolidCraft route with a length) over the travel of the axis that bends it.

JOBS.json: [{"name": body, "by": axis, "joint": motor joint, "deg_per_mm": n, "from": mm, "to": mm, "rides": [axes that carry it whole],
             "start": [point, direction], "end": point, "start_moves": true if the start moves with "by", else the end, "length": mm, "radius": mm}]
SolidCraft solves each shape; this traces the middle of the tube it draws. Needs numpy and trimesh."""
import json,subprocess,sys,tempfile
import numpy as np,trimesh
N,STEPS=49,17; UNIT={"x":0,"y":1,"z":2}; res=[]
def ring(s,t):
    "of all closed cuts through the plane (a looped cable is cut more than once), the one round the point t"
    K,i=np.unique(s.reshape(-1,3).round(4),axis=0,return_inverse=True); i=i.reshape(-1,2); from_=np.arange(len(K))
    while True:                                          # segments that share an end belong to one cut
        lo=np.minimum(from_[i[:,0]],from_[i[:,1]]); new=from_.copy(); np.minimum.at(new,i[:,0],lo); np.minimum.at(new,i[:,1],lo); new=new[new]
        if (new==from_).all(): break
        from_=new
    g=from_[i[:,0]]; return min((s[g==k] for k in np.unique(g)),key=lambda q:np.linalg.norm(q.mean((0,1))-t))
def trace(f,p,d,end,L,near,step=1):
    if isinstance(f,trimesh.Trimesh):
        m=f
    else:
        m=trimesh.load(f,force="mesh"); V=m.vertices*1000; m=trimesh.Trimesh(np.c_[V[:,0],-V[:,2],V[:,1]],m.faces)
    if step<=0: raise ValueError("step must be positive")
    m.merge_vertices(); P=[p]; d=d/np.linalg.norm(d); run=0
    while run<L-2*step:                                       # cut the tube further on, take the middle of the cut
        t=P[-1]+step*d; s=trimesh.intersections.mesh_plane(m,d,t); s=ring(s,t) if len(s) else s; s=s[np.linalg.norm(s.mean(1)-t,axis=1)<near] if len(s) else s
        if len(s)<4: raise SystemExit(f"{f}: lost the tube after {run:.0f} mm")
        w=np.linalg.norm(s[:,1]-s[:,0],axis=1); c=(s.mean(1)*w[:,None]).sum(0)/w.sum(); q=c-P[-1]; run+=np.linalg.norm(q); d=q/np.linalg.norm(q)*.7+d*.3; d/=np.linalg.norm(d); P.append(c)
    P=np.array(P+[end]); l=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))]
    if abs(l[-1]-L)>3: print(f"{f}: traced {l[-1]:.1f} mm of {L}")
    return np.c_[[np.interp(np.linspace(0,l[-1],N),l,P[:,k]) for k in range(3)]].T

def grid_job(j, directory, sc=None, row=None):
    """Use one or two axes, outermost first. Pre-exported jobs can
    share a mesh export for every cable in the same pose."""
    from itertools import product
    axes=j.get("grid",[j])
    ticks=[np.linspace(a["from"],a["to"],a.get("steps",7 if len(axes)>1 else STEPS)) for a in axes]
    points=list(product(*ticks))
    paths=[j.get("samples",directory+"/{i}.glb").format(i=i) for i in range(len(points))]
    if row is not None:
        if len(axes)!=2 or "samples" not in j: raise ValueError("rows require a sampled grid")
        cells=slice(row*len(ticks[1]),(row+1)*len(ticks[1]))
        points,paths=points[cells],paths[cells]
        ticks[0]=ticks[0][row:row+1]
    if "samples" not in j:
        commands=[]
        for values,path in zip(points,paths):
            for a,v in zip(axes,values):
                commands.extend([{"command":"joint.drive","params":{"joint":a["joint"],"values":[v*a["deg_per_mm"]]}}]*2)
            commands.append({"command":"file.export","params":{"path":path,"format":"glb","chord":.03,"bodies":[j["name"]]}})
        with open(directory+"/run.json","w") as stream:
            json.dump({"commands":commands},stream)
        subprocess.run(["solidcraft-cli","run",directory+"/run.json","--in",sc],check=True)
    lines=[]
    for values,path in zip(points,paths):
        start=np.array(j["start"][0],float)
        end=np.array(j["end"],float)
        for a,v in zip(axes,values):
            offset=np.eye(3)[UNIT[a["by"]]]*v*a.get("sign",1)
            if a.get("start_moves",j.get("start_moves")): start+=offset
            else: end+=offset
        if "samples" in j:
            scene=trimesh.load_scene(path)
            mesh=scene.geometry[j["name"]]
            # Route meshes in a shared export are in the CAD frame.
            path=mesh
        lines.append(trace(path,start,np.array(j["start"][1],float),end,j["length"],j["radius"]*1.6,j.get("step",1)))
    shape=[len(t) for t in ticks]+[N,3]
    result=dict(name=j["name"],slide=j["rides"],radius=j["radius"],colour=j.get("colour","#1b1b1d"),
                lines=np.array(lines).reshape(shape).round(2).tolist())
    grid=[dict(by=a["by"],at=t.round(3).tolist()) for a,t in zip(axes,ticks)]
    if len(grid)==1: result.update(grid[0])
    else: result["grid"]=grid
    return result

if __name__=="__main__":
    sc,jobs,out=sys.argv[1:4]
    with tempfile.TemporaryDirectory() as directory:
        for j in json.load(open(jobs)):
            res.append(grid_job(j,directory,sc))
            print(j["name"],"done")
    json.dump(res,open(out,"w"),separators=(",",":"))
