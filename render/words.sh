#!/bin/sh
# lays the words on the film, so that new words do not mean a new film:  render/words.sh <plate frames> <word frames> <out frames>
# Both come from scene.py, with --layer plate and --layer words. Frames without words are linked as they are.
set -e
mkdir -p "$3"
for p in "$1"/*.png; do
  n=$(basename "$p")
  if [ -f "$2/$n" ]; then
    ffmpeg -nostdin -y -loglevel error -i "$p" -i "$2/$n" -filter_complex "[0]format=gbrp[a];[1]format=gbrp,split[w][m];[m]colorlevels=rimax=0.875:gimax=0.875:bimax=0.875[m];[w]lutrgb=r=224:g=224:b=224[w];[a][w][m]maskedmerge,format=rgba" -frames:v 1 -update 1 "$3/$n"
  else ln -sf "$(cd "$1" && pwd)/$n" "$3/$n"; fi
done
