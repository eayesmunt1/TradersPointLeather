import { loadCatalog, maxQty } from "../lib/catalog.js";
import { json, stripe } from "../lib/stripe.js";

const MAX_LINES = 20;
const clean = (v, n = 40) => String(v ?? "").replace(/[\r\n]+/g, " ").trim().slice(0, n);

// The designer's styles and their price. Money is decided here, never read from the request.
const DESIGNER = { classic: { name: "Classic Bifold", amount: 15500 }, vertical: { name: "Vertical Bifold", amount: 14500 } };

// Products named by a valid coupon that is limited to certain products. If Stripe can't be read,
// checkout goes on as before and such a code just won't apply.
async function discountableProducts() {
  try {
    const res = await stripe("GET", "/coupons", { limit: 100, expand: ["data.applies_to"] });
    return new Set((res.data || []).filter((c) => c.valid).flatMap((c) => c.applies_to?.products || []));
  } catch {
    return new Set();
  }
}

// The buyer's Stripe customer for an email, found or made, so a code limited to first orders (WELCOME15)
// can check whether that email has paid before. If Stripe can't be read, checkout goes on without one.
const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/;
async function customerFor(email) {
  try {
    const found = await stripe("GET", "/customers", { email, limit: 1 });
    if (found.data?.[0]?.id) return found.data[0].id;
    const made = await stripe("POST", "/customers", { email });
    return made.id || null;
  } catch {
    return null;
  }
}

// Builds a Stripe Checkout Session from {slug, qty, options, initials} entries.
// Prices are looked up here from Stripe; nothing about money is read from the request.
export async function handler(event) {
  if (event.httpMethod !== "POST") return json(405, { error: "POST only" });

  // The cart posts JSON. A product page form submitted without JavaScript posts
  // form fields instead: one item, and the answer is a redirect or an HTML page.
  const isForm = (event.headers["content-type"] || "").includes("application/x-www-form-urlencoded");
  const reply = (status, body) =>
    !isForm
      ? json(status, body)
      : body.url
        ? { statusCode: 303, headers: { location: body.url }, body: "" }
        : {
            statusCode: status,
            headers: { "content-type": "text/html; charset=utf-8" },
            body: `<!doctype html><meta charset="utf-8"><meta name="robots" content="noindex"><title>Checkout</title><body style="font-family:sans-serif;padding:2rem"><p>${String(body.error).replace(/</g, "&lt;")}</p><p><a href="javascript:history.back()">Go back</a></p>`,
          };

  let items, build = null, email = "";
  try {
    if (isForm) {
      const f = Object.fromEntries(new URLSearchParams(event.isBase64Encoded ? Buffer.from(event.body, "base64").toString() : event.body));
      items = [{ slug: f.slug, qty: Number(f.qty || 1), initials: f.initials, options: f }];
    } else {
      const body = JSON.parse(event.body || "{}");
      items = body.items;
      email = clean(body.email, 254).toLowerCase();
      // The designer posts one custom build instead of cart items.
      if (body.build) { build = body.build; items = []; }
    }
  } catch {
    return reply(400, { error: "Invalid request." });
  }
  if (build && !Object.hasOwn(DESIGNER, String(build.model))) return reply(400, { error: "That wallet style is not available." });
  if (!Array.isArray(items) || (!build && !items.length) || items.length > MAX_LINES) {
    return reply(400, { error: "Your cart is empty or too large." });
  }

  let catalog;
  try {
    catalog = await loadCatalog();
  } catch {
    return reply(502, { error: "The shop is unavailable right now. Please try again." });
  }
  if (email && !EMAIL.test(email)) return reply(400, { error: "Please check your email address." });
  const [discountable, customer] = await Promise.all([discountableProducts(), email ? customerFor(email) : null]);

  const lineItems = [];
  const metadata = {};
  // One readable line per piece, for the payment's description in the Stripe Dashboard.
  const summary = [];
  // Choices on lines that point at a Stripe product, which Checkout shows without them.
  const hiddenChoices = [];
  const wanted = new Map(); // slug -> total qty, to catch a split line over-ordering
  const problems = [];

  items.forEach((raw, i) => {
    const slug = clean(raw?.slug, 80);
    const product = catalog.get(slug);
    if (!product || slug === "monogram") {
      problems.push(`An item in your cart is no longer available.`);
      return;
    }
    if (product.soldOut) {
      problems.push(product.outOfStock ? `${product.name} is out of stock for now.` : `${product.name} has sold. Ask us to make another one instead.`);
      return;
    }
    const qty = Number(raw.qty);
    const total = (wanted.get(slug) || 0) + qty;
    wanted.set(slug, total);
    if (!Number.isInteger(qty) || qty < 1 || total > maxQty(product)) {
      problems.push(
        product.section === "made"
          ? `${product.name} can only be ordered one at a time.`
          : `${product.name}: only ${maxQty(product)} available.`
      );
      return;
    }

    // Every choice the product offers is required and must be one of its listed values.
    const chosen = {};
    for (const [key, list] of Object.entries(product.options)) {
      if (!list.length) continue;
      const v = clean(raw.options?.[key], 60);
      const label = key === "finish" ? "buckle" : key; // what the page calls it, and what the order says
      if (!list.includes(v)) {
        problems.push(`${product.name}: please choose a ${label}.`);
        return;
      }
      chosen[label] = v;
    }
    if (product.sizeInput) {
      const v = clean(raw.options?.sizeText, product.sizeInput.max);
      if (!v) {
        problems.push(`${product.name}: please enter ${product.sizeInput.label.toLowerCase()}.`);
        return;
      }
      chosen[product.sizeInput.label] = v;
    }

    const initials = clean(raw.initials, 4).toUpperCase();
    if (initials && (!product.monogram || !/^[A-Z]{1,4}$/.test(initials))) {
      problems.push(`${product.name}: initials must be 1 to 4 letters.`);
      return;
    }

    // The owner's pre-built color and thread, so the order says exactly what to make.
    const built = [
      product.build.color && `Color: ${product.build.color}`,
      product.build.thread && `Thread: ${product.build.thread}`,
    ];
    const description = [
      ...built,
      ...Object.entries(chosen).map(([k, v]) => `${k[0].toUpperCase()}${k.slice(1)}: ${v}`),
      initials ? `Initials: ${initials}` : "",
    ].filter(Boolean).join(" · ");

    lineItems.push({
      quantity: qty,
      price_data: {
        currency: product.currency,
        unit_amount: product.amount,
        // A coupon limited to certain products only matches a line that points at that Stripe product,
        // so those lines name it. Every other line keeps its own name and choices, as before.
        ...(discountable.has(product.productId)
          ? { product: product.productId }
          : {
              product_data: {
                name: product.name,
                ...(description ? { description } : {}),
                ...(product.images[0] ? { images: [product.images[0]] } : {}),
              },
            }),
      },
    });
    if (initials) {
      const mono = catalog.get("monogram");
      if (!mono) {
        problems.push("Initials are unavailable right now.");
        return;
      }
      lineItems.push({
        quantity: qty,
        price_data: {
          currency: mono.currency,
          unit_amount: mono.amount,
          product_data: { name: `Initials for ${product.name}: ${initials}` },
        },
      });
    }
    // Keyed by line so the webhook knows what to mark sold and the owner what to make.
    metadata[`item_${i + 1}`] = `${slug} x${qty}${description ? ` | ${description}` : ""}`.slice(0, 500);
    summary.push(`${product.name}${qty > 1 ? ` x${qty}` : ""}${description ? ` (${description})` : ""}`);
    if (description && discountable.has(product.productId)) hiddenChoices.push(`${product.name}: ${description}`);
  });

  if (build) {
    const style = DESIGNER[build.model];
    const initials = clean(build.initials, 8).toUpperCase();
    if (initials && !/^[A-Z]{1,4}$/.test(initials)) problems.push("Initials must be 1 to 4 letters.");
    // The spec rows the customer chose, one line, with the title lines dropped.
    const rows = String(build.spec ?? "").split(/\r?\n/).slice(2).map((r) => clean(r, 120)).filter((r) => r && !/^Build code:/.test(r));
    const code = clean(build.code, 200);
    const description = rows.join(" · ").slice(0, 480);
    lineItems.push({
      quantity: 1,
      price_data: {
        currency: "usd",
        unit_amount: style.amount,
        product_data: { name: `Custom wallet \u2014 ${style.name}`, ...(description ? { description } : {}) },
      },
    });
    if (initials) {
      const mono = catalog.get("monogram");
      if (!mono) problems.push("Initials are unavailable right now.");
      else lineItems.push({ quantity: 1, price_data: { currency: mono.currency, unit_amount: mono.amount, product_data: { name: `Initials for custom wallet: ${initials}` } } });
    }
    metadata.item_1 = `designer-${build.model} x1 | ${code}${initials ? ` | Initials: ${initials}` : ""}`.slice(0, 500);
    summary.push(`Custom wallet, ${style.name}${initials ? ` (Initials: ${initials})` : ""}`);
  }

  if (problems.length) return reply(400, { error: [...new Set(problems)].join(" ") });

  // Every order ships in 1-2 weeks (owner, Dec 15); 5-7 days in transit.
  const origin = process.env.SITE_URL || process.env.URL || event.headers.origin;
  const now = Math.floor(Date.now() / 1000);
  try {
    const session = await stripe("POST", "/checkout/sessions", {
      mode: "payment",
      // With the buyer's customer set, Checkout fills in their email and a first-order-only code can
      // tell whether this email has paid before.
      ...(customer ? { customer } : email ? { customer_email: email } : {}),
      line_items: lineItems,
      metadata,
      // The payment page in the Stripe Dashboard shows the payment's own description and metadata,
      // not the session's, so the same lines go there too: what to make, initials included.
      payment_intent_data: { description: summary.join("; ").slice(0, 1000), metadata },
      // Shows Stripe's "Add promotion code" box. Codes are made in the Stripe dashboard.
      allow_promotion_codes: true,
      shipping_address_collection: { allowed_countries: ["US"] },
      shipping_options: [
        {
          shipping_rate_data: {
            type: "fixed_amount",
            display_name: "Free shipping · ships in 1-2 weeks",
            fixed_amount: { amount: 0, currency: "usd" },
            delivery_estimate: { minimum: { unit: "day", value: 12 }, maximum: { unit: "day", value: 21 } },
          },
        },
      ],
      // Stripe's minimum lifetime is 30 minutes; a minute of slack keeps the request valid.
      expires_at: now + 31 * 60,
      success_url: `${origin}/order/thanks?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: build ? `${origin}/shop/wallets` : `${origin}/cart`,
      // Shown above the Pay button. Stripe's own consent checkbox needs the terms URL set in the
      // dashboard (Settings > Public details) first, so the links are given as text here.
      custom_text: {
        submit: { message: `By paying you agree to our terms and returns policy: ${origin}/terms and ${origin}/returns. Returns are accepted within 14 days if the piece is undamaged and has no initials.` },
        // A line that points at a Stripe product (so a discount code can match it) shows only the
        // product's own name, so the buyer's choices for it are spelled out under the Pay button.
        ...(hiddenChoices.length ? { after_submit: { message: `Your choices: ${hiddenChoices.join("; ")}`.slice(0, 1200) } } : {}),
      },
      ...(process.env.STRIPE_TAX === "true" ? { automatic_tax: { enabled: true } } : {}),
      // Managed Payments is off for this shop: accounts with it on by default reject our shipping
      // address collection and line items with no product tax code. Set STRIPE_MANAGED_PAYMENTS=true
      // to leave it to the account instead.
      ...(process.env.STRIPE_MANAGED_PAYMENTS === "true" ? {} : { managed_payments: { enabled: false } }),
    });
    return reply(200, { url: session.url });
  } catch (e) {
    return reply(502, { error: "Could not start checkout. Please try again." });
  }
}
