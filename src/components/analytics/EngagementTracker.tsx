'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { trackEvent, trackWhatsAppClick } from '@/lib/analytics';
import { captureAttribution } from '@/lib/attribution';

/**
 * One delegated listener that gives end-to-end visibility without touching
 * the ~40 components that hold CTAs:
 *
 *   whatsapp_click     any wa.me link              (data-wa-source optional)
 *   phone_click        any tel: link
 *   email_click        any mailto: link
 *   outbound_click     links to other domains
 *   select_stone       clicks into a stone product page from any card/grid
 *   cta_click          any element with data-track="name"
 *   form_start         first interaction with any form on the page
 *   scroll_depth       25 / 50 / 75 / 90 % of each page
 *   engaged_60s        visitor stayed 60s+ actively on a page
 *
 * Also captures first-touch / last-touch attribution on every load.
 */
export default function EngagementTracker() {
  const pathname = usePathname();
  const scrollMarks = useRef<Set<number>>(new Set());
  const formStarted = useRef<WeakSet<HTMLFormElement>>(new WeakSet());

  // ── Attribution (once per load) ─────────────────────────────
  useEffect(() => {
    captureAttribution();
  }, []);

  // ── Click delegation ────────────────────────────────────────
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target?.closest) return;

      const tracked = target.closest('[data-track]') as HTMLElement | null;
      if (tracked) {
        trackEvent('cta_click', {
          cta_name: tracked.dataset.track,
          cta_text: tracked.textContent?.trim().slice(0, 80),
        });
      }

      const anchor = target.closest('a[href]') as HTMLAnchorElement | null;
      if (!anchor) return;
      const href = anchor.getAttribute('href') || '';
      const text = anchor.textContent?.trim().slice(0, 80);

      if (href.includes('wa.me') || href.includes('api.whatsapp.com')) {
        trackWhatsAppClick(anchor.dataset.waSource ?? 'page_cta', { link_url: anchor.href, link_text: text });
        return;
      }
      if (href.startsWith('tel:')) {
        trackEvent('phone_click', { contact_method: 'phone', link_url: href, link_text: text });
        return;
      }
      if (href.startsWith('mailto:')) {
        trackEvent('email_click', { contact_method: 'email', link_url: href, link_text: text });
        return;
      }

      let url: URL;
      try {
        url = new URL(anchor.href, window.location.href);
      } catch {
        return;
      }

      if (url.hostname && url.hostname.replace(/^www\./, '') !== window.location.hostname.replace(/^www\./, '')) {
        trackEvent('outbound_click', { link_domain: url.hostname, link_url: url.href, link_text: text });
        return;
      }

      // Internal click into a stone product page — shows which grids/cards
      // actually move buyers toward a product.
      const m = url.pathname.match(/^\/(marble|granite)\/([^/]+)$|^\/collections\/([^/]+)\/([^/]+)$/);
      if (m && url.pathname !== window.location.pathname) {
        trackEvent('select_stone', {
          stone_slug: m[2] ?? m[4],
          stone_category_clicked: m[1] ?? m[3],
          link_text: text,
        });
      }
    };

    // Capture phase: still records the click if a handler stops propagation.
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, []);

  // ── Form start ──────────────────────────────────────────────
  useEffect(() => {
    const onFocus = (e: FocusEvent) => {
      const el = e.target as HTMLElement | null;
      const form = el?.closest?.('form') as HTMLFormElement | null;
      if (!form || formStarted.current.has(form)) return;
      formStarted.current.add(form);
      trackEvent('form_start', {
        form_id: form.id || form.getAttribute('name') || form.className.split(' ')[0] || 'form',
      });
    };
    document.addEventListener('focusin', onFocus);
    return () => document.removeEventListener('focusin', onFocus);
  }, []);

  // ── Scroll depth + engaged time (reset per route) ───────────
  useEffect(() => {
    scrollMarks.current = new Set();
    const thresholds = [25, 50, 75, 90];

    const onScroll = () => {
      const doc = document.documentElement;
      const max = doc.scrollHeight - window.innerHeight;
      if (max <= 0) return;
      const pct = Math.round((window.scrollY / max) * 100);
      for (const t of thresholds) {
        if (pct >= t && !scrollMarks.current.has(t)) {
          scrollMarks.current.add(t);
          trackEvent('scroll_depth', { percent_scrolled: t });
        }
      }
    };

    let activeMs = 0;
    let last = Date.now();
    let fired = false;
    const tick = window.setInterval(() => {
      const now = Date.now();
      if (document.visibilityState === 'visible') activeMs += now - last;
      last = now;
      if (!fired && activeMs >= 60_000) {
        fired = true;
        trackEvent('engaged_60s', {});
      }
    }, 5_000);

    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.clearInterval(tick);
    };
  }, [pathname]);

  return null;
}
