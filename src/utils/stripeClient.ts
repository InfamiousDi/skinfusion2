import { useEffect, useState } from 'react';
import { Appearance, loadStripe, Stripe } from '@stripe/stripe-js';
import { CURRENCIES } from '../data/catalog';
import { CurrencyCode } from '../types';

export interface StripeConfigState {
  loaded: boolean;
  configured: boolean;
  publishableKey: string | null;
  mode: 'test' | 'live' | null;
}

const DEFAULT_CONFIG: StripeConfigState = {
  loaded: false,
  configured: false,
  publishableKey: null,
  mode: null,
};

let cachedConfig: StripeConfigState | null = null;
let inflightConfigPromise: Promise<StripeConfigState> | null = null;
const stripePromiseCache = new Map<string, Promise<Stripe | null>>();

export function getStripePromise(publishableKey: string): Promise<Stripe | null> {
  let existing = stripePromiseCache.get(publishableKey);
  if (!existing) {
    existing = loadStripe(publishableKey);
    stripePromiseCache.set(publishableKey, existing);
  }
  return existing;
}

export async function fetchStripeConfig(forceRefresh = false): Promise<StripeConfigState> {
  if (cachedConfig && !forceRefresh) {
    return cachedConfig;
  }
  if (!inflightConfigPromise || forceRefresh) {
    inflightConfigPromise = fetch('/api/stripe/config')
      .then(async (res) => {
        if (!res.ok) {
          return { ...DEFAULT_CONFIG, loaded: true };
        }
        const data = await res.json();
        const next: StripeConfigState = {
          loaded: true,
          configured: Boolean(data.configured && data.publishableKey),
          publishableKey: typeof data.publishableKey === 'string' ? data.publishableKey : null,
          mode: data.mode === 'live' || data.mode === 'test' ? data.mode : null,
        };
        cachedConfig = next;
        return next;
      })
      .catch(() => ({ ...DEFAULT_CONFIG, loaded: true }));
  }
  return inflightConfigPromise;
}

export function useStripeConfig() {
  const [config, setConfig] = useState<StripeConfigState>(() => cachedConfig ?? DEFAULT_CONFIG);

  useEffect(() => {
    let cancelled = false;
    fetchStripeConfig().then((next) => {
      if (!cancelled) {
        setConfig(next);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const refresh = async () => {
    const next = await fetchStripeConfig(true);
    setConfig(next);
    return next;
  };

  const stripePromise =
    config.configured && config.publishableKey ? getStripePromise(config.publishableKey) : null;

  return { config, stripePromise, refresh };
}

export const STRIPE_APPEARANCE: Appearance = {
  theme: 'stripe',
  variables: {
    colorPrimary: '#0E3B2B',
    colorBackground: '#FFFFFF',
    colorText: '#0E3B2B',
    colorDanger: '#B91C1C',
    borderRadius: '6px',
    fontFamily: 'DM Sans, system-ui, sans-serif',
    fontSizeBase: '13px',
  },
};

export function toStripeMinorAmount(amountUSD: number, currency: CurrencyCode): number {
  const cfg = CURRENCIES.find((c) => c.code === currency) ?? CURRENCIES[0];
  const converted = amountUSD * cfg.rateFromUSD;
  if (cfg.decimals === 0) {
    return Math.max(50, Math.round(converted));
  }
  return Math.max(50, Math.round(converted * 100));
}

const ISO_TO_DESTINATION: Record<string, string> = {
  US: 'United States',
  GB: 'United Kingdom',
  UK: 'United Kingdom',
  CA: 'Canada',
  AU: 'Australia',
  JP: 'Japan',
  CH: 'Switzerland',
  DE: 'Germany / EU',
  FR: 'Germany / EU',
  NL: 'Germany / EU',
  ES: 'Germany / EU',
  IT: 'Germany / EU',
  BE: 'Germany / EU',
  AT: 'Germany / EU',
  SE: 'Germany / EU',
  IE: 'Germany / EU',
};

export function mapIsoCountryToDestination(isoCode?: string | null, fallback = 'United States'): string {
  if (!isoCode) return fallback;
  const upper = isoCode.trim().toUpperCase();
  return ISO_TO_DESTINATION[upper] ?? fallback;
}
