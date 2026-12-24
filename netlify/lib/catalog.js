import { stripe } from "./stripe.js";

const split = (v) => (v ? v.split("|").map((s) => s.trim()).filter(Boolean) : []);

// A product's `section` metadata decides where it is listed and how fast it ships:
// "ready" is a finished piece (1-3 business days), "made" is built after the order (1-2 weeks).
const SECTIONS = ["ready", "made"];

// Made to Order pages are pre-built, so only the options a product lists in `choices` are
// choices the buyer makes. Any other options_* key left in Stripe is ignored;
// customising leather, color, thread and stash pockets happens in the wallet designer.
// The buyer choices are `snap`, `thread` and `finish` (a belt's buckle), each read from `options_<name>` (pipe-separated). A page
// that fixes its thread with `build_thread` does not also ask for one, so a leftover options_thread
// there stays ignored. A product can set `choices` to list exactly the options it asks for instead.
const DEFAULT_CHOICES = ["snap", "thread", "finish"];

function optionLists(m) {
  const lists = { color: [], thread: [], size: [], snap: [], finish: [] };
  const named = split(m.choices).filter((n) => /^[a-z]+$/.test(n));
  const names = named.length ? named : DEFAULT_CHOICES.filter((n) => !(n === "thread" && m.build_thread));
  for (const name of names) lists[name] = split(m[`options_${name}`]);
  return lists;
}

// One entry per active Price. The Price's lookup_key is the product slug.
export function shape(price) {
  const p = price.product;
  const m = p.metadata || {};
  const slug = price.lookup_key || m.slug;
  const section = SECTIONS.includes(m.section) ? m.section : "made";
  const stock = m.stock !== undefined && m.stock !== "" ? Number(m.stock) : null;
  return {
    slug,
    priceId: price.id,
    productId: p.id,
    // Every piece is made to order by default, so the phrase adds nothing to a name.
    name: p.name
      .replace(/\s*\(\s*made[\s-]to[\s-]order\s*\)/i, "")
      .replace(/[\s,\-–—]*\bmade[\s-]to[\s-]order\b/i, " ")
      .replace(/\s+/g, " ")
      .replace(/[\s,\-–—]+$/, "")
      .trim(),
    // The same rule for the text: "Made to order in Traders Point" reads "Made by hand in Traders Point".
    description: (p.description || "").replace(/\bmade[\s-]to[\s-]order\b/gi, (s) => (s[0] === "M" ? "Made by hand" : "made by hand"))
      // The collar also comes in x-small (owner, Dec 22); Stripe's text still lists three sizes.
      .replace(/\bin small, medium or large breed sizes/i, "in x-small, small, medium or large breed sizes"),
    amount: price.unit_amount,
    currency: price.currency,
    images: p.images || [],
    type: m.type || "",
    // Spec lines shown on the product page; many products have these but no description.
    details: [
      ["Capacity", m.capacity],
      ["Size", m.size],
      ["Thread", m.thread],
      ["Hardware", m.hardware],
      ["Features", m.features],
    ]
      .map(([k, v]) => [k, String(v ?? "").trim()])
      .filter(([, v]) => v), // a blank spec value never makes a row
    leather: m.leather || "",
    // A sentence or two about the leather; the product page falls back to its own notes for Cavalier and Balmoral.
    leatherNote: m.leather_note || "",
    etsyListing: m.etsy_listing || "",
    oneOfAKind: m.one_of_a_kind === "true",
    section,
    readyToShip: section === "ready",
    stock,
    // `out_of_stock=true` in Stripe marks any piece, Ready to Ship or Made to Order, as out of stock for now.
    // Delete the key to put it back on sale. Unlike a sale, it says nothing about the piece being gone for good.
    outOfStock: m.out_of_stock === "true",
    // A sold-out piece stays listed, but cannot be bought: a Ready to Ship piece with no stock left, or one marked out of stock.
    soldOut: m.out_of_stock === "true" || (section === "ready" && stock !== null && stock <= 0),
    monogram: m.monogram === "true",
    options: optionLists(m),
    // The one pre-built version a Made to Order page sells, set by the owner.
    build: { color: m.build_color || "", thread: m.build_thread || "" },
    // Size sent as text: the belt's length is typed, the collar's breed size is picked from COLLAR_SIZES in product-html.js.
    sizeInput: m.size_input === "text" ? { label: m.size_label || "Size", max: m.type === "collar" ? 30 : 20 } : null,
    needsReview: Boolean(m.needs_review),
    // When the product last changed in Stripe (seconds), for the sitemap's last-changed dates.
    updated: p.updated || null,
  };
}

// Active products with an active price, keyed by slug. Products flagged needs_review
// are left out unless `drafts` is set, so an unapproved listing is never sold.
export async function loadCatalog({ drafts = false } = {}) {
  const res = await stripe("GET", "/prices", {
    active: true,
    limit: 100,
    expand: ["data.product"],
  });
  const map = new Map();
  for (const price of res.data) {
    if (!price.product || price.product.deleted || !price.product.active) continue;
    const entry = shape(price);
    if (entry.needsReview && !drafts) continue;
    if (entry.slug) map.set(entry.slug, entry);
  }
  return map;
}

export const MAX_QTY = 10;
// Made to Order is one per line; a Ready to Ship piece is capped at its stock. Nothing out of stock can be bought.
export const maxQty = (item) =>
  item.soldOut ? 0 : item.section === "made" ? 1 : item.stock !== null ? Math.min(item.stock, MAX_QTY) : item.oneOfAKind ? 1 : MAX_QTY;
