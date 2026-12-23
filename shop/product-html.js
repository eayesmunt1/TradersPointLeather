// One template for a product page, used by the server (netlify/functions/shop-page.js)
// so the page works without JavaScript, and by shop.js when it has to render in the browser.
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const money = (cents) => "$" + (cents / 100).toFixed(2).replace(/\.00$/, "");
export const CONTACT = "customer-support@traderspointleather.com";
// What a sold Ready to Ship piece asks the owner for. Crisp opens with it typed in, for the buyer to send;
// without Crisp the button is a mailto link carrying the same text.
export const mtoMessage = (p) => `I'd like a ${p.name} made for me. It shows as sold.`;
// What an out-of-stock piece asks the owner for, sent the same way.
export const stockMessage = (p) => `Please let me know when the ${p.name} is back in stock.`;
// Every piece ships in 1-2 weeks (owner, Dec 15: too hard to keep ready-to-ship stock up to date).
// 14-day returns on every piece (owner, Dec 15), except pieces with initials.
export const shipLine = () =>
  "Free shipping (US). Ships in 1\u20132 weeks. Delivery takes 5\u20137 days in the lower 48. 14-day returns if undamaged and without initials; buyer pays return shipping.";

// Closed size by model. A product's `size` in Stripe wins if the owner ever sets one. Siah and GV1 have none yet.
const CLOSED_SIZE = { CygnetV3: "4.25 x 3.25 in", SparrowV2: "4 x 3.25 in" };
// Care, as the owner gives it.
export const CARE = "Wipe with a dry cloth. Condition lightly once or twice a year with Ashland Leather conditioner. Keep away from prolonged water and heat.";
// About the leather, kept here by leather family. A product's `leather_note` in Stripe wins if the owner ever sets one.
const LEATHER_NOTES = [
  [/Cavalier/, "Horween Cavalier, a sub-class of Horween's signature CXL, is hot-stuffed over twenty-eight days into a leather with a soft hand and deep, dimensional pull-up. It takes on a patina that is different for every owner. Horween has stopped producing Cavalier, and what remains is limited."],
  // Owner-provided, reworded by the rater (Oct 26).
  [/Cypress/, "Horween Cypress in Chestnut is a limited run in this color. Cypress is a dual-tannage leather Horween developed recently. It has the strength of CXL with more body and rigidity, so it holds its form. It has a fantastic pull-up when folded and creased."],
  // Owner-approved, verbatim (Oct 26).
  [/Shell Cordovan/, "Shell cordovan comes from a dense layer of horse hide found only in the rump. The flesh side is sealed down, so it doesn't wrinkle like most other leathers. It rolls into soft waves as it wears and polishes to a deep, glossy shine."],
  [/Chromexcel/, "Horween Chromexcel is a combination-tanned leather, hot-stuffed with oils and waxes. It's tough and flexible, with a rich pull-up that darkens and develops character as it ages."],
  [/Latigo/, "Newbury Latigo is a tough, supple leather stuffed with oils and waxes. It's one of the strongest leathers for belts and tack, and softens as you wear it."],
  [/Balmoral/, "Tanned on the American East Coast, Newbury Balmoral is dual-tanned to stand beside Horween Cavalier. Its color is struck all the way through the hide, so a burnished edge comes up even and clean. A touch thinner, it lets pockets stack flat without bulk."],
];

// The spec rows: what Stripe holds, a closed size for wallets that have none, and care for everything.
export function specRows(p) {
  // No thread type on any page: the owner is moving every piece to the same thread (Oct 26).
  const rows = (p.details || []).filter(([k]) => k !== "Thread").map(([k, v]) => [k === "Size" && p.type === "wallet" ? "Closed size" : k, v]);
  const model = String(p.name || "").split(" ")[0];
  if (p.type === "wallet" && !rows.some(([k]) => k === "Closed size") && CLOSED_SIZE[model]) rows.splice(1, 0, ["Closed size", CLOSED_SIZE[model]]);
  rows.push(["Care", CARE]);
  return rows;
}
export function leatherNote(p) {
  if (p.leatherNote) return p.leatherNote;
  const hit = LEATHER_NOTES.find(([re]) => re.test(p.leather || ""));
  return hit ? hit[1] : "";
}

// Verbatim Etsy reviews, copied from the review-data block in index.html (keep the two the same).
// Never edit the text. Each page shows up to two, picked by what the piece is, newest first. The
// SparrowV2 review came from its listing with no date, so its caption names the wallet instead.
const REVIEWS = {
  elliot: { text: "I reached out to Elliot about having a wallet made similar to one he already had for sale with a few changes. The entire experience was fantastic from start to finish. He was incredibly accommodating, took the time to understand exactly what I wanted, and was able to bring my vision to life. The craftsmanship is absolutely outstanding. The quality of the leather, attention to detail, and beautiful stitching really speak for themselves. The finished wallet exceeded my expectations, and it's clear that Elliot takes genuine pride in his work. I absolutely recommend Elliot to anyone looking for a high-quality leather wallet.", name: "Etsy buyer", date: "Nov 4, 2026" },
  sparrow: { text: "This is the nicest wallet I've ever owned, I have been using it for several weeks now. Beautiful blue leather. I bought it to replace a worn out Ghurka brand card wallet. This wallet is higher quality than the Ghurka luxury brand wallet. He upgraded my stitching free of charge, very kind. I have gotten numerous compliments on it from cashiers and people in lines. The price is unbeatable, you could spend 300$ + and not get a wallet as nice as this one. I highly recommend this seller, and I'll be buying from him again.", name: "Etsy buyer", date: "SparrowV2" },
  custom: { text: "Absolutely fantastic custom craftsmanship \u2014 it was a pleasure working with the creator. I'd happily buy from again.", name: "J.", date: "Jan 4, 2025" },
  second: { text: "Good quality wallet. The color is amazing. Great size as well. Just got my second one.", name: "J.", date: "Nov 12, 2025" },
  horween: { text: "This is an incredible wallet for the price. The leather quality is excellent, which I'd expect from Horween, but it's very well put together and the design itself is lovely.", name: "S.", date: "Apr 22, 2026" },
  general: { text: "Traders Point Leather makes superior, high-quality leather products \u2014 you will not be disappointed!", name: "T.", date: "Jun 17, 2026" },
};
const ETSY_REVIEWS = "https://www.etsy.com/shop/TradersPointLeather/reviews";
export function reviewsFor(p) {
  const wallet = p.type === "wallet";
  const picks = [
    /^sparrow/.test(p.slug || "") && "sparrow",
    "elliot",
    wallet && /Horween/.test(p.leather || p.name) && "horween",
    "general",
  ].filter(Boolean);
  return [...new Set(picks)].slice(0, 2).map((k) => REVIEWS[k]);
}

// A small leather swatch per Newbury Balmoral color, cut down from the leather-nb-*.jpg files the wallet
// designer uses, except Cognac and Antique Copper, which are cropped from their CygnetV3 photos. Some are
// recolored stand-ins (see LEATHERS in design.html), so the picker calls them a guide. shop.js shows the same swatch beside a cart line.
const SWATCHES = {
  Black: "black", Chocolate: "chocolate", "Antique Copper": "copper", Cognac: "cognac", "Navy Blue": "navy",
  "Forest Green": "forest", "Kelly Green": "kelly", "Stone Brown": "stone", Red: "red", Sunflower: "sunflower",
};
export const swatchSrc = (p, color) =>
  /Newbury Balmoral/.test(p.leather || p.name || "") && Object.hasOwn(SWATCHES, color || "") ? `/img/swatch/nb-${SWATCHES[color]}.jpg` : "";
// What an address with no piece behind it shows, on the server and in the browser; the same words as 404.html.
export const NOT_FOUND = `<h1>We couldn\u2019t find that page</h1><p class="lede">It may have moved, or the piece may no longer be listed. Everything we make is in the shop.</p><p class="not-found-links"><a class="btn" href="/shop/wallets">Wallets</a> <a class="btn" href="/shop/belts">Belts</a></p>`;
export const COLOR_HELP = "Swatches are a guide to the color. The photos show an earlier two-tone wallet; yours is made in the color you choose.";
// Every color as a labelled swatch: radio buttons, so arrow keys, "required" and a plain form post all work.
function colorPicker(p) {
  return `<fieldset class="field colors" aria-describedby="color-help"><legend>Color<span class="picked" aria-hidden="true"></span></legend>
    <div class="swatches">${p.options.color
      .map((c) => `<label class="swatch"><input type="radio" name="color" value="${esc(c)}" required><img src="${swatchSrc(p, c)}" alt="" width="120" height="89"><span>${esc(c)}</span></label>`)
      .join("")}</div>
    <p class="hint" id="color-help">${esc(COLOR_HELP)}</p></fieldset>`;
}

function select(id, label, list) {
  return `<div class="field"><label for="${id}">${esc(label)}</label>
    <select id="${id}" name="${id.replace("opt-", "")}" required><option value="">Choose…</option>${list
      .map((v) => `<option value="${esc(v)}">${esc(v)}</option>`)
      .join("")}</select></div>`;
}

// How to measure, beside the field that asks for it (the same method the belt descriptions give).
export const BELT_HELP = "Measure a belt you own, from the tip of the buckle prong to the hole you use most. For example: 36. The last photo has a size chart by jean size.";
// The collar comes in breed sizes, chosen from a list. No measurements on the page (owner, Dec 22).
export const COLLAR_SIZES = ["X-Small", "Small", "Medium", "Large"];
function sizeField(p) {
  if (p.type === "collar") return select("opt-sizeText", "Breed size", COLLAR_SIZES);
  const belt = /length/i.test(p.sizeInput.label || "");
  const text = belt ? BELT_HELP : "";
  const help = text ? `<p class="hint" id="opt-sizeText-help">${esc(text)}</p>` : "";
  return `<div class="field"><label for="opt-sizeText">${esc(p.sizeInput.label)}</label><input id="opt-sizeText" name="sizeText" type="text" required maxlength="${p.sizeInput.max || 20}" autocomplete="off"${belt ? ' inputmode="decimal"' : ""}${text ? ' aria-describedby="opt-sizeText-help"' : ""}>${help}</div>`;
}

// photos: [{src, color?, finish?, alt?, landscape?}]. monogram: {amount} or null.
export function productHtml(p, { photos: allPhotos = [], monogram = null } = {}) {
  const cap = p.soldOut ? 0 : p.section === "made" ? 1 : p.stock !== null ? Math.min(p.stock, 10) : p.oneOfAKind ? 1 : 10;
  // A page with a pre-built color shows that color's photos when there are any.
  const photos = p.build.color && allPhotos.some((ph) => ph.color === p.build.color) ? allPhotos.filter((ph) => ph.color === p.build.color) : allPhotos;
  // Photos are shown whole (mostly 2:3 portrait) in a swipeable strip; thumbnails jump to one.
  const slides = photos.length
    ? photos
        .map(
          (ph, i) =>
            `<figure class="slide" data-color="${esc(ph.color || "")}"${ph.finish ? ` data-finish="${esc(ph.finish)}"` : ""}><img src="${esc(ph.src)}" alt="${esc(ph.alt || `${p.name}${i ? `, photo ${i + 1} of ${photos.length}` : ""}`)}"${i ? ' loading="lazy"' : ""}></figure>`
        )
        .join("")
    : `<figure class="slide empty"><span>Photos coming soon</span></figure>`;
  const many = photos.length > 1;
  // A wide lead photo (marked `landscape` in the manifest) gets its wide frame from the start, so nothing moves when it loads.
  const gallery = `<div class="gallery${photos[0]?.landscape ? " landscape" : ""}">
    <div class="slides" tabindex="0" role="group" aria-label="Photos of ${esc(p.name)}">${slides}</div>
    ${many ? `<div class="gallery-nav"><button type="button" class="prev" aria-label="Previous photo">\u2039</button><span class="count" aria-live="polite">1 / ${photos.length}</span><button type="button" class="next" aria-label="Next photo">\u203a</button></div>
    <div class="thumbs">${photos
      .map(
        (ph, i) =>
          `<button type="button" aria-label="Show photo ${i + 1}" aria-current="${i === 0}" data-color="${esc(ph.color || "")}"><img src="${esc(ph.src)}" alt="" loading="lazy" width="72" height="72"></button>`
      )
      .join("")}</div>` : ""}
  </div>`;
  const ready = p.section === "ready";
  // Its own category page: belts and the collar have one, every wallet shares another.
  const [catHref, catName] = p.type === "belt" || p.type === "collar" ? ["/shop/belts", "Belts and Dog Collars"] : ["/shop/wallets", "Wallets"];
  const crumbs = `<nav class="crumbs" aria-label="Breadcrumb"><a href="${catHref}">\u2190 ${catName}</a></nav>`;
  const fields = [
    ...Object.keys(p.options)
      .filter((k) => p.options[k].length)
      .map((k) => k === "color" && p.options.color.every((c) => swatchSrc(p, c)) ? colorPicker(p) : select(`opt-${k}`, k === "finish" ? "Buckle" : k[0].toUpperCase() + k.slice(1), p.options[k])),
    p.sizeInput ? sizeField(p) : "",
    p.monogram && monogram
      ? `<div class="field"><label for="initials">Initials (optional, +${money(monogram.amount)})</label><input id="initials" name="initials" type="text" maxlength="4" pattern="[A-Za-z]{1,4}" autocomplete="off" aria-describedby="initials-help"><p class="hint" id="initials-help">Up to 4 letters. Pieces with initials are final sale.</p></div>`
      : "",
    cap > 1
      ? `<div class="field"><label for="qty">Quantity</label><select id="qty" name="qty">${Array.from({ length: cap }, (_, i) => `<option value="${i + 1}">${i + 1}</option>`).join("")}</select></div>`
      : `<input type="hidden" name="qty" value="1">`,
  ].join("");
  return `${crumbs}<div class="product">
  ${gallery}
  <div class="product-info">
    <h1>${esc(p.name)}</h1>
    ${[p.build.color && `Color: ${p.build.color}`, p.build.thread && `Thread: ${p.build.thread}`].filter(Boolean).length ? `<p class="leather">${esc([p.build.color && `Color: ${p.build.color}`, p.build.thread && `Thread: ${p.build.thread}`].filter(Boolean).join(" \u00b7 "))}</p>` : ""}
    <div class="price">${money(p.amount)}</div>
    ${p.needsReview ? `<p class="notice">Draft preview: this piece is not visible to the public yet.</p>` : ""}
    ${
      p.outOfStock
        ? `<p class="notice">Out of stock for now.</p>
    <a class="btn" id="mto-request" href="mailto:${CONTACT}?subject=${encodeURIComponent("Back in stock: " + p.name)}&body=${encodeURIComponent(stockMessage(p))}" data-message="${esc(stockMessage(p))}">Ask about availability</a>`
        : p.soldOut
        ? `<p class="notice">Sold. We can make another one for you.</p>
    <a class="btn" id="mto-request" href="mailto:${CONTACT}?subject=${encodeURIComponent("New build: " + p.name)}&body=${encodeURIComponent(mtoMessage(p))}" data-message="${esc(mtoMessage(p))}">Request a new build</a>`
        : `${ready ? (p.stock > 1 ? `<p class="notice">Only ${p.stock} left.</p>` : "") : ""}
    <form id="add-form" method="post" action="/api/checkout">
      <input type="hidden" name="slug" value="${esc(p.slug)}">
      ${fields}
      <button type="submit" class="btn">Add to cart</button>
      <p class="error" role="alert"></p>
    </form>
    <noscript><p class="hint">Without JavaScript this button goes straight to checkout for this item.</p></noscript>`
    }
    <p class="terms">${esc(shipLine()).replace("14-day returns", '<a href="/returns">14-day returns</a>')}</p>
    ${p.description ? `<p class="desc">${esc(p.description)}</p>` : ""}
    <dl class="specs">${specRows(p).map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join("")}</dl>
    ${leatherNote(p) ? `<p class="leather-note"><strong>${esc(p.leather)}.</strong> ${esc(leatherNote(p))}</p>` : ""}
    <section class="product-reviews" aria-label="Reviews">
      <p class="proof-line"><a href="${ETSY_REVIEWS}" target="_blank" rel="noopener">\u2605 Etsy Star Seller \u00b7 5.0 stars on Etsy</a></p>
      ${reviewsFor(p).map((r) => `<blockquote><p>\u201c${esc(r.text)}\u201d</p><footer>${esc(r.name)} \u00b7 ${esc(r.date)}</footer></blockquote>`).join("")}
      <a class="all-reviews" href="${ETSY_REVIEWS}" target="_blank" rel="noopener">Read all reviews on Etsy \u2192</a>
    </section>
  </div>
</div>`;
}
