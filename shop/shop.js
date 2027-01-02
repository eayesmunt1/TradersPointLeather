/* Cart and shop pages. Vanilla, no framework. The cart holds only
   {slug, qty, options, initials}: prices are never stored here, they come from
   /api/catalog on every load, and /api/checkout looks them up again. */
(function () {
  'use strict';

  // Palette trial: ?theme=classic shows the old dark palette, ?theme=warm the new one. Remembered per tab.
  (function () {
    var t = new URLSearchParams(location.search).get('theme');
    try { if (t === 'classic' || t === 'warm') sessionStorage.setItem('tpl-theme', t); t = sessionStorage.getItem('tpl-theme'); } catch (e) {}
    if (t === 'classic') document.documentElement.setAttribute('data-theme', 'classic');
  })();

  var KEY = 'tpl-cart-v1';
  // Matches shipLine() in product-html.js: everything ships in 1-2 weeks, with 14-day returns (none with initials).
  function shipText() {
    return 'Free shipping (US). Ships in 1\u20132 weeks. Delivery takes 5\u20137 days in the lower 48. 14-day returns if undamaged and without initials; buyer pays return shipping.';
  }
  var memory = null; // used when localStorage is unavailable
  var catalog = null;
  var manifest = {}; // /img/manifest.json: local photos per slug, [{src, color?}]
  var notice = '';
  var swatchSrc = null; // from product-html.js, loaded with the catalog

  /* ── storage ── */
  function readCart() {
    if (memory) return memory;
    try {
      var v = JSON.parse(localStorage.getItem(KEY));
      if (Array.isArray(v)) return v.filter(function (i) { return i && typeof i.slug === 'string' && i.qty > 0; });
    } catch (e) {}
    return [];
  }
  function writeCart(items) {
    memory = items;
    try { localStorage.setItem(KEY, JSON.stringify(items)); memory = null; } catch (e) {}
    renderAll();
  }
  function lineKey(i) { return [i.slug, JSON.stringify(i.options || {}), i.initials || ''].join('|'); }

  /* ── analytics ── */
  // GA4 ecommerce events. gtag() is defined in each page's head and queues in dataLayer until
  // gtag.js loads (it loads late, once the page is idle), so an event sent early is not lost.
  // Initials are sent only as "Initials", never the letters.
  function track(name, params) {
    try { if (typeof window.gtag === 'function') window.gtag('event', name, params); } catch (e) {}
  }
  function gaItem(i, p) {
    var o = i.options || {}, variant = [];
    ['color', 'thread', 'size', 'snap', 'finish'].forEach(function (k) { if (o[k]) variant.push(o[k]); });
    if (o.sizeText) variant.push(o.sizeText);
    if (i.initials) variant.push('Initials');
    var it = { item_id: i.slug, item_name: p ? p.name : i.slug, item_brand: 'Traders Point Leather',
      price: p ? lineTotal({ initials: i.initials, qty: 1 }, p) / 100 : 0, quantity: i.qty || 1 };
    if (p && p.type) it.item_category = p.type;
    if (variant.length) it.item_variant = variant.join(' / ');
    return it;
  }
  // value: the items' total, in dollars.
  function ecommerce(lines) {
    var items = lines.map(function (l) { return gaItem(l, product(l.slug)); }).filter(function (x) { return x.price > 0; });
    var value = items.reduce(function (n, x) { return n + x.price * x.quantity; }, 0);
    return { currency: 'USD', value: Math.round(value * 100) / 100, items: items };
  }
  function trackCart(name) { if (catalog) track(name, ecommerce(readCart())); }
  // For an event sent just before leaving the page: done() runs once GA has sent it, or after ms
  // at most (gtag.js may not be in yet, or blocked).
  function trackThen(name, params, ms, done) {
    var called = false;
    function go() { if (!called) { called = true; done(); } }
    params.event_callback = go;
    params.transport_type = 'beacon';
    track(name, params);
    setTimeout(go, ms);
  }

  /* ── helpers ── */
  // The same leather swatches the color picker uses, for a cart line (see SWATCHES in product-html.js).
  function swatch(p, color) { return swatchSrc ? swatchSrc(p, color) : ''; }
  function money(cents) { return '$' + (cents / 100).toFixed(2).replace(/\.00$/, ''); }
  function el(tag, props, kids) {
    var n = document.createElement(tag);
    Object.keys(props || {}).forEach(function (k) {
      if (k === 'text') n.textContent = props[k];
      else if (k === 'class') n.className = props[k];
      else n.setAttribute(k, props[k]);
    });
    (kids || []).forEach(function (c) { if (c) n.append(c); });
    return n;
  }
  // A grid tile loads a small WebP copy of its photo (600 or 800 wide, made by scripts/tiles), not the
  // full 800x1200 JPEG; the JPEG stays as the fallback, and product pages keep the full photos.
  // If a copy is missing (a new photo before the script was re-run), the tile drops back to the JPEG.
  var TILE_SIZES = '(max-width: 599px) calc(50vw - 30px), 300px';
  // eager: the first row of a listing loads at once rather than waiting on lazy loading.
  function tileImg(src, eager) {
    var m = /^(\/img\/.+\/)([^/]+)\.jpe?g$/i.exec(src);
    var square = m && m[2] === 'tile';
    var img = el('img', { src: src, alt: '', loading: eager ? 'eager' : 'lazy', decoding: 'async', width: square ? '600' : '800', height: square ? '600' : '1200' });
    if (!m) return img;
    var base = m[1] + 'tile/' + m[2];
    var source = el('source', { type: 'image/webp', sizes: TILE_SIZES,
      srcset: square ? base + '-600.webp 600w' : base + '-600.webp 600w, ' + base + '-800.webp 800w' });
    img.addEventListener('error', function () { if (source.parentNode) { source.remove(); img.src = src; } });
    return el('picture', {}, [source, img]);
  }
  function product(slug) {
    if (!catalog) return null;
    for (var i = 0; i < catalog.products.length; i++) if (catalog.products[i].slug === slug) return catalog.products[i];
    return null;
  }
  // ?drafts=1 previews products still flagged needs_review; the server leaves them out otherwise.
  var DRAFTS = new URLSearchParams(location.search).get('drafts') === '1';
  if (DRAFTS) {
    var noindex = document.createElement('meta');
    noindex.name = 'robots'; noindex.content = 'noindex, nofollow';
    document.head.append(noindex);
  }
  function visible(p) { return true; }
  function maxQty(p) { return p.soldOut ? 0 : p.section === 'made' ? 1 : p.stock !== null ? Math.min(p.stock, 10) : p.oneOfAKind ? 1 : 10; }
  // title: the line's name; a color already in it is not said again.
  function optionText(i, title) {
    var o = i.options || {}, parts = [];
    ['color', 'thread', 'size', 'snap', 'finish'].forEach(function (k) { if (o[k] && !(k === 'color' && title && title.slice(-o[k].length) === o[k])) parts.push((k === 'finish' ? 'Buckle' : k[0].toUpperCase() + k.slice(1)) + ': ' + o[k]); });
    if (o.sizeText) parts.push((o.sizeLabel || 'Size') + ': ' + o.sizeText);
    if (i.initials) parts.push('Initials: ' + i.initials + (catalog && catalog.monogram ? ' (+' + money(catalog.monogram.amount) + ')' : '') + ', final sale');
    return parts.join(' · ');
  }

  /* ── catalog ── */
  var catalogPromise = Promise.all([
    fetch('/api/catalog' + (DRAFTS ? '?drafts=1' : '')).then(function (r) { if (!r.ok) throw new Error('catalog'); return r.json(); }),
    fetch('/img/manifest.json').then(function (r) { return r.json(); }).catch(function () { return {}; }),
    import('/shop/product-html.js').then(function (m) { swatchSrc = m.swatchSrc; }).catch(function () {}),
  ]).then(function (res) { catalog = res[0]; manifest = res[1]; prune(); return catalog; });

  // Our own photos first, then whatever Stripe holds for the product.
  function photos(p) {
    var all = manifest[p.slug] || p.images.map(function (src) { return { src: src }; });
    // A page with a fixed colour shows that colour's photos when there are any.
    var mine = p.build && p.build.color ? all.filter(function (ph) { return ph.color === p.build.color; }) : [];
    return mine.length ? mine : all;
  }

  // Drop anything sold out or removed since it was added, and say so.
  function prune() {
    var items = readCart(), kept = [], dropped = 0;
    items.forEach(function (i) {
      var p = product(i.slug);
      if (!p || !visible(p) || p.soldOut) { dropped++; return; }
      i.qty = Math.min(i.qty, maxQty(p));
      kept.push(i);
    });
    if (dropped) notice = dropped === 1 ? 'An item in your cart sold out and was removed.' : dropped + ' items in your cart sold out and were removed.';
    if (kept.length !== items.length || dropped) writeCart(kept); else renderAll();
  }

  /* ── cart actions ── */
  function add(item) {
    var items = readCart(), k = lineKey(item), found = false;
    var p = product(item.slug), cap = p ? maxQty(p) : 10, added = item.qty;
    items.forEach(function (i) { if (lineKey(i) === k) { added = Math.min(i.qty + item.qty, cap) - i.qty; i.qty += added; found = true; } });
    if (!found) items.push(item);
    if (added > 0) track('add_to_cart', ecommerce([Object.assign({}, item, { qty: added })]));
    notice = '';
    writeCart(items);
    openDrawer();
  }
  function setQty(index, qty) {
    var items = readCart(), line = items[index];
    if (!line) return;
    var diff = Math.max(qty, 0) - line.qty;
    if (diff) track(diff > 0 ? 'add_to_cart' : 'remove_from_cart', ecommerce([Object.assign({}, line, { qty: Math.abs(diff) })]));
    if (qty < 1) items.splice(index, 1); else items[index].qty = qty;
    notice = '';
    writeCart(items);
  }
  function count() { return readCart().reduce(function (n, i) { return n + i.qty; }, 0); }

  /* ── rendering ── */
  // Belts and the dog collar share a page: both are cut to a length or size after the order.
  function isStrap(p) { return p.type === 'belt' || p.type === 'collar'; }
  // The two pages under /shop: every wallet on one, belts and the dog collar on the other.
  // A wallet that sold for good (a Ready to Ship piece at zero stock) is left off, as before; one marked out of stock stays, so it is still seen.
  var CATS = [
    { slug: 'wallets', title: 'Wallets', lede: 'Every wallet is made by hand, one at a time, in Traders Point, Indiana.',
      // A wallet with no photos yet stays off the list (its own page still works) rather than showing an empty tile.
      has: function (p) { return !isStrap(p) && !(p.soldOut && !p.outOfStock) && photos(p).length > 0; }, empty: 'Nothing here right now.' },
    { slug: 'belts', title: 'Belts and Dog Collars', lead: 'belt-newbury-latigo-burgundy', lede: 'Cut to your length or size by hand, and shipped in 1\u20132 weeks.',
      has: isStrap, empty: 'Nothing here right now.' },
  ];

  // A card shows its first gallery photo unless it is listed here. Cards are 2:3 and fill edge to edge,
  // so a piece whose first photo is wide gets a portrait one from its own gallery instead.
  var TILES = { 'collar-horween-cxl': '/img/collar-horween-cxl/01.jpg' };
  function tileSrc(p) { var ph = photos(p)[0]; return TILES[p.slug] || (ph && ph.src); }
  // "Model in Leather - Color" reads as Model \u00b7 Color over the leather, so the color is never cut off.
  // When the part after " - " is a product type, not a color, lead with the build color and put the type under the leather.
  // A plain type on its own line under the leather, for models whose names do not say what they are. Never in the title.
  var WALLET_TYPES = [[/^(Sparrow|Jonas)/, 'Vertical wallet'], [/^(Cygnet|Cygnus)/, 'Bifold']];
  // color: the one a buyer picked, for a cart line; a listing card says how many there are instead.
  function cardName(p, color) {
    var nm = cardName0(p, color), type = '';
    if (p.type === 'wallet') WALLET_TYPES.forEach(function (t) { if (t[0].test(p.name || '')) type = t[1]; });
    nm.kind = nm.kind || type;
    return nm;
  }
  function cardName0(p, color) {
    var m = /^(.+?) in (.+?)(?: - (.+))?$/.exec(p.name || '');
    if (!m) return { title: p.name, sub: '' };
    // A wallet's leather line always ends in "Leather": "Newbury Balmoral Leather", never "Italian Leather Leather" (owner, Dec 15).
    // What follows "with" ("... Shell Cordovan with Tannery Stamp") goes in the title, so the line still ends in "Leather".
    var parts = p.type === 'wallet' ? m[2].split(/ with /i) : [m[2]];
    var leather = p.type === 'wallet' && !/leather$/i.test(parts[0]) ? parts[0] + ' Leather' : parts[0];
    // With no color in its name a wallet still says which one it is: the color picked, how many there are,
    // the "with" part, or the marbling.
    if (!m[3] && p.type === 'wallet') {
      var colors = p.options && p.options.color ? p.options.color.length : 0;
      var marble = /^(.*marbled)\b/i.exec(parts[0]);
      var which = color || (colors > 1 ? colors + ' Colors' : '') || parts[1] || (marble && marble[1]);
      return { title: which ? m[1] + ' \u00b7 ' + which : m[1], sub: leather };
    }
    if (m[3] && p.build && p.build.color && /wallet|sleeve|bifold|belt|collar/i.test(m[3])) {
      return { title: m[1] + ' \u00b7 ' + p.build.color, sub: leather, kind: m[3].charAt(0) + m[3].slice(1).toLowerCase() };
    }
    return { title: m[3] ? m[1] + ' \u00b7 ' + m[3] : m[1], sub: leather };
  }
  // A product card on a listing, and under "More like this" on a product page. i is its place in the
  // list: the first four (a full first row on a wide screen) load eagerly.
  function card(p, i) {
    var ready = p.section === 'ready', badges = [];
    if (p.needsReview) badges.push('Draft');
    if (p.soldOut) badges.push('Out of stock');
    else {
      if (ready && p.stock > 1) badges.push('Only ' + p.stock + ' left');
    }
    var src = tileSrc(p);
    var nm = cardName(p), title = nm.title, sub = nm.sub;
    return el('li', {}, [el('a', { class: 'card' + (p.soldOut ? ' out' : ''), href: '/shop/' + encodeURIComponent(p.slug) + (DRAFTS ? '?drafts=1' : '') }, [
      el('div', { class: 'card-img' }, [src ? tileImg(src, i < 4) : el('span', { text: 'Photos coming soon' })]),
      badges.length ? el('div', { class: 'badges' }, badges.map(function (b) { return el('span', { class: 'badge', text: b }); })) : null,
      el('div', { class: 'card-body' }, [
        el('h2', { text: title }),
        sub ? el('div', { class: 'leather', text: sub }) : null,
        nm.kind ? el('div', { class: 'kind', text: nm.kind }) : null,
        el('div', { class: 'price', text: money(p.amount) }),
      ]),
    ])]);
  }

  // Wallets are listed grouped by model, in the owner's order (Dec 29): CygnusV3, then CygnetV3, SparrowV2,
  // JonasV3, any other model, and the GV1 and SiahV2 card holders last. Keep in step with modelRank() in product-html.js.
  var MODEL_ORDER = [/^Cygnus/i, /^Cygnet/i, /^Sparrow/i, /^Jonas/i, null, /^GV1\b/i, /^Siah/i];
  function modelRank(p) {
    for (var i = 0; i < MODEL_ORDER.length; i++) if (MODEL_ORDER[i] && MODEL_ORDER[i].test(p.name || '')) return i;
    return MODEL_ORDER.indexOf(null);
  }

  // Keep in step with similarTo() in product-html.js, which renders the same section on the server.
  // Up to three pieces like this one, to buy now: the same model first, then the same kind (bifold, vertical
  // wallet), then the same leather, then the rest of its shop page. Ties keep the catalog's order.
  function similar(p) {
    var all = catalog.products.filter(function (q) { return q.slug !== p.slug && q.slug !== 'monogram' && !q.soldOut && photos(q).length; });
    var model = function (q) { return (q.name || '').split(' ')[0]; }, kind = cardName(p).kind;
    function score(q) {
      return (q.type === p.type ? 8 : 0) + (p.type === 'wallet' && model(q) === model(p) ? 4 : 0) +
        (kind && cardName(q).kind === kind ? 2 : 0) + (q.leather && q.leather === p.leather ? 1 : 0);
    }
    return all.filter(function (q) { return isStrap(q) === isStrap(p); })
      .map(function (q, i) { return { q: q, i: i, s: score(q) }; })
      .sort(function (a, b) { return (b.s - a.s) || (a.i - b.i); })
      .slice(0, 3).map(function (x) { return x.q; });
  }

  // A tile for a whole category, on the empty cart page.
  function tile(c, items) {
    // The section's chosen lead if it is there; else a wallet, so a section is introduced by a wallet when it has any;
    // else a belt (never the dog collar); else the first piece.
    var lead = items.filter(function (p) { return p.slug === c.lead; })[0]
      || items.filter(function (p) { return p.type === 'wallet' && !p.soldOut; })[0]
      || items.filter(function (p) { return p.type === 'wallet'; })[0]
      || items.filter(function (p) { return p.type === 'belt'; })[0]
      || items[0];
    var src = lead ? tileSrc(lead) : null;
    return el('li', {}, [el('a', { class: 'card', href: '/shop/' + c.slug + (DRAFTS ? '?drafts=1' : '') }, [
      el('div', { class: 'card-img' }, [src ? tileImg(src) : el('span', { text: 'Coming soon' })]),
      el('div', { class: 'card-body' }, [
        el('h2', { text: c.title }),
        el('p', { class: 'leather', text: c.lede }),
        el('div', { class: 'price', text: items.length + (items.length === 1 ? ' piece' : ' pieces') }),
      ]),
    ])]);
  }


  // Every order comes gift-ready at no extra cost; one line before checkout, with the box photo whole.
  // Matches GIFT_LINE in product-html.js and the packing section on /shipping.
  function giftLine() {
    var img = el('img', { src: '/img/gift/box-240.jpg', alt: '', width: '60', height: '40', loading: 'lazy', decoding: 'async' });
    img.addEventListener('error', function () { var s = img.parentNode.querySelector('source'); if (s) { s.remove(); img.src = img.getAttribute('src'); } });
    return el('p', { class: 'gift-line' }, [
      el('picture', {}, [el('source', { type: 'image/webp', srcset: '/img/gift/box-240.webp' }), img]),
      el('span', {}, [el('strong', { text: 'Arrives gift-ready.' }), document.createTextNode(' Every order, at no extra cost.')]),
    ]);
  }

  // The email asked for in the cart, kept while the cart redraws. Checkout uses it to find the buyer in
  // Stripe, so a first-order code like WELCOME15 works once per email. Never sent to analytics.
  var cartEmail = '';

  function lineTotal(i, p) { return (p.amount + (i.initials && catalog.monogram ? catalog.monogram.amount : 0)) * i.qty; }

  function renderCartInto(box, onCheckout) {
    box.replaceChildren();
    var items = readCart();
    if (notice) box.append(el('p', { class: 'notice', role: 'status', text: notice }));
    if (!catalog) { box.append(el('p', { class: 'cart-empty', text: 'Loading your cart…' })); return; }
    if (!items.length) {
      box.append(el('p', { class: 'cart-empty', text: 'Your cart is empty.' }), el('a', { class: 'btn btn-shop', href: '/shop/wallets', text: 'Shop' }));
      // The full page also shows the shop sections; the drawer stays short.
      if (box.id === 'cart-page') {
        var all = catalog.products.filter(function (q) { return q.slug !== 'monogram'; });
        box.append(el('ul', { class: 'grid tiles cart-tiles' }, CATS.map(function (k) { return tile(k, all.filter(k.has)); })));
      }
      return;
    }
    var ul = el('ul', { class: 'cart-lines' }), subtotal = 0;
    items.forEach(function (i, idx) {
      var p = product(i.slug); if (!p) return;
      var total = lineTotal(i, p); subtotal += total;
      // Prefer a photo in the colour the buyer chose.
      var ph = photos(p), color = (i.options || {}).color;
      var finish = (i.options || {}).finish;
      var pick = ph.filter(function (x) { return (x.color && x.color === color) || (x.finish && x.finish === finish); })[0] || ph[0];
      // No photo in that colour: show its leather swatch rather than a wallet in another colour.
      var sw = color && !(pick && pick.color === color) ? swatch(p, color) : '';
      if (sw) pick = { src: sw };
      var nm = cardName(p, color);
      var thumb = pick ? el('img', { src: pick.src, alt: '', width: '72', height: '72' }) : el('div', { class: 'ph' });
      var minus = el('button', { type: 'button', 'aria-label': 'Decrease quantity of ' + p.name, text: '−' });
      var plus = el('button', { type: 'button', 'aria-label': 'Increase quantity of ' + p.name, text: '+' });
      if (i.qty >= maxQty(p)) plus.disabled = true;
      minus.addEventListener('click', function () { setQty(idx, i.qty - 1); });
      plus.addEventListener('click', function () { setQty(idx, i.qty + 1); });
      var remove = el('button', { type: 'button', class: 'link-btn', 'aria-label': 'Remove ' + p.name + ' from cart', text: 'Remove' });
      remove.addEventListener('click', function () { setQty(idx, 0); });
      ul.append(el('li', { class: 'cart-line' }, [
        thumb,
        el('div', {}, [
          el('h3', { text: nm.title }),
          nm.sub ? el('div', { class: 'leather', text: nm.sub }) : null,
          nm.kind ? el('div', { class: 'leather', text: nm.kind }) : null,
          el('div', { class: 'opts', text: optionText(i, nm.title) }),
          // A piece sold one per line has no stepper: "+" could never add, and "\u2212" would only remove it.
          el('div', { class: 'qty' }, maxQty(p) > 1 ? [minus, el('output', { 'aria-label': 'Quantity', text: String(i.qty) }), plus, remove] : [remove]),
        ]),
        el('div', { class: 'line-total price', text: money(total) }),
      ]));
    });
    var btn = el('button', { type: 'button', class: 'btn', text: 'Checkout' });
    var err = el('p', { class: 'error', role: 'alert' });
    var emailId = 'cart-email-' + (box.id || 'drawer');
    var email = el('input', { id: emailId, type: 'email', name: 'email', autocomplete: 'email', inputmode: 'email', required: '', placeholder: 'you@example.com', 'aria-describedby': emailId + '-hint' });
    email.value = cartEmail;
    email.addEventListener('input', function () { cartEmail = email.value.trim(); });
    email.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); btn.click(); } });
    var emailField = el('div', { class: 'cart-email' }, [
      el('label', { for: emailId, text: 'Email for your order' }),
      email,
      el('p', { class: 'hint', id: emailId + '-hint', text: 'Have a welcome code? It works on your first order with this email.' }),
    ]);
    btn.addEventListener('click', function () {
      cartEmail = email.value.trim();
      if (!cartEmail || !email.checkValidity()) { err.textContent = 'Please enter your email to check out.'; email.focus(); return; }
      checkout(btn, err);
    });
    box.append(ul, el('div', { class: 'cart-summary' }, [
      el('div', { class: 'row subtotal' }, [el('span', { text: 'Subtotal' }), el('span', { text: money(subtotal) })]),
      el('div', { class: 'row muted' }, [el('span', { text: 'Shipping' }), el('span', { text: 'Free' })]),
      giftLine(),
      el('p', { class: 'terms', text: shipText() }),
      el('p', { class: 'cart-policy' }, [el('a', { href: '/shipping', text: 'Shipping' }), document.createTextNode(' \u00b7 '), el('a', { href: '/returns', text: 'Returns' }), document.createTextNode(' \u00b7 '), el('a', { href: '/terms', text: 'Terms' }), document.createTextNode(' \u00b7 '), el('a', { href: '/privacy', text: 'Privacy' })]),
      emailField, btn, err,
    ]));
  }

  function checkout(btn, err) {
    err.textContent = '';
    btn.disabled = true; btn.textContent = 'One moment…';
    // Sent now, so it is in GA's queue well before the redirect to Stripe; the redirect waits
    // for it to go out (a second at most).
    var sent = false, waiting = null;
    trackThen('begin_checkout', ecommerce(readCart()), 1000, function () { sent = true; if (waiting) waiting(); });
    var items = readCart().map(function (i) {
      var o = i.options || {};
      return { slug: i.slug, qty: i.qty, initials: i.initials || '', options: { color: o.color, thread: o.thread, size: o.size, snap: o.snap, finish: o.finish, sizeText: o.sizeText } };
    });
    fetch('/api/checkout', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ items: items, email: cartEmail }) })
      .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, d: d }; }); })
      .then(function (res) {
        if (res.ok && res.d.url) {
          var go = function () { window.location.assign(res.d.url); };
          if (sent) go(); else waiting = go;
          return;
        }
        throw new Error(res.d.error || 'Could not start checkout.');
      })
      .catch(function (e) {
        err.textContent = e.message;
        btn.disabled = false; btn.textContent = 'Checkout';
      });
  }

  /* ── drawer ── */
  var dialog = null;
  function buildDrawer() {
    dialog = el('dialog', { class: 'drawer', 'aria-labelledby': 'drawer-title' });
    var close = el('button', { type: 'button', class: 'drawer-close', 'aria-label': 'Close cart', text: '×' });
    close.addEventListener('click', function () { dialog.close(); });
    dialog.append(el('div', { class: 'drawer-inner' }, [
      el('div', { class: 'drawer-head' }, [el('h2', { id: 'drawer-title', text: 'Your cart' }), close]),
      el('div', { class: 'drawer-body', id: 'drawer-body' }),
    ]));
    // A click on the backdrop lands on the dialog element itself.
    dialog.addEventListener('click', function (e) { if (e.target === dialog) dialog.close(); });
    document.body.append(dialog);
  }
  function openDrawer() {
    if (!dialog) return;
    renderAll();
    if (!dialog.open) dialog.showModal();
    var c = dialog.querySelector('.drawer-close'); if (c) c.focus();
  }

  function renderAll() {
    var n = count();
    document.querySelectorAll('.cart-count').forEach(function (s) { s.textContent = String(n); });
    if (dialog) renderCartInto(dialog.querySelector('#drawer-body'));
    var page = document.getElementById('cart-page');
    if (page) renderCartInto(page);
  }

  /* ── pages ── */
  // Wires up a rendered product page: photo gallery, colour-matched photos, add to cart.
  // Long reviews on a product page: folded to six lines on a phone, with "Read more" under any that is cut.
  function foldReviews(box) {
    var quotes = [].slice.call(box.querySelectorAll('.product-reviews blockquote'));
    if (!quotes.length) return;
    var items = quotes.map(function (bq) {
      var p = bq.querySelector('p');
      p.classList.add('clamp');
      var more = el('button', { type: 'button', class: 'review-more', text: 'Read more', 'aria-expanded': 'false' });
      more.hidden = true;
      more.addEventListener('click', function () {
        var open = p.classList.toggle('clamp') === false;
        more.textContent = open ? 'Show less' : 'Read more';
        more.setAttribute('aria-expanded', String(open));
      });
      p.after(more);
      return { p: p, more: more };
    });
    function mark() {
      items.forEach(function (x) { if (x.p.classList.contains('clamp')) x.more.hidden = x.p.scrollHeight <= x.p.clientHeight + 2; });
    }
    mark();
    // Measure again once the web fonts are in: before then the text is a different size.
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(mark);
    window.addEventListener('load', mark);
    window.addEventListener('resize', mark);
  }
  function hydrate(box, slug) {
    foldReviews(box);
    var request = box.querySelector('#mto-request');
    // Opens Crisp with the request typed in, for the buyer to read, change and send; without Crisp the mailto link does the job.
    if (request) request.addEventListener('click', function (e) {
      if (!window.$crisp || typeof $crisp.is !== 'function') return;
      e.preventDefault();
      $crisp.push(['do', 'chat:show']);
      $crisp.push(['do', 'chat:open']);
      $crisp.push(['set', 'message:text', [request.dataset.message]]);
    });
    var form = box.querySelector('#add-form'); // a sold-out piece has no form
    var strip = box.querySelector('.slides');
    var lead = box.querySelector('.slide img'), frame = box.querySelector('.gallery');
    function orient() { if (frame && lead && lead.naturalWidth > lead.naturalHeight) frame.classList.add('landscape'); }
    if (lead) { if (lead.complete) orient(); else lead.addEventListener('load', orient); }
    var slides = [].slice.call(box.querySelectorAll('.slide'));
    var thumbs = [].slice.call(box.querySelectorAll('.thumbs button'));
    var count = box.querySelector('.gallery-nav .count');
    var shown = slides.slice(), current = 0;
    function mark(i) {
      current = i;
      thumbs.forEach(function (t, j) { t.setAttribute('aria-current', String(slides[j] === shown[i])); });
      if (count) count.textContent = (i + 1) + ' / ' + shown.length;
    }
    function go(i) {
      if (!shown.length) return;
      i = (i + shown.length) % shown.length;
      strip.scrollTo({ left: shown[i].offsetLeft - strip.offsetLeft, behavior: 'smooth' });
      mark(i);
    }
    var t0;
    if (strip) strip.addEventListener('scroll', function () {
      clearTimeout(t0);
      t0 = setTimeout(function () { mark(Math.round(strip.scrollLeft / strip.clientWidth)); }, 80);
    });
    thumbs.forEach(function (t, j) { t.addEventListener('click', function () { var k = shown.indexOf(slides[j]); if (k > -1) go(k); }); });
    var prev = box.querySelector('.gallery-nav .prev'), next = box.querySelector('.gallery-nav .next');
    if (prev) prev.addEventListener('click', function () { go(current - 1); });
    if (next) next.addEventListener('click', function () { go(current + 1); });
    if (strip) strip.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') { e.preventDefault(); go(current - 1); }
      if (e.key === 'ArrowRight') { e.preventDefault(); go(current + 1); }
    });
    // Product videos: play, muted, while their slide is at least half in view and the tab is open; pause
    // otherwise. No controls and no play button (owner, Dec 28). A tan ring shows while a video loads or
    // stalls. Where autoplay is blocked, play() fails quietly and the still frame stays.
    var vids = [].slice.call(box.querySelectorAll('.slide.video video'));
    if (vids.length && strip && 'IntersectionObserver' in window) {
      var seen = new Map();
      var sync = function (v) {
        var fig = v.parentNode;
        if (seen.get(v) && !fig.hidden && !document.hidden) {
          if (v.preload === 'none') v.preload = 'auto';
          if (v.paused) {
            fig.classList.add('loading');
            var p = v.play();
            if (p && p.catch) p.catch(function () { fig.classList.remove('loading'); });
          }
        } else if (!v.paused) v.pause();
      };
      vids.forEach(function (v) {
        var fig = v.parentNode;
        v.muted = true; // set as a property too, or some browsers refuse to autoplay
        v.addEventListener('playing', function () { fig.classList.remove('loading'); });
        v.addEventListener('waiting', function () { if (!v.paused) fig.classList.add('loading'); });
        v.addEventListener('pause', function () { fig.classList.remove('loading'); });
        v.addEventListener('error', function () { fig.classList.remove('loading'); }, true);
      });
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) { var v = en.target.querySelector('video'); seen.set(v, en.intersectionRatio >= 0.5); sync(v); });
      }, { root: strip, threshold: [0, 0.5] });
      // The strip itself can scroll out of view on a phone, so watch the page too.
      var page = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) { if (!en.isIntersecting) vids.forEach(function (v) { if (!v.paused) v.pause(); }); else vids.forEach(sync); });
      });
      vids.forEach(function (v) { io.observe(v.parentNode); });
      page.observe(strip);
      document.addEventListener('visibilitychange', function () { vids.forEach(sync); });
      box.addEventListener('change', function () { setTimeout(function () { vids.forEach(sync); }, 0); });
    }
    // Picking a colour names it beside the label, and narrows the photos to that colour when there are any.
    if (form) form.addEventListener('change', function (e) {
      // A buckle finish goes to its first photo; the others stay a swipe away.
      if (e.target.name === 'finish') {
        var at = shown.map(function (sl) { return sl.dataset.finish; }).indexOf(e.target.value);
        if (at > -1) go(at);
        return;
      }
      if (e.target.name !== 'color') return;
      var color = e.target.value, picked = form.querySelector('.colors .picked');
      if (picked) picked.textContent = color;
      if (!slides.some(function (sl) { return sl.dataset.color; })) return;
      var match = slides.filter(function (sl) { return sl.dataset.color === color; });
      shown = match.length ? match : slides.slice();
      slides.forEach(function (sl, j) {
        var on = shown.indexOf(sl) > -1;
        sl.hidden = !on;
        if (thumbs[j]) thumbs[j].hidden = !on;
      });
      strip.scrollTo({ left: 0, behavior: 'instant' });
      mark(0);
    });
    if (!form) return;
    var err = form.querySelector('.error');
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      err.textContent = '';
      var p = product(slug);
      if (!p) { err.textContent = 'The shop is unavailable right now. Please try again.'; return; }
      var f = new FormData(form), options = {};
      ['color', 'thread', 'size', 'snap', 'finish'].forEach(function (k) { if (f.get(k)) options[k] = f.get(k); });
      if (p.sizeInput) { options.sizeText = String(f.get('sizeText') || '').trim(); options.sizeLabel = p.sizeInput.label; }
      add({ slug: p.slug, qty: Number(f.get('qty') || 1), options: options, initials: String(f.get('initials') || '').trim().toUpperCase() });
    });
  }

  var pages = {
    list: function () {
      var box = document.getElementById('listing');
      var path = location.pathname.replace(/\/$/, '');
      var drafts = DRAFTS ? '?drafts=1' : '';
      var cat = CATS.filter(function (c) { return path === '/shop/' + c.slug; })[0] || null;

      // The same tabs on every shop page, so a visitor can move between the two.
      var tabs = document.getElementById('shop-tabs');
      // The server may have drawn the tabs already; draw them once.
      tabs.replaceChildren();
      // /shop itself redirects to Wallets, so the tabs are just the two sections.
      if (cat) CATS.forEach(function (c) {
        var href = '/shop/' + c.slug;
        var a = el('a', { href: href + drafts, text: c.title });
        if (path === href) a.setAttribute('aria-current', 'page');
        tabs.append(a);
      });
      tabs.hidden = !cat;

      // The header link for this page: its own section, else Wallets.
      var navHref = cat ? '/shop/' + cat.slug : '/shop/wallets';
      document.querySelectorAll('.site-nav a').forEach(function (a) { a.removeAttribute('aria-current'); });
      var cur = [].filter.call(document.querySelectorAll('.site-nav a'), function (a) { return a.getAttribute('href') === navHref; })[0];
      if (cur) cur.setAttribute('aria-current', 'page');

      if (cat) {
        document.title = cat.title + ' \u2014 Handmade in Traders Point, Indiana | Traders Point Leather';
        document.getElementById('shop-title').textContent = cat.title;
        document.getElementById('shop-lede').textContent = cat.lede;
        document.getElementById('shop-lede').hidden = false;
      }

      catalogPromise.then(function (c) {
        var all = c.products.filter(function (p) { return p.slug !== 'monogram'; });
        box.replaceChildren();
        if (cat) {
          // Grouped by model (see modelRank); within a model, pieces that can be bought come first, then
          // ones that are out of stock. Otherwise the catalog's order.
          var items = all.filter(cat.has).map(function (p, i) { return { p: p, i: i }; })
            .sort(function (a, b) { return (modelRank(a.p) - modelRank(b.p)) || (a.p.soldOut - b.p.soldOut) || (a.i - b.i); })
            .map(function (x) { return x.p; });
          if (!items.length) { box.append(el('p', { class: 'muted', text: cat.empty })); return; }
          box.append(el('ul', { class: 'grid' }, items.map(function (p, i) { return card(p, i); })));
        } else {
          box.append(el('ul', { class: 'grid tiles' }, CATS.map(function (k) { return tile(k, all.filter(k.has)); })));
        }
      }).catch(function () { box.textContent = 'The shop is unavailable right now. Please try again shortly.'; });
    },

    product: function () {
      var box = document.getElementById('product');
      var slug = decodeURIComponent(location.pathname.replace(/^\/shop\//, '').replace(/\/$/, ''));
      // The server renders the page; only when it did not (local preview) is it built here.
      var ready = box.hasAttribute('data-ssr') ? Promise.resolve() : catalogPromise.then(function (c) {
        var p = product(slug);
        if (!p || !visible(p)) {
          return import('/shop/product-html.js').then(function (m) { box.innerHTML = m.NOT_FOUND; return Promise.reject('missing'); });
        }
        return import('/shop/product-html.js').then(function (m) {
          box.innerHTML = m.productHtml(p, { photos: photos(p), monogram: c.monogram });
          document.title = p.name + ' \u2014 Handmade in Traders Point, Indiana | Traders Point Leather';
        });
      });
      ready.then(function () { return catalogPromise.catch(function () {}); }).then(function () {
        hydrate(box, slug);
        var p = product(slug), more = p ? similar(p) : [];
        if (p) {
          var v = { slug: p.slug, qty: 1, options: p.build && p.build.color ? { color: p.build.color } : {} };
          track('view_item', ecommerce([v]));
        }
        if (more.length && !box.querySelector('.related')) box.append(el('section', { class: 'related', 'aria-labelledby': 'related-title' }, [
          el('h2', { id: 'related-title', text: 'More like this' }),
          el('ul', { class: 'grid' }, more.map(function (q) { return card(q, 9); })),
        ]));
      }, function () {});
    },

    // Rendered by renderAll once the catalog loads.
    cart: function () { catalogPromise.then(function () { trackCart('view_cart'); }, function () {}); },

    thanks: function () {
      var box = document.getElementById('thanks');
      var id = new URLSearchParams(location.search).get('session_id');
      if (!id) { box.textContent = 'No order found.'; return; }
      fetch('/api/order?session_id=' + encodeURIComponent(id))
        .then(function (r) { if (!r.ok) throw new Error(); return r.json(); })
        .then(function (o) {
          box.replaceChildren();
          if (!o.paid) { box.append(el('p', { text: 'Your payment has not completed yet. If you were charged, email cs@traderspointleather.com.' })); return; }
          trackPurchase(id, o);
          writeCart([]);
          var MAIL = 'cs@traderspointleather.com';
          // One row per line: the name, its choices (or a designer build's spec) under it, and its price.
          var ul = el('ul', { class: 'order-lines' });
          o.items.forEach(function (i) {
            ul.append(el('li', {}, [
              el('div', {}, [
                el('div', { class: 'order-name', text: i.name + (i.quantity > 1 ? ' \u00d7 ' + i.quantity : '') }),
                i.choices ? el('div', { class: 'order-choices', text: i.choices }) : null,
              ]),
              el('div', { class: 'price', text: money(i.total) }),
            ]));
          });
          box.append.apply(box, [
            el('p', { class: 'lede', text: 'Your order is in. A receipt from Stripe is on its way to ' + (o.email || 'your email') + '.' }),
            el('h2', { text: 'Your order' }),
            ul,
            el('div', { class: 'cart-summary' }, [
              el('div', { class: 'row muted' }, [el('span', { text: 'Shipping' }), el('span', { text: 'Free' })]),
              el('div', { class: 'row subtotal' }, [el('span', { text: 'Total' }), el('span', { text: money(o.total) })]),
            ]),
            el('h2', { text: 'What happens next' }),
            el('p', { text: 'We make your order by hand now. It ships in 1\u20132 weeks, and delivery takes 5\u20137 days in the lower 48.' }),
            o.shipTo ? el('p', { class: 'muted', text: 'Shipping to ' + o.shipTo.name + ', ' + o.shipTo.lines.join(', ') + '.' }) : null,
            el('p', {}, [document.createTextNode('Questions about your order? Email '), el('a', { href: 'mailto:' + MAIL, text: MAIL }), document.createTextNode('.')]),
            el('p', {}, [el('a', { href: '/shop/wallets', text: 'Back to the shop' })])
          ].filter(Boolean));
        })
        .catch(function () { box.textContent = 'We could not load that order. Your payment receipt is in your email.'; });
    },
  };

  // One purchase event per order: a reload or a second visit to the thanks page sends nothing.
  // Test-mode orders (deploy previews read the Stripe sandbox) are never sent, so GA's revenue is real.
  function trackPurchase(id, o) {
    var key = 'tpl-ga-purchase-' + id;
    try { if (localStorage.getItem(key)) return; localStorage.setItem(key, '1'); } catch (e) {}
    if (/^cs_test_/.test(id)) return;
    catalogPromise.catch(function () {}).then(function () {
      var items = (o.items || []).map(function (i) {
        var name = String(i.name || ''), q = i.quantity || 1;
        // An initials line names the letters ("Initials for X: KRB"); GA only ever gets "Initials".
        if (/^Initials for /.test(name)) name = 'Initials';
        var p = catalog && catalog.products.filter(function (x) { return x.name === name; })[0];
        var it = { item_id: p ? p.slug : name === 'Initials' ? 'monogram' : name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
          item_name: name, item_brand: 'Traders Point Leather', price: Math.round(i.total / q) / 100, quantity: q };
        if (p && p.type) it.item_category = p.type;
        if (/^Custom wallet/.test(name)) it.item_category = 'wallet';
        return it;
      });
      track('purchase', { transaction_id: id, currency: String(o.currency || 'usd').toUpperCase(), value: (o.total || 0) / 100, shipping: 0, items: items });
    });
  }

  // Header menu (phones), the same as the home page's.
  function wireMenu() {
    var btn = document.querySelector('.nav-toggle'), nav = document.getElementById('site-nav');
    if (!btn || !nav) return;
    function setOpen(open) {
      nav.classList.toggle('open', open);
      btn.setAttribute('aria-expanded', open);
      btn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    }
    btn.addEventListener('click', function () { setOpen(!nav.classList.contains('open')); });
    nav.addEventListener('click', function (e) { if (e.target.closest('a')) setOpen(false); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && nav.classList.contains('open')) { setOpen(false); btn.focus(); }
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    wireMenu();
    buildDrawer();
    var btn = document.querySelector('.cart-btn');
    if (btn) btn.addEventListener('click', function () {
      // On the cart page the page itself is the cart.
      if (document.getElementById('cart-page')) return;
      openDrawer();
      trackCart('view_cart');
    });
    renderAll();
    var page = pages[document.body.dataset.page];
    if (page) page();
  });

  window.TPL = { add: add, catalogPromise: catalogPromise };
})();
