// Puts img/<slug>/video.mp4 second in the product's gallery in img/manifest.json, right after the lead
// (open-wallet) photo, which stays first. Replaces an earlier video entry. Called by add-video.sh.
// node scripts/videos/place-video.mjs <slug> [--remove]
import { readFileSync, writeFileSync } from "node:fs";
const [slug, flag] = process.argv.slice(2);
if (!slug) { console.error("usage: place-video.mjs <slug> [--remove]"); process.exit(1); }
const file = "img/manifest.json";
const manifest = JSON.parse(readFileSync(file, "utf8"));
const photos = (manifest[slug] || []).filter((ph) => !ph.video);
if (flag !== "--remove") {
  const lead = photos[0] || {};
  const entry = { src: `/img/${slug}/video-poster.jpg`, video: `/img/${slug}/video.mp4` };
  if (lead.color) entry.color = lead.color;
  // The alt names the piece the way its photos do: the lead photo's words up to the first comma.
  if (lead.alt) entry.alt = `${lead.alt.split(",")[0]}, video`;
  photos.splice(photos.length ? 1 : 0, 0, entry);
}
manifest[slug] = photos;
writeFileSync(file, JSON.stringify(manifest, null, 1) + "\n");
console.log(`${slug}: ${flag === "--remove" ? "video removed" : "video placed second"} (${photos.length} items)`);
