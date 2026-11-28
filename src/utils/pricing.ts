import {
  BLACK_FRIDAY_DISCOUNT_RATE,
  CURRENCIES,
  UNIT_PACK_PRICE_USD,
} from '../data/catalog';
import { CartItem, CurrencyCode, CurrencyConfig } from '../types';

export function getCurrencyConfig(code: CurrencyCode): CurrencyConfig {
  return CURRENCIES.find((c) => c.code === code) ?? CURRENCIES[0];
}

export function convertFromUSD(amountUSD: number, currencyCode: CurrencyCode): number {
  const cfg = getCurrencyConfig(currencyCode);
  return amountUSD * cfg.rateFromUSD;
}

export function formatPrice(amountUSD: number, currencyCode: CurrencyCode): string {
  const cfg = getCurrencyConfig(currencyCode);
  const converted = amountUSD * cfg.rateFromUSD;
  const formattedNumber = converted.toLocaleString('en-US', {
    minimumFractionDigits: cfg.decimals,
    maximumFractionDigits: cfg.decimals,
  });
  return `${cfg.symbol}${formattedNumber}`;
}

export interface PackPriceBreakdown {
  packCount: number;
  freeBags: number;
  originalUSD: number;
  bundleDiscountUSD: number;
  afterBundleUSD: number;
  blackFridayDiscountUSD: number;
  finalWithBlackFridayUSD: number;
  perBagFinalUSD: number;
  savingsPercent: number;
  hasBundleDiscount: boolean;
}

// Mirrors skinfusion.ai.studio Black Friday BOGO + Extra 15% Off (BF15) pricing:
// 1 Bag: $25 -> $21.25 ($21.25/bag, 15% off)
// 2 Bags (B1G1): $50 -> $25 BOGO -> $21.25 ($10.63/bag, 58% off)
// 4 Bags (B2G2): $100 -> $50 BOGO -> $42.50 ($10.63/bag, 58% off)
// 6 Bags (Vault B3G3): $150 -> $70 BOGO+Vault -> $59.50 ($9.92/bag, 60% off)
export function calculatePackPrice(
  packCount: number,
  unitPriceUSD = UNIT_PACK_PRICE_USD
): PackPriceBreakdown {
  const originalUSD = +(packCount * unitPriceUSD).toFixed(2);
  const freeBags = Math.floor(packCount / 2);
  const vaultBonusUSD = Math.floor(packCount / 6) * 5;
  const bundleDiscountUSD = +(freeBags * unitPriceUSD + vaultBonusUSD).toFixed(2);
  const hasBundleDiscount = bundleDiscountUSD > 0;
  const afterBundleUSD = +(originalUSD - bundleDiscountUSD).toFixed(2);
  const blackFridayDiscountUSD = +(afterBundleUSD * BLACK_FRIDAY_DISCOUNT_RATE).toFixed(2);
  const finalWithBlackFridayUSD = +(afterBundleUSD - blackFridayDiscountUSD).toFixed(2);
  const perBagFinalUSD = packCount > 0 ? +(finalWithBlackFridayUSD / packCount).toFixed(2) : unitPriceUSD;
  const savingsPercent =
    originalUSD > 0
      ? Math.round(((originalUSD - finalWithBlackFridayUSD) / originalUSD) * 100)
      : 0;

  return {
    packCount,
    freeBags,
    originalUSD,
    bundleDiscountUSD,
    afterBundleUSD,
    blackFridayDiscountUSD,
    finalWithBlackFridayUSD,
    perBagFinalUSD,
    savingsPercent,
    hasBundleDiscount,
  };
}

export interface CartTotals {
  originalSubtotalUSD: number;
  bundleSavingsUSD: number;
  afterBundleSubtotalUSD: number;
  blackFridayDiscountUSD: number;
  taxUSD: number; // Explicitly 0 — no automatic regional tax calculation
  shippingUSD: number; // Explicitly 0 — Free Shipping on all products
  finalTotalUSD: number;
  totalSavingsUSD: number;
  totalPacks: number;
  totalFreeBags: number;
}

export function calculateCartTotals(items: CartItem[]): CartTotals {
  let totalPacks = 0;
  let originalSubtotalUSD = 0;

  for (const item of items) {
    const qtyPacks = item.packCount * item.quantity;
    totalPacks += qtyPacks;
    originalSubtotalUSD += item.unitBasePriceUSD * qtyPacks;
  }

  originalSubtotalUSD = +originalSubtotalUSD.toFixed(2);
  const totalFreeBags = Math.floor(totalPacks / 2);
  const vaultBonusUSD = Math.floor(totalPacks / 6) * 5;
  const bundleSavingsUSD = +(totalFreeBags * UNIT_PACK_PRICE_USD + vaultBonusUSD).toFixed(2);
  const afterBundleSubtotalUSD = +(originalSubtotalUSD - bundleSavingsUSD).toFixed(2);
  const blackFridayDiscountUSD = +(afterBundleSubtotalUSD * BLACK_FRIDAY_DISCOUNT_RATE).toFixed(2);
  const taxUSD = 0;
  const shippingUSD = 0; // Free shipping on all orders
  const finalTotalUSD = +(
    afterBundleSubtotalUSD -
    blackFridayDiscountUSD +
    taxUSD +
    shippingUSD
  ).toFixed(2);
  const totalSavingsUSD = +(bundleSavingsUSD + blackFridayDiscountUSD).toFixed(2);

  return {
    originalSubtotalUSD,
    bundleSavingsUSD,
    afterBundleSubtotalUSD,
    blackFridayDiscountUSD,
    taxUSD,
    shippingUSD,
    finalTotalUSD,
    totalSavingsUSD,
    totalPacks,
    totalFreeBags,
  };
}
