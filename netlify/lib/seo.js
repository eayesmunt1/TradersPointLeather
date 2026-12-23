// Head tags for the server-rendered shop pages: title, description, canonical, social cards
// and, on product pages, Product + Offer structured data.
export const SITE = "https://traderspointleather.com";
export const SUFFIX = "Handmade in Traders Point, Indiana | Traders Point Leather";

const attr = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
const text = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;");
// A search-result length description from free text: one line, cut at a word near 155 characters.
export function summary(s, max = 155) {
  const one = String(s ?? "").replace(/\s+/g, " ").trim();
  if (one.length <= max) return one;
  const cut = one.slice(0, max);
  return cut.slice(0, cut.lastIndexOf(" ")).replace(/[,;:.\s]+$/, "") + "\u2026";
}

// The section pages under /shop, keyed by the path after /shop/.
export const SECTIONS = {
  wallets: { title: "Wallets", description: "Handmade leather wallets from Traders Point Leather in Traders Point, Indiana: Horween, Newbury and shell cordovan, saddle-stitched. Ships in 1\u20132 weeks. Free US shipping." },
  belts: { title: "Belts and Dog Collars", description: "Full-grain leather belts and dog collars made to your length or size in Traders Point, Indiana, shipped in 1\u20132 weeks. Free US shipping." },
};

// Search titles and descriptions for product pages, keyed by slug. A listed slug uses its title as
// written (no brand suffix) for <title> and og:title, and its description for the meta and og
// descriptions; any other slug keeps "<Stripe name> — SUFFIX" and the Stripe description.
// Only the head changes: the page's h1, text and prices still come from Stripe.
export const PRODUCT_SEO = {
  "cygnet-horween-cavalier-carolina-brown": { title: "CygnetV3 Horween Cavalier Bifold Wallet, Carolina Brown", description: "Cygnet bifold wallet in Horween Cavalier leather, Carolina Brown. 4 card pockets and a stash pocket, holds 12-16 cards. Handmade in Indiana." },
  "cygnet-horween-cavalier-whiskey": { title: "CygnetV3 Horween Cavalier Bifold Wallet, Whiskey", description: "Cygnet bifold wallet in Horween Cavalier leather, Whiskey. 4 card pockets and a stash pocket, holds 12-16 cards. Handmade in Indiana." },
  "cygnet-newbury-balmoral-antique-copper": { title: "CygnetV3 Newbury Balmoral Bifold Wallet, Antique Copper", description: "Cygnet bifold wallet in Newbury Balmoral leather, Antique Copper. 4 card pockets and a stash pocket, holds 12-16 cards. Handmade in Indiana." },
  "cygnet-newbury-balmoral-cognac": { title: "CygnetV3 Newbury Balmoral Bifold Wallet, Cognac", description: "Cygnet bifold wallet in Newbury Balmoral leather, Cognac. 4 card pockets and a stash pocket, holds 12-16 cards. Handmade in Indiana." },
  "cygnet-newbury-balmoral-navy": { title: "CygnetV3 Newbury Balmoral Bifold Wallet, Navy", description: "Cygnet bifold wallet in Newbury Balmoral leather, Navy. 4 card pockets and a stash pocket, holds 12-16 cards. Handmade in Indiana." },
  "cygnet-newbury-balmoral-sunflower": { title: "CygnetV3 Newbury Balmoral Bifold Wallet, Sunflower", description: "Cygnet bifold wallet in Newbury Balmoral leather, Sunflower. 4 card pockets and a stash pocket, holds 12-16 cards. Handmade in Indiana." },
  "cygnus-italian-cognac-minerva": { title: "CygnusV3 Italian Leather Bifold Wallet, Cognac Minerva", description: "Cygnus bifold wallet in full-grain Italian leather, Cognac Minerva. Saddle-stitched with hand-burnished edges, holds 14-18 cards. Handmade in Indiana." },
  "cygnus-italian-waxy-olmo": { title: "CygnusV3 Italian Leather Bifold Wallet, Waxy Olmo", description: "Cygnus bifold wallet in full-grain Italian leather, Waxy Olmo. Saddle-stitched with hand-burnished edges, holds 14-18 cards. Handmade in Indiana." },
  "cygnus-shell-cordovan-inverse-marbled": { title: "CygnusV3 Inverse Marbled Shell Cordovan Bifold Wallet", description: "Cygnus bifold wallet in inverse marbled shell cordovan. Saddle-stitched with hand-burnished edges, holds 14-18 cards. Handmade in Indiana." },
  "cygnus-shell-cordovan-marbled": { title: "CygnusV3 Inverse Marbled Shell Cordovan Bifold Wallet, Tannery Stamp", description: "Cygnus bifold wallet in inverse marbled shell cordovan with the tannery stamp. Saddle-stitched, hand-burnished edges, holds 14-18 cards. Handmade in Indiana." },
  "cygnus-shell-cordovan-ocean-blue-marbled": { title: "CygnusV3 Ocean Blue Marbled Shell Cordovan Bifold Wallet", description: "Cygnus bifold wallet in Ocean Blue marbled shell cordovan with a Pueblo Cognac interior. Saddle-stitched, holds 14-18 cards. Handmade in Indiana." },
  "sparrow-horween-cavalier-ink-blue": { title: "SparrowV2 Horween Cavalier Vertical Wallet, Ink Blue", description: "Sparrow vertical bifold wallet in Horween Cavalier leather, Ink Blue. Cash flap and an outside tap-to-pay card pocket, holds 9-10 cards. Handmade in Indiana." },
  "sparrow-horween-cavalier-whiskey": { title: "SparrowV2 Horween Cavalier Vertical Wallet, Whiskey", description: "Sparrow vertical bifold wallet in Horween Cavalier leather, Whiskey. Cash flap and an outside tap-to-pay card pocket, holds 9-10 cards. Handmade in Indiana." },
  "sparrow-newbury-balmoral": { title: "SparrowV2 Newbury Balmoral Vertical Wallet, 10 Colors", description: "Sparrow vertical bifold wallet in Newbury Balmoral leather, in 10 colors from Black to Sunflower. Cash flap, holds 9-10 cards. Handmade in Indiana." },
  "sparrow-shell-cordovan-marbled": { title: "SparrowV2 Marbled Shell Cordovan Vertical Wallet", description: "Sparrow vertical bifold wallet in marbled shell cordovan. Cash flap, three inside card pockets and one outside, holds 9-10 cards. Handmade in Indiana." },
  "jonas-horween-cavalier-ink-blue": { title: "JonasV3 Horween Cavalier Vertical Bifold Wallet, Ink Blue", description: "Jonas vertical bifold wallet in Horween Cavalier leather, Ink Blue. Holds 12 cards. Made one at a time in Traders Point, Indiana." },
  "gv1-horween-cypress": { title: "GV1 Horween Cypress Minimalist Snap Wallet", description: "GV1 minimalist folded wallet in Horween Cypress leather, Chestnut, closed with one or two snaps. Saddle-stitched. Handmade in Indiana." },
  "siah-horween-cavalier": { title: "SiahV2 Horween Cavalier Leather Card Sleeve, Whiskey", description: "Siah minimalist card sleeve in Horween Cavalier, a soft leather Horween has discontinued. Hand-stitched with two needles, up to 4 initials. Handmade in Indiana." },
  "belt-horween-cxl-raven": { title: "Horween Chromexcel Dark Navy Leather Belt, 1.5 in", description: "1.5 in belt in Horween Chromexcel, Dark Navy, with a solid brass heel bar buckle in matte black and Chicago screws. Sized to your length. Handmade in Indiana." },
  "belt-newbury-latigo-burgundy": { title: "Newbury Latigo Burgundy Leather Belt, Brass Buckle", description: "Belt in burgundy Newbury Latigo leather with a solid brass heel bar buckle in natural brass or matte nickel. Sized to your length. Handmade in Indiana." },
  "collar-horween-cxl": { title: "Horween Chromexcel Dark Navy Leather Dog Collar", description: "Dog collar in Horween Chromexcel, Dark Navy, with a matte black solid brass buckle and D-ring. X-small to large breed sizes. Handmade in Indiana." },
};

// Replaces the shell's title and description and adds the rest before </head>.
export function withHead(shell, { title, description, path, image, jsonLd }) {
  const url = `${SITE}${path}`;
  const tags = [
    `<link rel="canonical" href="${attr(url)}">`,
    `<meta property="og:type" content="${jsonLd ? "product" : "website"}">`,
    `<meta property="og:site_name" content="Traders Point Leather">`,
    `<meta property="og:title" content="${attr(title)}">`,
    `<meta property="og:description" content="${attr(description)}">`,
    `<meta property="og:url" content="${attr(url)}">`,
    image ? `<meta property="og:image" content="${attr(image)}">` : "",
    `<meta name="twitter:card" content="${image ? "summary_large_image" : "summary"}">`,
    // "<" is escaped so text from Stripe can never close the script tag.
    jsonLd ? `<script type="application/ld+json">${JSON.stringify(jsonLd).replace(/</g, "\\u003c")}</script>` : "",
  ].filter(Boolean).join("\n");
  return shell
    .replace(/<title>[^<]*<\/title>/, () => `<title>${text(title)}</title>`)
    .replace(/<meta name="description" content="[^"]*">/, () => `<meta name="description" content="${attr(description)}">`)
    .replace("</head>", () => `${tags}\n</head>`);
}

// Made to Order is always available to order and a Ready to Ship piece is in stock until it sells, unless the owner marks it out of stock.
export function productJsonLd(p, { description, images }) {
  const url = `${SITE}/shop/${p.slug}`;
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: p.name,
    description,
    sku: p.slug,
    ...(images.length ? { image: images } : {}),
    brand: { "@type": "Brand", name: "Traders Point Leather" },
    ...(p.leather ? { material: p.leather } : {}),
    offers: {
      "@type": "Offer",
      url,
      price: (p.amount / 100).toFixed(2),
      priceCurrency: p.currency.toUpperCase(),
      availability: p.soldOut ? "https://schema.org/OutOfStock" : "https://schema.org/InStock",
      itemCondition: "https://schema.org/NewCondition",
      seller: { "@type": "Organization", name: "Traders Point Leather" },
      shippingDetails: {
        "@type": "OfferShippingDetails",
        shippingRate: { "@type": "MonetaryAmount", value: "0", currency: "USD" },
        shippingDestination: { "@type": "DefinedRegion", addressCountry: "US" },
      },
    },
  };
}
