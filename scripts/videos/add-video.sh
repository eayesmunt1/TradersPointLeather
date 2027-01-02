#!/bin/sh
# Adds a product video to a product page: scripts/videos/add-video.sh <video file> <product slug>
#
# Writes img/<slug>/video.mp4 (H.264, no sound, at most 1280 px on its long side, about 1 to 2 MB)
# and img/<slug>/video-poster.jpg (its still frame), then puts the video second in that product's
# gallery in img/manifest.json, right after the lead photo (owner, Jan 1). Running it again for the
# same slug replaces the video. Uses ffmpeg where it is installed, and macOS's own avconvert,
# qlmanage and sips where it is not. Run from the repo root. See scripts/videos/README.md.
set -eu
src=${1:?usage: add-video.sh <video file> <product slug>}
slug=${2:?usage: add-video.sh <video file> <product slug>}
[ -f "$src" ] || { echo "no such file: $src" >&2; exit 1; }
[ -d "img/$slug" ] || { echo "no folder img/$slug: is $slug a product slug, and are you at the repo root?" >&2; exit 1; }
out="img/$slug/video.mp4"
poster="img/$slug/video-poster.jpg"

if command -v ffmpeg >/dev/null 2>&1; then
  size="scale='trunc(min(1,1280/max(iw,ih))*iw/2)*2':'trunc(min(1,1280/max(iw,ih))*ih/2)*2'"
  # iPhone video is often HDR. Tone-map it to ordinary colour, or it plays washed out in browsers.
  trc=$(ffprobe -v error -select_streams v:0 -show_entries stream=color_transfer -of csv=p=0 "$src" || true)
  case "$trc" in
    arib-std-b67|smpte2084)
      vf="zscale=t=linear:npl=100,format=gbrpf32le,zscale=p=bt709,tonemap=hable:desat=0,zscale=t=bt709:m=bt709:r=tv,format=yuv420p,$size" ;;
    *) vf="$size,format=yuv420p" ;;
  esac
  ffmpeg -hide_banner -loglevel error -y -i "$src" -vf "$vf,fps=30" -an -c:v libx264 -preset slow -crf 28 \
    -profile:v high -color_primaries bt709 -color_trc bt709 -colorspace bt709 -movflags +faststart "$out"
  ffmpeg -hide_banner -loglevel error -y -ss 0.5 -i "$out" -frames:v 1 -q:v 3 "$poster"
elif command -v avconvert >/dev/null 2>&1; then
  # macOS without ffmpeg. The preset fits the video inside 1280x720 or 720x1280 and keeps its shape.
  avconvert --source "$src" --output "$out" --preset Preset1280x720 --replace >/dev/null
  tmp=$(mktemp -d)
  qlmanage -t -s 1280 -o "$tmp" "$out" >/dev/null 2>&1
  sips -s format jpeg -s formatOptions 80 "$tmp/$(basename "$out").png" --out "$poster" >/dev/null
  rm -r "$tmp"
else
  echo "needs ffmpeg, or macOS's avconvert" >&2; exit 1
fi

node scripts/videos/place-video.mjs "$slug"
ls -l "$out" "$poster"
