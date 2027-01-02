#!/bin/sh
# Mayda buyumlar (make.py) va yirik xarita buyumlarini (maps.py) qayta yasaydi (~1 daqiqa). Ko'rik rasmlari kerak bo'lsa: sh art/props/run.sh --korik papka
B="${BLENDER:-/c/Program Files/Blender Foundation/Blender 5.3/blender.exe}"
D="$(dirname "$0")"
for f in make maps; do "$B" -b --factory-startup --python-exit-code 1 -P "$D/$f.py" -- "$@" || exit 1; done
