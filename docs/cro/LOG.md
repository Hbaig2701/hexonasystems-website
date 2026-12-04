# CRO log: hexonasystems.com

One entry per change: what, why (the data), the metric that decides it, and a
check date at least 14 days out. Judge on equal before/after windows; revert only
on a clear drop with 30+ real visits per window, otherwise call it inconclusive.
Numbers: `npm run report:pages -- 14` (GA, real visits) and the Command Centre's
Hexona Blog tab (Whole site). Clarity: Data Export API, 10 calls a day.

## Baseline, Nov 6 to Dec 5, 2026 (before any CRO change)

- **Traffic:** 446 real visits of 1,126 sessions. 82% desktop. US 131, Canada 75, Pakistan 35, UK 27, UAE 21.
- **Homepage is the front door:** 962 views and 549 people, 22s average.
  - Real visits come from Google (200, mostly brand searches) and direct (128).
  - Clarity, last 3 days: 33% average scroll depth and 37s active, so most visitors never get past the hero.
- **/book:** 73 views, 55 people, 21s average.
  - Reached from the homepage in 41 sessions, almost all of them engaged.
  - Clarity: 25% dead clicks, 25% quick-backs.
- **Bookings tracked: 0.** Hamza reports no booking ever came through the site.
- **Conversion events (`hx_consult_click`, `hx_booking_complete`)** have existed only since Dec 4, 2026.

## 2026-12-05: "Log in" in the header (shipped)

- **What:** a "Log in" link next to "Book a free consult" in the desktop header, and a "Client login" button in the mobile menu, both to app.hexonasystems.com. Before this, the only login link was in the footer.
- **Why:**
  - The homepage gets the most direct traffic on the site (370 sessions) plus Google brand searches.
  - Bing shows "hexona login", "hexona sign in" and "app.hexonasystems.com" among the top queries leading to the site.
  - Existing customers looking for the software land on a sales page and scroll for the footer, which inflates the homepage numbers and hides how prospects behave.
- **Measure:** homepage quick-back rate and average scroll depth for the visitors who stay. GA outbound clicks to app.hexonasystems.com (enhanced measurement) should rise.
- **Check:** 2026-12-19. Result: pending.
