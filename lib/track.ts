/**
 * Conversion events for Google Analytics and Microsoft Clarity.
 *
 * components/analytics/Analytics.tsx loads gtag.js only after the visitor's
 * first real interaction, and a consult click is often that interaction. So
 * events go into dataLayer through a local gtag stub: gtag.js processes
 * anything already queued when it loads, so the event isn't lost. If the
 * trackers never load (bots, ?notrack, previews), the queue is never sent.
 *
 * Event names (keep in step with the Command Centre's Hexona Blog tab):
 *   hx_booking_complete  the GHL calendar on /book reported a submitted booking
 *   hx_consult_click     a link to /book was clicked; params: src, page
 */
export type HxEvent = 'hx_booking_complete' | 'hx_consult_click';

export function hxTrack(event: HxEvent, params: Record<string, string> = {}) {
  if (typeof window === 'undefined') return;
  const w = window as unknown as { dataLayer?: unknown[]; clarity?: (...a: unknown[]) => void };
  w.dataLayer = w.dataLayer || [];
  // gtag reads the `arguments` object, not an array, from dataLayer.
  // eslint-disable-next-line prefer-rest-params
  const gtag = function gtag() { w.dataLayer!.push(arguments); } as unknown as (...a: unknown[]) => void;
  gtag('event', event, params);
  try {
    w.clarity?.('event', event);
  } catch {}
}

/** Where the last consult click came from, kept for the booking event and the calendar's UTMs. */
const KEY = 'hx_book_src';
export function rememberBookSource(value: string) {
  try { sessionStorage.setItem(KEY, value.slice(0, 120)); } catch {}
}
export function bookSource(): string {
  try { return sessionStorage.getItem(KEY) || 'direct'; } catch { return 'direct'; }
}
