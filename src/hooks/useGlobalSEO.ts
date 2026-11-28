import { useEffect } from 'react';
import { CURRENCIES, PHOTOS } from '../data/catalog';
import { CurrencyCode } from '../types';

const CURRENCY_LOCALE_MAP: Record<CurrencyCode, string> = {
  USD: 'en_US',
  EUR: 'de_DE',
  GBP: 'en_GB',
  CAD: 'en_CA',
  AUD: 'en_AU',
  JPY: 'ja_JP',
  CHF: 'de_CH',
};

const WORLDWIDE_HREFLANGS: { hreflang: string; query: string }[] = [
  { hreflang: 'x-default', query: '' },
  { hreflang: 'en', query: '' },
  { hreflang: 'en-US', query: '?currency=USD' },
  { hreflang: 'en-GB', query: '?currency=GBP' },
  { hreflang: 'en-CA', query: '?currency=CAD' },
  { hreflang: 'en-AU', query: '?currency=AUD' },
  { hreflang: 'de-DE', query: '?currency=EUR' },
  { hreflang: 'fr-FR', query: '?currency=EUR' },
  { hreflang: 'ja-JP', query: '?currency=JPY' },
  { hreflang: 'de-CH', query: '?currency=CHF' },
  { hreflang: 'ko-KR', query: '?currency=USD' },
];

function upsertMeta(attr: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertLink(rel: string, href: string, extraAttrs?: Record<string, string>) {
  const selector = extraAttrs?.hreflang
    ? `link[rel="${rel}"][hreflang="${extraAttrs.hreflang}"]`
    : `link[rel="${rel}"]`;
  let el = document.head.querySelector<HTMLLinkElement>(selector);
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', rel);
    if (extraAttrs) {
      for (const [k, v] of Object.entries(extraAttrs)) {
        el.setAttribute(k, v);
      }
    }
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

export function useGlobalSEO(currency: CurrencyCode) {
  useEffect(() => {
    const origin = window.location.origin;
    const baseUrl = `${origin}${window.location.pathname}`;
    const absoluteHeroImage = `${origin}${PHOTOS.studioPouch}`;

    const currencyConfig =
      CURRENCIES.find((c) => c.code === currency) ?? CURRENCIES[0];
    const bfPriceConverted = (25 * 0.85 * currencyConfig.rateFromUSD).toFixed(
      currencyConfig.decimals
    );

    const title = 'Skinfusion – Korean Hydrocolloid Acne Patches · Free Shipping';
    const description =
      'Shop Korean hydrocolloid acne patches with Free Shipping on all orders—choose XL (14mm · 36), L (12mm · 48), M (10mm · 48), or S (8mm · 48) per bag. Buy 1 Get 1 Free + Extra 15% Off (BF15).';

    document.title = title;

    upsertLink('canonical', baseUrl);
    upsertMeta('name', 'description', description);
    upsertMeta('property', 'og:url', baseUrl);
    upsertMeta('property', 'og:title', title);
    upsertMeta('property', 'og:description', description);
    upsertMeta('property', 'og:image', absoluteHeroImage);
    upsertMeta('property', 'og:locale', CURRENCY_LOCALE_MAP[currency] || 'en_US');
    upsertMeta('property', 'product:price:amount', bfPriceConverted);
    upsertMeta('property', 'product:price:currency', currency);
    upsertMeta('name', 'twitter:title', title);
    upsertMeta('name', 'twitter:description', description);
    upsertMeta('name', 'twitter:image', absoluteHeroImage);

    for (const entry of WORLDWIDE_HREFLANGS) {
      upsertLink('alternate', `${baseUrl}${entry.query}`, {
        hreflang: entry.hreflang,
      });
    }
  }, [currency]);
}
