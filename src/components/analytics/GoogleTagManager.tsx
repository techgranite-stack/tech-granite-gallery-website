import Script from 'next/script';

interface GoogleTagManagerProps {
  /** GTM container ID, e.g. "GTM-XXXXXXX". Renders nothing when empty. */
  gtmId: string;
}

/**
 * Google Tag Manager container, loaded `afterInteractive` so it never blocks
 * first paint (protects Core Web Vitals / SEO).
 *
 * GA4 is NOT configured through GTM — it is loaded directly by
 * <GoogleAnalytics />. Use this container only for extra tools (Microsoft
 * Clarity heatmaps, Google Ads conversions, Meta Pixel). Adding a GA4 tag
 * here as well would double-count every page view and event.
 */
export default function GoogleTagManager({ gtmId }: GoogleTagManagerProps) {
  if (!gtmId) return null;

  return (
    <>
      <Script id="gtm-init" strategy="afterInteractive">
        {`
          (function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
          new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
          j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
          'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
          })(window,document,'script','dataLayer','${gtmId}');
        `}
      </Script>
      <noscript>
        <iframe
          src={`https://www.googletagmanager.com/ns.html?id=${gtmId}`}
          height="0"
          width="0"
          style={{ display: 'none', visibility: 'hidden' }}
          title="Google Tag Manager"
        />
      </noscript>
    </>
  );
}
