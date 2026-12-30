// Run with: node --test tests/
// Checkout and the webhook, with Stripe's API replaced by an in-memory stub.
import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";

process.env.STRIPE_SECRET_KEY = "rk_test_stub";
process.env.STRIPE_WEBHOOK_SECRET = "whsec_stub";
process.env.SITE_URL = "https://shop.test";

const { handler: checkout } = await import("../netlify/functions/checkout.js");
const { handler: webhook } = await import("../netlify/functions/stripe-webhook.js");

const product = (id, name, metadata, amount = 14500) => ({
  id: `price_${id}`,
  lookup_key: id,
  unit_amount: amount,
  currency: "usd",
  product: { id: `prod_${id}`, name, active: true, description: "", images: [], metadata, updated: 1798070400 },
});

const PRICES = [
  product("plum", "CygnetV2 Plum", { section: "ready", stock: "2", monogram: "true", type: "wallet" }),
  product("gone", "CygnetV2 Gone", { section: "ready", stock: "0", monogram: "true", type: "wallet" }),
  product("gv1", "GV1", { section: "made", monogram: "true", type: "wallet", options_snap: "Single Snap|Double Snap", options_thread: "Cream|Havana Brown" }, 6500),
  // A page that fixes its thread keeps a leftover list, which must not become a choice.
  product("siah", "SiahV2", { section: "made", monogram: "true", type: "wallet", options_thread: "Cream|Chestnut|Havana Brown", build_thread: "Chestnut" }, 6500),
  product("belt", "Belt", { section: "made", type: "belt", size_input: "text", size_label: "Belt length" }, 9500),
  product("latigo", "Latigo Belt", { section: "made", type: "belt", size_input: "text", size_label: "Belt length", options_finish: "Natural Brass|Matte Nickel" }, 11000),
  product("collar", "Collar", { section: "made", type: "collar", size_input: "text", size_label: "Size" }, 5000),
  product("cygnet", "CygnetV2 Cavalier", { section: "made", monogram: "true", type: "wallet", build_color: "Whiskey", build_thread: "Cream" }),
  product("away", "CygnusV3 Away", { section: "made", monogram: "true", type: "wallet", out_of_stock: "true" }),
  product("draft", "Draft", { section: "made", type: "wallet", needs_review: "draft_description" }),
  product("monogram", "Monogram", { type: "addon" }, 1000),
];

let calls;
function stubStripe(extra = {}) {
  calls = [];
  globalThis.fetch = async (url, init = {}) => {
    const u = new URL(url);
    const method = init.method || "GET";
    const path = u.pathname.replace("/v1", "");
    calls.push({ method, path, body: init.body ? Object.fromEntries(new URLSearchParams(init.body)) : {} });
    const reply = (data) => ({ ok: true, status: 200, json: async () => data });
    if (path === "/prices") return reply({ data: PRICES });
    if (path === "/checkout/sessions" && method === "POST") return reply({ url: "https://checkout.test/s" });
    if (extra[`${method} ${path}`]) return reply(extra[`${method} ${path}`]);
    return reply({});
  };
}

const order = (items) => checkout({ httpMethod: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ items }) });
const session = () => calls.find((c) => c.path === "/checkout/sessions" && c.method === "POST")?.body;
const errorOf = (res) => JSON.parse(res.body).error;

test("every piece checks out with the 1-2 week ship time", async () => {
  stubStripe();
  const res = await order([{ slug: "plum", qty: 2, options: {} }]);
  assert.equal(res.statusCode, 200);
  assert.match(session()["shipping_options[0][shipping_rate_data][display_name]"], /1-2 weeks/);
});

test("every session opts out of Managed Payments unless STRIPE_MANAGED_PAYMENTS=true", async () => {
  stubStripe();
  await order([{ slug: "plum", qty: 1, options: {} }]);
  assert.equal(session()["managed_payments[enabled]"], "false");
  process.env.STRIPE_MANAGED_PAYMENTS = "true";
  try {
    stubStripe();
    await order([{ slug: "plum", qty: 1, options: {} }]);
    assert.equal(session()["managed_payments[enabled]"], undefined);
  } finally {
    delete process.env.STRIPE_MANAGED_PAYMENTS;
  }
});

test("a designer classic is one $155 line plus a $10 initials line, priced on the server", async () => {
  stubStripe();
  const build = { model: "classic", spec: "TITLE\nClassic Bifold \u2014 x\nExterior: Newbury Cognac\nInitials: ABC\n\nBuild code: TPL-CB", code: "TPL-CB / EXT:nb-cognac / MON:abc", initials: "abc", amount: 1 };
  const res = await checkout({ httpMethod: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ build }) });
  assert.equal(res.statusCode, 200);
  const s = session();
  assert.equal(s["line_items[0][price_data][unit_amount]"], "15500");
  assert.match(s["line_items[0][price_data][product_data][name]"], /Custom wallet/);
  assert.match(s["line_items[0][price_data][product_data][description]"], /Exterior: Newbury Cognac/);
  assert.equal(s["line_items[1][price_data][unit_amount]"], "1000");
  assert.equal(s["line_items[1][price_data][product_data][name]"], "Initials for custom wallet: ABC");
  assert.match(s["metadata[item_1]"], /^designer-classic x1/);
  assert.equal(s["managed_payments[enabled]"], "false");
  stubStripe();
  for (const model of ["bogus", "constructor", "__proto__", "toString"]) {
    assert.equal((await checkout({ httpMethod: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ build: { model } }) })).statusCode, 400, model);
  }
});

test("an initials line is named Initials, not Monogram, and shows the letters", async () => {
  stubStripe();
  await order([{ slug: "cygnet", qty: 1, initials: "ey", options: {} }]);
  assert.equal(session()["line_items[1][price_data][product_data][name]"], "Initials for CygnetV2 Cavalier: EY");
  assert.equal(session()["line_items[1][price_data][product_data][description]"], undefined);
});

test("the payment itself carries the order lines, so the Dashboard payment page shows the initials", async () => {
  stubStripe();
  await order([{ slug: "cygnet", qty: 1, initials: "krb", options: {} }, { slug: "plum", qty: 2, options: {} }]);
  const s = session();
  assert.equal(s["payment_intent_data[description]"], "CygnetV2 Cavalier (Color: Whiskey · Thread: Cream · Initials: KRB); CygnetV2 Plum x2");
  assert.equal(s["payment_intent_data[metadata][item_1]"], s["metadata[item_1]"]);
  assert.match(s["payment_intent_data[metadata][item_1]"], /Initials: KRB/);
  assert.equal(s["payment_intent_data[metadata][item_2]"], "plum x2");
  // No product-pointing line here, so nothing extra under the Pay button.
  assert.equal(s["custom_text[after_submit][message]"], undefined);
});

test("a sold-out piece is refused", async () => {
  stubStripe();
  const res = await order([{ slug: "gone", qty: 1, options: {} }]);
  assert.equal(res.statusCode, 400);
  assert.match(errorOf(res), /has sold/);
});

test("a piece marked out of stock is refused, Made to Order included", async () => {
  stubStripe();
  const res = await order([{ slug: "away", qty: 1, options: {} }]);
  assert.equal(res.statusCode, 400);
  assert.match(errorOf(res), /out of stock for now/);
});

test("Ready to Ship cannot exceed stock, Made to Order is one per line", async () => {
  stubStripe();
  assert.equal((await order([{ slug: "plum", qty: 3, options: {} }])).statusCode, 400);
  const made = await order([{ slug: "cygnet", qty: 2, options: {} }]);
  assert.equal(made.statusCode, 400);
  assert.match(errorOf(made), /only be ordered one at a time/);
});

test("a split line cannot over-order stock", async () => {
  stubStripe();
  const res = await order([{ slug: "plum", qty: 2, options: {} }, { slug: "plum", qty: 1, options: {} }]);
  assert.equal(res.statusCode, 400);
});

test("GV1 needs a listed snap and a listed thread, and records both", async () => {
  stubStripe();
  assert.equal((await order([{ slug: "gv1", qty: 1, options: {} }])).statusCode, 400);
  // Each is required on its own.
  assert.equal((await order([{ slug: "gv1", qty: 1, options: { snap: "Double Snap" } }])).statusCode, 400);
  assert.equal((await order([{ slug: "gv1", qty: 1, options: { thread: "Cream" } }])).statusCode, 400);
  // Values must be on the product's own lists.
  assert.equal((await order([{ slug: "gv1", qty: 1, options: { snap: "Triple Snap", thread: "Cream" } }])).statusCode, 400);
  assert.equal((await order([{ slug: "gv1", qty: 1, options: { snap: "Double Snap", thread: "Chestnut" } }])).statusCode, 400);
  stubStripe();
  const res = await order([{ slug: "gv1", qty: 1, options: { snap: "Double Snap", thread: "Havana Brown" } }]);
  assert.equal(res.statusCode, 200);
  const d = session()["line_items[0][price_data][product_data][description]"];
  assert.match(d, /Thread: Havana Brown/);
  assert.match(d, /Snap: Double Snap/);
});

test("a belt with two buckle finishes needs one, and the order records it", async () => {
  stubStripe();
  const none = await order([{ slug: "latigo", qty: 1, options: { sizeText: "36" } }]);
  assert.equal(none.statusCode, 400);
  assert.match(errorOf(none), /please choose a buckle/);
  assert.equal((await order([{ slug: "latigo", qty: 1, options: { sizeText: "36", finish: "Gold" } }])).statusCode, 400);
  stubStripe();
  assert.equal((await order([{ slug: "latigo", qty: 1, options: { sizeText: "36", finish: "Matte Nickel" } }])).statusCode, 200);
  assert.match(session()["line_items[0][price_data][product_data][description]"], /Buckle: Matte Nickel · Belt length: 36/);
  assert.match(session()["metadata[item_1]"], /Buckle: Matte Nickel/);
});

test("a leftover thread list on a page that fixes its thread is not required", async () => {
  stubStripe();
  const res = await order([{ slug: "siah", qty: 1, options: {} }]);
  assert.equal(res.statusCode, 200);
  assert.match(session()["line_items[0][price_data][product_data][description]"], /^Thread: Chestnut$/); // the fixed one, not a choice
});

test("a price or choice the product does not offer is ignored", async () => {
  stubStripe();
  const res = await order([{ slug: "cygnet", qty: 1, price: 1, unit_amount: 1, options: { color: "Pink", thread: "Neon" } }]);
  assert.equal(res.statusCode, 200);
  const s = session();
  assert.equal(s["line_items[0][price_data][unit_amount]"], "14500");
  assert.doesNotMatch(s["line_items[0][price_data][product_data][description]"], /Pink|Neon/);
});

test("the pre-built color and thread, and initials, reach the line item", async () => {
  stubStripe();
  const res = await order([{ slug: "cygnet", qty: 1, initials: "ey", options: {} }]);
  assert.equal(res.statusCode, 200);
  const s = session();
  assert.equal(s["line_items[0][price_data][product_data][description]"], "Color: Whiskey · Thread: Cream · Initials: EY");
  assert.equal(s["line_items[1][price_data][unit_amount]"], "1000"); // the $10 monogram line
  assert.match(s["metadata[item_1]"], /^cygnet x1 \| Color: Whiskey/);
  assert.match(s["shipping_options[0][shipping_rate_data][display_name]"], /1-2 weeks/);
});

test("initials are limited to wallets and to letters", async () => {
  stubStripe();
  assert.equal((await order([{ slug: "cygnet", qty: 1, initials: "E1", options: {} }])).statusCode, 400);
  assert.equal((await order([{ slug: "belt", qty: 1, initials: "EY", options: { sizeText: "36" } }])).statusCode, 400);
});

test("belt length and collar size are required text with their own limits", async () => {
  stubStripe();
  assert.equal((await order([{ slug: "belt", qty: 1, options: {} }])).statusCode, 400);
  const long = "x".repeat(40);
  await order([{ slug: "belt", qty: 1, options: { sizeText: long } }]);
  assert.equal(session()["line_items[0][price_data][product_data][description]"], `Belt length: ${"x".repeat(20)}`);
  stubStripe();
  await order([{ slug: "collar", qty: 1, options: { sizeText: long } }]);
  assert.equal(session()["line_items[0][price_data][product_data][description]"], `Size: ${"x".repeat(30)}`);
});

test("a draft product cannot be bought", async () => {
  stubStripe();
  const res = await order([{ slug: "draft", qty: 1, options: {} }]);
  assert.equal(res.statusCode, 400);
});

// --- webhook ---

const signed = (event) => {
  const raw = JSON.stringify(event);
  const t = Math.floor(Date.now() / 1000);
  const sig = createHmac("sha256", process.env.STRIPE_WEBHOOK_SECRET).update(`${t}.${raw}`).digest("hex");
  return { httpMethod: "POST", headers: { "stripe-signature": `t=${t},v1=${sig}` }, body: raw };
};
const completed = (metadata) => ({
  type: "checkout.session.completed",
  data: { object: { id: "cs_1" } },
  _session: { id: "cs_1", payment_status: "paid", metadata, currency: "usd", amount_total: 14500, customer_details: {}, shipping_details: { address: {} } },
});
const deliver = async (metadata) => {
  const evt = completed(metadata);
  stubStripe({ "GET /checkout/sessions/cs_1": evt._session });
  const res = await webhook(signed({ type: evt.type, data: evt.data }));
  return res;
};
const productWrites = () => calls.filter((c) => c.method === "POST" && c.path.startsWith("/products/"));

test("a sale lowers stock and leaves the product active", async () => {
  const warn = console.warn;
  console.warn = () => {};
  const res = await deliver({ item_1: "plum x1 | " });
  console.warn = warn;
  assert.equal(res.statusCode, 200);
  const [w] = productWrites();
  assert.equal(w.path, "/products/prod_plum");
  assert.equal(w.body["metadata[stock]"], "1");
  assert.equal(w.body.active, undefined);
  const flags = calls.find((c) => c.path === "/checkout/sessions/cs_1" && c.method === "POST").body;
  assert.equal(flags["metadata[inventory_applied]"], "true");
  assert.equal(flags["metadata[oversold]"], undefined);
});

test("an order past the stock is flagged oversold, and stock stops at 0", async () => {
  const warn = console.warn;
  console.warn = () => {};
  await deliver({ item_1: "plum x2 | ", item_2: "plum x1 | " });
  console.warn = warn;
  const stocks = productWrites().map((w) => w.body["metadata[stock]"]);
  assert.deepEqual(stocks, ["0", "0"]);
  const flags = calls.find((c) => c.path === "/checkout/sessions/cs_1" && c.method === "POST").body;
  assert.match(flags["metadata[oversold]"], /plum x1/);
});

test("Made to Order sales do not touch stock", async () => {
  const warn = console.warn;
  console.warn = () => {};
  await deliver({ item_1: "cygnet x1 | Color: Whiskey" });
  console.warn = warn;
  assert.equal(productWrites().length, 0);
});

test("a repeat delivery does not count stock twice", async () => {
  const warn = console.warn;
  console.warn = () => {};
  await deliver({ item_1: "plum x1 | ", inventory_applied: "true" });
  console.warn = warn;
  assert.equal(productWrites().length, 0);
});

// --- sitemap ---

const { handler: sitemap } = await import("../netlify/functions/sitemap.js");
const sitemapFor = async (publicFlag) => {
  stubStripe();
  const real = globalThis.fetch;
  globalThis.fetch = async (u, init) =>
    String(u).endsWith("/shop-config.js")
      ? { ok: true, text: async () => `window.SHOP_PUBLIC = ${publicFlag};` }
      : real(u, init);
  return (await sitemap({ rawUrl: "https://shop.test/sitemap.xml" })).body;
};

test("the sitemap lists only the static pages while the shop is hidden", async () => {
  const xml = await sitemapFor(false);
  assert.match(xml, /<loc>https:\/\/traderspointleather\.com\/<\/loc>/);
  assert.doesNotMatch(xml, /\/shop/);
});

test("the sitemap lists the shop and every published product, sold ones included", async () => {
  const xml = await sitemapFor(true);
  assert.doesNotMatch(xml, /traderspointleather\.com\/shop<\/loc>/);
  assert.match(xml, /traderspointleather\.com\/shop\/wallets<\/loc>/);
  for (const page of ["wallets", "belts"]) assert.match(xml, new RegExp(`/shop/${page}</loc>`));
  for (const gone of ["ready-to-ship", "made-to-order"]) assert.doesNotMatch(xml, new RegExp(`/shop/${gone}</loc>`)); // redirected to Wallets
  assert.match(xml, /\/shop\/plum</);
  assert.match(xml, /\/shop\/gone</); // sold out, page stays up
  // Each product and section page says when it last changed, from Stripe.
  assert.match(xml, /\/shop\/plum<\/loc>\n    <lastmod>2026-12-24<\/lastmod>/);
  assert.match(xml, /\/shop\/wallets<\/loc>\n    <lastmod>2026-12-24<\/lastmod>/);
  assert.doesNotMatch(xml, /\/shop\/draft</);
  assert.doesNotMatch(xml, /\/shop\/monogram</);
});

// --- thank-you page and owner email ---

const { handler: orderHandler } = await import("../netlify/functions/order.js");
const paidSession = {
  id: "cs_test_abc123",
  payment_status: "paid",
  currency: "usd",
  amount_total: 20000,
  customer_details: { email: "buyer@example.com", name: "Test Buyer" },
  // Stripe's current API: the address lives under collected_information.
  collected_information: { shipping_details: { name: "Test Buyer", address: { line1: "123 Test Street", city: "Indianapolis", state: "IN", postal_code: "46201" } } },
  metadata: { item_1: "gv1 x1 | Snap: Double Snap" },
  line_items: { data: [{ description: "GV1", quantity: 1, amount_total: 6500, price: { product: { description: "Snap: Double Snap · Initials: EY" } } }] },
};

test("the order summary reads the shipping address and shows names with choices", async () => {
  stubStripe({ "GET /checkout/sessions/cs_test_abc123": paidSession });
  const res = await orderHandler({ queryStringParameters: { session_id: "cs_test_abc123" } });
  const o = JSON.parse(res.body);
  assert.equal(o.paid, true);
  assert.deepEqual(o.shipTo, { name: "Test Buyer", lines: ["123 Test Street", "Indianapolis IN 46201"] });
  assert.deepEqual(o.details, ["GV1 — Snap: Double Snap · Initials: EY"]);
  assert.deepEqual(o.items, [{ name: "GV1", quantity: 1, total: 6500, choices: "Snap: Double Snap · Initials: EY" }]);
});

test("the owner email carries the shipping address and the oversold line", async () => {
  process.env.RESEND_API_KEY = "re_stub";
  process.env.ORDER_EMAIL_FROM = "shop@example.com";
  const sent = [];
  try {
    const evt = { ...paidSession, metadata: { item_1: "plum x1 | " } };
    stubStripe({ "GET /checkout/sessions/cs_1": { ...evt, id: "cs_1", metadata: { ...evt.metadata, oversold: "plum x1 (only 0 was in stock)", inventory_applied: "true" } } });
    const base = globalThis.fetch;
    globalThis.fetch = async (u, init) => {
      if (String(u).includes("api.resend.com")) { sent.push(JSON.parse(init.body)); return { ok: true, status: 200, json: async () => ({}) }; }
      return base(u, init);
    };
    await webhook(signed({ type: "checkout.session.completed", data: { object: { id: "cs_1" } } }));
  } finally {
    delete process.env.RESEND_API_KEY;
    delete process.env.ORDER_EMAIL_FROM;
  }
  assert.equal(sent.length, 1);
  assert.match(sent[0].subject, /^OVERSOLD /);
  assert.match(sent[0].text, /OVERSOLD, refund or remake: plum x1/);
  assert.match(sent[0].text, /123 Test Street/);
  assert.match(sent[0].text, /Indianapolis IN 46201/);
});

// --- page heads ---
const { handler: shopPage } = await import("../netlify/functions/shop-page.js");
const SHELL = `<html><head><title>Product — Traders Point Leather</title>\n<meta name="description" content="Traders Point Leather shop"></head><body><div id="product"></div></body></html>`;
function stubShop() {
  stubStripe();
  const inner = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    const u = String(url);
    if (u.endsWith("/shop/product.html") || u.endsWith("/shop/index.html")) return { ok: true, text: async () => SHELL };
    if (u.endsWith("/img/manifest.json")) return { ok: true, json: async () => ({ plum: [{ src: "/img/plum/01.jpg" }, { src: "/img/plum/02.jpg" }], cygnet: [{ src: "/img/cygnet/01.jpg" }] }) };
    return inner(url, init);
  };
}

test("a product page has its own title, description, canonical, image and Product data", async () => {
  stubShop();
  const res = await shopPage({ rawUrl: "https://shop.test/shop/plum" });
  assert.equal(res.statusCode, 200);
  assert.match(res.body, /<title>CygnetV2 Plum — Handmade in Traders Point, Indiana \| Traders Point Leather<\/title>/);
  assert.match(res.body, /<link rel="canonical" href="https:\/\/traderspointleather\.com\/shop\/plum">/);
  assert.match(res.body, /og:image" content="https:\/\/traderspointleather\.com\/img\/plum\/01\.jpg"/);
  const lds = [...res.body.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)].map((m) => JSON.parse(m[1]));
  const ld = lds.find((x) => x["@type"] === "Product");
  assert.equal(ld.offers.price, "145.00");
  assert.equal(ld.offers.availability, "https://schema.org/InStock");
  // The returns and shipping times the policy pages state.
  assert.equal(ld.offers.hasMerchantReturnPolicy.merchantReturnDays, 14);
  assert.equal(ld.offers.shippingDetails.deliveryTime.handlingTime.maxValue, 14);
  const crumbs = lds.find((x) => x["@type"] === "BreadcrumbList");
  assert.deepEqual(crumbs.itemListElement.map((c) => c.name).slice(0, 2), ["Home", "Wallets"]);
});

test("a section page carries its heading and every piece's link in the HTML, without JavaScript", async () => {
  stubShop();
  const LIST_SHELL = `<html><head><title>Shop — Traders Point Leather</title>\n<meta name="description" content="Traders Point Leather shop"></head><body><h1 id="shop-title">Shop</h1>\n  <p class="lede" id="shop-lede" hidden></p>\n  <nav class="filters" id="shop-tabs" aria-label="Shop sections" hidden></nav>\n  <div id="listing" aria-live="polite"><p class="muted">Loading…</p></div></body></html>`;
  const inner = globalThis.fetch;
  globalThis.fetch = async (url, init) => (String(url).endsWith("/shop/index.html") ? { ok: true, text: async () => LIST_SHELL } : inner(url, init));
  const res = await shopPage({ rawUrl: "https://shop.test/shop/wallets" });
  assert.match(res.body, /<h1 id="shop-title">Wallets<\/h1>/);
  assert.doesNotMatch(res.body, /Loading…/);
  assert.match(res.body, /<a class="card" href="\/shop\/plum">/);
  assert.match(res.body, /<a href="\/shop\/wallets" aria-current="page">Wallets<\/a>/);
});

test("a sold piece is OutOfStock, and each section page has its own title", async () => {
  stubShop();
  const gone = await shopPage({ rawUrl: "https://shop.test/shop/gone" });
  assert.match(gone.body, /schema\.org\/OutOfStock/);
  // A Made to Order piece marked out of stock says so, offers no cart form, and asks about availability instead.
  const away = await shopPage({ rawUrl: "https://shop.test/shop/away" });
  assert.match(away.body, /schema\.org\/OutOfStock/);
  assert.match(away.body, /Out of stock for now/);
  assert.match(away.body, /Ask about availability/);
  assert.doesNotMatch(away.body, /id="add-form"/);
  assert.doesNotMatch(away.body, /Sold\. We can make another/);
  const titles = new Set();
  for (const path of ["/shop/wallets", "/shop/belts"]) {
    const res = await shopPage({ rawUrl: `https://shop.test${path}` });
    assert.equal(res.statusCode, 200, path);
    titles.add(/<title>(.*?)<\/title>/.exec(res.body)[1]);
    assert.match(res.body, new RegExp(`canonical" href="https://traderspointleather\\.com${path}"`));
  }
  assert.equal(titles.size, 2);
});

test("a product page carries its full name in search data, links to similar pieces, and WebP photos", async () => {
  stubShop();
  const res = await shopPage({ rawUrl: "https://shop.test/shop/plum" });
  const lds = [...res.body.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)].map((m) => JSON.parse(m[1]));
  assert.equal(lds.find((x) => x["@type"] === "Product").name, "CygnetV2 Plum Bifold Wallet");
  // "More like this" is in the HTML, inside the product box, so shop.js does not add a second one.
  assert.match(res.body, /<div id="product" data-ssr>[\s\S]*<section class="related"[\s\S]*<a class="card" href="\/shop\/cygnet">[\s\S]*<\/section><\/div>/);
  assert.doesNotMatch(res.body, /class="card[^"]*" href="\/shop\/(gone|away)"/); // nothing out of stock
  // The lead photo loads first, as WebP with its JPEG as the fallback; thumbnails use the small copies.
  assert.match(res.body, /<picture><source type="image\/webp" sizes="[^"]+" srcset="\/img\/plum\/tile\/01-600\.webp 600w, \/img\/plum\/tile\/01-800\.webp 800w"><img onerror="[^"]+" src="\/img\/plum\/01\.jpg"[^>]* fetchpriority="high">/);
  // A WebP copy that fails falls back to the JPEG from the image itself, before any script runs.
  assert.match(res.body, /onerror="var s=this\.parentNode\.querySelector\(&#39;source&#39;\)|onerror="var s=this\.parentNode\.querySelector\('source'\)/);
  assert.match(res.body, /srcset="\/img\/plum\/tile\/02-160\.webp"/);
  // A draft preview leaves the section to shop.js, so its links keep ?drafts=1.
  const draft = await shopPage({ rawUrl: "https://shop.test/shop/plum?drafts=1" });
  assert.doesNotMatch(draft.body, /class="related"/);
});

test("checkout shows the code box, and a line a product-limited coupon names points at its product", async () => {
  calls = [];
  globalThis.fetch = async (url, init = {}) => {
    const u = new URL(url);
    const method = init.method || "GET";
    const path = u.pathname.replace("/v1", "");
    calls.push({ method, path, body: init.body ? Object.fromEntries(new URLSearchParams(init.body)) : {} });
    const reply = (data) => ({ ok: true, status: 200, json: async () => data });
    if (path === "/prices") return reply({ data: PRICES });
    if (path === "/coupons") return reply({ data: [{ id: "c1", valid: true, applies_to: { products: ["prod_cygnet"] } }, { id: "c2", valid: false, applies_to: { products: ["prod_plum"] } }] });
    if (path === "/checkout/sessions" && method === "POST") return reply({ url: "https://checkout.test/s" });
    return reply({});
  };
  const res = await order([{ slug: "cygnet", qty: 1, options: {} }, { slug: "plum", qty: 1, options: {} }]);
  assert.equal(res.statusCode, 200);
  const s = session();
  assert.equal(s.allow_promotion_codes, "true");
  assert.equal(s["line_items[0][price_data][product]"], "prod_cygnet");
  assert.equal(s["line_items[0][price_data][product_data][name]"], undefined);
  assert.equal(s["line_items[1][price_data][product]"], undefined);
  assert.equal(s["line_items[1][price_data][product_data][name]"], "CygnetV2 Plum");
  // The owner still gets the build in the metadata.
  assert.match(s.item_1 ?? s["metadata[item_1]"], /^cygnet x1 \| Color: Whiskey/);
  // The product-pointing line shows no choices of its own, so the buyer sees them under Pay.
  assert.equal(s["custom_text[after_submit][message]"], "Your choices: CygnetV2 Cavalier: Color: Whiskey · Thread: Cream");
  assert.match(s["custom_text[submit][message]"], /terms and returns policy/);
});

test("checkout still works when coupons can't be read", async () => {
  stubStripe({ "GET /coupons": null });
  globalThis.fetch = ((inner) => async (url, init) => (new URL(url).pathname === "/v1/coupons" ? { ok: false, status: 500, json: async () => ({ error: { message: "down" } }) } : inner(url, init)))(globalThis.fetch);
  const res = await order([{ slug: "cygnet", qty: 1, options: {} }]);
  assert.equal(res.statusCode, 200);
  assert.equal(session()["line_items[0][price_data][product_data][name]"], "CygnetV2 Cavalier");
});

test("an email from the cart puts the buyer's Stripe customer on the session, so a first-order code can check it", async () => {
  stubStripe({ "GET /customers": { data: [{ id: "cus_known" }] } });
  let res = await checkout({ httpMethod: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ items: [{ slug: "plum", qty: 1, options: {} }], email: " Buyer@Example.com " }) });
  assert.equal(res.statusCode, 200);
  assert.equal(calls.find((c) => c.path === "/customers").body.email, undefined); // GET: query string, not body
  assert.equal(session().customer, "cus_known");
  assert.equal(session().customer_email, undefined);
  assert.equal(session().allow_promotion_codes, "true");

  // A new email gets a new customer.
  stubStripe({ "GET /customers": { data: [] }, "POST /customers": { id: "cus_new" } });
  await checkout({ httpMethod: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ items: [{ slug: "plum", qty: 1, options: {} }], email: "new@example.com" }) });
  assert.equal(calls.find((c) => c.method === "POST" && c.path === "/customers").body.email, "new@example.com");
  assert.equal(session().customer, "cus_new");

  // A bad address is refused; no email at all still checks out as before.
  stubStripe();
  res = await checkout({ httpMethod: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ items: [{ slug: "plum", qty: 1, options: {} }], email: "not-an-email" }) });
  assert.equal(res.statusCode, 400);
  stubStripe();
  await order([{ slug: "plum", qty: 1, options: {} }]);
  assert.equal(session().customer, undefined);
});
