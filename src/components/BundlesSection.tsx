import { useState } from 'react';
import { Check, CreditCard, Truck } from 'lucide-react';
import { BAG_SIZE_OPTIONS, UNIT_PACK_PRICE_USD } from '../data/catalog';
import { BundleDeal, CurrencyCode } from '../types';
import { calculatePackPrice, formatPrice } from '../utils/pricing';
import { SafeImage } from './SafeImage';

interface BundlesSectionProps {
  bundles: BundleDeal[];
  currency: CurrencyCode;
  onAddBundle: (bundle: BundleDeal, chosenSizesSummary: string, totalPatches: number) => void;
  onCheckoutBundle: (bundle: BundleDeal, chosenSizesSummary: string, totalPatches: number) => void;
}

export function BundlesSection({
  bundles,
  currency,
  onAddBundle,
  onCheckoutBundle,
}: BundlesSectionProps) {
  const [selectedSizesByBundle, setSelectedSizesByBundle] = useState<Record<string, string[]>>(
    () => {
      const initial: Record<string, string[]> = {};
      for (const b of bundles) {
        initial[b.id] = [...b.defaultSizeIds];
      }
      return initial;
    }
  );
  const [addedBundleId, setAddedBundleId] = useState<string | null>(null);

  const handleSizeChange = (bundleId: string, bagIdx: number, sizeId: string) => {
    setSelectedSizesByBundle((prev) => {
      const current = [...(prev[bundleId] ?? [])];
      current[bagIdx] = sizeId;
      return { ...prev, [bundleId]: current };
    });
  };

  const buildBundleSummary = (bundle: BundleDeal) => {
    const chosenIds = selectedSizesByBundle[bundle.id] ?? bundle.defaultSizeIds;
    let totalPatches = 0;
    const countBySize = new Map<string, number>();

    for (const id of chosenIds) {
      const opt = BAG_SIZE_OPTIONS.find((s) => s.id === id) ?? BAG_SIZE_OPTIONS[2];
      totalPatches += opt.quantity;
      const key = `${opt.shortCode} ${opt.diameter}`;
      countBySize.set(key, (countBySize.get(key) ?? 0) + 1);
    }

    const summary = Array.from(countBySize.entries())
      .map(([label, count]) => `${count}× ${label}`)
      .join(', ');

    return { summary, totalPatches };
  };

  const handleAdd = (bundle: BundleDeal) => {
    const { summary, totalPatches } = buildBundleSummary(bundle);
    onAddBundle(bundle, summary, totalPatches);
    setAddedBundleId(bundle.id);
    window.setTimeout(() => setAddedBundleId(null), 1800);
  };

  const handleCheckout = (bundle: BundleDeal) => {
    const { summary, totalPatches } = buildBundleSummary(bundle);
    onCheckoutBundle(bundle, summary, totalPatches);
  };

  return (
    <section
      id="bundles"
      className="py-16 lg:py-24 bg-[#EBF8F2] border-b border-[#D1E7DC]"
    >
      <div className="max-w-[1200px] mx-auto px-6">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-12">
          <div className="max-w-2xl space-y-3">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#0D9488]">
              BOGO Bundles · Free Shipping on Every Order
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl lg:text-[42px] text-[#0E3B2B] font-normal leading-[1.1] tracking-tight">
              Mix your sizes. Unlock Buy 1, Get 1 Free plus 15% off.
            </h2>
          </div>

          <p className="text-xs text-[#3E5C50] flex items-center gap-2 shrink-0">
            <Truck className="w-4 h-4 text-[#0D9488]" />
            <span>Free Shipping · Dedicated fulfillment centers · Code BF15 auto-applied</span>
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 items-stretch">
          {bundles.map((bundle) => {
            const isFeatured = bundle.id === 'bogo-duo';
            const pricing = calculatePackPrice(bundle.packCount, UNIT_PACK_PRICE_USD);
            const chosenIds = selectedSizesByBundle[bundle.id] ?? bundle.defaultSizeIds;
            const { totalPatches } = buildBundleSummary(bundle);
            const isAdded = addedBundleId === bundle.id;

            return (
              <article
                key={bundle.id}
                className={`rounded-sm border flex flex-col overflow-hidden transition-shadow ${
                  isFeatured
                    ? 'bg-[#0E3B2B] border-[#0E3B2B] text-[#F8FCF9] shadow-lg'
                    : 'bg-[#FFFFFF] border-[#D1E7DC] text-[#0E3B2B]'
                }`}
              >
                {/* Top Photo */}
                <div className="aspect-square bg-[#EBF8F2] overflow-hidden relative">
                  <SafeImage
                    src={bundle.image}
                    alt={bundle.name}
                    className="w-full h-full object-cover object-center"
                  />
                  {isFeatured && (
                    <div className="absolute top-0 inset-x-0 bg-[#0D9488] text-[#FFFFFF] text-[10px] font-semibold uppercase tracking-[0.16em] text-center py-1.5">
                      Most Popular · Buy 1 Get 1 Free
                    </div>
                  )}
                </div>

                {/* Body */}
                <div className="p-5 flex-1 flex flex-col justify-between gap-5">
                  <div className="space-y-3">
                    <div>
                      <p
                        className={`text-[10px] font-semibold uppercase tracking-[0.14em] ${
                          isFeatured ? 'text-[#CCF0E2]' : 'text-[#0D9488]'
                        }`}
                      >
                        {bundle.tag}
                      </p>
                      <h3 className="font-serif text-2xl leading-snug mt-1">
                        {bundle.name}
                      </h3>
                      <p
                        className={`text-xs mt-1 ${
                          isFeatured ? 'text-[#B7DAC9]' : 'text-[#617F72]'
                        }`}
                      >
                        {bundle.packCount} {bundle.packCount === 1 ? 'bag' : 'bags'} ·{' '}
                        {totalPatches} patches · Free Shipping
                      </p>
                    </div>

                    {/* Price Row */}
                    <div className="pt-2 border-t border-current/10">
                      <div className="flex items-baseline gap-2">
                        <span className="font-mono tabular-nums text-2xl font-semibold">
                          {formatPrice(pricing.finalWithBlackFridayUSD, currency)}
                        </span>
                        <span
                          className={`font-mono tabular-nums text-xs line-through ${
                            isFeatured ? 'text-[#99C2B1]' : 'text-[#617F72]'
                          }`}
                        >
                          {formatPrice(pricing.originalUSD, currency)}
                        </span>
                      </div>
                      <p
                        className={`text-[11px] font-mono tabular-nums mt-0.5 ${
                          isFeatured ? 'text-[#CCF0E2]' : 'text-[#0D9488]'
                        }`}
                      >
                        {formatPrice(pricing.perBagFinalUSD, currency)} / bag · Save{' '}
                        {pricing.savingsPercent}%
                      </p>
                    </div>

                    {/* Per-Bag Size Selectors */}
                    <div className="space-y-1.5 pt-1">
                      {chosenIds.map((sizeId, idx) => (
                        <div key={`${bundle.id}-bag-${idx}`} className="flex items-center gap-2">
                          <label
                            htmlFor={`${bundle.id}-bag-${idx}`}
                            className={`text-[11px] w-11 shrink-0 ${
                              isFeatured ? 'text-[#B7DAC9]' : 'text-[#617F72]'
                            }`}
                          >
                            Bag {idx + 1}
                          </label>
                          <select
                            id={`${bundle.id}-bag-${idx}`}
                            value={sizeId}
                            onChange={(e) => handleSizeChange(bundle.id, idx, e.target.value)}
                            className={`flex-1 text-xs rounded-sm px-2 py-1.5 border focus:outline-none ${
                              isFeatured
                                ? 'bg-[#164E3B] border-[#276852] text-[#F8FCF9] focus:border-[#CCF0E2]'
                                : 'bg-[#F8FCF9] border-[#D1E7DC] text-[#0E3B2B] focus:border-[#0D9488]'
                            }`}
                          >
                            {BAG_SIZE_OPTIONS.map((opt) => (
                              <option key={opt.id} value={opt.id} className="text-[#0E3B2B] bg-white">
                                {opt.shortCode} · {opt.diameter} ({opt.quantity} pcs)
                              </option>
                            ))}
                          </select>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="space-y-2 pt-2">
                    <button
                      type="button"
                      onClick={() => handleAdd(bundle)}
                      className={`w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-sm text-xs font-semibold uppercase tracking-[0.1em] transition-colors ${
                        isFeatured
                          ? 'bg-[#CCF0E2] hover:bg-[#FFFFFF] text-[#0E3B2B]'
                          : 'bg-[#0E3B2B] hover:bg-[#09291E] text-[#F8FCF9]'
                      }`}
                    >
                      {isAdded ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>Added to Bag</span>
                        </>
                      ) : (
                        <span>Add to Bag</span>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleCheckout(bundle)}
                      className={`w-full inline-flex items-center justify-center gap-1.5 py-2 px-4 rounded-sm text-xs font-semibold transition-colors border ${
                        isFeatured
                          ? 'border-[#2E755C] text-[#CCF0E2] hover:bg-[#164E3B]'
                          : 'border-[#D1E7DC] text-[#0E3B2B] hover:border-[#0E3B2B]'
                      }`}
                    >
                      <CreditCard className="w-3.5 h-3.5" />
                      <span>Instant Checkout</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
