// ============================================================
// src/lib/analytics.ts
// Single tracking API for the whole site.
//
// Every event goes to two places:
//   1. GA4 via gtag.js        → reports, key events, Looker Studio
//   2. GTM via window.dataLayer → triggers for Clarity / Google Ads / Meta
//
// Every call is a no-op when tags are blocked or during SSR, so callers never
// need to guard. Every event is automatically enriched with page context
// (page_type, stone_category, page_path) so reports can be sliced by
// "which kind of page produced this lead".
//
// See docs/TRACKING.md for the event dictionary and GA4 setup steps.
// ============================================================

import { getAttribution } from './attribution';

declare global {
  interface Window {
    gtag?: (
      command: 'event' | 'config' | 'js' | 'set',
      targetOrName: string | Date,
      params?: Record<string, unknown>,
    ) => void;
    dataLayer?: Record<string, unknown>[];
  }
}

// ── Page classification ─────────────────────────────────────
export type PageType =
  | 'home'
  | 'product'
  | 'category'
  | 'collection'
  | 'application'
  | 'finish'
  | 'project'
  | 'blog'
  | 'team'
  | 'about'
  | 'contact'
  | 'landing'
  | 'other';

const STATIC_TOP_LEVEL: Record<string, PageType> = {
  '': 'home',
  about: 'about',
  contact: 'contact',
  marble: 'category',
  granite: 'category',
  collections: 'collection',
  applications: 'application',
  finishes: 'finish',
  projects: 'project',
  blogs: 'blog',
  team: 'team',
};

export function getPageContext(pathname?: string): {
  page_path: string;
  page_type: PageType;
  stone_category?: string;
} {
  const path = pathname ?? (typeof window !== 'undefined' ? window.location.pathname : '/');
  const parts = path.split('/').filter(Boolean);
  const [first = '', second, third] = parts;

  let page_type: PageType = STATIC_TOP_LEVEL[first] ?? 'landing';
  let stone_category: string | undefined;

  if ((first === 'marble' || first === 'granite') && second) {
    page_type = 'product';
    stone_category = first;
  } else if (first === 'collections') {
    if (second) stone_category = second;
    if (third) page_type = 'product';
  } else if (first === 'marble' || first === 'granite') {
    stone_category = first;
  } else if (page_type === 'landing') {
    // Programmatic SEO pages: /granite-suppliers-in-delhi, /italian-marble-in-kishangarh …
    const m = first.match(/(granite|marble|sandstone|quartzite|slate|onyx|limestone|travertine)/);
    if (m) stone_category = m[1];
  }

  if (first === 'sitemap' || first === 'api') page_type = 'other';

  return { page_path: path, page_type, ...(stone_category ? { stone_category } : {}) };
}

// ── Core ────────────────────────────────────────────────────
export function trackEvent(name: string, params: Record<string, unknown> = {}): void {
  if (typeof window === 'undefined') return;

  const payload = { ...getPageContext(), ...params };

  if (typeof window.gtag === 'function') {
    window.gtag('event', name, payload);
  }

  // GTM listens for `event` keys. Do NOT add GA4 event tags inside GTM for
  // these names, or GA4 will count every event twice (gtag already sends them).
  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push({ event: name, ...payload });
}

// ── Typed helpers ───────────────────────────────────────────
/**
 * Where a WhatsApp click came from. Sent as `source` so the floating button,
 * the quick-enquiry dialog and in-page CTAs stay distinguishable in GA4.
 */
export type WhatsAppSource = 'float' | 'quick_dialog' | 'page_cta' | 'about_page' | 'product_page';

export function trackWhatsAppClick(source: WhatsAppSource | string, extra: Record<string, unknown> = {}): void {
  trackEvent('whatsapp_click', { source, contact_method: 'whatsapp', ...extra });
}

export type LeadForm = 'quote_modal' | 'banner_contact' | 'quick_dialog';

/**
 * A confirmed enquiry. Call ONLY after the API reports success so GA4 counts
 * real leads, not attempts. Carries first-touch attribution so you can see
 * which landing page / campaign originally brought the buyer.
 */
export function trackLead(form: LeadForm, extra: Record<string, unknown> = {}): void {
  const a = getAttribution();
  trackEvent('generate_lead', {
    form,
    currency: 'INR',
    value: 1,
    first_landing_page: a?.first_landing_page,
    first_source: a?.first_source,
    first_medium: a?.first_medium,
    first_campaign: a?.first_campaign,
    ...extra,
  });
}

export function trackAiEngineClick(engine: string, location: 'ai_float' | 'whatsapp_float' | string): void {
  trackEvent('ai_engine_click', { engine, location });
}
