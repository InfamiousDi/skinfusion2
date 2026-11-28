import { FormEvent, useState } from 'react';
import { PaymentElement, useElements, useStripe } from '@stripe/react-stripe-js';
import { Loader2, Lock } from 'lucide-react';
import { TrackedOrder } from '../types';

interface StripePaymentFormProps {
  paymentIntentId: string;
  amountDisplay: string;
  onOrderConfirmed: (order: TrackedOrder) => void;
  onCancel: () => void;
}

export function StripePaymentForm({
  paymentIntentId,
  amountDisplay,
  onOrderConfirmed,
  onCancel,
}: StripePaymentFormProps) {
  const stripe = useStripe();
  const elements = useElements();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!stripe || !elements) return;

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const { error, paymentIntent } = await stripe.confirmPayment({
        elements,
        confirmParams: {
          return_url: window.location.href,
        },
        redirect: 'if_required',
      });

      if (error) {
        setErrorMessage(error.message || 'Your payment could not be processed. Please check your details.');
        setIsSubmitting(false);
        return;
      }

      if (paymentIntent && paymentIntent.status === 'succeeded') {
        const res = await fetch('/api/stripe/confirm-order', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ paymentIntentId: paymentIntent.id || paymentIntentId }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'Payment succeeded, but order confirmation failed.');
        }
        onOrderConfirmed(data.order as TrackedOrder);
      } else {
        setErrorMessage('Payment is still processing. Please check your card authentication prompt.');
      }
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to complete Stripe payment.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="p-3.5 bg-[#F8FCF9] border border-[#D1E7DC] rounded-sm">
        <PaymentElement options={{ layout: 'tabs' }} />
      </div>

      {errorMessage && (
        <p className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-sm px-3 py-2">
          {errorMessage}
        </p>
      )}

      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={onCancel}
          disabled={isSubmitting}
          className="px-3.5 py-3 rounded-sm text-xs font-medium text-[#3E5C50] hover:text-[#0E3B2B] border border-[#D1E7DC] bg-[#FFFFFF] transition-colors disabled:opacity-50"
        >
          Back
        </button>
        <button
          type="submit"
          disabled={!stripe || !elements || isSubmitting}
          className="flex-1 inline-flex items-center justify-center gap-2 py-3 px-4 rounded-sm text-xs font-semibold uppercase tracking-[0.08em] text-[#FFFFFF] bg-[#0D9488] hover:bg-[#0F766E] transition-colors disabled:opacity-60"
        >
          {isSubmitting ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Lock className="w-3.5 h-3.5" />
          )}
          <span>{isSubmitting ? 'Processing via Stripe...' : `Pay ${amountDisplay} with Stripe`}</span>
        </button>
      </div>
    </form>
  );
}
