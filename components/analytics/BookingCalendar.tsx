'use client';

import { useEffect, useRef } from 'react';
import { bookSource, hxTrack } from '@/lib/track';

const BOOKING_ORIGIN = 'https://apply.aigrowthcompany.co';

/**
 * The GHL booking calendar on /book.
 *
 * - Its src carries UTMs naming the page and button that sent the visitor
 *   (utm_content=<button>-<page>), so the booking lands in GoHighLevel with its
 *   source. They go on the iframe, not the /book URL, so GA's own session source
 *   (Google, ChatGPT...) is not overwritten by an internal UTM.
 * - The calendar posts ["set-sticky-contacts", ...] to the page when the visitor
 *   submits their details to book; that fires hx_booking_complete once.
 */
export function BookingCalendar({ url, id }: { url: string; id: string }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const sent = useRef(false);

  useEffect(() => {
    const from = bookSource();
    const u = new URL(url);
    u.searchParams.set('utm_source', 'hexonasystems.com');
    u.searchParams.set('utm_medium', 'website');
    u.searchParams.set('utm_campaign', 'consult');
    u.searchParams.set('utm_content', from);
    // Set once, on the element, so the calendar loads a single time with its UTMs.
    if (frame.current && !frame.current.src) frame.current.src = u.toString();

    const onMessage = (e: MessageEvent) => {
      if (e.origin !== BOOKING_ORIGIN || sent.current) return;
      const d = e.data;
      if (Array.isArray(d) && d[0] === 'set-sticky-contacts') {
        sent.current = true;
        hxTrack('hx_booking_complete', { src: from });
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [url]);

  return (
    <iframe
      ref={frame}
      title="Book a free consult with Hexona"
      id={id}
      allow="payment"
      scrolling="no"
      className="block w-full"
      style={{ border: 'none', overflow: 'hidden', minHeight: 720 }}
    />
  );
}
