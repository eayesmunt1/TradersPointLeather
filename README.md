# Traders Point Leather

Static site on Netlify; see `CLAUDE.md` for conventions. This file covers the on-site shop.

## The shop

`/shop` (listing), `/shop/<slug>` (product), `/cart`, `/order/thanks`. Cart is vanilla JS in
`shop/shop.js`, kept in `localStorage` (`tpl-cart-v1`) as `{slug, qty, options, initials}`. Prices
are never stored in the browser: they come from `/api/catalog` and are looked up again by
`/api/checkout`, which builds a Stripe Checkout Session. Stripe's REST API is called with `fetch`,
so there is no `package.json`.

| Path | Function | Purpose |
| --- | --- | --- |
| `/shop/wallets`, `/shop/belts` | `shop/index.html` + `shop/shop.js` | One static shell. `/shop/wallets` lists every wallet, Ready to Ship and Made to Order together (pieces that can be bought first, then any marked out of stock); `/shop/belts` lists the belts and the dog collar. `shop.js` picks which from the address. `/shop`, `/shop/ready-to-ship` and `/shop/made-to-order` redirect to Wallets. |
| `/shop/<slug>` | `netlify/functions/shop-page.js` | Product page rendered on the server (works without JavaScript); real 404 for unknown slugs |
| `/api/catalog` | `netlify/functions/catalog.js` | Read-only catalog from Stripe |
| `/api/checkout` | `netlify/functions/checkout.js` | Validates the cart, creates the Session |
| `/api/order` | `netlify/functions/order.js` | Order summary for the thanks page |
| `/api/stripe-webhook` | `netlify/functions/stripe-webhook.js` | Marks pieces sold, emails the owner |

The catalog lives in Stripe: each Product has one Price whose `lookup_key` is the slug. Product
metadata drives the pages (`one_of_a_kind`, `stock`, `monogram`, `options_color`,
`options_size`, `size_input`, `size_label`, `needs_review`, `ready_to_ship`, `out_of_stock`). `out_of_stock=true` takes any
piece off sale for now, Ready to Ship or Made to Order: it stays listed, after the pieces that can be bought, with an
"Out of stock" badge and no cart form, and its stock count is left alone. Delete the key to put it back. A wallet
that comes in several colors is one Product per color (for example `cygnet-horween-cavalier-whiskey` and
`-carolina-brown`), each with `build_color` and its own `img/<slug>/` photos. Every piece ships in 1–2 weeks, and nothing on the shop pages labels a piece as "ready to ship" or "made to order" (owner, Dec 15: too hard to keep up to date). Returns are 14 days on every piece without initials (owner, Dec 15); a product's `section` no longer changes ship time or returns. "Made to order" is dropped from
product names on display, since every piece is made to order by default. The `monogram`
product is the $10 add-on. Stripe sandbox and live are separate catalogs: use the sandbox key
until launch, then recreate the catalog in live mode.

### Deploy checklist

Netlify deploys `main`. Nothing here changes Stripe.

**Before merging**
1. In Netlify (Site configuration > Environment variables), for the Production context:
   - `STRIPE_SECRET_KEY`: the live restricted key (Checkout Sessions write, Products write, Prices read).
   - `STRIPE_WEBHOOK_SECRET`: the signing secret of the live endpoint `https://traderspointleather.com/api/stripe-webhook` (event `checkout.session.completed`). Never `whsec_local_dev`.
   - `RESEND_API_KEY` and `ORDER_EMAIL_FROM` for the owner's order email (optional; without them orders still work).
   - `STRIPE_MANAGED_PAYMENTS` unset.
2. In live Stripe: every active product has `metadata.slug` and exactly one active price (`node scripts/set-lookup-keys.mjs` with a live key prints any that don't), the `monogram` product exists at $10, and customer receipts are on.
3. Note the current production deploy in Netlify (Deploys): it is the rollback point.

**Deploy**
4. Merge `site-fix-plan` into `main` and push. Wait for the deploy to show Published.

**Right after**
5. `node scripts/smoke-prod.mjs`. It is read-only and checks every page, the live catalog, each product page, that the webhook holds its secret (400 to an unsigned request; 503 means the secret is missing), the sitemap, the security headers and the blocked files. All must pass.
6. In Stripe > Developers > Webhooks, the endpoint shows no failed deliveries once the first order comes in.

**Roll back**
- Fast: in Netlify > Deploys, open the deploy from step 3 and choose "Publish deploy". The site returns to it in seconds; the env vars are untouched.
- Shop only: set `window.SHOP_PUBLIC = false` in `shop-config.js` and push. The home page links go back to Etsy and the Shop link hides.

### Photos

`img/<slug>/` holds web-sized photos from the owner's TPL-photos folder; `img/manifest.json` maps each
slug to its photos (made-to-order products tag each photo with its colour, and picking a colour on the
product page shows just those). The first photo listed for a slug leads its product page and is its shop card, so for a wallet it is an open-wallet shot. Products with no folder fall back to Stripe's product images, then to
"Photos coming soon". `img/details/` has the TanneryStamp detail shots, not yet placed on a page.
Without JavaScript a product page's button posts straight to checkout for that one item.

### Environment variables (Netlify, never committed)

| Name | Needed | Notes |
| --- | --- | --- |
| `STRIPE_SECRET_KEY` | yes | `sk_test_...` until launch |
| `STRIPE_WEBHOOK_SECRET` | yes | `whsec_...` for the endpoint `https://<site>/api/stripe-webhook`, event `checkout.session.completed` |
| `SITE_URL` | no | Defaults to Netlify's `URL`; used for the success and cancel URLs |
| `STRIPE_MANAGED_PAYMENTS` | no | Every Checkout Session opts out of Managed Payments (`managed_payments[enabled]=false`), because accounts with it on by default reject our shipping address collection and line items with no tax code. Set `true` to leave it to the account |
| `STRIPE_TAX` | no | `true` turns on Stripe automatic tax. Decide with a tax professional |
| `RESEND_API_KEY`, `ORDER_EMAIL_FROM` | for owner emails | Without them the webhook logs and skips the email. `ORDER_EMAIL_TO` defaults to the support address |

### `SHOP_PUBLIC`

`shop-config.js` holds `window.SHOP_PUBLIC`, and it is `true`. That means:

- The home page's Shop link shows, and every buy link points at the shop. Each link keeps its old Etsy
  URL in `data-etsy`, so setting the flag to `false` swaps them back to Etsy and hides the Shop link: a
  one-line rollback.
- `/sitemap.xml` (a function, built from the Stripe catalog) lists the two section pages and every published product
  page, sold Ready to Ship pieces included. With the flag `false` it lists only the home page. (The wallet designer is hidden for now: netlify.toml redirects `/design` to the shop.)
- The shop pages have no `noindex` tag. `cart.html` and `order-thanks.html` keep theirs, and a `?drafts=1`
  preview of unapproved products is added `noindex` by the page itself.
- `robots.txt` does not mention the shop.
- Products with `needs_review` in Stripe are never listed or sold. Approve a description, then delete that metadata key.

Locally, `npx netlify-cli dev --offline` serves the site with the functions. `python3 -m http.server`
serves the home page but not `/shop` or `/api/*`.

`wallets`, `belts`, `ready-to-ship` and `made-to-order` are reserved: no product's lookup key may be one of them, or its page would be hidden by the category page or a redirect.

### Known limits

- Two buyers can check out the last piece of a Ready to Ship item within the same few minutes. The webhook sets `oversold` on the Checkout Session and adds an OVERSOLD line to the owner email: refund one.
- Items sold on Etsy must be marked inactive in Stripe by hand.
- Checkout Sessions last 31 minutes (Stripe's minimum is 30).
- Limited-stock counts (`stock`) are decremented by the webhook, not atomically.

### Local testing

Install the Netlify and Stripe CLIs, then `netlify dev` and `stripe listen --forward-to localhost:8888/api/stripe-webhook`. Test card `4242 4242 4242 4242`.

Without the Stripe CLI, set `STRIPE_WEBHOOK_SECRET=whsec_local_dev` in `.env` and, after a paid test order, run `STRIPE_WEBHOOK_SECRET=whsec_local_dev node scripts/replay-webhook.mjs cs_test_...` (the session id is in the thank-you page URL). It sends the signed event the webhook expects, so stock drops and the owner email goes out as in production.
