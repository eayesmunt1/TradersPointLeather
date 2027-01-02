// Node --test tests/
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { shape } from "../netlify/lib/catalog.js";
import { productHtml, shipLine, specRows, leatherNote, reviewsFor, swatchSrc, CARE } from "../shop/product-html.js";

const make = (metadata) =>
  shape({ id: "p", lookup_key: "x", unit_amount: 9500, currency: "usd", product: { id: "x", name: "Thing", active: true, description: "d", images: [], metadata } });

test("the policy line gives every piece the same ship time and 14-day return rule", () => {
  assert.equal(shipLine(), "Free shipping (US). Ships in 1\u20132 weeks. Delivery takes 5\u20137 days in the lower 48. 14-day returns if undamaged and without initials; buyer pays return shipping.");
  assert.doesNotMatch(shipLine(), /business days|ready to ship|made to order|final sale/i);
});

test("the initials field is labelled Initials", () => {
  const html = productHtml(make({ section: "made", type: "wallet", monogram: "true" }), { monogram: { amount: 1000 } });
  assert.match(html, /Initials \(optional, \+\$10\)/);
  assert.doesNotMatch(html, /Monogram initials/);
});

test("no product page offers the designer while it is hidden", () => {
  for (const type of ["belt", "collar", "wallet"]) assert.doesNotMatch(productHtml(make({ section: "made", type }), {}), /designer/);
  assert.doesNotMatch(productHtml(make({ section: "ready", type: "wallet" }), {}), /designer/);
});

test("a blank spec value never makes a row", () => {
  const html = productHtml(make({ section: "made", type: "belt", hardware: "Brass buckle", capacity: "  ", size: "", features: "" }), {});
  assert.match(html, /<dt>Hardware<\/dt>/);
  assert.doesNotMatch(html, /<dt>(Capacity|Size|Features|Thread)<\/dt>/);
});

test("wallet pages show a closed size by model, care on everything, and a leather note where one is known", () => {
  const cygnet = { ...shape({ id: "p", lookup_key: "c", unit_amount: 14500, currency: "usd", product: { id: "c", name: "CygnetV3 in Newbury Balmoral - Navy", active: true, description: "", images: [], metadata: { type: "wallet", leather: "Newbury Balmoral" } } }) };
  assert.deepEqual(specRows(cygnet), [["Closed size", "4.25 x 3.25 in"], ["Care", CARE]]);
  assert.match(leatherNote(cygnet), /Newbury Balmoral is dual-tanned/);
  const gv1 = shape({ id: "p", lookup_key: "g", unit_amount: 6500, currency: "usd", product: { id: "g", name: "GV1 in Horween Cypress - Minimalist Wallet", active: true, description: "", images: [], metadata: { type: "wallet", leather: "Horween Cypress" } } });
  assert.deepEqual(specRows(gv1), [["Care", CARE]]); // no size for GV1 yet
  assert.match(leatherNote(gv1), /^Horween Cypress in Chestnut is a limited run/);
  const threaded = shape({ id: "p", lookup_key: "t", unit_amount: 1, currency: "usd", product: { id: "t", name: "CygnetV3 in X", active: true, description: "", images: [], metadata: { type: "wallet", thread: "Ritza Tiger" } } });
  assert.ok(!specRows(threaded).some(([k]) => k === "Thread"), "no thread row");
  const own = shape({ id: "p", lookup_key: "s", unit_amount: 1, currency: "usd", product: { id: "s", name: "SparrowV2 in X", active: true, description: "", images: [], metadata: { type: "wallet", size: "4.1 x 3.2 in", leather_note: "Own note." } } });
  assert.deepEqual(specRows(own)[0], ["Closed size", "4.1 x 3.2 in"]);
  assert.equal(leatherNote(own), "Own note.");
});

test("product pages show up to two verbatim reviews picked by the piece, newest first, and the Etsy link", () => {
  const horweenMto = shape({ id: "p", lookup_key: "h", unit_amount: 1, currency: "usd", product: { id: "h", name: "SiahV2", active: true, description: "", images: [], metadata: { type: "wallet", section: "made", leather: "Horween Cavalier" } } });
  assert.deepEqual(reviewsFor(horweenMto).map((r) => r.name + r.date), ["Etsy buyerNov 4, 2026", "S.Apr 22, 2026"]);
  const sparrow = shape({ id: "p", lookup_key: "sparrow-x", unit_amount: 1, currency: "usd", product: { id: "sparrow-x", name: "SparrowV2 in X", active: true, description: "", images: [], metadata: { type: "wallet" } } });
  assert.deepEqual(reviewsFor(sparrow).map((r) => r.date), ["SparrowV2", "Nov 4, 2026"]);
  const belt = shape({ id: "p", lookup_key: "b", unit_amount: 1, currency: "usd", product: { id: "b", name: "Belt", active: true, description: "", images: [], metadata: { type: "belt", section: "made" } } });
  assert.equal(reviewsFor(belt).length, 2);
  assert.match(productHtml(belt, {}), /Read all reviews on Etsy/);
});

test("each leather family has its owner-approved note", () => {
  const note = (leather) => leatherNote({ leather, leatherNote: "" });
  assert.match(note("Marbled Shell Cordovan"), /^Shell cordovan comes from a dense layer of horse hide/);
  assert.match(note("Inverse Marbled Shell Cordovan"), /^Shell cordovan comes from/);
  assert.match(note("Horween Chromexcel No.3 Dark Navy"), /^Horween Chromexcel is a combination-tanned leather/);
  assert.match(note("Newbury Latigo, Burgundy"), /^Newbury Latigo is a tough, supple leather/);
  assert.match(note("Horween Chromexcel Cavalier"), /sub-class of Horween's signature CXL/); // Sparrow stays Cavalier
});

test("an out-of-stock piece says so and has no cart form, a sold one offers a build, and every wallet crumbs back to Wallets", () => {
  const away = productHtml(make({ section: "made", type: "wallet", out_of_stock: "true" }), {});
  assert.match(away, /Out of stock for now/);
  assert.match(away, /Ask about availability/);
  assert.doesNotMatch(away, /id="add-form"/);
  assert.doesNotMatch(away, /Sold\. We can make another one/);
  const sold = productHtml(make({ section: "ready", type: "wallet", stock: "0" }), {});
  assert.match(sold, /Sold\. We can make another one/);
  assert.match(sold, /Request a new build/);
  for (const m of [{ section: "made", type: "wallet" }, { section: "ready", type: "wallet", stock: "1" }]) assert.match(productHtml(make(m), {}), /href="\/shop\/wallets">\u2190 Wallets</);
  assert.match(productHtml(make({ section: "made", type: "belt" }), {}), /href="\/shop\/belts">\u2190 Belts and Dog Collars</);
});

test("nothing on a product page labels a piece as ready to ship, but a short count still shows", () => {
  const one = productHtml(make({ section: "ready", type: "wallet", stock: "1" }), {});
  const few = productHtml(make({ section: "ready", type: "wallet", stock: "3" }), {});
  assert.doesNotMatch(one, /ready to ship/i);
  assert.doesNotMatch(few, /ready to ship/i);
  assert.doesNotMatch(few, /class="notice">Ready to ship/);
  assert.match(few, /class="notice">Only 3 left\./);
  assert.doesNotMatch(one, /class="notice"/);
});

test("a Newbury color choice is a set of labelled swatches, and any other color list stays a plain select", () => {
  const colors = "Black|Chocolate|Antique Copper|Cognac|Navy Blue|Forest Green|Kelly Green|Stone Brown|Red|Sunflower";
  const p = make({ type: "wallet", leather: "Newbury Balmoral", choices: "color", options_color: colors });
  const html = productHtml(p, {});
  assert.equal(html.match(/type="radio" name="color"[^>]* required/g).length, 10);
  assert.doesNotMatch(html, /<select[^>]*name="color"/);
  for (const c of colors.split("|")) assert.ok(existsSync(new URL(`..${swatchSrc(p, c)}`, import.meta.url)), c);
  assert.match(productHtml(make({ type: "wallet", leather: "Newbury Balmoral", choices: "color", options_color: "Black|Teal" }), {}), /<select[^>]*name="color"/);
});

test("the initials hint says final sale, the collar offers four breed sizes, and every photo has alt text", () => {
  assert.match(productHtml(make({ type: "wallet", monogram: "true" }), { monogram: { amount: 1000 } }), /aria-describedby="initials-help".*Pieces with initials are final sale\./);
  assert.match(productHtml(make({ type: "collar", size_input: "text", size_label: "Size" }), {}), /<select id="opt-sizeText" name="sizeText" required>.*X-Small.*Small.*Medium.*Large/);
  const html = productHtml(make({ type: "wallet" }), { photos: [{ src: "/a.jpg" }, { src: "/b.jpg" }] });
  assert.match(html, /src="\/b\.jpg" alt="Thing Wallet, photo 2 of 2"/);
  assert.match(html, /<a href="\/returns">14-day returns<\/a>/);
});

test("a description never says made to order, whatever Stripe holds", () => {
  const p = shape({ id: "p", lookup_key: "x", unit_amount: 1, currency: "usd", product: { id: "x", name: "Collar", active: true, description: "Edges burnished. Made to order in Traders Point.", images: [], metadata: {} } });
  assert.equal(p.description, "Edges burnished. Made by hand in Traders Point.");
});

test("a photo with its own alt text, like the belt size chart, uses it", () => {
  const html = productHtml(make({ type: "belt", size_input: "text", size_label: "Belt length (inches)" }), { photos: [{ src: "/a.jpg" }, { src: "/chart.jpg", alt: "How to measure" }] });
  assert.match(html, /<img src="\/chart\.jpg" alt="How to measure"/);
  assert.match(html, /size chart by jean size/);
});

test("a product heading says what the piece is, and keeps the model's V3 or V2", async () => {
  const { displayName } = await import("../shop/product-html.js");
  assert.equal(displayName({ name: "CygnusV3 in Italian Leather - Cognac Minerva", type: "wallet" }), "CygnusV3 Bifold Wallet in Italian Leather - Cognac Minerva");
  assert.equal(displayName({ name: "SparrowV2 in Horween Cavalier - Ink Blue", type: "wallet" }), "SparrowV2 Vertical Wallet in Horween Cavalier - Ink Blue");
  assert.equal(displayName({ name: "SiahV2 in Horween Cavalier - Card Sleeve", type: "wallet" }), "SiahV2 in Horween Cavalier - Card Sleeve");
  assert.equal(displayName({ name: "Newbury Latigo Burgundy No.3 Belt", type: "belt" }), "Newbury Latigo Burgundy No.3 Belt");
});

test("the Wallets page groups wallets by model: CygnusV3, CygnetV3, SparrowV2, JonasV3, then GV1 and SiahV2", async () => {
  const { shopPageHtml, modelRank } = await import("../shop/product-html.js");
  const w = (slug, name, extra = {}) => ({ slug, name, type: "wallet", section: "made", soldOut: false, outOfStock: false, images: [`https://img.test/${slug}.jpg`], ...extra });
  const products = [
    w("siah", "SiahV2 in Horween Cavalier"),
    w("sparrow-a", "SparrowV2 in Horween Cavalier - Ink Blue"),
    w("gv1", "GV1 in Buttero"),
    w("cygnus-a", "CygnusV3 in Shell Cordovan - Turquoise"),
    w("jonas", "JonasV3 in Badalassi Minerva"),
    w("cygnet", "CygnetV3 in Horween Dublin"),
    w("cygnus-out", "CygnusV3 in Shell Cordovan - Tannery Stamp", { soldOut: true, outOfStock: true }),
    w("sparrow-b", "SparrowV2 in Horween Balmoral - Whiskey"),
    w("cygnus-b", "CygnusV3 in Shell Cordovan - Ocean Blue"),
  ];
  const { grid } = shopPageHtml("wallets", products);
  const order = [...grid.matchAll(/href="\/shop\/([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(order, ["cygnus-a", "cygnus-b", "cygnus-out", "cygnet", "sparrow-a", "sparrow-b", "jonas", "gv1", "siah"]);
  assert.ok(modelRank({ name: "Belt" }) < modelRank({ name: "GV1 in Buttero" }));
});

test("a product video sits in the gallery muted, looped, inline, with no controls and its still frame as poster", () => {
  const p = make({ section: "made", type: "wallet" });
  const photos = [
    { src: "/img/x/01.jpg", alt: "Open" },
    { src: "/img/x/video-poster.jpg", video: "/img/x/video.mp4", alt: "Thing, video" },
    { src: "/img/x/02.jpg" },
  ];
  const html = productHtml(p, { photos });
  assert.match(html, /<figure class="slide video"[^>]*><video muted loop playsinline preload="none" disablepictureinpicture poster="\/img\/x\/video-poster.jpg" aria-label="Thing, video"><source src="\/img\/x\/video.mp4" type="video\/mp4"><\/video><\/figure>/);
  assert.doesNotMatch(html, /<video[^>]*\bcontrols\b/);
  assert.doesNotMatch(html, /autoplay/);
  // The lead photo stays first.
  assert.ok(html.indexOf("/img/x/01.jpg") < html.indexOf("video.mp4"));
  assert.match(html, /aria-label="Show the video"[^>]*class="is-video"/);
});
