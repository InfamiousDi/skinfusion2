import { useMemo, useState } from 'react';
import { Check, CreditCard, RefreshCw, ShieldCheck, Star, Truck } from 'lucide-react';
import { BAG_SIZE_OPTIONS, UNIT_PACK_PRICE_USD } from '../data/catalog';
import { CurrencyCode, Product, TrackedOrder } from '../types';
import { calculatePackPrice, formatPrice } from '../utils/pricing';
import { SafeImage } from './SafeImage';
import { StripeExpressCheckout } from './StripeExpressCheckout';

interface HeroSectionProps {
  product: Product;
  currency: CurrencyCode;
  onAddToCart: (
    product: Product,
    sizeLabel: string,
    packCount: number,
    totalPatches: number
  ) => void;
  onCheckoutNow: (
    product: Product,
    sizeLabel: string,
    packCount: number,
    totalPatches: number
  ) => void;
  onOrderComplete: (order: TrackedOrder) => void;
}

const SUPPLY_TIERS = [
  { packCount: 1, title: '1 Bag · Starter Supply', badge: '15% Off' },
  { packCount: 2, title: '2 Bags · Buy 1, Get 1 Free', badge: 'Most Popular' },
  { packCount: 4, title: '4 Bags · Buy 2, Get 2 Free', badge: 'Best Value' },
  { packCount: 6, title: '6 Bags · Buy 3, Get 3 Free', badge: 'Lowest Price' },
] as const;

export function HeroSection({
  product,
  currency,
  onAddToCart,
  onCheckoutNow,
  onOrderComplete,
}: HeroSectionProps) {
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [selectedSizeId, setSelectedSizeId] = useState<string>(BAG_SIZE_OPTIONS[2].id); // Medium 10mm default
  const [packCount, setPackCount] = useState<number>(2); // Buy 1 Get 1 Free default
  const [justAdded, setJustAdded] = useState(false);

  const gallery = product.galleryImages;
  const activeImage = gallery[activeImageIdx] ?? gallery[0];

  const selectedSize =
    BAG_SIZE_OPTIONS.find((s) => s.id === selectedSizeId) ?? BAG_SIZE_OPTIONS[2];

  const pricing = useMemo(
    () => calculatePackPrice(packCount, product.basePriceUSD || UNIT_PACK_PRICE_USD),
    [packCount, product.basePriceUSD]
  );

  const totalPatches = selectedSize.quantity * packCount;
  const selectedSizeLabel = `${selectedSize.size} · ${selectedSize.diameter} (${selectedSize.quantity} pcs/bag)`;

  const expressItems = useMemo(
    () => [
      {
        name: product.name,
        variantLabel: `${selectedSizeLabel} · ${packCount} ${
          packCount === 1 ? 'Bag' : 'Bags'
        } (${totalPatches} patches · Free Shipping)`,
        packCount,
        quantity: 1,
      },
    ],
    [product.name, selectedSizeLabel, packCount, totalPatches]
  );

  const handleAdd = () => {
    onAddToCart(product, selectedSizeLabel, packCount, totalPatches);
    setJustAdded(true);
    window.setTimeout(() => setJustAdded(false), 1800);
  };

  return (
    <section className="bg-[#F8FCF9] border-b border-[#D1E7DC]">
      <div className="max-w-[1200px] mx-auto px-6 py-10 lg:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
          {/* Left Column: Clean Sticky 1:1 Studio Gallery (All 6 New Photos) */}
          <div className="lg:col-span-6 lg:sticky lg:top-24 space-y-3.5">
            <div className="aspect-square w-full bg-[#EBF8F2] border border-[#D1E7DC] rounded-sm overflow-hidden">
              <SafeImage
                src={activeImage.src}
                alt={activeImage.caption}
                className="w-full h-full object-cover object-center transition-opacity duration-300"
              />
            </div>

            <div className="grid grid-cols-6 gap-2.5">
              {gallery.map((img, idx) => {
                const isSelected = idx === activeImageIdx;
                return (
                  <button
                    key={img.src}
                    type="button"
                    onClick={() => setActiveImageIdx(idx)}
                    aria-label={`View product photo ${idx + 1}`}
                    className={`aspect-square rounded-sm overflow-hidden border transition-all bg-[#EBF8F2] ${
                      isSelected
                        ? 'border-[#0E3B2B] ring-1 ring-[#0E3B2B]'
                        : 'border-[#D1E7DC] opacity-75 hover:opacity-100'
                    }`}
                  >
                    <SafeImage
                      src={img.src}
                      alt={img.caption}
                      className="w-full h-full object-cover object-center"
                    />
                  </button>
                );
              })}
            </div>

            <p className="text-xs text-[#617F72] leading-relaxed">
              {activeImage.caption}
            </p>
          </div>

          {/* Right Column: Minimalist Contiguous Purchase Configurator */}
          <div className="lg:col-span-6 space-y-7">
            {/* Editorial Metadata & Title */}
            <div className="space-y-3 pb-6 border-b border-[#D1E7DC]">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#3E5C50]">
                <span className="inline-flex items-center gap-0.5 text-[#0D9488]" aria-label="4.8 out of 5 stars">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <Star key={n} className="w-3.5 h-3.5 fill-[#0D9488] text-[#0D9488]" />
                  ))}
                </span>
                <span className="font-mono tabular-nums font-semibold text-[#0E3B2B]">4.8</span>
                <span className="text-[#617F72]">(586 verified reviews)</span>
                <span className="text-[#B7DAC9]">·</span>
                <span className="font-medium text-[#0D9488]">Free Shipping</span>
              </div>

              <h1 className="font-serif text-4xl sm:text-5xl text-[#0E3B2B] font-normal leading-[1.06] tracking-[-0.02em]">
                {product.name}
              </h1>

              <p className="text-sm sm:text-[15px] text-[#3E5C50] leading-relaxed max-w-xl">
                {product.subtitle}
              </p>

              <div className="flex flex-wrap items-baseline gap-3 pt-2">
                <span className="font-mono tabular-nums text-3xl font-semibold text-[#0E3B2B]">
                  {formatPrice(pricing.finalWithBlackFridayUSD, currency)}
                </span>
                <span className="font-mono tabular-nums text-base text-[#617F72] line-through">
                  {formatPrice(pricing.originalUSD, currency)}
                </span>
                <span className="text-xs font-semibold text-[#0D9488]">
                  Save {pricing.savingsPercent}% ({formatPrice(pricing.perBagFinalUSD, currency)}/bag) · Code BF15 Applied
                </span>
              </div>
            </div>

            {/* Step 1: Select Patch Size (1 Dedicated Size Per Bag) */}
            <div className="space-y-3">
              <div className="flex items-baseline justify-between gap-2">
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#0E3B2B]">
                  1. Patch Size
                </p>
                <span className="text-xs text-[#617F72]">
                  {selectedSize.size} · {selectedSize.diameter} · {selectedSize.quantity} pcs/bag
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {BAG_SIZE_OPTIONS.map((opt) => {
                  const active = opt.id === selectedSizeId;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setSelectedSizeId(opt.id)}
                      className={`p-3 rounded-sm border text-left transition-colors ${
                        active
                          ? 'bg-[#0E3B2B] border-[#0E3B2B] text-[#F8FCF9]'
                          : 'bg-[#FFFFFF] border-[#D1E7DC] text-[#0E3B2B] hover:border-[#0E3B2B]'
                      }`}
                    >
                      <div className="flex items-baseline justify-between">
                        <span className="text-sm font-semibold">{opt.shortCode}</span>
                        <span
                          className={`font-mono text-[11px] ${
                            active ? 'text-[#CCF0E2]' : 'text-[#617F72]'
                          }`}
                        >
                          {opt.diameter}
                        </span>
                      </div>
                      <p
                        className={`text-[11px] mt-1 ${
                          active ? 'text-[#D1E7DC]' : 'text-[#617F72]'
                        }`}
                      >
                        {opt.quantity} patches
                      </p>
                    </button>
                  );
                })}
              </div>
              <p className="text-xs text-[#617F72]">{selectedSize.bestFor}</p>
            </div>

            {/* Step 2: Select BOGO Supply Tier */}
            <div className="space-y-3">
              <div className="flex items-baseline justify-between gap-2">
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#0E3B2B]">
                  2. Choose Supply
                </p>
                <span className="text-xs text-[#0D9488] font-medium">
                  {totalPatches} sterile patches total
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {SUPPLY_TIERS.map((tier) => {
                  const tierPrice = calculatePackPrice(tier.packCount, product.basePriceUSD);
                  const active = packCount === tier.packCount;
                  return (
                    <button
                      key={tier.packCount}
                      type="button"
                      onClick={() => setPackCount(tier.packCount)}
                      className={`p-3.5 rounded-sm border text-left transition-colors ${
                        active
                          ? 'bg-[#EBF8F2] border-[#0E3B2B] ring-1 ring-[#0E3B2B]'
                          : 'bg-[#FFFFFF] border-[#D1E7DC] hover:border-[#0E3B2B]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#0E3B2B]">
                          {tier.title}
                        </span>
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-[#0D9488]">
                          {tier.badge}
                        </span>
                      </div>
                      <div className="flex items-baseline justify-between gap-2 mt-1.5">
                        <span className="font-mono tabular-nums text-sm font-semibold text-[#0E3B2B]">
                          {formatPrice(tierPrice.finalWithBlackFridayUSD, currency)}
                        </span>
                        <span className="font-mono tabular-nums text-[11px] text-[#617F72]">
                          <span className="line-through mr-1.5">
                            {formatPrice(tierPrice.originalUSD, currency)}
                          </span>
                          {formatPrice(tierPrice.perBagFinalUSD, currency)}/bag
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Primary Purchase Actions + Real Stripe ExpressCheckoutElement */}
            <div className="space-y-3 pt-1">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={handleAdd}
                  className="w-full inline-flex items-center justify-center gap-2 py-3.5 px-5 rounded-sm text-xs font-semibold uppercase tracking-[0.12em] bg-[#0E3B2B] hover:bg-[#09291E] text-[#F8FCF9] transition-colors"
                >
                  {justAdded ? (
                    <>
                      <Check className="w-4 h-4 text-[#CCF0E2]" />
                      <span>Added to Bag</span>
                    </>
                  ) : (
                    <span>
                      Add to Bag — {formatPrice(pricing.finalWithBlackFridayUSD, currency)}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() =>
                    onCheckoutNow(product, selectedSizeLabel, packCount, totalPatches)
                  }
                  className="w-full inline-flex items-center justify-center gap-2 py-3.5 px-5 rounded-sm text-xs font-semibold uppercase tracking-[0.12em] bg-[#0D9488] hover:bg-[#0F766E] text-[#FFFFFF] transition-colors"
                >
                  <CreditCard className="w-4 h-4" />
                  <span>Checkout</span>
                </button>
              </div>

              <StripeExpressCheckout
                items={expressItems}
                amountUSD={pricing.finalWithBlackFridayUSD}
                currency={currency}
                buttonHeight={44}
                maxColumns={2}
                compact
                onOrderConfirmed={onOrderComplete}
                onOpenCardCheckout={() =>
                  onCheckoutNow(product, selectedSizeLabel, packCount, totalPatches)
                }
              />
            </div>

            {/* Quiet Trust Line */}
            <div className="pt-5 border-t border-[#D1E7DC] grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs text-[#3E5C50]">
              <div className="flex items-center gap-2">
                <Truck className="w-4 h-4 text-[#0D9488] shrink-0" />
                <span>Free shipping on all orders</span>
              </div>
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#0D9488] shrink-0" />
                <span>Dedicated fulfillment centers</span>
              </div>
              <div className="flex items-center gap-2">
                <RefreshCw className="w-4 h-4 text-[#0D9488] shrink-0" />
                <span>30-day return guarantee</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
