// Makes the small WebP copies the shop grid tiles load: img/<slug>/tile/<name>-600.webp and -800.webp
// for every photo in img/manifest.json (and a -160.webp for the product page thumbnails), plus each img/<slug>/tile.jpg (600 only: it is 600 wide).
// The originals are never touched; product pages keep using them.
//
// The encoding runs in a browser, since Chromium's WebP encoder needs nothing installed:
//   node scripts/tiles/make-tiles.mjs      then open http://127.0.0.1:8733/ and wait for "Done".
// Copies that already exist are kept; add ?force=1 to the page address to remake them all.
import http from "node:http";
import { readFile, writeFile, mkdir, readdir, access } from "node:fs/promises";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..");
const OUT = /^img\/[\w./-]+\/tile\/[\w-]+-(160|600|800)\.webp$/;

async function jobs() {
  const manifest = JSON.parse(await readFile(path.join(ROOT, "img/manifest.json"), "utf8"));
  const srcs = new Set(Object.values(manifest).flat().map((p) => p.src).filter((s) => /^\/img\/.+\.jpe?g$/i.test(s)));
  for (const d of await readdir(path.join(ROOT, "img"))) {
    try { await access(path.join(ROOT, "img", d, "tile.jpg")); srcs.add(`/img/${d}/tile.jpg`); } catch {}
  }
  return [...srcs].map((src) => {
    const m = /^\/(img\/.+\/)([^/]+)\.jpe?g$/i.exec(src);
    const widths = m[2] === "tile" ? [600] : [160, 600, 800];
    return { src, out: widths.map((w) => ({ w, path: `${m[1]}tile/${m[2]}-${w}.webp` })) };
  });
}

const PAGE = `<!DOCTYPE html><meta charset="utf-8"><title>Tile copies</title><pre id="log">Working…\n</pre><script>
(async () => {
  const log = (t) => (document.getElementById('log').textContent += t + '\\n');
  const force = new URLSearchParams(location.search).get('force') === '1';
  const list = await (await fetch('/jobs')).json();
  let made = 0, kept = 0;
  for (const j of list) {
    const blob = await (await fetch(j.src)).blob();
    for (const o of j.out) {
      if (!force && (await fetch('/' + o.path, { method: 'HEAD' })).ok) { kept++; continue; }
      const bmp = await createImageBitmap(blob, { resizeWidth: o.w, resizeQuality: 'high' });
      const c = new OffscreenCanvas(bmp.width, bmp.height);
      c.getContext('2d').drawImage(bmp, 0, 0);
      const webp = await c.convertToBlob({ type: 'image/webp', quality: 0.84 });
      const r = await fetch('/save?path=' + encodeURIComponent(o.path), { method: 'POST', body: webp });
      if (!r.ok) throw new Error('save failed: ' + o.path);
      made++;
      log(o.path + '  ' + bmp.width + 'x' + bmp.height + '  ' + Math.round(webp.size / 1024) + ' KB');
    }
  }
  log('Done: ' + made + ' made, ' + kept + ' already there.');
})().catch((e) => { document.getElementById('log').textContent += 'FAILED: ' + e.message; });
</script>`;

const TYPES = { ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".json": "application/json" };
http.createServer(async (req, res) => {
  const u = new URL(req.url, "http://x");
  try {
    if (u.pathname === "/") { res.writeHead(200, { "content-type": "text/html" }); return res.end(PAGE); }
    if (u.pathname === "/jobs") { res.writeHead(200, { "content-type": "application/json" }); return res.end(JSON.stringify(await jobs())); }
    if (u.pathname === "/save" && req.method === "POST") {
      const rel = u.searchParams.get("path") || "";
      if (!OUT.test(rel) || rel.includes("..")) { res.writeHead(400); return res.end("bad path"); }
      const chunks = []; for await (const c of req) chunks.push(c);
      await mkdir(path.join(ROOT, path.dirname(rel)), { recursive: true });
      await writeFile(path.join(ROOT, rel), Buffer.concat(chunks));
      res.writeHead(200); return res.end("ok");
    }
    const rel = decodeURIComponent(u.pathname).replace(/^\/+/, "");
    if (!rel.startsWith("img/") || rel.includes("..")) { res.writeHead(404); return res.end(); }
    const buf = await readFile(path.join(ROOT, rel));
    res.writeHead(200, { "content-type": TYPES[path.extname(rel).toLowerCase()] || "application/octet-stream" });
    res.end(req.method === "HEAD" ? undefined : buf);
  } catch { res.writeHead(404); res.end(); }
}).listen(8733, "127.0.0.1", () => console.log("Open http://127.0.0.1:8733/"));
