#!/usr/bin/env bash
# PW and CHROME as for tools/shoot.mjs. One output directory, no server.
set -eu
cd "$(dirname "$0")/../.."
export SHOOT_ROOT="${1:?absolute output folder}/site"
node tests/panel/model.mjs "$SHOOT_ROOT"
cp -r models/printrbot-play "$SHOOT_ROOT/models/"
cp -r sims/printrbot-play-benchy{,-stock} "$SHOOT_ROOT/sims/"
node tests/panel/matrix.mjs panel printrbot-play-benchy-stock printrbot-play-benchy
