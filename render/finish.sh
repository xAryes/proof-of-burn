#!/bin/sh
# frames -> master mp4 (bloom and film grain) and a gif under X's 15 MB: render/finish.sh <frames dir> <out name without extension> [fps]
F=${3:-60}
LOOK="format=gbrp,split[a][b];[b]gblur=sigma=26[c];[a][c]blend=all_mode=screen:all_opacity=0.10,noise=alls=9:allf=t"
ffmpeg -y -loglevel error -framerate "$F" -pattern_type glob -i "$1/*.png" -filter_complex "[0]$LOOK,format=yuv420p" -c:v libx264 -crf 17 -preset slow -movflags +faststart "$2.mp4"
# the palette comes from the seconds where the card is in front, or the greys of the glass take every colour
ffmpeg -y -loglevel error -framerate "$F" -pattern_type glob -i "$1/*.png" -vf "select='between(t,3.5,7.4)',fps=6,scale=480:-1,palettegen=max_colors=160:stats_mode=full" -frames:v 1 -update 1 "$2.palette.png"
ffmpeg -y -loglevel error -framerate "$F" -pattern_type glob -i "$1/*.png" -i "$2.palette.png" -filter_complex "[0]fps=${GIF_FPS:-20},scale=${GIF_SIZE:-440}:-1:flags=lanczos[y];[y][1]paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle" "$2.gif"
rm -f "$2.palette.png"
