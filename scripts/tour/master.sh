#!/bin/sh
# master.sh <frames dir> <sound dir> <master dir> <web dir> <film>
# Writes a 1080p60 master for social and a light copy for the homepage.
set -e
F="$1/$5/%05d.jpg"; A="$2/$5.wav"
TAGS="-colorspace bt709 -color_primaries bt709 -color_trc bt709 -movflags +faststart"
YUV="in_range=full:out_range=tv:out_color_matrix=bt709"
# Oversampled limiter, so peaks between samples stay under -1 dBTP too.
LOUD="$(ffmpeg -hide_banner -nostats -i "$A" -af ebur128 -f null - 2>&1 | awk '/I:/{v=$2} END{printf "%.2f", -14 - v}')"
AF="volume=${LOUD}dB,aresample=192000,alimiter=limit=0.74:level=false:attack=2:release=60,aresample=48000"
ffmpeg -v error -y -framerate 60 -i "$F" -i "$A" -vf "scale=$YUV,format=yuv420p" -af "$AF" \
  -c:v libx264 -preset medium -crf 16 $TAGS -c:a aac -b:a 256k -shortest "$3/utilora-tour-$5.mp4"
ffmpeg -v error -y -i "$3/utilora-tour-$5.mp4" -vf "fps=30,scale=1440:810:flags=lanczos" \
  -c:v libx264 -preset slow -crf 25 -g 60 $TAGS -af volume=-2dB -c:a aac -b:a 96k "$4/$5.mp4"
