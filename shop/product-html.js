// One template for a product page, used by the server (netlify/functions/shop-page.js)
// so the page works without JavaScript, and by shop.js when it has to render in the browser.
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const money = (cents) => "$" + (cents / 100).toFixed(2).replace(/\.00$/, "");
export const CONTACT = "cs@traderspointleather.com";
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

// A product photo as WebP where a smaller copy exists (img/<slug>/tile/<name>-600.webp and -800.webp, made by
// scripts/tiles/make-tiles.mjs; -160.webp for the thumbnails), with the original JPEG as the fallback. The
// 800 copy is the photo's full width, so a phone screen gets the same detail at about a third of the bytes.
// The belt size chart stays a JPEG so its small print stays sharp. A WebP copy that fails to load is dropped for the JPEG.
const PHOTO_SIZES = "(max-width: 799px) 100vw, 45vw";
function photoHtml(src, img, thumb = false) {
  const m = /^(\/img\/.+\/)([^/]+)\.jpe?g$/i.exec(src || "");
  if (!m || /\/belt-size-chart\//.test(src)) return img;
  const base = m[1] + "tile/" + m[2];
  const source = thumb
    ? `<source type="image/webp" srcset="${esc(base)}-160.webp">`
    : `<source type="image/webp" sizes="${PHOTO_SIZES}" srcset="${esc(base)}-600.webp 600w, ${esc(base)}-800.webp 800w">`;
  // The fallback is on the image itself, so it works even when the WebP copy fails before shop.js runs.
  return `<picture>${source}${img.replace("<img ", `<img onerror="${FALLBACK}" `)}</picture>`;
}
const FALLBACK = "var s=this.parentNode.querySelector('source');if(s){s.remove();this.src=this.getAttribute('src')}";

// Every order comes gift-ready at no extra cost (owner, Dec 26). Under the buy button, with the pouch photo
// as a small landscape thumbnail, shown whole. The cart (shop.js) and /shipping carry the same news.
// The lifetime warranty (owner, Dec 29). Full terms in the Lifetime warranty section of /returns.
export const WARRANTY_LINE = `<p class="warranty-line"><strong>Lifetime warranty.</strong> If the stitching or workmanship ever fails, I repair it, or replace it if it can't be repaired. <a href="/returns#warranty">Warranty terms</a></p>`;
export const GIFT_LINE = `<p class="gift-line"><picture><source type="image/webp" srcset="/img/gift/pouch-240.webp"><img onerror="${FALLBACK}" src="/img/gift/pouch-240.jpg" alt="A cream cotton drawstring pouch printed with the Traders Point Leather logo" width="60" height="40" loading="lazy" decoding="async"></picture><span><strong>Arrives gift-ready.</strong> Every order, at no extra cost. <a href="/shipping#packing">How it's packed</a></span></p>`;

// A product video (owner, Jan 1): a manifest entry with `video` (the MP4, hosted on the site under img/<slug>/)
// and `src` (its still frame). Muted, looped, no controls and no play button (owner, Dec 28): shop.js plays it
// while its slide is in view and pauses it otherwise. preload="none", so a page that is never swiped costs only
// the still frame. Where a phone blocks autoplay, the still frame stays. Made by scripts/videos/add-video.sh.
function videoSlide(p, ph) {
  const label = ph.alt || `${displayName(p)}, video`;
  return `<figure class="slide video" data-color="${esc(ph.color || "")}"><video muted loop playsinline preload="none" disablepictureinpicture poster="${esc(ph.src)}" aria-label="${esc(label)}"><source src="${esc(ph.video)}" type="video/mp4"></video></figure>`;
}

// photos: [{src, color?, finish?, alt?, landscape?, video?}]. monogram: {amount} or null.
export function productHtml(p, { photos: allPhotos = [], monogram = null } = {}) {
  const cap = p.soldOut ? 0 : p.section === "made" ? 1 : p.stock !== null ? Math.min(p.stock, 10) : p.oneOfAKind ? 1 : 10;
  // A page with a pre-built color shows that color's photos when there are any.
  const photos = p.build.color && allPhotos.some((ph) => ph.color === p.build.color) ? allPhotos.filter((ph) => ph.color === p.build.color) : allPhotos;
  // Photos are shown whole (mostly 2:3 portrait) in a swipeable strip; thumbnails jump to one.
  const slides = photos.length
    ? photos
        .map(
          (ph, i) =>
            ph.video
              ? videoSlide(p, ph)
              : `<figure class="slide" data-color="${esc(ph.color || "")}"${ph.finish ? ` data-finish="${esc(ph.finish)}"` : ""}>${photoHtml(ph.src, `<img src="${esc(ph.src)}" alt="${esc(ph.alt || `${displayName(p)}${i ? `, photo ${i + 1} of ${photos.length}` : ""}`)}"${i ? ' loading="lazy" decoding="async"' : ' fetchpriority="high"'}>`)}</figure>`
        )
        .join("")
    : `<figure class="slide empty"><span>Photos coming soon</span></figure>`;
  const many = photos.length > 1;
  // A wide lead photo (marked `landscape` in the manifest) gets its wide frame from the start, so nothing moves when it loads.
  const gallery = `<div class="gallery${photos[0]?.landscape ? " landscape" : ""}">
    <div class="slides" tabindex="0" role="group" aria-label="Photos of ${esc(displayName(p))}">${slides}</div>
    ${many ? `<div class="gallery-nav"><button type="button" class="prev" aria-label="Previous photo">\u2039</button><span class="count" aria-live="polite">1 / ${photos.length}</span><button type="button" class="next" aria-label="Next photo">\u203a</button></div>
    <div class="thumbs">${photos
      .map(
        (ph, i) =>
          `<button type="button" aria-label="Show ${ph.video ? "the video" : `photo ${i + 1}`}" aria-current="${i === 0}" data-color="${esc(ph.color || "")}"${ph.video ? ' class="is-video"' : ""}>${ph.video ? `<img src="${esc(ph.src)}" alt="" loading="lazy" decoding="async" width="72" height="72">` : photoHtml(ph.src, `<img src="${esc(ph.src)}" alt="" loading="lazy" decoding="async" width="72" height="72">`, true)}</button>`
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
    <h1>${esc(displayName(p))}</h1>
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
    <noscript><p class="hint">Without JavaScript this button goes straight to checkout for this item.</p></noscript>
    ${GIFT_LINE}`
    }
    <p class="terms">${esc(shipLine()).replace("14-day returns", '<a href="/returns">14-day returns</a>')}</p>
    ${WARRANTY_LINE}
    ${p.description ? `<p class="desc">${esc(p.description)}</p>` : ""}
    <dl class="specs">${specRows(p).map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join("")}</dl>
    ${leatherNote(p) ? `<p class="leather-note"><strong>${esc(p.leather)}.</strong> ${esc(leatherNote(p))}</p>` : ""}
    <section class="product-reviews" aria-label="Reviews">
      <p class="proof-line"><a href="${ETSY_REVIEWS}" target="_blank" rel="noopener">\u2605 Etsy Star Seller \u00b7 5.0 from 39 reviews</a></p>
      ${reviewsFor(p).map((r) => `<blockquote><p>\u201c${esc(r.text)}\u201d</p><footer>${esc(r.name)} \u00b7 ${esc(r.date)}</footer></blockquote>`).join("")}
      <a class="all-reviews" href="${ETSY_REVIEWS}" target="_blank" rel="noopener">Read all reviews on Etsy \u2192</a>
    </section>
  </div>
</div>`;
}

// What a piece is, in plain words, for its page heading and photo descriptions: a name from Stripe
// that does not say ("CygnusV3 in Italian Leather - Cognac Minerva") gets its kind after the model
// ("CygnusV3 Bifold Wallet in Italian Leather - Cognac Minerva"). The model, V3 or V2 included, stays.
const WALLET_KINDS = [[/^(Sparrow|Jonas)/, "Vertical Wallet"], [/^(Cygnet|Cygnus)/, "Bifold Wallet"], [/^GV1/, "Snap Wallet"]];
export function displayName(p) {
  const name = p.name || "";
  if (/wallet|bifold|sleeve|belt|collar/i.test(name)) return name;
  let kind = "";
  if (p.type === "wallet") {
    kind = "Wallet";
    WALLET_KINDS.forEach(([re, k]) => { if (re.test(name)) kind = k; });
  } else if (p.type === "belt") kind = "Belt";
  else if (p.type === "collar") kind = "Dog Collar";
  if (!kind) return name;
  const m = /^(\S+)( in .+)$/.exec(name);
  return m ? `${m[1]} ${kind}${m[2]}` : `${name} ${kind}`;
}

// ── The two shop pages (Wallets, Belts and Dog Collars), rendered on the server ──
// The same cards shop.js draws, so search engines and visitors without JavaScript see every piece and
// its link. shop.js redraws the grid with the same markup once the catalog loads. Keep the card and
// the section rules in step with shop.js (CATS, card, cardName, tileImg).
const isStrap = (p) => p.type === "belt" || p.type === "collar";
export function photosFor(p, manifest = {}) {
  const all = manifest[p.slug] || (p.images || []).map((src) => ({ src }));
  const mine = p.build && p.build.color ? all.filter((ph) => ph.color === p.build.color) : [];
  return mine.length ? mine : all;
}
export const SHOP_PAGES = [
  { slug: "wallets", title: "Wallets", lede: "Every wallet is made by hand, one at a time, in Traders Point, Indiana.",
    has: (p, photos) => !isStrap(p) && !(p.soldOut && !p.outOfStock) && photos.length > 0 },
  { slug: "belts", title: "Belts and Dog Collars", lede: "Cut to your length or size by hand, and shipped in 1\u20132 weeks.", has: (p) => isStrap(p) },
];
const TILES = { "collar-horween-cxl": "/img/collar-horween-cxl/01.jpg" };
const TILE_SIZES = "(max-width: 599px) calc(50vw - 30px), 300px";
function tileImgHtml(src, eager) {
  const m = /^(\/img\/.+\/)([^/]+)\.jpe?g$/i.exec(src);
  const square = m && m[2] === "tile";
  const img = `<img src="${esc(src)}" alt="" loading="${eager ? "eager" : "lazy"}" decoding="async" width="${square ? 600 : 800}" height="${square ? 600 : 1200}">`;
  if (!m) return img;
  const base = m[1] + "tile/" + m[2];
  const srcset = square ? `${base}-600.webp 600w` : `${base}-600.webp 600w, ${base}-800.webp 800w`;
  return `<picture><source type="image/webp" sizes="${TILE_SIZES}" srcset="${esc(srcset)}">${img}</picture>`;
}
const CARD_KINDS = [[/^(Sparrow|Jonas)/, "Vertical wallet"], [/^(Cygnet|Cygnus)/, "Bifold"]];
export function cardName(p) {
  const nm = cardName0(p);
  let type = "";
  if (p.type === "wallet") CARD_KINDS.forEach(([re, k]) => { if (re.test(p.name || "")) type = k; });
  nm.kind = nm.kind || type;
  return nm;
}
function cardName0(p) {
  const m = /^(.+?) in (.+?)(?: - (.+))?$/.exec(p.name || "");
  if (!m) return { title: p.name, sub: "" };
  // A wallet's leather line always ends in "Leather" (owner, Dec 15).
  const parts = p.type === "wallet" ? m[2].split(/ with /i) : [m[2]];
  const leather = p.type === "wallet" && !/leather$/i.test(parts[0]) ? parts[0] + " Leather" : parts[0];
  if (!m[3] && p.type === "wallet") {
    const colors = p.options && p.options.color ? p.options.color.length : 0;
    const marble = /^(.*marbled)\b/i.exec(parts[0]);
    const which = (colors > 1 ? colors + " Colors" : "") || parts[1] || (marble && marble[1]);
    return { title: which ? m[1] + " \u00b7 " + which : m[1], sub: leather };
  }
  if (m[3] && p.build && p.build.color && /wallet|sleeve|bifold|belt|collar/i.test(m[3])) {
    return { title: m[1] + " \u00b7 " + p.build.color, sub: leather, kind: m[3].charAt(0) + m[3].slice(1).toLowerCase() };
  }
  return { title: m[3] ? m[1] + " \u00b7 " + m[3] : m[1], sub: leather };
}
export function cardHtml(p, i, photos) {
  const badges = [];
  if (p.needsReview) badges.push("Draft");
  if (p.soldOut) badges.push("Out of stock");
  else if (p.section === "ready" && p.stock > 1) badges.push("Only " + p.stock + " left");
  const src = TILES[p.slug] || (photos[0] && photos[0].src);
  const nm = cardName(p);
  return `<li><a class="card${p.soldOut ? " out" : ""}" href="/shop/${encodeURIComponent(p.slug)}"><div class="card-img">${src ? tileImgHtml(src, i < 4) : "<span>Photos coming soon</span>"}</div>${
    badges.length ? `<div class="badges">${badges.map((b) => `<span class="badge">${esc(b)}</span>`).join("")}</div>` : ""
  }<div class="card-body"><h2>${esc(nm.title)}</h2>${nm.sub ? `<div class="leather">${esc(nm.sub)}</div>` : ""}${nm.kind ? `<div class="kind">${esc(nm.kind)}</div>` : ""}<div class="price">${money(p.amount)}</div></div></a></li>`;
}
// Wallets are listed grouped by model, in the owner's order (Dec 29): CygnusV3, then CygnetV3, SparrowV2,
// JonasV3, any other model, and the GV1 and SiahV2 card holders last. Keep in step with modelRank() in shop.js.
const MODEL_ORDER = [/^Cygnus/i, /^Cygnet/i, /^Sparrow/i, /^Jonas/i, null, /^GV1\b/i, /^Siah/i];
export function modelRank(p) {
  const i = MODEL_ORDER.findIndex((re) => re && re.test(p.name || ""));
  return i === -1 ? MODEL_ORDER.indexOf(null) : i;
}
// The page's heading, lede, tabs and grid. products: the catalog's products in its order.
export function shopPageHtml(slug, products, manifest = {}) {
  const page = SHOP_PAGES.find((c) => c.slug === slug);
  if (!page) return null;
  const items = products
    .filter((p) => p.slug !== "monogram")
    .map((p, i) => ({ p, i, ph: photosFor(p, manifest) }))
    .filter((x) => page.has(x.p, x.ph))
    // Grouped by model; within a model, pieces to buy now come first, then the catalog's order.
    .sort((a, b) => (modelRank(a.p) - modelRank(b.p)) || (a.p.soldOut - b.p.soldOut) || (a.i - b.i));
  const tabs = SHOP_PAGES.map((c) => `<a href="/shop/${c.slug}"${c.slug === slug ? ' aria-current="page"' : ""}>${esc(c.title)}</a>`).join("");
  const grid = items.length ? `<ul class="grid">${items.map((x, i) => cardHtml(x.p, i, x.ph)).join("")}</ul>` : `<p class="muted">Nothing here right now.</p>`;
  return { title: page.title, lede: page.lede, tabs, grid };
}

// "More like this" under a product page, rendered on the server so the page carries links to other pieces
// without JavaScript. The same pick as similar() in shop.js (keep the two in step): up to three pieces to buy
// now, the same model first, then the same kind (bifold, vertical wallet), then the same leather, then the
// rest of its shop page. Ties keep the catalog's order.
export function similarTo(p, products, manifest = {}) {
  const model = (q) => (q.name || "").split(" ")[0];
  const kind = cardName(p).kind;
  const score = (q) => (q.type === p.type ? 8 : 0) + (p.type === "wallet" && model(q) === model(p) ? 4 : 0) +
    (kind && cardName(q).kind === kind ? 2 : 0) + (q.leather && q.leather === p.leather ? 1 : 0);
  return products
    .filter((q) => q.slug !== p.slug && q.slug !== "monogram" && !q.soldOut && photosFor(q, manifest).length && isStrap(q) === isStrap(p))
    .map((q, i) => ({ q, i, s: score(q) }))
    .sort((a, b) => (b.s - a.s) || (a.i - b.i))
    .slice(0, 3)
    .map((x) => x.q);
}
export function relatedHtml(p, products, manifest = {}) {
  const more = similarTo(p, products, manifest);
  if (!more.length) return "";
  return `<section class="related" aria-labelledby="related-title"><h2 id="related-title">More like this</h2><ul class="grid">${more.map((q) => cardHtml(q, 9, photosFor(q, manifest))).join("")}</ul></section>`;
}
