import { useMemo, useState } from 'react';
import {
  Elements,
  ExpressCheckoutElement,
  useElements,
  useStripe,
} from '@stripe/react-stripe-js';
import type {
  StripeExpressCheckoutElementClickEvent,
  StripeExpressCheckoutElementConfirmEvent,
  StripeExpressCheckoutElementReadyEvent,
  StripeExpressCheckoutElementShippingAddressChangeEvent,
  StripeExpressCheckoutElementShippingRateChangeEvent,
} from '@stripe/stripe-js';
import { CreditCard, Loader2, Lock } from 'lucide-react';
import { CurrencyCode, TrackedOrder } from '../types';
import {
  mapIsoCountryToDestination,
  STRIPE_APPEARANCE,
  toStripeMinorAmount,
  useStripeConfig,
} from '../utils/stripeClient';

export interface ExpressCheckoutLineItem {
  name: string;
  variantLabel: string;
  packCount: number;
  quantity: number;
}

interface StripeExpressCheckoutProps {
  items: ExpressCheckoutLineItem[];
  amountUSD: number;
  currency: CurrencyCode;
  destinationCountry?: string;
  customerName?: string;
  customerEmail?: string;
  buttonHeight?: number;
  maxColumns?: number;
  compact?: boolean;
  onOrderConfirmed: (order: TrackedOrder) => void;
  onOpenCardCheckout?: () => void;
  onAvailabilityChange?: (hasWallets: boolean) => void;
}

const FREE_SHIPPING_RATE = {
  id: 'free-dedicated-fulfillment',
  displayName: 'Free Shipping (Dedicated Fulfillment)',
  amount: 0,
  deliveryEstimate: {
    minimum: { unit: 'business_day' as const, value: 2 },
    maximum: { unit: 'business_day' as const, value: 5 },
  },
};

interface InnerProps {
  items: ExpressCheckoutLineItem[];
  amountMinor: number;
  currency: CurrencyCode;
  destinationCountry: string;
  customerName: string;
  customerEmail: string;
  buttonHeight: number;
  maxColumns: number;
  compact: boolean;
  onOrderConfirmed: (order: TrackedOrder) => void;
  onAvailabilityChange?: (hasWallets: boolean) => void;
}

function ExpressCheckoutInner({
  items,
  amountMinor,
  currency,
  destinationCountry,
  customerName,
  customerEmail,
  buttonHeight,
  maxColumns,
  compact,
  onOrderConfirmed,
  onAvailabilityChange,
}: InnerProps) {
  const stripe = useStripe();
  const elements = useElements();
  const [readyState, setReadyState] = useState<'loading' | 'available' | 'unavailable'>('loading');
  const [isConfirming, setIsConfirming] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleReady = (event: StripeExpressCheckoutElementReadyEvent) => {
    const methods = event.availablePaymentMethods;
    const hasAny = Boolean(methods && Object.values(methods).some(Boolean));
    setReadyState(hasAny ? 'available' : 'unavailable');
    onAvailabilityChange?.(hasAny);
  };

  const handleClick = (event: StripeExpressCheckoutElementClickEvent) => {
    setErrorMessage(null);
    const label =
      items.length === 1
        ? items[0].name
        : `Skinfusion Order (${items.reduce((sum, i) => sum + i.packCount * i.quantity, 0)} bags)`;
    event.resolve({
      lineItems: [
        {
          name: label.slice(0, 80),
          amount: amountMinor,
        },
      ],
      shippingRates: [FREE_SHIPPING_RATE],
    });
  };

  const handleShippingAddressChange = (
    event: StripeExpressCheckoutElementShippingAddressChangeEvent
  ) => {
    event.resolve({
      shippingRates: [FREE_SHIPPING_RATE],
    });
  };

  const handleShippingRateChange = (
    event: StripeExpressCheckoutElementShippingRateChangeEvent
  ) => {
    event.resolve({});
  };

  const handleConfirm = async (event: StripeExpressCheckoutElementConfirmEvent) => {
    if (!stripe || !elements || items.length === 0) {
      event.paymentFailed({ reason: 'fail', message: 'Stripe is still initializing.' });
      return;
    }

    setIsConfirming(true);
    setErrorMessage(null);

    try {
      const { error: submitError } = await elements.submit();
      if (submitError) {
        const msg = submitError.message || 'Unable to validate express wallet details.';
        setErrorMessage(msg);
        event.paymentFailed({ reason: 'fail', message: msg });
        setIsConfirming(false);
        return;
      }

      const resolvedName =
        event.shippingAddress?.name?.trim() ||
        event.billingDetails?.name?.trim() ||
        customerName.trim() ||
        'Skinfusion Customer';
      const resolvedEmail =
        event.billingDetails?.email?.trim() || customerEmail.trim() || '';
      const resolvedCountry = mapIsoCountryToDestination(
        event.shippingAddress?.address?.country,
        destinationCountry
      );

      const intentRes = await fetch('/api/stripe/create-payment-intent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currency,
          customerName: resolvedName,
          customerEmail: resolvedEmail,
          destinationCountry: resolvedCountry,
          items: items.map((it) => ({
            name: it.name,
            variantLabel: it.variantLabel,
            packCount: it.packCount,
            quantity: it.quantity,
          })),
        }),
      });

      const intentData = await intentRes.json();
      if (!intentRes.ok || !intentData.clientSecret) {
        const msg = intentData.error || 'Unable to create Stripe payment session.';
        setErrorMessage(msg);
        event.paymentFailed({ reason: 'fail', message: msg });
        setIsConfirming(false);
        return;
      }

      const { error: confirmError, paymentIntent } = await stripe.confirmPayment({
        elements,
        clientSecret: intentData.clientSecret,
        confirmParams: {
          return_url: window.location.href,
        },
        redirect: 'if_required',
      });

      if (confirmError) {
        const msg = confirmError.message || 'Express payment could not be authorized.';
        setErrorMessage(msg);
        event.paymentFailed({ reason: 'fail', message: msg });
        setIsConfirming(false);
        return;
      }

      if (paymentIntent && paymentIntent.status === 'succeeded') {
        const confirmRes = await fetch('/api/stripe/confirm-order', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            paymentIntentId: paymentIntent.id || intentData.paymentIntentId,
          }),
        });
        const confirmData = await confirmRes.json();
        if (!confirmRes.ok || !confirmData.order) {
          throw new Error(confirmData.error || 'Payment succeeded, but order verification failed.');
        }
        onOrderConfirmed(confirmData.order as TrackedOrder);
      } else {
        setErrorMessage('Payment authorization is still pending. Please check your wallet prompt.');
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Express checkout could not be completed.';
      setErrorMessage(msg);
      event.paymentFailed({ reason: 'fail', message: msg });
    } finally {
      setIsConfirming(false);
    }
  };

  return (
    <div className="space-y-2">
      {readyState === 'loading' && (
        <div
          className="w-full rounded-sm bg-[#EBF8F2] border border-[#D1E7DC] flex items-center justify-center gap-2 text-[11px] text-[#3E5C50]"
          style={{ height: `${buttonHeight}px` }}
        >
          <Loader2 className="w-3.5 h-3.5 animate-spin text-[#0D9488]" />
          <span>Loading Stripe Express Checkout...</span>
        </div>
      )}

      <div className={readyState === 'unavailable' ? 'hidden' : 'block'}>
        <ExpressCheckoutElement
          onReady={handleReady}
          onClick={handleClick}
          onConfirm={handleConfirm}
          onShippingAddressChange={handleShippingAddressChange}
          onShippingRateChange={handleShippingRateChange}
          onLoadError={(e) => {
            setReadyState('unavailable');
            onAvailabilityChange?.(false);
            setErrorMessage(e.error.message || 'Unable to load Stripe Express Checkout.');
          }}
          options={{
            business: { name: 'Skinfusion' },
            buttonHeight,
            buttonType: {
              applePay: 'buy',
              googlePay: 'buy',
            },
            buttonTheme: {
              applePay: 'black',
              googlePay: 'black',
            },
            layout: {
              maxColumns,
              maxRows: 2,
              overflow: 'auto',
            },
            emailRequired: true,
            shippingAddressRequired: true,
            shippingRates: [FREE_SHIPPING_RATE],
            paymentMethods: {
              applePay: 'auto',
              googlePay: 'auto',
              link: 'auto',
            },
          }}
        />
      </div>

      {isConfirming && (
        <p className="text-[11px] text-[#0D9488] flex items-center justify-center gap-1.5">
          <Loader2 className="w-3 h-3 animate-spin" />
          <span>Verifying Stripe Express payment...</span>
        </p>
      )}

      {readyState === 'unavailable' && !errorMessage && !compact && (
        <p className="text-[11px] text-[#617F72] text-center">
          Apple Pay, Google Pay, or Link is not active on this browser—use Stripe Card Checkout.
        </p>
      )}

      {errorMessage && (
        <p className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-sm px-3 py-2">
          {errorMessage}
        </p>
      )}
    </div>
  );
}

export function StripeExpressCheckout({
  items,
  amountUSD,
  currency,
  destinationCountry = 'United States',
  customerName = '',
  customerEmail = '',
  buttonHeight = 44,
  maxColumns = 2,
  compact = false,
  onOrderConfirmed,
  onOpenCardCheckout,
  onAvailabilityChange,
}: StripeExpressCheckoutProps) {
  const { config, stripePromise } = useStripeConfig();
  const amountMinor = useMemo(
    () => toStripeMinorAmount(amountUSD, currency),
    [amountUSD, currency]
  );

  const elementsKey = useMemo(
    () => `${config.publishableKey || 'none'}-${currency}-${amountMinor}`,
    [config.publishableKey, currency, amountMinor]
  );

  if (items.length === 0) {
    return null;
  }

  if (!config.loaded) {
    return (
      <div
        className="w-full rounded-sm bg-[#EBF8F2] border border-[#D1E7DC] flex items-center justify-center gap-2 text-[11px] text-[#3E5C50]"
        style={{ height: `${buttonHeight}px` }}
      >
        <Loader2 className="w-3.5 h-3.5 animate-spin text-[#0D9488]" />
        <span>Checking Stripe Express Checkout...</span>
      </div>
    );
  }

  if (!config.configured || !stripePromise) {
    return (
      <div className="px-3.5 py-2.5 rounded-sm bg-[#EBF8F2] border border-[#D1E7DC] text-[11px] text-[#3E5C50] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-start sm:items-center gap-2">
          <Lock className="w-3.5 h-3.5 text-[#0D9488] shrink-0 mt-0.5 sm:mt-0" />
          <span>
            <strong className="font-semibold text-[#0E3B2B]">Stripe Express Checkout</strong> (Apple Pay, Google Pay, Link) activates once{' '}
            <span className="font-mono text-[#0E3B2B]">STRIPE_SECRET_KEY</span> &amp;{' '}
            <span className="font-mono text-[#0E3B2B]">STRIPE_PUBLISHABLE_KEY</span> are set in Settings → Secrets.
          </span>
        </div>
        {onOpenCardCheckout && (
          <button
            type="button"
            onClick={onOpenCardCheckout}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0D9488] hover:text-[#0E3B2B] whitespace-nowrap shrink-0 self-end sm:self-center"
          >
            <CreditCard className="w-3.5 h-3.5" />
            <span>Open Checkout</span>
          </button>
        )}
      </div>
    );
  }

  return (
    <Elements
      key={elementsKey}
      stripe={stripePromise}
      options={{
        mode: 'payment',
        amount: amountMinor,
        currency: currency.toLowerCase(),
        appearance: STRIPE_APPEARANCE,
      }}
    >
      <ExpressCheckoutInner
        items={items}
        amountMinor={amountMinor}
        currency={currency}
        destinationCountry={destinationCountry}
        customerName={customerName}
        customerEmail={customerEmail}
        buttonHeight={buttonHeight}
        maxColumns={maxColumns}
        compact={compact}
        onOrderConfirmed={onOrderConfirmed}
        onAvailabilityChange={onAvailabilityChange}
      />
    </Elements>
  );
}
