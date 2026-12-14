# Granite Gallery — End-to-End Tracking Playbook

The goal: for every enquiry, know **which Google search / page / campaign produced it**, and use that to decide which SEO pages to improve.

```
Google Search ──► Landing page ──► Engagement ──► Contact action ──► Lead email
 (GSC: query,      (attribution      (scroll, stone    (WhatsApp, call,    (shows source,
  impressions)      captured)         clicks, 60s)      form, AI engine)    landing page)
        └──────────── GA4 (all events, page_type) ──── Looker Studio dashboard ───┘
```

---

## 1. What is in the code

| Piece | File | Job |
| --- | --- | --- |
| GA4 (gtag.js) | `src/components/analytics/GoogleAnalytics.tsx` | Page views + all events → GA4 |
| GTM container | `src/components/analytics/GoogleTagManager.tsx` | Extra tools only (Clarity, Ads, Meta). **No GA4 tag inside GTM.** |
| Tracking API | `src/lib/analytics.ts` | `trackEvent`, `trackLead`, `trackWhatsAppClick`, `trackAiEngineClick`. Sends to GA4 **and** `dataLayer`; adds `page_type`, `stone_category`, `page_path` to every event |
| Attribution | `src/lib/attribution.ts` | Stores first-touch + this-session source in the browser and attaches it to every enquiry |
| Auto tracker | `src/components/analytics/EngagementTracker.tsx` | One listener for clicks, form starts, scroll depth, engaged time |
| Lead email | `src/app/api/enquiry/route.ts` | Adds a **"How This Lead Found Us"** block and `[source]` in the subject |

IDs live in `src/config/site.ts` (`gaMeasurementId`, `gtmId`), overridable with `NEXT_PUBLIC_GA_ID` / `NEXT_PUBLIC_GTM_ID`.

---

## 2. Event dictionary

Every event also carries `page_path`, `page_type` (`home`, `product`, `category`, `collection`, `landing`, `application`, `finish`, `project`, `blog`, `team`, `about`, `contact`) and `stone_category` where known.

| Event | Fires when | Key params | Mark as Key Event? |
| --- | --- | --- | --- |
| `generate_lead` | Form submit **confirmed by API** (quote modal, banner form) | `form`, `first_landing_page`, `first_source`, `first_medium`, `first_campaign` | ✅ Yes (primary) |
| `whatsapp_click` | Any `wa.me` link / quick dialog / float button | `source`, `link_url` | ✅ Yes |
| `phone_click` | Any `tel:` link | `link_url` | ✅ Yes |
| `email_click` | Any `mailto:` link | `link_url` | Optional |
| `ai_engine_click` | ChatGPT / Gemini / Perplexity button | `engine`, `location` | No |
| `select_stone` | Click into a stone product page from any card / grid | `stone_slug`, `stone_category_clicked` | No |
| `form_start` | First focus in any form | `form_id` | No (use for drop-off) |
| `scroll_depth` | 25 / 50 / 75 / 90 % of a page | `percent_scrolled` | No |
| `engaged_60s` | 60 s of active time on a page | — | No |
| `cta_click` | Any element with `data-track="name"` | `cta_name`, `cta_text` | No |
| `outbound_click` | Link to another domain | `link_domain` | No |

**Adding a new tracked button:** just add `data-track="get_sample_click"` to it. No code change needed.

---

## 3. One-time setup (≈30 minutes)

### GA4 — Admin
1. **Key events:** Admin → Events → toggle **Mark as key event** for `generate_lead`, `whatsapp_click`, `phone_click`. (Events appear in the list ~24h after first firing.)
2. **Custom dimensions:** Admin → Custom definitions → Create (scope *Event*):
   `page_type`, `stone_category`, `form`, `source`, `engine`, `stone_slug`, `first_landing_page`, `first_source`, `first_medium`, `percent_scrolled` (metric scope: leave as dimension).
3. **Link Search Console:** Admin → Product links → Search Console links → link `granitegalleryindia.com`. Unlocks *Reports → Search Console → Queries / Google organic search traffic* inside GA4.
4. **Data retention:** Admin → Data settings → Data retention → **14 months**.
5. **Internal traffic:** Admin → Data streams → Configure tag settings → Define internal traffic → add office/factory IP, then activate the filter so your own visits don't pollute numbers.

### GTM (GTM-PHFF5G7J)
1. **Microsoft Clarity** (free heatmaps + session recordings): create a project at clarity.microsoft.com → copy project ID → GTM → New tag → *Custom HTML* with Clarity snippet → trigger *All Pages* → Publish.
2. *(If running ads)* Google Ads conversion tag → trigger: *Custom Event* `generate_lead` (and/or `whatsapp_click`).
3. **Never** add a "Google Analytics: GA4 Configuration/Event" tag here — GA4 is already loaded directly.

### Search Console
- Verify the **Domain property** (DNS TXT) so www/non-www/http/https are all covered.
- Submit `https://granitegalleryindia.com/sitemap.xml` and `/sitemap/sitemap-images.xml`.

---

## 4. Dashboard (Looker Studio, free)

Create at lookerstudio.google.com with two data sources: **GA4** and **Search Console (Site impression + URL impression)**.

| Page | Charts |
| --- | --- |
| **Leads overview** | Scorecards: leads (`generate_lead`), WhatsApp clicks, calls, total contacts. Time series by day. Table: leads by `first_source / first_medium`. |
| **Which pages make money** | Table: `first_landing_page` × leads; `page_path` × whatsapp_click + phone_click; filter `page_type = product` / `landing`. |
| **SEO → Leads** | GSC: top queries, clicks, CTR, avg position per landing page, joined (blend) with GA4 leads on landing page. |
| **Images** | GSC filtered to *Search type: Image* — clicks / impressions per page. |
| **Engagement health** | `scroll_depth` 75%+ rate and `engaged_60s` rate by `page_type` → finds thin pages. |
| **Stone demand** | `select_stone` by `stone_slug`; leads by `stone_category`. |

---

## 5. Weekly routine (15 minutes, every Monday)

1. **Leads:** how many, from which `first_source`? Compare with sales team's WhatsApp/phone log.
2. **Top 10 landing pages by leads** → protect & expand them (more photos, FAQs, internal links).
3. **Pages with high GSC impressions but low CTR** → rewrite title / meta description.
4. **Pages with traffic but zero contacts** → add stronger WhatsApp CTA, price range, real photos.
5. **Low scroll / engaged rate pages** (programmatic city pages especially) → improve content or consolidate.
6. **GSC → Pages / Images report** → fix any new "Crawled – not indexed" or errors.
7. **Clarity** → watch 5 recordings of visitors from Google who did *not* enquire.

### Monthly
- Stone demand trend (`select_stone`, leads by `stone_category`) → stock & content priorities.
- Image search clicks trend in GSC.
- Compare first-touch source mix month over month.

---

## 6. Testing after deploy

1. Open the site with `?utm_source=test&utm_medium=manual&utm_campaign=tracking_check`.
2. GA4 → Admin → **DebugView** (or install *Google Tag Assistant*) → click WhatsApp, phone, an AI engine, a stone card, scroll down.
3. Submit the quote form → confirm `generate_lead` in DebugView **and** the lead email shows *Lead Source: test / manual* and the landing page.
4. GTM → **Preview** mode → confirm the custom events appear in the dataLayer.
