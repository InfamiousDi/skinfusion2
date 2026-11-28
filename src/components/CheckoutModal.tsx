import { useEffect, useMemo, useState } from 'react';
import { Elements } from '@stripe/react-stripe-js';
import {
  CheckCircle2,
  CreditCard,
  Globe,
  Loader2,
  Lock,
  ShieldCheck,
  Truck,
  X,
} from 'lucide-react';
import { CURRENCIES, SHIPPING_DESTINATIONS } from '../data/catalog';
import { CartItem, CurrencyCode, TrackedOrder } from '../types';
import { calculateCartTotals, formatPrice } from '../utils/pricing';
import { STRIPE_APPEARANCE, useStripeConfig } from '../utils/stripeClient';
import { SafeImage } from './SafeImage';
import { StripeExpressCheckout } from './StripeExpressCheckout';
import { StripePaymentForm } from './StripePaymentForm';

interface CheckoutModalProps {
  isOpen: boolean;
  items: CartItem[];
  currency: CurrencyCode;
  initialReceiptOrder?: TrackedOrder | null;
  onChangeCurrency: (code: CurrencyCode) => void;
  onClose: () => void;
  onOrderComplete: (order: TrackedOrder) => void;
}

export function CheckoutModal({
  isOpen,
  items,
  currency,
  initialReceiptOrder = null,
  onChangeCurrency,
  onClose,
  onOrderComplete,
}: CheckoutModalProps) {
  const { config: stripeConfig, stripePromise } = useStripeConfig();
  const [selectedCountry, setSelectedCountry] = useState<string>(
    SHIPPING_DESTINATIONS[0].country
  );
  const [customerName, setCustomerName] = useState<string>('');
  const [customerEmail, setCustomerEmail] = useState<string>('');
  const [stripeSession, setStripeSession] = useState<{
    clientSecret: string;
    paymentIntentId: string;
    amountDisplay: string;
  } | null>(null);
  const [isInitializingIntent, setIsInitializingIntent] = useState<boolean>(false);
  const [intentError, setIntentError] = useState<string | null>(null);
  const [hasExpressWallets, setHasExpressWallets] = useState<boolean>(true);
  const [completedOrder, setCompletedOrder] = useState<TrackedOrder | null>(initialReceiptOrder);

  useEffect(() => {
    setCompletedOrder(initialReceiptOrder);
  }, [initialReceiptOrder]);

  const totals = useMemo(() => calculateCartTotals(items), [items]);
  const destinationInfo =
    SHIPPING_DESTINATIONS.find((d) => d.country === selectedCountry) ??
    SHIPPING_DESTINATIONS[0];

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

  const intentFingerprint = useMemo(
    () =>
      `${currency}|${selectedCountry}|${items
        .map((i) => `${i.id}:${i.packCount}:${i.quantity}`)
        .join(',')}`,
    [currency, selectedCountry, items]
  );

  useEffect(() => {
    if (!isOpen || completedOrder || items.length === 0) return;
    if (!stripeConfig.loaded || !stripeConfig.configured) return;

    let cancelled = false;
    setIsInitializingIntent(true);
    setIntentError(null);
    setStripeSession(null);

    async function initIntent() {
      try {
        const res = await fetch('/api/stripe/create-payment-intent', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            currency,
            customerName: customerName.trim() || 'Skinfusion Customer',
            customerEmail: customerEmail.trim(),
            destinationCountry: destinationInfo.country,
            items: expressItems,
          }),
        });
        const data = await res.json();
        if (cancelled) return;
        if (!res.ok || !data.clientSecret) {
          throw new Error(data.error || 'Could not initialize Stripe checkout.');
        }
        setStripeSession({
          clientSecret: data.clientSecret,
          paymentIntentId: data.paymentIntentId,
          amountDisplay: data.totalChargedDisplay,
        });
      } catch (err: unknown) {
        if (!cancelled) {
          setIntentError(err instanceof Error ? err.message : 'Unable to connect to Stripe.');
        }
      } finally {
        if (!cancelled) {
          setIsInitializingIntent(false);
        }
      }
    }

    initIntent();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, completedOrder, stripeConfig.loaded, stripeConfig.configured, intentFingerprint]);

  if (!isOpen) return null;

  const handleCountryChange = (country: string) => {
    setSelectedCountry(country);
    const match = SHIPPING_DESTINATIONS.find((d) => d.country === country);
    if (match) {
      onChangeCurrency(match.currency);
    }
  };

  const handleClose = () => {
    setCompletedOrder(null);
    setStripeSession(null);
    setIntentError(null);
    onClose();
  };

  const handleVerifiedOrder = (order: TrackedOrder) => {
    setCompletedOrder(order);
    setStripeSession(null);
    onOrderComplete(order);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-[#0E3B2B]/50 backdrop-blur-[2px] overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Skinfusion Stripe Checkout"
    >
      <div className="fixed inset-0" onClick={handleClose} />

      <div className="relative z-10 w-full max-w-4xl bg-[#F8FCF9] border border-[#D1E7DC] rounded-sm shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        <div className="px-6 py-4 bg-[#FFFFFF] border-b border-[#D1E7DC] flex items-center justify-between gap-4 shrink-0">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#0D9488]">
              {completedOrder ? 'Stripe Payment Verified' : 'Encrypted Stripe Checkout'}
            </p>
            <h2 className="font-serif text-2xl sm:text-3xl text-[#0E3B2B] leading-tight">
              {completedOrder ? 'Order Confirmed' : 'Complete Your Order'}
            </h2>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close checkout modal"
            className="p-2 text-[#3E5C50] hover:text-[#0E3B2B] rounded-sm transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto">
          {completedOrder ? (
            <div className="p-6 sm:p-8 max-w-xl mx-auto space-y-6">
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
                  <span className="text-[#617F72]">Recipient</span>
                  <span className="text-[#0E3B2B]">{completedOrder.customerName}</span>
                </div>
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
                onClick={handleClose}
                className="w-full py-3.5 px-5 rounded-sm text-xs font-semibold uppercase tracking-[0.12em] text-[#F8FCF9] bg-[#0E3B2B] hover:bg-[#0D9488] transition-colors"
              >
                Continue Shopping
              </button>
            </div>
          ) : items.length === 0 ? (
            <div className="p-12 text-center space-y-2.5">
              <p className="font-serif text-2xl text-[#0E3B2B]">Your bag is empty</p>
              <p className="text-xs text-[#3E5C50] max-w-sm mx-auto">
                Add any Korean hydrocolloid patch bag or BOGO bundle to proceed to Stripe checkout.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-[#D1E7DC]">
              <div className="lg:col-span-7 p-6 space-y-6">
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#0E3B2B]">
                      Express Checkout
                    </p>
                    <span className="text-[11px] text-[#617F72]">
                      Apple Pay · Google Pay · Link
                    </span>
                  </div>

                  <StripeExpressCheckout
                    items={expressItems}
                    amountUSD={totals.finalTotalUSD}
                    currency={currency}
                    destinationCountry={destinationInfo.country}
                    customerName={customerName}
                    customerEmail={customerEmail}
                    buttonHeight={46}
                    maxColumns={2}
                    onOrderConfirmed={handleVerifiedOrder}
                    onAvailabilityChange={setHasExpressWallets}
                  />
                </div>

                <div className="relative flex items-center py-1">
                  <div className="flex-1 border-t border-[#D1E7DC]" />
                  <span className="px-3 text-[11px] uppercase tracking-[0.14em] text-[#617F72]">
                    {hasExpressWallets ? 'Or pay with card' : 'Pay with Stripe'}
                  </span>
                  <div className="flex-1 border-t border-[#D1E7DC]" />
                </div>

                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#0E3B2B] inline-flex items-center gap-1.5">
                      <Globe className="w-3.5 h-3.5 text-[#0D9488]" />
                      Shipping Destination &amp; Contact
                    </span>
                    <span className="text-[11px] font-medium text-[#0D9488]">
                      Free Shipping
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="modal-country" className="block text-[11px] text-[#3E5C50] mb-1">
                        Ship To
                      </label>
                      <select
                        id="modal-country"
                        value={selectedCountry}
                        onChange={(e) => handleCountryChange(e.target.value)}
                        className="w-full px-3 py-2 text-xs bg-[#FFFFFF] border border-[#D1E7DC] rounded-sm text-[#0E3B2B] focus:outline-none focus:border-[#0D9488]"
                      >
                        {SHIPPING_DESTINATIONS.map((d) => (
                          <option key={d.country} value={d.country}>
                            {d.country}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="modal-currency" className="block text-[11px] text-[#3E5C50] mb-1">
                        Currency
                      </label>
                      <select
                        id="modal-currency"
                        value={currency}
                        onChange={(e) => onChangeCurrency(e.target.value as CurrencyCode)}
                        className="w-full px-3 py-2 text-xs font-mono bg-[#FFFFFF] border border-[#D1E7DC] rounded-sm text-[#0E3B2B] focus:outline-none focus:border-[#0D9488]"
                      >
                        {CURRENCIES.map((c) => (
                          <option key={c.code} value={c.code}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="modal-name" className="block text-[11px] text-[#3E5C50] mb-1">
                        Full Name
                      </label>
                      <input
                        id="modal-name"
                        type="text"
                        placeholder="Alex Morgan"
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        className="w-full px-3 py-2 text-xs bg-[#FFFFFF] border border-[#D1E7DC] rounded-sm text-[#0E3B2B] focus:outline-none focus:border-[#0D9488]"
                      />
                    </div>
                    <div>
                      <label htmlFor="modal-email" className="block text-[11px] text-[#3E5C50] mb-1">
                        Receipt Email
                      </label>
                      <input
                        id="modal-email"
                        type="email"
                        placeholder="you@example.com"
                        value={customerEmail}
                        onChange={(e) => setCustomerEmail(e.target.value)}
                        className="w-full px-3 py-2 text-xs bg-[#FFFFFF] border border-[#D1E7DC] rounded-sm text-[#0E3B2B] focus:outline-none focus:border-[#0D9488]"
                      />
                    </div>
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <CreditCard className="w-4 h-4 text-[#0D9488]" />
                    <span className="text-xs font-semibold text-[#0E3B2B]">
                      Card &amp; Stripe Payment Details
                    </span>
                  </div>

                  {!stripeConfig.loaded ? (
                    <div className="py-6 flex items-center justify-center gap-2 text-xs text-[#3E5C50] bg-[#FFFFFF] border border-[#D1E7DC] rounded-sm">
                      <Loader2 className="w-4 h-4 animate-spin text-[#0D9488]" />
                      <span>Checking Stripe configuration...</span>
                    </div>
                  ) : !stripeConfig.configured || !stripePromise ? (
                    <div className="p-4 rounded-sm bg-[#EBF8F2] border border-[#D1E7DC] space-y-1.5 text-xs text-[#3E5C50]">
                      <p className="font-semibold text-[#0E3B2B] flex items-center gap-1.5">
                        <Lock className="w-3.5 h-3.5 text-[#0D9488]" />
                        Stripe API keys required to process live payments
                      </p>
                      <p className="leading-relaxed">
                        Add <span className="font-mono font-semibold text-[#0E3B2B]">STRIPE_SECRET_KEY</span> and{' '}
                        <span className="font-mono font-semibold text-[#0E3B2B]">STRIPE_PUBLISHABLE_KEY</span> in{' '}
                        <span className="font-semibold text-[#0E3B2B]">Settings → Secrets</span> to activate both Stripe Express Checkout and the Stripe Card Payment Element.
                      </p>
                    </div>
                  ) : isInitializingIntent ? (
                    <div className="py-8 flex items-center justify-center gap-2 text-xs text-[#3E5C50] bg-[#FFFFFF] border border-[#D1E7DC] rounded-sm">
                      <Loader2 className="w-4 h-4 animate-spin text-[#0D9488]" />
                      <span>Preparing encrypted Stripe payment form...</span>
                    </div>
                  ) : intentError ? (
                    <p className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-sm px-3.5 py-2.5">
                      {intentError}
                    </p>
                  ) : stripeSession ? (
                    <Elements
                      key={stripeSession.clientSecret}
                      stripe={stripePromise}
                      options={{
                        clientSecret: stripeSession.clientSecret,
                        appearance: STRIPE_APPEARANCE,
                      }}
                    >
                      <StripePaymentForm
                        paymentIntentId={stripeSession.paymentIntentId}
                        amountDisplay={stripeSession.amountDisplay}
                        onOrderConfirmed={handleVerifiedOrder}
                        onCancel={handleClose}
                      />
                    </Elements>
                  ) : null}
                </div>
              </div>

              <div className="lg:col-span-5 p-6 bg-[#EBF8F2]/70 flex flex-col justify-between gap-6">
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="font-serif text-xl text-[#0E3B2B]">Order Summary</h3>
                    <span className="text-[11px] font-medium text-[#0D9488]">
                      {totals.totalPacks} {totals.totalPacks === 1 ? 'bag' : 'bags'}
                    </span>
                  </div>

                  <ul className="space-y-3 max-h-60 overflow-y-auto pr-1">
                    {items.map((item) => {
                      const lineOriginalUSD = item.unitBasePriceUSD * item.packCount * item.quantity;
                      return (
                        <li
                          key={item.id}
                          className="flex gap-3 p-3 bg-[#FFFFFF] border border-[#D1E7DC] rounded-sm"
                        >
                          <div className="w-14 h-14 rounded-sm overflow-hidden bg-[#EBF8F2] shrink-0">
                            <SafeImage
                              src={item.image}
                              alt={item.name}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-semibold text-[#0E3B2B] leading-snug">
                              {item.name}
                            </p>
                            <p className="text-[11px] text-[#3E5C50] mt-0.5 line-clamp-2">
                              {item.variantLabel}
                            </p>
                            <div className="flex items-center justify-between mt-1.5 text-[11px]">
                              <span className="text-[#617F72]">Qty {item.quantity}</span>
                              <span className="font-mono tabular-nums font-semibold text-[#0E3B2B]">
                                {formatPrice(lineOriginalUSD, currency)}
                              </span>
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>

                <div className="space-y-3 pt-4 border-t border-[#D1E7DC] text-xs">
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-[#3E5C50]">
                      <span>Retail Value</span>
                      <span className="font-mono tabular-nums">
                        {formatPrice(totals.originalSubtotalUSD, currency)}
                      </span>
                    </div>

                    {totals.bundleSavingsUSD > 0 && (
                      <div className="flex justify-between text-[#0D9488] font-medium">
                        <span>
                          BOGO Savings ({totals.totalFreeBags} Free{' '}
                          {totals.totalFreeBags === 1 ? 'Bag' : 'Bags'})
                        </span>
                        <span className="font-mono tabular-nums">
                          −{formatPrice(totals.bundleSavingsUSD, currency)}
                        </span>
                      </div>
                    )}

                    <div className="flex justify-between text-[#0D9488] font-medium">
                      <span>Extra 15% Off (Code BF15)</span>
                      <span className="font-mono tabular-nums">
                        −{formatPrice(totals.blackFridayDiscountUSD, currency)}
                      </span>
                    </div>

                    <div className="flex justify-between text-[#3E5C50]">
                      <span>Regional Tax (No Auto-Calc)</span>
                      <span className="font-mono tabular-nums">{formatPrice(0, currency)}</span>
                    </div>

                    <div className="flex justify-between text-[#3E5C50]">
                      <span>{destinationInfo.carrier}</span>
                      <span className="font-semibold text-[#0D9488]">FREE</span>
                    </div>
                  </div>

                  <div className="flex items-baseline justify-between pt-3 border-t border-[#D1E7DC]">
                    <div>
                      <span className="text-sm font-semibold text-[#0E3B2B]">
                        Total ({currency})
                      </span>
                      <p className="text-[11px] text-[#0D9488] font-medium">
                        You save {formatPrice(totals.totalSavingsUSD, currency)}
                      </p>
                    </div>
                    <span className="font-mono tabular-nums text-xl font-semibold text-[#0E3B2B]">
                      {formatPrice(totals.finalTotalUSD, currency)}
                    </span>
                  </div>

                  <div className="pt-2 space-y-1.5 text-[11px] text-[#3E5C50]">
                    <p className="flex items-center gap-1.5">
                      <Truck className="w-3.5 h-3.5 text-[#0D9488] shrink-0" />
                      <span>
                        Free Shipping from our dedicated fulfillment centers ({destinationInfo.etaDays}).
                      </span>
                    </p>
                    <p className="flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-[#0D9488] shrink-0" />
                      <span>Secured by Stripe · 30-day return guarantee.</span>
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
