import { loadCatalog } from "../lib/catalog.js";

const ORIGIN = "https://traderspointleather.com";
// lastmod: seconds since 1970, from Stripe; left out where nothing says when the page changed.
const day = (secs) => new Date(secs * 1000).toISOString().slice(0, 10);
const url = (loc, priority, lastmod) =>
  `  <url>\n    <loc>${ORIGIN}${loc}</loc>\n${lastmod ? `    <lastmod>${day(lastmod)}</lastmod>\n` : ""}    <priority>${priority}</priority>\n  </url>`;

// /sitemap.xml: the pages that are always there, plus the shop and every published product
// once SHOP_PUBLIC is true in shop-config.js. A sold Ready to Ship piece keeps its page, so
// it stays listed. Products flagged needs_review are not in the catalog, so never listed.
export async function handler(event) {
  const origin = process.env.SITE_URL || process.env.URL || new URL(event.rawUrl).origin;
  const config = await fetch(`${origin}/shop-config.js`).then((r) => r.text()).catch(() => "");
  const isPublic = /SHOP_PUBLIC\s*=\s*true/.test(config);

  const urls = [url("/", "1.0"), ...["shipping", "returns", "privacy", "terms"].map((p) => url(`/${p}`, "0.3"))];
  if (isPublic) {
    const catalog = await loadCatalog().catch(() => new Map());
    const products = [...catalog.values()].filter((p) => p.slug !== "monogram");
    // A section page changed when any piece on it last did.
    const newest = (list) => Math.max(0, ...list.map((p) => p.updated || 0)) || null;
    const strap = (p) => p.type === "belt" || p.type === "collar";
    urls.push(url("/shop/wallets", "0.8", newest(products.filter((p) => !strap(p)))));
    urls.push(url("/shop/belts", "0.8", newest(products.filter(strap))));
    for (const p of products.sort((a, b) => (a.slug < b.slug ? -1 : 1))) {
      urls.push(url(`/shop/${encodeURIComponent(p.slug)}`, "0.7", p.updated));
    }
  }
  return {
    statusCode: 200,
    headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "public, max-age=3600" },
    body: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`,
  };
}
