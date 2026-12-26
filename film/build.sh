#!/usr/bin/env bash
# build.sh: this repository's site -> film/out/site, a copy whose viewer hands the film every cover and screw on its own
set -euo pipefail; cd "$(dirname "$0")"; SIM=printrbot-play-benchy-stock; O=out/site
rm -rf $O; mkdir -p $O/models $O/sims; cp -r ../view $O/; cp -r ../models/printrbot-play $O/models/; cp -r ../sims/$SIM $O/sims/; cp ../simulations.json $O/ 2>/dev/null || true; cp film.js $O/view/
python3 - $O/view/viewer.js <<'P'
import sys
p=sys.argv[1]; s=open(p,encoding="utf-8").read()
def swap(a,b):
    global s
    if s.count(a)!=1: sys.exit(f"viewer.js has changed: {a!r} is there {s.count(a)} times, build.sh expects it once")
    s=s.replace(a,b)
swap("const own=p.spin||","const own=/Side-[RL] v|Play Top v|Mini Shroud|(Panel|Shroud|Spool holder) screw|Panel nut|S-M3-1ZI|Spool Holder/.test(p.name)||p.spin||")
swap("window.sim={","window.sim={S,everything,pose,bed,fanAngle,box,mats,shine,grow,count,beadT,tip,layers,AX,pm,plastic,beads,")
open(p,"w",encoding="utf-8").write(s)
P
echo "built $O"
