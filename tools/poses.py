#!/usr/bin/env python3
"""poses.py DESIGN.sc OUT_DIR AXIS=JOINT:DEGREES,DEGREES...    e.g.  x=592:5,-300,439 y=590:5,300 z=588:5,20000 e=593:5,90
Asks SolidCraft where every part stands with each motor joint turned; writes model.glb and poses.json for build_model.py.
The first value of each axis must be 5 (degrees): the turning axes are read from it."""
import json,struct,subprocess,sys,os
f,out=sys.argv[1:3]; os.makedirs(out,exist_ok=True); out=os.path.abspath(out); C=lambda c,**p:dict(command=c,params=p)
cmds=[C("file.export",path=out+"/model.glb",format="glb",chord=0.08)]; key=[]
for a in sys.argv[3:]:
    ax,r=a.split("="); j,v=r.split(":")
    for d in [*map(float,v.split(",")),0]: p=f"{out}/p_{ax}_{d:g}.glb"; cmds+=[C("joint.drive",joint=int(j),values=[d]),C("file.export",path=p,format="glb",chord=2)]; key.append((ax,d,p))
json.dump({"commands":cmds},open(out+"/run.json","w")); r=subprocess.run(["solidcraft-cli","run",out+"/run.json","--in",f],capture_output=True,text=True)
if r.returncode: sys.exit(r.stderr[-900:])
def nodes(p): b=open(p,"rb").read(); n=struct.unpack("<I",b[12:16])[0]; return json.loads(b[20:20+n])["nodes"]
json.dump({"poses":[dict(axis=a,v=v,nodes=nodes(p)) for a,v,p in key]},open(out+"/poses.json","w"))
