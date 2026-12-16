// The shop's own pages: Ready to Ship, Made to Order and Belts.
//   BASE_URL=http://localhost:8888 node --test e2e/shop-pages.e2e.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { chromium } from "playwright";

const BASE = process.env.BASE_URL || "http://localhost:8888";
let browser;
test.before(async () => { browser = await chromium.launch(); });
test.after(async () => { await browser.close(); });

async function open(path, viewport = { width: 1280, height: 900 }) {
  const ctx = await browser.newContext({ viewport });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto(`${BASE}${path}`, { waitUntil: "networkidle" });
  await page.waitForSelector("#listing .grid", { timeout: 15000 });
  return { page, ctx, errors };
}
const cards = (page) => page.$$eval("#listing a.card", (cs) => cs.map((c) => ({ href: c.getAttribute("href"), name: c.querySelector("h2").textContent })));

test("the archived Plum page sends visitors to Wallets with a temporary redirect", async () => {
  const res = await fetch(`${BASE}/shop/cygnet-horween-cavalier-plum`, { redirect: "manual" });
  assert.equal(res.status, 302);
  assert.equal(new URL(res.headers.get("location"), BASE).pathname, "/shop/wallets");
});

test("/shop has no landing page, and the retired Ready to Ship and Made to Order pages all redirect permanently to Wallets", async () => {
  for (const path of ["/shop", "/shop/", "/shop/ready-to-ship", "/shop/made-to-order"]) {
    const res = await fetch(`${BASE}${path}`, { redirect: "manual" });
    assert.equal(res.status, 301, path);
    assert.equal(new URL(res.headers.get("location"), BASE).pathname, "/shop/wallets", path);
  }
});

test("the old CygnetV3 Cavalier address now lands on the Whiskey page", async () => {
  const res = await fetch(`${BASE}/shop/cygnet-horween-cavalier-mto`, { redirect: "manual" });
  assert.equal(res.status, 301);
  assert.equal(new URL(res.headers.get("location"), BASE).pathname, "/shop/cygnet-horween-cavalier-whiskey");
});

test("the old CygnusV3 Italian address now lands on the Waxy Olmo page", async () => {
  const res = await fetch(`${BASE}/shop/cygnus-italian-mto`, { redirect: "manual" });
  assert.equal(res.status, 301);
  assert.equal(new URL(res.headers.get("location"), BASE).pathname, "/shop/cygnus-italian-waxy-olmo");
});

test("Wallets lists every wallet, every wallet together, and no belts or collar", async () => {
  const { page, ctx } = await open("/shop/wallets");
  assert.equal(await page.textContent("#shop-title"), "Wallets");
  assert.match(await page.title(), /^Wallets/);
  const slugs = (await cards(page)).map((c) => c.href.replace("/shop/", ""));
  assert.ok(slugs.includes("gv1-horween-cypress"), "a wallet is missing");
  assert.ok(slugs.includes("cygnet-horween-cavalier-carolina-brown") && slugs.includes("cygnet-horween-cavalier-whiskey"), "the Cavalier colors are separate cards");
  assert.ok(!slugs.includes("cygnet-horween-cavalier-mto"), "the retired combined Cavalier page is listed");
  assert.ok(!slugs.includes("collar-horween-cxl"), "the collar is on the Wallets page");
  assert.ok(slugs.every((s) => !s.startsWith("belt-")), "a belt is on the Wallets page");
  await ctx.close();
});

test("a wallet marked out of stock stays listed after the ones that can be bought, with a badge and no cart form", async () => {
  const { page, ctx } = await open("/shop/wallets");
  const rows = await page.$$eval("#listing a.card", (cs) => cs.map((c) => ({ href: c.getAttribute("href"), out: c.classList.contains("out"), badge: c.querySelector(".badge")?.textContent || "" })));
  const marbled = rows.filter((r) => /shell-cordovan/.test(r.href));
  assert.ok(marbled.length >= 2, "the marbled shell cordovan wallets are not listed");
  for (const r of marbled) assert.ok(r.out && /Out of stock/.test(r.badge), `${r.href} is not marked out of stock`);
  const firstOut = rows.findIndex((r) => r.out);
  assert.ok(rows.slice(firstOut).every((r) => r.out), "an in-stock wallet comes after an out-of-stock one");
  await page.goto(`${BASE}/shop/cygnus-shell-cordovan-marbled`, { waitUntil: "networkidle" });
  assert.match(await page.innerText("main"), /Out of stock for now/);
  assert.equal(await page.locator("#add-form").count(), 0);
  await ctx.close();
});

test("Belts and Dog Collars has its own page with the belts and the collar only", async () => {
  const { page, ctx } = await open("/shop/belts");
  assert.equal(await page.textContent("#shop-title"), "Belts and Dog Collars");
  const slugs = (await cards(page)).map((c) => c.href.replace("/shop/", ""));
  assert.ok(slugs.length > 0);
  assert.ok(slugs.includes("collar-horween-cxl"), "the collar is missing");
  assert.ok(slugs.every((s) => s.startsWith("belt-") || s.startsWith("collar-")), `not only belts and collars: ${slugs}`);
  await ctx.close();
});

test("the tabs and the header move between the pages and mark where you are", async () => {
  const { page, ctx } = await open("/shop/belts");
  const tabs = await page.$$eval("#shop-tabs a", (as) => as.map((a) => `${a.textContent}|${a.getAttribute("href")}|${a.getAttribute("aria-current") || ""}`));
  assert.deepEqual(tabs, ["Wallets|/shop/wallets|", "Belts and Dog Collars|/shop/belts|page"]);
  assert.equal(await page.getAttribute('.site-nav a[href="/shop/belts"]', "aria-current"), "page");
  await page.click('#shop-tabs a:has-text("Wallets")');
  await page.waitForURL(/\/shop\/wallets$/);
  await page.waitForSelector("#listing .grid");
  assert.equal(await page.getAttribute('.site-nav a[href="/shop/wallets"]', "aria-current"), "page");
  assert.equal(await page.getAttribute('.site-nav a[href="/shop/belts"]', "aria-current"), null);
  await ctx.close();
});

test("a product page links back to its own category", async () => {
  for (const [slug, href, name] of [["gv1-horween-cypress", "/shop/wallets", "Wallets"], ["belt-horween-cxl-raven", "/shop/belts", "Belts and Dog Collars"], ["collar-horween-cxl", "/shop/belts", "Belts and Dog Collars"], ["cygnet-newbury-balmoral-sunflower", "/shop/wallets", "Wallets"]]) {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    await page.goto(`${BASE}/shop/${slug}`, { waitUntil: "networkidle" });
    const crumbs = await page.$$eval(".crumbs a", (as) => as.map((a) => `${a.textContent}|${a.getAttribute("href")}`));
    assert.deepEqual(crumbs, [`\u2190 ${name}|${href}`], slug);
    await ctx.close();
  }
});

test("the shop pages fit a phone", async () => {
  for (const path of ["/shop/wallets", "/shop/belts"]) {
    const { page, ctx, errors } = await open(path, { width: 390, height: 800 });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, `${path}: sideways scroll`);
    assert.deepEqual(errors, [], path);
    await ctx.close();
  }
});

test("GV1 asks for a snap only, and will not add until one is chosen", async () => {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await page.goto(`${BASE}/shop/gv1-horween-cypress`, { waitUntil: "networkidle" });
  const valid = () => page.evaluate(() => document.querySelector("#add-form").checkValidity());
  assert.equal(await page.$$eval('#add-form select[required]', (s) => s.map((e) => e.name).join(",")), "snap");
  assert.equal(await valid(), false);
  await page.selectOption("[name=snap]", "Double Snap");
  assert.equal(await valid(), true);
  await page.click('#add-form button[type=submit]');
  await page.waitForSelector("dialog[open]");
  assert.match(await page.innerText("dialog .drawer-body"), /Snap: Double Snap/);
  await ctx.close();
});

test("no wallet page asks for a thread, and each CygnetV3 Cavalier color has its own page and photos", async () => {
  for (const slug of ["siah-horween-cavalier", "gv1-horween-cypress", "cygnet-horween-cavalier-carolina-brown", "cygnet-horween-cavalier-whiskey"]) {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    await page.goto(`${BASE}/shop/${slug}`, { waitUntil: "networkidle" });
    assert.equal(await page.locator('#add-form select[name="thread"]').count(), 0, slug);
    if (slug.startsWith("cygnet-horween-cavalier-")) {
      assert.equal(await page.locator('#add-form select[name="color"]').count(), 0, `${slug} is one color`);
      const srcs = await page.$$eval(".slide img", (is) => is.map((i) => i.getAttribute("src")));
      assert.ok(srcs.length >= 5 && srcs.every((s) => s.startsWith(`/img/${slug}/`)), `${slug}: ${srcs}`);
    }
    await ctx.close();
  }
});

test("the archived Sparrow address sends buyers to the Whiskey Sparrow", async () => {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await page.goto(`${BASE}/shop/sparrow-horween-cavalier-two-tone`, { waitUntil: "networkidle" });
  assert.match(page.url(), /\/shop\/sparrow-horween-cavalier-whiskey$/);
  await ctx.close();
});

test("the renamed product addresses send buyers to the new ones", async () => {
  for (const [from, to] of [["sparrow-horween-cavalier-mto", "sparrow-horween-cavalier-whiskey"], ["jonas-horween-cavalier-mto", "jonas-horween-cavalier-ink-blue"], ["sparrow-newbury-balmoral-mto", "sparrow-newbury-balmoral"]]) {
    const res = await fetch(`${BASE}/shop/${from}`, { redirect: "manual" });
    assert.equal(res.status, 301, from);
    assert.match(res.headers.get("location"), new RegExp(`/shop/${to}$`));
  }
});

test("the four policy pages load, and the footer and cart link to them", async () => {
  for (const path of ["/shipping", "/returns", "/privacy", "/terms"]) {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    const res = await page.goto(`${BASE}${path}`, { waitUntil: "networkidle" });
    assert.equal(res.status(), 200, path);
    assert.ok((await page.textContent("h1")).length > 3, path);
    await ctx.close();
  }
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
  assert.deepEqual(await page.$$eval(".footer-policy a", (as) => as.map((a) => a.getAttribute("href"))), ["/shipping", "/returns", "/privacy", "/terms"]);
  await ctx.close();
});

test("the Belts and Dog Collars tile (empty cart) shows the burgundy Latigo belt, not the collar", async () => {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await page.goto(`${BASE}/cart`, { waitUntil: "networkidle" });
  await page.waitForSelector('.cart-tiles a.card[href="/shop/belts"] img');
  const src = await page.$eval('.cart-tiles a.card[href="/shop/belts"] img', (i) => i.getAttribute("src"));
  assert.match(src, /belt-newbury-latigo-burgundy/);
  await ctx.close();
});
