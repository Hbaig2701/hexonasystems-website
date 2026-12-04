#!/usr/bin/env node
/**
 * scripts/test-tracking.mjs — checks that GA and Clarity load for real people
 * only, and that the conversion events fire.
 *
 * Serves the local production build as https://www.hexonasystems.com (so the
 * live-domain check passes), hides navigator.webdriver, and ABORTS every request
 * to Google and Clarity, so nothing reaches the real GA property.
 *
 * Run: npm run build && npx next start -p 3141 &  then  node scripts/test-tracking.mjs
 */
import { createRequire } from 'node:module';
// require(), not import: resolves the machine's global Playwright (NODE_PATH) too.
const { chromium } = createRequire(import.meta.url)('playwright');

const LOCAL = process.env.LOCAL_URL || 'http://localhost:3141';
const LIVE = 'https://www.hexonasystems.com';
let failures = 0;
const check = (name, ok, extra = '') => {
  console.log(`${ok ? '✓' : '✗'} ${name}${extra ? `  (${extra})` : ''}`);
  if (!ok) failures++;
};

const browser = await chromium.launch();

async function page() {
  const ctx = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    locale: 'en-US',
    // A normal desktop Chrome UA: the headless default says "HeadlessChrome", which the bot filter catches.
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36',
  });
  // Look like a real, windowed browser: headless Chrome reports webdriver and a 0x0 outer window, which the gate rejects on purpose.
  await ctx.addInitScript(() => {
    Object.defineProperty(navigator, 'webdriver', { get: () => false });
    Object.defineProperty(window, 'outerWidth', { get: () => 1280 });
    Object.defineProperty(window, 'outerHeight', { get: () => 900 });
  });
  const hits = [];
  await ctx.route(/googletagmanager\.com|google-analytics\.com|clarity\.ms/, (r) => { hits.push(r.request().url()); r.abort(); });
  await ctx.route(`${LIVE}/**`, async (r) => {
    const u = new URL(r.request().url());
    // Forward every header: Next.js client navigation needs its rsc / router-state headers, or it falls back to a full reload.
    const reqHeaders = { ...r.request().headers() };
    delete reqHeaders.host;
    const res = await fetch(LOCAL + u.pathname + u.search, { method: r.request().method(), headers: reqHeaders, body: r.request().postDataBuffer() ?? undefined, redirect: 'manual' });
    const headers = Object.fromEntries(res.headers);
    delete headers['content-encoding'];
    delete headers['content-length'];
    await r.fulfill({ status: res.status, headers, body: Buffer.from(await res.arrayBuffer()) });
  });
  const p = await ctx.newPage();
  return { p, hits, ctx, loaded: () => hits.some((h) => h.includes('gtag/js') || h.includes('clarity.ms/tag')) };
}
const settle = (p) => p.waitForTimeout(2000);
const dataLayerEvents = (p) => p.evaluate(() => (window.dataLayer || []).filter((x) => x && x[0] === 'event').map((x) => ({ name: x[1], ...x[2] })));

// 1. No input: nothing loads.
{
  const { p, loaded, ctx } = await page();
  await p.goto(`${LIVE}/`, { waitUntil: 'load' });
  await settle(p);
  check('no input: trackers not loaded', !loaded());
  await ctx.close();
}
// 2. Script scroll and a synthetic (untrusted) wheel: nothing loads.
{
  const { p, loaded, ctx } = await page();
  await p.goto(`${LIVE}/`, { waitUntil: 'load' });
  await p.evaluate(() => { window.scrollBy(0, 800); window.dispatchEvent(new WheelEvent('wheel', { deltaY: 300 })); });
  await settle(p);
  check('script scroll: trackers not loaded', !loaded());
  await ctx.close();
}
// 3. ?notrack, then a real wheel: nothing loads; ?track turns it back on.
{
  const { p, loaded, hits, ctx } = await page();
  await p.goto(`${LIVE}/?notrack`, { waitUntil: 'load' });
  await p.waitForTimeout(1500); // let the page hydrate and save the opt-out
  await p.goto(`${LIVE}/blog`, { waitUntil: 'load' });
  await p.mouse.move(400, 400);
  await p.mouse.wheel(0, 400);
  await settle(p);
  check('?notrack: trackers not loaded after real input', !loaded());
  await p.goto(`${LIVE}/?track`, { waitUntil: 'load' });
  await p.waitForTimeout(1500);
  hits.length = 0;
  await p.mouse.move(400, 400);
  await p.mouse.wheel(0, 400);
  await settle(p);
  check('?track: trackers load again after real input', loaded());
  await ctx.close();
}
// 4. Real wheel, click and key each load the trackers.
for (const [name, act] of [
  ['wheel', (p) => p.mouse.wheel(0, 400)],
  ['click', (p) => p.mouse.click(5, 300)],
  ['key', (p) => p.keyboard.press('ArrowDown')],
]) {
  const { p, loaded, ctx } = await page();
  await p.goto(`${LIVE}/`, { waitUntil: 'load' });
  await p.waitForTimeout(1000);
  await p.mouse.move(400, 400);
  await act(p);
  await settle(p);
  check(`real ${name}: trackers loaded`, loaded());
  await ctx.close();
}
// 5. Not on the live domain (preview/localhost): nothing loads even with input.
{
  const ctx = await browser.newContext();
  await ctx.addInitScript(() => Object.defineProperty(navigator, 'webdriver', { get: () => false }));
  const hits = [];
  await ctx.route(/googletagmanager\.com|clarity\.ms/, (r) => { hits.push(r.request().url()); r.abort(); });
  const p = await ctx.newPage();
  await p.goto(`${LOCAL}/`, { waitUntil: 'load' });
  await p.mouse.wheel(0, 400);
  await settle(p);
  check('localhost: trackers not loaded', hits.length === 0);
  await ctx.close();
}
// 6. Consult click from the hero: event with src + page, and the calendar gets the UTMs.
{
  const { p, ctx } = await page();
  await p.goto(`${LIVE}/`, { waitUntil: 'load' });
  await p.waitForTimeout(1000);
  // Stop the navigation after our capture listener has run, so the queued event can be read on this page.
  await p.evaluate(() => document.addEventListener('click', (e) => e.preventDefault()));
  await p.locator('header.hx-hero a[href="/book"]').first().click();
  await p.waitForTimeout(300);
  const ev = (await dataLayerEvents(p)).find((e) => e.name === 'hx_consult_click');
  check('consult click: hx_consult_click queued', Boolean(ev), ev ? `src=${ev.src} page=${ev.page}` : '');
  await p.goto(`${LIVE}/book`, { waitUntil: 'load' });
  await settle(p);
  const src = await p.locator('iframe[title="Book a free consult with Hexona"]').getAttribute('src');
  check('calendar src carries utm_content', /utm_content=hero-home/.test(src || ''), (src || '').replace(/^.*\?/, '?').slice(0, 120));
  // 7. A booking message from the calendar fires hx_booking_complete once.
  await p.evaluate(() => {
    // Simulate the calendar's message, from its origin.
    window.dispatchEvent(new MessageEvent('message', { data: ['set-sticky-contacts', 'k', 'x'], origin: 'https://apply.aigrowthcompany.co' }));
    window.dispatchEvent(new MessageEvent('message', { data: ['set-sticky-contacts', 'k', 'x'], origin: 'https://apply.aigrowthcompany.co' }));
    window.dispatchEvent(new MessageEvent('message', { data: ['set-sticky-contacts'], origin: 'https://evil.example' }));
  });
  const bookings = (await dataLayerEvents(p)).filter((e) => e.name === 'hx_booking_complete');
  check('booking message: hx_booking_complete fired exactly once', bookings.length === 1, bookings[0] ? `src=${bookings[0].src}` : '');
  await ctx.close();
}

await browser.close();
if (failures) { console.error(`\n✗ ${failures} check(s) failed`); process.exit(1); }
console.log('\n✓ Tracking only counts real people, and the conversion events fire.');
