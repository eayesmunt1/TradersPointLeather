// Skipped while the designer page is hidden (netlify.toml redirects it to the shop).
// End-to-end tests for design.html, driven with real mouse clicks in a real browser.
//
// The repo has no package manager, so Playwright is not a dependency. To run these:
//   npm install --no-save playwright && npx playwright install chromium
//   BASE_URL=http://localhost:8888 node --test e2e/designer.e2e.mjs
// Needs the site served (netlify dev, or python3 -m http.server 8000 with BASE_URL set to it).
import test from "node:test";
import assert from "node:assert/strict";
import { chromium } from "playwright";

const BASE = process.env.BASE_URL || "http://localhost:8888";
const PARTS = ["exterior", "interior", "pocketUpper", "pocketLower"];

let browser;
test.before(async () => { browser = await chromium.launch(); });
test.after(async () => { await browser.close(); });

// A fresh context each time, so nothing is cached from an earlier run.
async function open(viewport = { width: 1280, height: 900 }) {
  const ctx = await browser.newContext({ viewport });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto(`${BASE}/design.html`, { waitUntil: "networkidle" });
  return { page, ctx, errors };
}

// A real click on a chip, the way a person does it: scroll it into view, move the mouse, press.
async function pick(page, group, value) {
  const chip = page.locator(`[data-group="${group}"][data-value="${value}"]`);
  await chip.scrollIntoViewIfNeeded();
  await chip.click();
}

// What the page says is selected (the chips) and what it actually paints (the drawing's shades).
async function seen(page) {
  return page.evaluate((parts) => {
    const out = {};
    for (const key of parts) {
      const checked = document.querySelector(`[data-group="${key}"][aria-checked="true"]`);
      const name = key.replace(/([A-Z])/g, "-$1").toLowerCase();
      const shade = document.querySelector(".wallet-svg").style.getPropertyValue(`--s-${name}`);
      const painted = LEATHERS.find((l) => l.shade === shade);
      out[key] = { chip: checked?.dataset.value, painted: painted?.id };
    }
    return out;
  }, PARTS);
}
const ids = (s) => PARTS.map((k) => s[k].chip);
const drawn = (s) => PARTS.map((k) => s[k].painted);

test.skip("a fresh page starts all Newbury Cognac", async () => {
  const { page, ctx, errors } = await open();
  const s = await seen(page);
  assert.deepEqual(ids(s), ["nb-cognac", "nb-cognac", "nb-cognac", "nb-cognac"]);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test.skip("the first Outside pick sets every part, in the chips and in the drawing", async () => {
  const { page, ctx } = await open();
  await pick(page, "exterior", "nb-red");
  const s = await seen(page);
  assert.deepEqual(ids(s), ["nb-red", "nb-red", "nb-red", "nb-red"]);
  assert.deepEqual(drawn(s), ["nb-red", "nb-red", "nb-red", "nb-red"]);
  await ctx.close();
});

test.skip("after that, choosing a part changes only that part", async () => {
  const { page, ctx } = await open();
  await pick(page, "exterior", "nb-red");
  await pick(page, "interior", "nb-navy");
  assert.deepEqual(ids(await seen(page)), ["nb-red", "nb-navy", "nb-red", "nb-red"]);
  await pick(page, "pocketUpper", "nb-forest");
  assert.deepEqual(ids(await seen(page)), ["nb-red", "nb-navy", "nb-forest", "nb-red"]);
  await pick(page, "pocketLower", "nb-cognac");
  const s = await seen(page);
  assert.deepEqual(ids(s), ["nb-red", "nb-navy", "nb-forest", "nb-cognac"]);
  assert.deepEqual(drawn(s), ["nb-red", "nb-navy", "nb-forest", "nb-cognac"]);
  await ctx.close();
});

test.skip("changing the Outside again changes only the Outside", async () => {
  const { page, ctx } = await open();
  await pick(page, "exterior", "nb-red");
  await pick(page, "interior", "nb-navy");
  await pick(page, "exterior", "nb-cognac");
  const s = await seen(page);
  assert.deepEqual(ids(s), ["nb-cognac", "nb-navy", "nb-red", "nb-red"]);
  assert.deepEqual(drawn(s), ["nb-cognac", "nb-navy", "nb-red", "nb-red"]);
  await ctx.close();
});

test.skip("a part chosen before the Outside is not overwritten by it", async () => {
  const { page, ctx } = await open();
  await pick(page, "pocketLower", "nb-navy");
  await pick(page, "exterior", "nb-red");
  assert.deepEqual(ids(await seen(page)), ["nb-red", "nb-cognac", "nb-cognac", "nb-navy"]);
  await ctx.close();
});

test.skip("only Newbury Balmoral is offered, with its ten colors and no leather toggle", async () => {
  const { page, ctx } = await open();
  const shown = await page.$$eval('[data-group="exterior"].swatch', (els) => els.filter((e) => !e.hidden).map((e) => e.dataset.value));
  assert.equal(shown.length, 10);
  assert.ok(shown.every((v) => v.startsWith("nb-")));
  assert.equal(await page.locator(".family-toggle").isHidden(), true);
  await ctx.close();
});

test.skip("Newbury locks the stash pocket on", async () => {
  const { page, ctx } = await open();
  assert.equal(await page.locator('[data-group="stash"][data-value="none"]').isDisabled(), true);
  assert.equal(await page.getAttribute('[data-group="stash"][data-value="stash"]', "aria-checked"), "true");
  assert.match(await page.evaluate(() => buildSpec()), /Stash Pocket: Yes/);
  assert.match(await page.evaluate(() => buildCode()), /STASH:yes/);
  await ctx.close();
});

test.skip("there is no stitching choice", async () => {
  const { page, ctx } = await open();
  assert.equal(await page.locator('[data-opt="thread"]').count(), 0);
  const spec = await page.evaluate(() => buildSpec());
  assert.doesNotMatch(spec, /Stitching/);
  assert.doesNotMatch(await page.evaluate(() => buildCode()), /THR:/);
  await ctx.close();
});

test.skip("the same flow works on a phone, with real taps", async () => {
  const { page, ctx, errors } = await open({ width: 390, height: 800 });
  await pick(page, "exterior", "nb-red");
  await pick(page, "interior", "nb-navy");
  await pick(page, "exterior", "nb-cognac");
  const s = await seen(page);
  assert.deepEqual(ids(s), ["nb-cognac", "nb-navy", "nb-red", "nb-red"]);
  assert.deepEqual(drawn(s), ["nb-cognac", "nb-navy", "nb-red", "nb-red"]);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test.skip("the build spec and code say what was chosen", async () => {
  const { page, ctx } = await open();
  await pick(page, "exterior", "nb-red");
  await pick(page, "interior", "nb-navy");
  const spec = await page.evaluate(() => buildSpec());
  assert.match(spec, /Leather: Newbury Balmoral\nOutside: Red/);
  assert.match(spec, /Inside: Navy Blue/);
  assert.match(spec, /Upper Card Pockets: Red/);
  const code = await page.evaluate(() => buildCode());
  assert.match(code, /EXT:nb-red \/ INT:nb-navy \/ PU:nb-red \/ PL:nb-red/);
  await ctx.close();
});

test.skip("Buy posts the build to /api/checkout, and initials add a $10 line without changing the style", async () => {
  const { page, ctx, errors } = await open();
  const posts = [];
  await page.route("**/api/checkout", (route) => { posts.push(JSON.parse(route.request().postData())); route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ error: "stub" }) }); });
  page.on("dialog", (d) => d.dismiss());
  const buy = page.locator("a[data-buy]:visible").first();
  assert.equal((await buy.textContent()).trim(), "Buy \u2014 $155");
  assert.match(await page.textContent("#send-note-side"), /\$155\. Initials \+\$10/);
  await page.fill("#monogram", "ABC");
  assert.equal((await buy.textContent()).trim(), "Buy \u2014 $165");
  assert.match(await page.textContent("#send-note-side"), /\$155 \+ Initials \(\+\$10\) = \$165/);
  await buy.click();
  await page.waitForTimeout(300);
  assert.equal(posts.length, 1);
  assert.equal(posts[0].build.model, "classic");
  assert.equal(posts[0].build.initials, "ABC");
  assert.match(posts[0].build.spec, /Initials: ABC/);
  assert.equal(JSON.stringify(posts[0]).includes("amount"), false, "the request carries no price");
  await page.fill("#monogram", "");
  assert.equal((await page.locator("a[data-buy]:visible").first().textContent()).trim(), "Buy \u2014 $155");
  assert.deepEqual(errors, []);
  await ctx.close();
});
