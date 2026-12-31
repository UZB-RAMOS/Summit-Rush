#!/bin/sh
# Yo'l bo'yi va garaj buyumlarini qayta yasaydi (~15 soniya). Ko'rik rasmlari kerak bo'lsa: sh art/props/run.sh --korik papka
"${BLENDER:-/c/Program Files/Blender Foundation/Blender 5.3/blender.exe}" -b --factory-startup --python-exit-code 1 -P "$(dirname "$0")/make.py" -- "$@"
