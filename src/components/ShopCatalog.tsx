import { useState } from 'react';
import { Check, Sparkles } from 'lucide-react';
import { BAG_SIZE_OPTIONS, PHOTOS } from '../data/catalog';
import { CurrencyCode, Product, ProductAIContent } from '../types';
import { calculatePackPrice, formatPrice } from '../utils/pricing';
import { SafeImage } from './SafeImage';

interface ShopCatalogProps {
  product: Product;
  currency: CurrencyCode;
  aiContent?: ProductAIContent;
  isEnhancingAI: boolean;
  onRefreshAI: () => void;
  onAddToCart: (
    product: Product,
    sizeLabel: string,
    packCount: number,
    totalPatches: number
  ) => void;
}

export function ShopCatalog({
  product,
  currency,
  aiContent,
  isEnhancingAI,
  onRefreshAI,
  onAddToCart,
}: ShopCatalogProps) {
  const [activeSizeId, setActiveSizeId] = useState<string>(BAG_SIZE_OPTIONS[2].id);
  const [addedSizeId, setAddedSizeId] = useState<string | null>(null);

  const selectedSize =
    BAG_SIZE_OPTIONS.find((s) => s.id === activeSizeId) ?? BAG_SIZE_OPTIONS[2];
  const singleBagPricing = calculatePackPrice(1, product.basePriceUSD);

  const handleQuickAddSize = () => {
    const label = `${selectedSize.size} · ${selectedSize.diameter} (${selectedSize.quantity} pcs/bag)`;
    onAddToCart(product, label, 1, selectedSize.quantity);
    setAddedSizeId(selectedSize.id);
    window.setTimeout(() => setAddedSizeId(null), 1600);
  };

  return (
    <section id="details" className="bg-[#FFFFFF] border-b border-[#D1E7DC]">
      <div className="max-w-[1200px] mx-auto px-6 py-16 lg:py-24 space-y-20 lg:space-y-28">
        {/* Editorial Pair: Day & Night + Thin Clear Coverage */}
        <div className="space-y-10">
          <div className="max-w-2xl space-y-3">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#0D9488]">
              Salicylic Acid · Tea Tree Essence · Hydrocolloid
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl lg:text-[42px] text-[#0E3B2B] font-normal leading-[1.1] tracking-tight">
              Seamless clarity from morning routine to overnight rest.
            </h2>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-10">
            <article className="space-y-4">
              <div className="aspect-square bg-[#EBF8F2] border border-[#D1E7DC] rounded-sm overflow-hidden">
                <SafeImage
                  src={PHOTOS.dayNight}
                  alt="Day and night Korean hydrocolloid acne patch protection"
                  className="w-full h-full object-cover object-center"
                />
              </div>
              <div className="space-y-1.5">
                <h3 className="font-serif text-2xl text-[#0E3B2B]">
                  24-Hour Day &amp; Night Protection
                </h3>
                <p className="text-sm text-[#3E5C50] leading-relaxed">
                  Weightless matte hydrocolloid shields spots from touching and bacteria all day, then stays pillow-proof through the night to draw out fluid cleanly without drying surrounding skin.
                </p>
              </div>
            </article>

            <article className="space-y-4">
              <div className="aspect-square bg-[#EBF8F2] border border-[#D1E7DC] rounded-sm overflow-hidden">
                <SafeImage
                  src={PHOTOS.thinClear}
                  alt="Thin, clear beveled hydrocolloid acne patches covering individual blemishes"
                  className="w-full h-full object-cover object-center"
                />
              </div>
              <div className="space-y-1.5">
                <h3 className="font-serif text-2xl text-[#0E3B2B]">
                  Thin, Clear Tapered Edges
                </h3>
                <p className="text-sm text-[#3E5C50] leading-relaxed">
                  Precision-tapered 0.18mm translucent edges sit flush across bare skin or under sunscreen and makeup—isolating individual blemishes with zero shiny ring or peeling corners.
                </p>
              </div>
            </article>
          </div>
        </div>

        {/* Interactive 4-Size Guide Paired with the On-Face Diagram Photo */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center pt-12 border-t border-[#D1E7DC]">
          <div className="lg:col-span-6">
            <div className="aspect-square bg-[#EBF8F2] border border-[#D1E7DC] rounded-sm overflow-hidden">
              <SafeImage
                src={PHOTOS.fourSizes}
                alt="Four patch sizes: XL 14mm 36 pcs, L 12mm 48 pcs, M 10mm 48 pcs, S 8mm 48 pcs"
                className="w-full h-full object-cover object-center"
              />
            </div>
          </div>

          <div className="lg:col-span-6 space-y-6">
            <div className="space-y-3">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#0D9488]">
                Precision Fit · Four Dedicated Bag Sizes
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl text-[#0E3B2B] font-normal leading-[1.1] tracking-tight">
                Pick the exact diameter for every stage of a blemish.
              </h2>
              <p className="text-sm text-[#3E5C50] leading-relaxed">
                {aiContent?.summary || product.defaultDescription}
              </p>
            </div>

            <div className="divide-y divide-[#D1E7DC] border-y border-[#D1E7DC]">
              {BAG_SIZE_OPTIONS.map((opt) => {
                const isSelected = opt.id === activeSizeId;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setActiveSizeId(opt.id)}
                    className={`w-full py-3.5 px-3 flex items-center justify-between gap-4 text-left transition-colors ${
                      isSelected ? 'bg-[#EBF8F2]' : 'hover:bg-[#F8FCF9]'
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-2.5">
                        <span className="font-mono text-xs font-semibold text-[#0E3B2B] w-6">
                          {opt.shortCode}
                        </span>
                        <span className="text-sm font-medium text-[#0E3B2B]">
                          {opt.size}
                        </span>
                        <span className="font-mono text-xs text-[#0D9488]">
                          {opt.diameter}
                        </span>
                      </div>
                      <p className="text-xs text-[#617F72] mt-0.5 pl-8">
                        {opt.bestFor}
                      </p>
                    </div>
                    <span className="font-mono tabular-nums text-xs font-semibold text-[#0E3B2B] shrink-0">
                      {opt.quantity} pcs
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <button
                type="button"
                onClick={handleQuickAddSize}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-sm text-xs font-semibold uppercase tracking-[0.12em] bg-[#0E3B2B] hover:bg-[#0D9488] text-[#F8FCF9] transition-colors"
              >
                {addedSizeId === selectedSize.id ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#CCF0E2]" />
                    <span>Added {selectedSize.shortCode} Bag</span>
                  </>
                ) : (
                  <span>
                    Add {selectedSize.shortCode} ({selectedSize.diameter}) —{' '}
                    {formatPrice(singleBagPricing.finalWithBlackFridayUSD, currency)}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={onRefreshAI}
                disabled={isEnhancingAI}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#617F72] hover:text-[#0E3B2B] transition-colors disabled:opacity-50"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#0D9488]" />
                <span>{isEnhancingAI ? 'Updating notes...' : 'Refresh clinical notes'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
