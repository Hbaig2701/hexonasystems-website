'use client';

import { useEffect, useState } from 'react';
import Script from 'next/script';

const GA_ID = 'G-VZTWJR7LNL'; // GA4 property "Hexona Systems 2026" (562966844)
const CLARITY_ID = 'za1mxg117d';
const LIVE_HOSTS = ['www.hexonasystems.com', 'hexonasystems.com'];

/**
 * Loads Google Analytics and Microsoft Clarity for real people only, so the
 * numbers the Command Centre and the CRO reviews read are not half bots.
 *
 * - Live domain only: never localhost, Vercel previews or the Sanity studio.
 * - Never automated browsers (navigator.webdriver), self-declared bots and
 *   crawlers, or headless browsers with no window or no languages.
 * - Owner opt-out: open any page with ?notrack once per device; ?track undoes it.
 * - Only after a trusted real input (pointerdown, keydown, wheel, touchstart).
 *   Not 'scroll': crawlers scroll with script and showed up as visits.
 *
 * Vercel Web Analytics (cookie-free) still counts every page view separately.
 */
export function Analytics() {
  const [load, setLoad] = useState(false);

  useEffect(() => {
    if (load) return;
    if (!LIVE_HOSTS.includes(window.location.hostname)) return;
    if (window.location.pathname.startsWith('/admincontrol')) return;
    if (navigator.webdriver) return;
    if (/bot|crawl|spider|slurp|headless|lighthouse|pagespeed|preview|scrape|python|curl|wget/i.test(navigator.userAgent)) return;
    if (window.outerWidth === 0 || window.outerHeight === 0) return;
    if (!navigator.languages || navigator.languages.length === 0) return;
    try {
      const q = new URLSearchParams(window.location.search);
      if (q.has('notrack')) localStorage.setItem('hx_notrack', '1');
      if (q.has('track')) localStorage.removeItem('hx_notrack');
      if (localStorage.getItem('hx_notrack') === '1') return;
    } catch {}
    const fire = (e: Event) => { if (e.isTrusted) setLoad(true); };
    const events = ['pointerdown', 'keydown', 'wheel', 'touchstart'];
    events.forEach((e) => window.addEventListener(e, fire, { once: true, passive: true }));
    return () => events.forEach((e) => window.removeEventListener(e, fire));
  }, [load]);

  if (!load) return null;

  return (
    <>
      <Script id="ms-clarity" strategy="afterInteractive">
        {`(function(c,l,a,r,i,t,y){c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);})(window,document,"clarity","script","${CLARITY_ID}");`}
      </Script>
      <Script src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`} strategy="afterInteractive" />
      <Script id="ga" strategy="afterInteractive">
        {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${GA_ID}');`}
      </Script>
    </>
  );
}
