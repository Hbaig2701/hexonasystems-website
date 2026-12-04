'use client';

import { useEffect, useRef } from 'react';
import Script from 'next/script';
import { bookSource, hxTrack } from '@/lib/track';

/**
 * The SnapMe consult form on /book (replaced the GHL booking calendar, Dec 2026:
 * prospects were clicking greyed-out dates and leaving; see docs/cro/LOG.md).
 *
 * SnapMe's embed.js turns the placeholder into an auto-height iframe and, when
 * the form is sent, fires `snapme:form` on window (detail: { slug, kind }).
 * That counts as a consult request: hx_booking_complete, once per page view,
 * with the page and button that brought the visitor to /book.
 */
export function SnapmeForm({ slug }: { slug: string }) {
  const sent = useRef(false);
  useEffect(() => {
    const onSubmit = (e: Event) => {
      const d = (e as CustomEvent<{ slug?: string }>).detail;
      if (sent.current || (d?.slug && d.slug !== slug)) return;
      sent.current = true;
      hxTrack('hx_booking_complete', { src: bookSource(), via: 'snapme-form' });
    };
    window.addEventListener('snapme:form', onSubmit);
    return () => window.removeEventListener('snapme:form', onSubmit);
  }, [slug]);

  return (
    <>
      <div data-snapme-form={slug} data-height="560" />
      <Script src="https://app.snapme.link/embed.js" strategy="afterInteractive" />
    </>
  );
}
