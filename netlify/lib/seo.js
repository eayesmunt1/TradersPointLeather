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
  wallets: { title: "Wallets", description: "Handmade leather wallets in Horween, Newbury and shell cordovan. I saddle stitch every one in Traders Point, Indiana. Ships in 1\u20132 weeks. Free US shipping." },
  belts: { title: "Belts and Dog Collars", description: "Full-grain leather belts and dog collars made to your length or size in Traders Point, Indiana, shipped in 1\u20132 weeks. Free US shipping." },
};

// Search titles and descriptions for product pages, keyed by slug. A listed slug uses its title as
// written (no brand suffix) for <title> and og:title, and its description for the meta and og
// descriptions; any other slug keeps "<Stripe name> — SUFFIX" and the Stripe description.
// Only the head changes: the page's h1, text and prices still come from Stripe.
export const PRODUCT_SEO = {
  "cygnet-horween-cavalier-carolina-brown": { title: "CygnetV3 Horween Cavalier Bifold Wallet, Carolina Brown", description: "Cygnet bifold wallet in Horween Cavalier leather, Carolina Brown. 4 card pockets and a stash pocket, holds 12-16 cards. Handmade in Traders Point, Indiana." },
  "cygnet-horween-cavalier-whiskey": { title: "CygnetV3 Horween Cavalier Bifold Wallet, Whiskey", description: "Cygnet bifold wallet in Horween Cavalier leather, Whiskey. 4 card pockets and a stash pocket, holds 12-16 cards. Handmade in Traders Point, Indiana." },
  "cygnet-newbury-balmoral-antique-copper": { title: "CygnetV3 Newbury Balmoral Bifold Wallet, Antique Copper", description: "Cygnet bifold wallet in Newbury Balmoral leather, Antique Copper. 4 card pockets and a stash pocket, holds 12-16 cards. Handmade in Traders Point, Indiana." },
  "cygnet-newbury-balmoral-cognac": { title: "CygnetV3 Newbury Balmoral Bifold Wallet, Cognac", description: "Cygnet bifold wallet in Newbury Balmoral leather, Cognac. 4 card pockets and a stash pocket, holds 12-16 cards. Handmade in Traders Point, Indiana." },
  "cygnet-newbury-balmoral-navy": { title: "CygnetV3 Newbury Balmoral Bifold Wallet, Navy", description: "Cygnet bifold wallet in Newbury Balmoral leather, Navy. 4 card pockets and a stash pocket, holds 12-16 cards. Handmade in Traders Point, Indiana." },
  "cygnet-newbury-balmoral-sunflower": { title: "CygnetV3 Newbury Balmoral Bifold Wallet, Sunflower", description: "Cygnet bifold wallet in Newbury Balmoral leather, Sunflower. 4 card pockets and a stash pocket, holds 12-16 cards. Handmade in Traders Point, Indiana." },
  "cygnus-italian-cognac-minerva": { title: "CygnusV3 Italian Leather Bifold Wallet, Cognac Minerva", description: "Cygnus bifold wallet in full-grain Italian leather, Cognac Minerva. I saddle stitch it. Holds 14-18 cards. Handmade in Traders Point, Indiana." },
  "cygnus-italian-waxy-olmo": { title: "CygnusV3 Italian Leather Bifold Wallet, Waxy Olmo", description: "Cygnus bifold wallet in full-grain Italian leather, Waxy Olmo. I saddle stitch it. Holds 14-18 cards. Handmade in Traders Point, Indiana." },
  "cygnus-shell-cordovan-inverse-marbled": { title: "CygnusV3 Inverse Marbled Shell Cordovan Bifold Wallet", description: "Cygnus bifold wallet in inverse marbled shell cordovan. I saddle stitch it. Holds 14-18 cards. Handmade in Traders Point, Indiana." },
  "cygnus-shell-cordovan-marbled": { title: "CygnusV3 Inverse Marbled Shell Cordovan Bifold Wallet, Tannery Stamp", description: "Cygnus bifold wallet in inverse marbled shell cordovan with the tannery stamp. I saddle stitch it. Holds 14-18 cards. Handmade in Traders Point, Indiana." },
  "cygnus-shell-cordovan-ocean-blue-marbled": { title: "CygnusV3 Ocean Blue Marbled Shell Cordovan Bifold Wallet", description: "Cygnus bifold wallet in Ocean Blue marbled shell cordovan, Pueblo Cognac inside. I saddle stitch it. Holds 14-18 cards. Handmade in Traders Point, Indiana." },
  "cygnus-shell-cordovan-turquoise": { title: "CygnusV3 Turquoise Shell Cordovan Bifold Wallet", description: "Cygnus bifold wallet in turquoise shell cordovan, Cognac Pueblo inside. I saddle stitch it. Holds 14-18 cards. Handmade in Traders Point, Indiana." },
  "sparrow-horween-cavalier-ink-blue": { title: "SparrowV2 Horween Cavalier Vertical Wallet, Ink Blue", description: "Sparrow vertical wallet in Horween Cavalier, Ink Blue. Cash flap and an outside tap-to-pay pocket, holds 9-10 cards. Handmade in Traders Point, Indiana." },
  "sparrow-horween-cavalier-whiskey": { title: "SparrowV2 Horween Cavalier Vertical Wallet, Whiskey", description: "Sparrow vertical wallet in Horween Cavalier, Whiskey. Cash flap and an outside tap-to-pay pocket, holds 9-10 cards. Handmade in Traders Point, Indiana." },
  "sparrow-newbury-balmoral": { title: "SparrowV2 Newbury Balmoral Vertical Wallet, 10 Colors", description: "Sparrow vertical wallet in Newbury Balmoral leather, 10 colors from Black to Sunflower. Cash flap, holds 9-10 cards. Handmade in Traders Point, Indiana." },
  "sparrow-shell-cordovan-marbled": { title: "SparrowV2 Marbled Shell Cordovan Vertical Wallet", description: "Sparrow vertical wallet in marbled shell cordovan. Cash flap, three card pockets inside and one outside, holds 9-10 cards. Handmade in Traders Point, Indiana." },
  "jonas-horween-cavalier-ink-blue": { title: "JonasV3 Horween Cavalier Vertical Bifold Wallet, Ink Blue", description: "Jonas vertical bifold wallet in Horween Cavalier leather, Ink Blue. Holds 12 cards. Made one at a time in Traders Point, Indiana." },
  "gv1-horween-cypress": { title: "GV1 Horween Cypress Minimalist Snap Wallet", description: "GV1 minimalist folded wallet in Horween Cypress leather, Chestnut, closed with one or two snaps. I saddle stitch it. Handmade in Traders Point, Indiana." },
  "siah-horween-cavalier": { title: "SiahV2 Horween Cavalier Leather Card Sleeve, Whiskey", description: "Siah card sleeve in Horween Cavalier, a soft leather Horween has discontinued. Hand-stitched with two needles, up to 4 initials. Made in Traders Point, Indiana." },
  "belt-horween-cxl-raven": { title: "Horween Chromexcel Dark Navy Leather Belt, 1.5 in", description: "1.5 in belt in Horween Chromexcel, Dark Navy, with a matte black solid brass buckle and Chicago screws. Sized to your length. Made in Traders Point, Indiana." },
  "belt-newbury-latigo-burgundy": { title: "Newbury Latigo Burgundy Leather Belt, Brass Buckle", description: "Belt in burgundy Newbury Latigo with a solid brass buckle in natural brass or matte nickel. Sized to your length. Handmade in Traders Point, Indiana." },
  "collar-horween-cxl": { title: "Horween Chromexcel Dark Navy Leather Dog Collar", description: "Dog collar in Horween Chromexcel, Dark Navy, with a matte black solid brass buckle and D-ring. X-small to large breeds. Handmade in Traders Point, Indiana." },
};

// Replaces the shell's title and description and adds the rest before </head>.
export function withHead(shell, { title, description, path, image, jsonLd, ogType }) {
  const url = `${SITE}${path}`;
  const blocks = jsonLd ? (Array.isArray(jsonLd) ? jsonLd : [jsonLd]) : [];
  const tags = [
    `<link rel="canonical" href="${attr(url)}">`,
    `<meta property="og:type" content="${ogType || (jsonLd ? "product" : "website")}">`,
    `<meta property="og:site_name" content="Traders Point Leather">`,
    `<meta property="og:title" content="${attr(title)}">`,
    `<meta property="og:description" content="${attr(description)}">`,
    `<meta property="og:url" content="${attr(url)}">`,
    image ? `<meta property="og:image" content="${attr(image)}">` : "",
    `<meta name="twitter:card" content="${image ? "summary_large_image" : "summary"}">`,
    // "<" is escaped so text from Stripe can never close the script tag.
    ...blocks.map((b) => `<script type="application/ld+json">${JSON.stringify(b).replace(/</g, "\\u003c")}</script>`),
  ].filter(Boolean).join("\n");
  return shell
    .replace(/<title>[^<]*<\/title>/, () => `<title>${text(title)}</title>`)
    .replace(/<meta name="description" content="[^"]*">/, () => `<meta name="description" content="${attr(description)}">`)
    .replace("</head>", () => `${tags}\n</head>`);
}

// Home > section (> product) as a breadcrumb trail for search results. crumbs: [[name, path], ...].
export function breadcrumbs(crumbs) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [["Home", "/"], ...crumbs].map(([name, path], i) => ({ "@type": "ListItem", position: i + 1, name, item: `${SITE}${path}` })),
  };
}

// The returns and shipping times the policy pages state: 14-day returns by mail, buyer pays return
// shipping (pieces with initials are final sale, which this format has no field for); every piece is
// made and shipped in 1-2 weeks, then 5-7 days in transit.
export const RETURN_POLICY = {
  "@type": "MerchantReturnPolicy",
  applicableCountry: "US",
  returnPolicyCategory: "https://schema.org/MerchantReturnFiniteReturnWindow",
  merchantReturnDays: 14,
  returnMethod: "https://schema.org/ReturnByMail",
  returnFees: "https://schema.org/ReturnFeesCustomerResponsibility",
  merchantReturnLink: `${SITE}/returns`,
};
export const DELIVERY_TIME = {
  "@type": "ShippingDeliveryTime",
  handlingTime: { "@type": "QuantitativeValue", minValue: 7, maxValue: 14, unitCode: "DAY" },
  transitTime: { "@type": "QuantitativeValue", minValue: 5, maxValue: 7, unitCode: "DAY" },
};

// Made to Order is always available to order and a Ready to Ship piece is in stock until it sells, unless the owner marks it out of stock.
// name: what the piece is in full ("CygnetV3 Bifold Wallet in Horween Cavalier - Whiskey"), as its page heading says.
export function productJsonLd(p, { name, description, images }) {
  const url = `${SITE}/shop/${p.slug}`;
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: name || p.name,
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
        deliveryTime: DELIVERY_TIME,
      },
      hasMerchantReturnPolicy: RETURN_POLICY,
    },
  };
}
