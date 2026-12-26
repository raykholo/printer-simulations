#!/usr/bin/env bash
# cut.sh FRAMESDIR OUT.mp4 [END.png]: all frames, then the end card, 1920x1080 at 30 fps
set -euo pipefail; N=$(ls "$1"/*.jpg | wc -l); A=$(basename "$(ls "$1"/*.jpg | head -1)" .jpg); at(){ python3 -c "print(round($N/30+$1,3))"; }
if [ $# -lt 3 ]; then exec ffmpeg -y -v error -framerate 30 -start_number $((10#$A)) -i "$1/%05d.jpg" -vf "scale=1920:1080:flags=lanczos,fade=in:0:12,format=yuv420p" -c:v libx264 -preset slow -crf 16 -movflags +faststart "$2"; fi
ffmpeg -y -v error -framerate 30 -start_number $((10#$A)) -i "$1/%05d.jpg" -loop 1 -framerate 30 -t 3.5 -i "$3" -filter_complex "[0]scale=1920:1080:flags=lanczos,format=yuv444p,fade=in:0:12,settb=1/30[a];[1]scale=1920:1080,format=yuv444p,settb=1/30[b];[a][b]xfade=transition=fade:duration=0.5:offset=$(at -0.5),fade=t=out:st=$(at 2.5):d=0.5,format=yuv420p" -c:v libx264 -preset slow -crf 16 -movflags +faststart "$2"
