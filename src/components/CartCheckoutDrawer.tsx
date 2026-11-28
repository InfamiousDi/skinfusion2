import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  CreditCard,
  Globe,
  Minus,
  Plus,
  ShieldCheck,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { CURRENCIES, SHIPPING_DESTINATIONS } from '../data/catalog';
import { CartItem, CurrencyCode, TrackedOrder } from '../types';
import { calculateCartTotals, formatPrice } from '../utils/pricing';
import { SafeImage } from './SafeImage';
import { StripeExpressCheckout } from './StripeExpressCheckout';

interface CartCheckoutDrawerProps {
  isOpen: boolean;
  items: CartItem[];
  currency: CurrencyCode;
  onChangeCurrency: (code: CurrencyCode) => void;
  onUpdateQuantity: (id: string, delta: number) => void;
  onRemoveItem: (id: string) => void;
  onClose: () => void;
  onOpenCheckoutModal: () => void;
  onOrderComplete: (order: TrackedOrder) => void;
}

export function CartCheckoutDrawer({
  isOpen,
  items,
  currency,
  onChangeCurrency,
  onUpdateQuantity,
  onRemoveItem,
  onClose,
  onOpenCheckoutModal,
  onOrderComplete,
}: CartCheckoutDrawerProps) {
  const [selectedCountry, setSelectedCountry] = useState<string>(
    SHIPPING_DESTINATIONS[0].country
  );
  const [completedOrder, setCompletedOrder] = useState<TrackedOrder | null>(null);

  const totals = useMemo(() => calculateCartTotals(items), [items]);
  const expressItems = useMemo(
    () =>
      items.map((it) => ({
        name: it.name,
        variantLabel: it.variantLabel,
        packCount: it.packCount,
        quantity: it.quantity,
      })),
    [items]
  );

  if (!isOpen) return null;

  const destinationInfo =
    SHIPPING_DESTINATIONS.find((d) => d.country === selectedCountry) ??
    SHIPPING_DESTINATIONS[0];

  const handleCountryChange = (country: string) => {
    setSelectedCountry(country);
    const match = SHIPPING_DESTINATIONS.find((d) => d.country === country);
    if (match) {
      onChangeCurrency(match.currency);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#0E3B2B]/40 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping Bag and Stripe Express Checkout"
    >
      <div className="flex-1" onClick={onClose} />

      <div className="w-full max-w-md bg-[#F8FCF9] h-full flex flex-col border-l border-[#D1E7DC] shadow-xl">
        <div className="px-6 py-4 bg-[#FFFFFF] border-b border-[#D1E7DC] flex items-center justify-between">
          <div>
            <h2 className="font-serif text-2xl text-[#0E3B2B]">
              {completedOrder ? 'Order Confirmed' : 'Your Bag'}
            </h2>
            {!completedOrder && (
              <p className="text-[11px] text-[#0D9488] font-medium">
                Free Shipping on All Orders · BOGO + 15% Off (BF15) Auto-Applied
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              setCompletedOrder(null);
              onClose();
            }}
            aria-label="Close bag"
            className="p-2 text-[#3E5C50] hover:text-[#0E3B2B] rounded-sm transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {completedOrder ? (
            <div className="space-y-6 py-4">
              <div className="p-5 rounded-sm bg-[#EBF8F2] border border-[#B7DAC9] space-y-2">
                <div className="flex items-center gap-2 text-[#0D9488]">
                  <CheckCircle2 className="w-5 h-5" />
                  <p className="text-sm font-semibold text-[#0E3B2B]">
                    Paid via {completedOrder.paymentMethod}
                  </p>
                </div>
                <p className="text-xs text-[#3E5C50] leading-relaxed">
                  Total charged:{' '}
                  <span className="font-mono font-semibold text-[#0E3B2B]">
                    {completedOrder.totalChargedDisplay}
                  </span>{' '}
                  ({completedOrder.currency}) · Free Shipping · $0.00 Regional Tax · BOGO + 15% Off applied.
                </p>
              </div>

              <div className="bg-[#FFFFFF] border border-[#D1E7DC] rounded-sm p-5 space-y-3 text-xs">
                <div className="flex justify-between">
                  <span className="text-[#617F72]">Order Reference</span>
                  <span className="font-mono font-semibold text-[#0E3B2B]">
                    {completedOrder.trackingNumber}
                  </span>
                </div>
                {completedOrder.stripePaymentIntentId && (
                  <div className="flex justify-between gap-2">
                    <span className="text-[#617F72] shrink-0">Stripe Receipt ID</span>
                    <span className="font-mono text-[11px] text-[#0E3B2B] truncate">
                      {completedOrder.stripePaymentIntentId}
                    </span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-[#617F72]">Dispatch Origin</span>
                  <span className="text-[#0E3B2B] font-medium">Dedicated Fulfillment Center</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#617F72]">Carrier</span>
                  <span className="text-[#0E3B2B]">{completedOrder.carrier}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#617F72]">Destination</span>
                  <span className="text-[#0E3B2B]">{completedOrder.destinationCountry}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#617F72]">Estimated Arrival</span>
                  <span className="text-[#0E3B2B] font-medium">
                    {completedOrder.estimatedDelivery}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setCompletedOrder(null);
                  onClose();
                }}
                className="w-full inline-flex items-center justify-center gap-2 py-3.5 px-5 rounded-sm text-xs font-semibold uppercase tracking-[0.12em] text-[#F8FCF9] bg-[#0E3B2B] hover:bg-[#0D9488] transition-colors"
              >
                <span>Continue Shopping</span>
              </button>
            </div>
          ) : items.length === 0 ? (
            <div className="py-16 text-center space-y-2.5">
              <p className="font-serif text-2xl text-[#0E3B2B]">Your bag is empty</p>
              <p className="text-xs text-[#3E5C50] max-w-xs mx-auto leading-relaxed">
                Every order includes Free Shipping from our dedicated fulfillment centers. Pick 2+ bags to unlock Buy 1, Get 1 Free plus 15% savings (BF15).
              </p>
            </div>
          ) : (
            <>
              <div className="px-4 py-2.5 bg-[#EBF8F2] border border-[#D1E7DC] rounded-sm flex items-center justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#0E3B2B]">
                  <Truck className="w-3.5 h-3.5 text-[#0D9488]" />
                  Free Shipping Unlocked
                </span>
                <span className="text-[11px] font-medium text-[#0D9488]">All Products</span>
              </div>

              <div className="bg-[#FFFFFF] border border-[#D1E7DC] rounded-sm p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#0E3B2B] inline-flex items-center gap-1.5">
                    <Globe className="w-3.5 h-3.5 text-[#0D9488]" />
                    Destination &amp; Currency
                  </span>
                  <span className="text-[11px] text-[#617F72]">Dedicated Fulfillment</span>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label htmlFor="checkout-country" className="block text-[11px] text-[#3E5C50] mb-1">
                      Ship To
                    </label>
                    <select
                      id="checkout-country"
                      value={selectedCountry}
                      onChange={(e) => handleCountryChange(e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs bg-[#F8FCF9] border border-[#D1E7DC] rounded-sm text-[#0E3B2B] focus:outline-none focus:border-[#0D9488]"
                    >
                      {SHIPPING_DESTINATIONS.map((d) => (
                        <option key={d.country} value={d.country}>
                          {d.country}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="checkout-currency" className="block text-[11px] text-[#3E5C50] mb-1">
                      Currency
                    </label>
                    <select
                      id="checkout-currency"
                      value={currency}
                      onChange={(e) => onChangeCurrency(e.target.value as CurrencyCode)}
                      className="w-full px-2.5 py-1.5 text-xs font-mono bg-[#F8FCF9] border border-[#D1E7DC] rounded-sm text-[#0E3B2B] focus:outline-none focus:border-[#0D9488]"
                    >
                      {CURRENCIES.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              <ul className="space-y-3">
                {items.map((item) => {
                  const lineOriginalUSD = item.unitBasePriceUSD * item.packCount * item.quantity;
                  return (
                    <li
                      key={item.id}
                      className="flex gap-3.5 p-3.5 bg-[#FFFFFF] border border-[#D1E7DC] rounded-sm"
                    >
                      <div className="w-16 h-16 rounded-sm overflow-hidden bg-[#EBF8F2] shrink-0">
                        <SafeImage src={item.image} alt={item.name} className="w-full h-full object-cover" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-xs font-semibold text-[#0E3B2B] leading-snug">
                            {item.name}
                          </p>
                          <button
                            type="button"
                            onClick={() => onRemoveItem(item.id)}
                            aria-label={`Remove ${item.name}`}
                            className="text-[#617F72] hover:text-[#0E3B2B] p-0.5"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <p className="text-[11px] text-[#3E5C50] mt-0.5">{item.variantLabel}</p>
                        <div className="flex items-center justify-between mt-3">
                          <div className="inline-flex items-center border border-[#D1E7DC] rounded-sm">
                            <button
                              type="button"
                              onClick={() => onUpdateQuantity(item.id, -1)}
                              aria-label="Decrease quantity"
                              className="p-1.5 text-[#3E5C50] hover:text-[#0E3B2B]"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="px-2.5 text-xs font-mono tabular-nums text-[#0E3B2B]">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => onUpdateQuantity(item.id, 1)}
                              aria-label="Increase quantity"
                              className="p-1.5 text-[#3E5C50] hover:text-[#0E3B2B]"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                          <span className="font-mono tabular-nums text-xs font-semibold text-[#0E3B2B]">
                            {formatPrice(lineOriginalUSD, currency)}
                          </span>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>

              {totals.totalPacks === 1 && (
                <p className="text-xs text-[#0E3B2B] bg-[#EBF8F2] border border-[#B7DAC9] rounded-sm px-3.5 py-2.5">
                  Add 1 more bag and get it <span className="font-semibold text-[#0D9488]">FREE</span> with Buy 1, Get 1 Free — same price ({formatPrice(21.25, currency)}), double the patches, plus Free Shipping.
                </p>
              )}
            </>
          )}
        </div>

        {!completedOrder && items.length > 0 && (
          <div className="p-6 bg-[#FFFFFF] border-t border-[#D1E7DC] space-y-4">
            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between text-[#3E5C50]">
                <span>Retail Value ({totals.totalPacks} {totals.totalPacks === 1 ? 'bag' : 'bags'})</span>
                <span className="font-mono tabular-nums">
                  {formatPrice(totals.originalSubtotalUSD, currency)}
                </span>
              </div>

              {totals.bundleSavingsUSD > 0 && (
                <div className="flex justify-between text-[#0D9488] font-medium">
                  <span>
                    BOGO Savings ({totals.totalFreeBags} Free {totals.totalFreeBags === 1 ? 'Bag' : 'Bags'})
                  </span>
                  <span className="font-mono tabular-nums">
                    −{formatPrice(totals.bundleSavingsUSD, currency)}
                  </span>
                </div>
              )}

              <div className="flex justify-between text-[#0D9488] font-medium">
                <span>Extra 15% Off (Code BF15 Auto-Applied)</span>
                <span className="font-mono tabular-nums">
                  −{formatPrice(totals.blackFridayDiscountUSD, currency)}
                </span>
              </div>

              <div className="flex justify-between text-[#3E5C50]">
                <span>Regional Tax (No Auto-Calculation)</span>
                <span className="font-mono tabular-nums">{formatPrice(0, currency)}</span>
              </div>

              <div className="flex justify-between text-[#3E5C50]">
                <span>Dedicated Fulfillment Shipping</span>
                <span className="text-[#0D9488] font-semibold">FREE</span>
              </div>

              <div className="flex items-baseline justify-between pt-3 mt-2 border-t border-[#D1E7DC]">
                <div>
                  <span className="text-sm font-semibold text-[#0E3B2B]">Total ({currency})</span>
                  <p className="text-[11px] text-[#0D9488] font-medium">
                    You save {formatPrice(totals.totalSavingsUSD, currency)} + Free Shipping
                  </p>
                </div>
                <span className="font-mono tabular-nums text-lg font-semibold text-[#0E3B2B]">
                  {formatPrice(totals.finalTotalUSD, currency)}
                </span>
              </div>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={onOpenCheckoutModal}
                className="w-full inline-flex items-center justify-center gap-2 py-3.5 px-4 rounded-sm text-xs font-semibold uppercase tracking-[0.1em] bg-[#0E3B2B] hover:bg-[#0D9488] text-[#F8FCF9] transition-colors"
              >
                <CreditCard className="w-4 h-4" />
                <span>
                  Checkout — {formatPrice(totals.finalTotalUSD, currency)}
                </span>
              </button>

              <StripeExpressCheckout
                items={expressItems}
                amountUSD={totals.finalTotalUSD}
                currency={currency}
                destinationCountry={destinationInfo.country}
                buttonHeight={42}
                maxColumns={2}
                compact
                onOrderConfirmed={(order) => {
                  setCompletedOrder(order);
                  onOrderComplete(order);
                }}
              />
            </div>

            <p className="text-[11px] text-[#617F72] flex items-center justify-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-[#0D9488]" />
              <span>Powered by Stripe · Free Shipping · Dedicated Fulfillment</span>
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
