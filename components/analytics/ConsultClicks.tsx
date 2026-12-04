'use client';

import { useEffect } from 'react';
import { hxTrack, rememberBookSource } from '@/lib/track';

/**
 * One delegated listener for every link to /book, so no button needs wiring.
 * src names the button: an explicit data-cta on the link or a parent wins,
 * otherwise where it sits (nav, footer, hero, article, page).
 */
function sourceOf(a: HTMLAnchorElement): string {
  const tagged = a.closest('[data-cta]')?.getAttribute('data-cta');
  if (tagged) return tagged;
  if (a.closest('header')) return a.closest('.hx-hero') ? 'hero' : 'nav';
  if (a.closest('footer')) return 'footer';
  if (a.closest('article')) return 'article';
  return 'page';
}

export function ConsultClicks() {
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.('a');
      if (!a || !(a instanceof HTMLAnchorElement)) return;
      let url: URL;
      try { url = new URL(a.href, window.location.href); } catch { return; }
      if (url.origin !== window.location.origin || url.pathname !== '/book') return;
      const page = window.location.pathname;
      const src = sourceOf(a);
      hxTrack('hx_consult_click', { src, page });
      rememberBookSource(`${src}-${page === '/' ? 'home' : page.replace(/^\/|\/$/g, '').replace(/\//g, '_')}`);
    };
    document.addEventListener('click', onClick, { capture: true });
    return () => document.removeEventListener('click', onClick, { capture: true });
  }, []);
  return null;
}
