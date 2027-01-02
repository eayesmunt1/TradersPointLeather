import { loadCatalog } from "../lib/catalog.js";
import { NOT_FOUND, displayName, productHtml, relatedHtml, shopPageHtml } from "../../shop/product-html.js";
import { PRODUCT_SEO, SECTIONS, SITE, SUFFIX, breadcrumbs, productJsonLd, summary, withHead } from "../lib/seo.js";

const SLOT = /<div id="product"[^>]*>[\s\S]*?<\/div>/;
const html = (statusCode, body, drafts = false) => ({
  statusCode,
  headers: { "content-type": "text/html; charset=utf-8", "cache-control": drafts ? "no-store" : "public, max-age=30" },
  body,
});
// A draft preview is never indexed, whatever the shell says.
const NOINDEX = '<meta name="robots" content="noindex, nofollow">';
const withDraftTag = (page, drafts) => (drafts && !page.includes(NOINDEX) ? page.replace("</head>", `${NOINDEX}</head>`) : page);

// Serves its two section pages (wallets, belts) and /shop/<slug>: the product page rendered into the
// shell, or a real 404 for anything not in the catalog. A sold-out Ready to Ship piece keeps its page.
export async function handler(event) {
  const url = new URL(event.rawUrl);
  const drafts = url.searchParams.get("drafts") === "1";
  const slug = decodeURIComponent(url.pathname.replace(/^\/shop\/?/, "").replace(/\/$/, ""));

  // A section page: the listing shell with its own title, description and canonical, and its heading,
  // tabs and grid of pieces rendered here, so search engines and visitors without JavaScript see every
  // piece and its link. shop.js redraws the grid once the catalog loads. If the catalog cannot be read,
  // the page goes out as before and shop.js fills it.
  if (Object.hasOwn(SECTIONS, slug)) {
    const s = SECTIONS[slug];
    const [shell, manifest, catalog] = await Promise.all([
      fetch(`${url.origin}/shop/index.html`).then((r) => r.text()),
      fetch(`${url.origin}/img/manifest.json`).then((r) => r.json()).catch(() => ({})),
      loadCatalog({ drafts }).catch(() => null),
    ]);
    let page = withHead(shell, { title: `${s.title} \u2014 ${SUFFIX}`, description: s.description, path: `/shop/${slug}`, jsonLd: catalog ? breadcrumbs([[s.title, `/shop/${slug}`]]) : null, ogType: "website" });
    const listing = catalog ? shopPageHtml(slug, [...catalog.values()], manifest) : null;
    if (listing) {
      page = page
        .replace(/<h1 id="shop-title">[^<]*<\/h1>/, () => `<h1 id="shop-title">${listing.title}</h1>`)
        .replace(/<p class="lede" id="shop-lede" hidden><\/p>/, () => `<p class="lede" id="shop-lede">${listing.lede}</p>`)
        .replace(/<nav class="filters" id="shop-tabs" aria-label="Shop sections" hidden><\/nav>/, () => `<nav class="filters" id="shop-tabs" aria-label="Shop sections">${listing.tabs}</nav>`)
        .replace(/<div id="listing" aria-live="polite">[\s\S]*?<\/div>/, () => `<div id="listing" aria-live="polite">${listing.grid}</div>`);
    }
    return html(200, withDraftTag(page, drafts), drafts);
  }

  const [shell, manifest, catalog] = await Promise.all([
    fetch(`${url.origin}/shop/product.html`).then((r) => r.text()),
    fetch(`${url.origin}/img/manifest.json`).then((r) => r.json()).catch(() => ({})),
    loadCatalog({ drafts }).catch(() => null),
  ]);
  const p = catalog?.get(slug);
  const listed = p && slug !== "monogram";

  if (!catalog) return html(502, shell.replace(SLOT, () => `<div id="product"><h1>Unavailable</h1><p class="lede">The shop is unavailable right now. Please try again shortly.</p></div>`));
  if (!listed) {
    return html(
      404,
      shell
        .replace("<title>Product — Traders Point Leather</title>", "<title>Not found — Traders Point Leather</title>")
        .replace("</head>", `${NOINDEX}</head>`)
        .replace(SLOT, () => `<div id="product" data-missing>${NOT_FOUND}</div>`)
    );
  }
  const photos = manifest[slug] || p.images.map((src) => ({ src }));
  // A draft preview leaves "More like this" to shop.js, whose links keep ?drafts=1.
  const body = productHtml(p, { photos, monogram: catalog.get("monogram") }) + (drafts ? "" : relatedHtml(p, [...catalog.values()], manifest));
  // The same photos the page shows: a pre-built color shows that color's photos when there are any.
  const shown = p.build.color && photos.some((ph) => ph.color === p.build.color) ? photos.filter((ph) => ph.color === p.build.color) : photos;
  const images = shown.filter((ph) => !ph.video).slice(0, 3).map((ph) => (/^https?:/.test(ph.src) ? ph.src : `${SITE}${ph.src}`));
  const description = summary(p.description || `Handmade ${p.name}, made one at a time in Traders Point, Indiana.`);
  const seo = Object.hasOwn(PRODUCT_SEO, slug) ? PRODUCT_SEO[slug] : null;
  const page = withHead(shell, {
    title: seo ? seo.title : `${p.name} \u2014 ${SUFFIX}`,
    description: seo ? seo.description : description,
    path: `/shop/${p.slug}`,
    image: images[0],
    jsonLd: [
      productJsonLd(p, { name: displayName(p), description: p.description || description, images }),
      p.type === "belt" || p.type === "collar"
        ? breadcrumbs([["Belts and Dog Collars", "/shop/belts"], [seo ? seo.title : p.name, `/shop/${p.slug}`]])
        : breadcrumbs([["Wallets", "/shop/wallets"], [seo ? seo.title : p.name, `/shop/${p.slug}`]]),
    ],
  }).replace(SLOT, () => `<div id="product" data-ssr>${body}</div>`);
  return html(200, withDraftTag(page, drafts), drafts);
}
