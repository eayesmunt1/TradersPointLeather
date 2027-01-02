# Product videos

Product videos are hosted on the site itself, not on Vimeo (owner, Jan 1). Each is a small MP4 under
`img/<slug>/` with a still frame, shown second in the product's gallery, right after the lead photo.
It plays muted and looped while its slide is in view, with no controls and no play button
(owner, Dec 28). Where a phone blocks autoplay, the still frame stays.

## Adding or swapping a video

1. The owner drops the video in `~/Desktop/Website Videos` on the Mac, named by product
   (for example `sparrowv2-cavalier.mov`).
2. Work out the product's slug (the folder name under `img/`). Where one name fits several
   colours, look at the video's frames to pick the colour, and ask the owner only if it is unclear.
3. On a branch cut from `origin/main`, at the repo root:
   `scripts/videos/add-video.sh "$HOME/Desktop/Website Videos/sparrowv2-cavalier.mov" sparrow-horween-cavalier-whiskey`
4. Look at the poster frame and the file size (aim for under 3 MB). Commit the MP4, the JPEG and
   `img/manifest.json`, push, and open a pull request for the deploy preview.
5. Move the processed file into `~/Desktop/Website Videos/Done`.
6. Nothing merges until the owner says "Merge and deploy" for that change.

To take a video off a page: `node scripts/videos/place-video.mjs <slug> --remove` and delete its two files.
