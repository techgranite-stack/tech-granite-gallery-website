// ============================================================
// src/lib/attribution.ts
// First-touch + last-touch lead attribution, stored in the browser.
//
// GA4 already knows where a *session* came from, but your sales inbox does
// not. This captures "how did this buyer first find us" (Google organic, a
// specific landing page, a WhatsApp share, a Google Ads click…) and attaches
// it to every enquiry, so each lead email says exactly which page and channel
// produced it — the missing link between SEO work and actual business.
// ============================================================

const FIRST_KEY = 'gg_attr_first';
const LAST_KEY = 'gg_attr_last';

export interface Attribution {
  first_landing_page: string;
  first_referrer: string;
  first_source: string;
  first_medium: string;
  first_campaign?: string;
  first_term?: string;
  first_gclid?: string;
  first_seen_at: string;
  last_landing_page: string;
  last_source: string;
  last_medium: string;
  last_campaign?: string;
  visit_count: number;
}

interface Touch {
  landing_page: string;
  referrer: string;
  source: string;
  medium: string;
  campaign?: string;
  term?: string;
  gclid?: string;
  seen_at: string;
}

const SEARCH_ENGINES = ['google.', 'bing.', 'yahoo.', 'duckduckgo.', 'yandex.', 'baidu.', 'ecosia.'];
const SOCIAL = ['facebook.', 'instagram.', 'linkedin.', 'youtube.', 't.co', 'twitter.', 'x.com', 'pinterest.'];
const AI = ['chatgpt.', 'openai.', 'perplexity.', 'gemini.google', 'copilot.', 'claude.ai'];

function classify(referrer: string, params: URLSearchParams): Omit<Touch, 'landing_page' | 'seen_at'> {
  const utmSource = params.get('utm_source');
  const gclid = params.get('gclid') ?? undefined;
  const base = {
    referrer,
    campaign: params.get('utm_campaign') ?? undefined,
    term: params.get('utm_term') ?? undefined,
    gclid,
  };

  if (utmSource) {
    return { ...base, source: utmSource, medium: params.get('utm_medium') ?? 'unknown' };
  }
  if (gclid) return { ...base, source: 'google', medium: 'cpc' };

  if (!referrer) return { ...base, source: '(direct)', medium: '(none)' };

  let host = '';
  try {
    host = new URL(referrer).hostname.replace(/^www\./, '');
  } catch {
    return { ...base, source: '(direct)', medium: '(none)' };
  }

  if (typeof window !== 'undefined' && host === window.location.hostname.replace(/^www\./, '')) {
    return { ...base, source: '(internal)', medium: '(none)' };
  }
  if (AI.some((d) => host.includes(d))) return { ...base, source: host, medium: 'ai_assistant' };
  if (SEARCH_ENGINES.some((d) => host.includes(d))) return { ...base, source: host.split('.')[0], medium: 'organic' };
  if (SOCIAL.some((d) => host.includes(d))) return { ...base, source: host, medium: 'social' };
  if (host.includes('wa.me') || host.includes('whatsapp')) return { ...base, source: 'whatsapp', medium: 'social' };
  return { ...base, source: host, medium: 'referral' };
}

function read<T>(storage: Storage, key: string): T | null {
  try {
    const raw = storage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function write(storage: Storage, key: string, value: unknown) {
  try {
    storage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage full / disabled — attribution is best-effort */
  }
}

/** Call once per page load (EngagementTracker does this). */
export function captureAttribution(): void {
  if (typeof window === 'undefined') return;

  const params = new URLSearchParams(window.location.search);
  const touch: Touch = {
    landing_page: window.location.pathname,
    seen_at: new Date().toISOString(),
    ...classify(document.referrer, params),
  };

  // Internal navigations are not new touches.
  if (touch.source === '(internal)') return;

  const first = read<Touch & { visits?: number }>(localStorage, FIRST_KEY);
  if (!first) {
    write(localStorage, FIRST_KEY, { ...touch, visits: 1 });
  } else if (!sessionStorage.getItem(LAST_KEY)) {
    // New session → bump visit counter on the first-touch record.
    write(localStorage, FIRST_KEY, { ...first, visits: (first.visits ?? 1) + 1 });
  }

  // Last touch = first landing of the current session.
  if (!sessionStorage.getItem(LAST_KEY)) {
    write(sessionStorage, LAST_KEY, touch);
  }
}

export function getAttribution(): Attribution | null {
  if (typeof window === 'undefined') return null;
  const first = read<Touch & { visits?: number }>(localStorage, FIRST_KEY);
  const last = read<Touch>(sessionStorage, LAST_KEY) ?? first;
  if (!first || !last) return null;

  return {
    first_landing_page: first.landing_page,
    first_referrer: first.referrer,
    first_source: first.source,
    first_medium: first.medium,
    first_campaign: first.campaign,
    first_term: first.term,
    first_gclid: first.gclid,
    first_seen_at: first.seen_at,
    last_landing_page: last.landing_page,
    last_source: last.source,
    last_medium: last.medium,
    last_campaign: last.campaign,
    visit_count: first.visits ?? 1,
  };
}

/**
 * Flat key/value pairs to merge into an enquiry payload (JSON body or
 * FormData). Includes the page the form was submitted from.
 */
export function getAttributionFields(): Record<string, string> {
  const a = getAttribution();
  const fields: Record<string, string> = {
    submitted_from: typeof window !== 'undefined' ? window.location.pathname : '',
  };
  if (!a) return fields;
  for (const [k, v] of Object.entries(a)) {
    if (v !== undefined && v !== null && v !== '') fields[`attr_${k}`] = String(v);
  }
  return fields;
}
