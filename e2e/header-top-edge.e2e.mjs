// Nothing may show above the header on iPhone.
//
// Safari on iOS 26 lets the page run up under the status bar, and colours that strip from the
// topmost full-width fixed element it finds at the top edge of the page. If that element is the
// header, the strip is the header's dark. If anything else wins (the film grain on the home page
// did, at z-index 999), Safari shows the scrolling page behind the clock instead.
//
// Playwright's WebKit has no status bar, so these tests check the rule Safari follows rather than
// the pixels: at every iPhone size and scroll position, the header is the topmost full-width
// fixed layer at the top edge, it is opaque, and no fixed layer of any kind is stacked over it.
//
//   npm install --no-save playwright && npx playwright install webkit
//   BASE_URL=http://localhost:8888 node --test e2e/header-top-edge.e2e.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { webkit } from "playwright";

const BASE = process.env.BASE_URL || "http://localhost:8888";
const PAGES = ["/", "/shop/ready-to-ship", "/shop/gv1-horween-cypress", "/cart"];
const PHONES = [{ width: 390, height: 844 }, { width: 430, height: 932 }, { width: 375, height: 667 }];
const SCROLLS = [0, 120, 400, 1200, 3000];

let browser;
test.before(async () => { browser = await webkit.launch(); });
test.after(async () => { await browser.close(); });

// Every fixed or sticky layer that touches the top 10px of the viewport, elements and their
// ::before/::after alike, with its stacking order and whether it lies inside the header.
function topLayers() {
  const vw = innerWidth;
  const out = [];
  const header = document.querySelector(".site-header");
  const visible = (cs) => cs.display !== "none" && cs.visibility !== "hidden" && parseFloat(cs.opacity) > 0;
  const z = (cs) => (cs.zIndex === "auto" ? 0 : parseInt(cs.zIndex, 10));
  for (const el of document.querySelectorAll("*")) {
    const cs = getComputedStyle(el);
    if ((cs.position === "fixed" || cs.position === "sticky") && visible(cs)) {
      const r = el.getBoundingClientRect();
      if (r.top <= 4 && r.bottom > 4 && r.width >= vw * 0.9 && r.height > 10) {
        out.push({ name: el.className || el.tagName, z: z(cs), inHeader: !!header && header.contains(el), isHeader: el === header });
      }
    }
    for (const pseudo of ["::before", "::after"]) {
      const ps = getComputedStyle(el, pseudo);
      if (ps.content === "none" || ps.content === "normal" || ps.position !== "fixed" || !visible(ps)) continue;
      // A fixed pseudo-element has no box we can measure, so read its insets.
      const top = parseFloat(ps.top), left = parseFloat(ps.left), right = parseFloat(ps.right);
      if (!(top <= 4) || !(left <= vw * 0.05) || !(right <= vw * 0.05)) continue;
      out.push({ name: `${el.tagName.toLowerCase()}${pseudo}`, z: z(ps), inHeader: !!header && header.contains(el), isHeader: false });
    }
  }
  return out;
}

test("on an iPhone the header is the top layer at the top edge, so Safari colours the status bar from it", async () => {
  for (const viewport of PHONES) {
    const ctx = await browser.newContext({ viewport, isMobile: true, hasTouch: true, deviceScaleFactor: 3 });
    const page = await ctx.newPage();
    for (const path of PAGES) {
      await page.goto(`${BASE}${path}`, { waitUntil: "networkidle" });
      for (const y of SCROLLS) {
        await page.evaluate((y) => window.scrollTo(0, y), y);
        await page.waitForTimeout(50);
        const where = `${path} at ${viewport.width}x${viewport.height}, scrolled ${y}px`;

        const header = await page.evaluate(() => {
          const h = document.querySelector(".site-header");
          const r = h.getBoundingClientRect();
          const cs = getComputedStyle(h);
          return { top: r.top, width: r.width, height: r.height, position: cs.position, bg: cs.backgroundColor, vw: innerWidth };
        });
        assert.equal(header.position, "fixed", `${where}: header is not fixed`);
        assert.equal(header.top, 0, `${where}: header is not at the very top`);
        assert.ok(header.width >= header.vw * 0.9, `${where}: header is narrower than the screen`);
        assert.ok(header.height > 10, `${where}: header too short for Safari to use`);
        assert.match(header.bg, /^rgb\(/, `${where}: header background is not a solid colour (${header.bg})`);

        const layers = await page.evaluate(topLayers);
        const headerZ = layers.find((l) => l.isHeader)?.z;
        assert.notEqual(headerZ, undefined, `${where}: header not found at the top edge`);
        for (const l of layers) {
          if (l.isHeader || l.inHeader) continue;
          assert.ok(l.z < headerZ, `${where}: ${l.name} (z-index ${l.z}) sits over the header (z-index ${headerZ}), so Safari would colour the status bar from it`);
        }

        // And what is actually painted across the top edge belongs to the header.
        const hits = await page.evaluate(() =>
          [2, 0.25, 0.5, 0.75].map((f) => {
            const x = f === 2 ? 2 : Math.round(innerWidth * f);
            const el = document.elementFromPoint(x, 2);
            return !!el && !!el.closest(".site-header");
          }));
        assert.deepEqual(hits, [true, true, true, true], `${where}: something other than the header is at the top edge`);
      }
    }
    await ctx.close();
  }
});

test("the craft cards get no lighter box when touched on a phone", async () => {
  // A hover background on the cards must only apply to a mouse: on a phone, :hover sticks after
  // a touch and showed as a lighter panel around the card while scrolling.
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
  const unguarded = await page.evaluate(() => {
    const bad = [];
    const walk = (rules, guarded) => {
      for (const r of rules) {
        if (r.media) walk(r.cssRules, guarded || /hover:\s*hover/.test(r.media.mediaText));
        else if (r.selectorText && /\.pillar[^,]*:hover/.test(r.selectorText) && /background/.test(r.style.cssText) && !guarded) bad.push(r.selectorText);
      }
    };
    for (const s of document.styleSheets) { try { walk(s.cssRules, false); } catch {} }
    return bad;
  });
  assert.deepEqual(unguarded, [], "a .pillar hover background applies on touch screens");

  const card = page.locator(".pillar").nth(1);
  await card.scrollIntoViewIfNeeded();
  await card.tap({ position: { x: 20, y: 300 } }).catch(() => {});
  const [cardBg, pageBg] = await page.evaluate(() => [
    getComputedStyle(document.querySelectorAll(".pillar")[1]).backgroundColor,
    getComputedStyle(document.body).backgroundColor,
  ]);
  assert.equal(cardBg, pageBg, "a touched craft card is lighter than the page");
  await ctx.close();
});
