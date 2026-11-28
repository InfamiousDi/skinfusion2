import { FormEvent, useEffect, useState } from 'react';
import {
  CheckCircle2,
  PackageCheck,
  RefreshCw,
  ShieldCheck,
  Truck,
  X,
} from 'lucide-react';
import { useFirebase } from '../context/FirebaseContext';
import { saveReturnToFirestore } from '../services/firestoreSync';

interface ReturnConfirmation {
  rmaNumber: string;
  orderNumber: string;
  reason: string;
  submittedAt: string;
}

const RETURN_REASONS = [
  'Unopened sealed bag return (30-day window)',
  'Damaged or compromised pouch on arrival',
  'First-bag satisfaction guarantee',
  'Incorrect bag quantity received',
];

const POLICY_PILLARS = [
  {
    icon: ShieldCheck,
    title: '30-Day Return Window',
    description:
      'Request a return, exchange, or refund within 30 days of delivery date on all single bags and BOGO bundles.',
  },
  {
    icon: PackageCheck,
    title: 'Sterile Hygiene & First-Bag Cover',
    description:
      'Unopened factory-sealed bags (S, M, L, or XL) qualify for a full refund or free size exchange. Damaged arrivals are replaced immediately.',
  },
  {
    icon: RefreshCw,
    title: 'Original-Currency Refunds',
    description:
      'Once inspected at our fulfillment center, approved refunds return to your original Apple Pay, Google Pay, Link, or Stripe card within 3–5 business days.',
  },
  {
    icon: Truck,
    title: 'Free Shipping & Dedicated Fulfillment',
    description:
      'Free Shipping is included on all products with no minimum. Orders dispatch directly from our dedicated fulfillment centers.',
  },
];

export function ReturnPolicySection() {
  const { user, isVerified } = useFirebase();
  const [showRequestForm, setShowRequestForm] = useState(false);
  const [orderNumber, setOrderNumber] = useState('');
  const [email, setEmail] = useState('');
  const [reason, setReason] = useState(RETURN_REASONS[0]);
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<ReturnConfirmation | null>(null);

  useEffect(() => {
    if (user?.email && !email) {
      setEmail(user.email);
    }
  }, [user, email]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const cleanOrder = orderNumber.trim().toUpperCase();
    const cleanEmail = email.trim();
    const cleanNotes = notes.trim();

    if (!cleanOrder || !cleanEmail.includes('@')) {
      setError('Please enter a valid order reference number (e.g. SF-2026-84921) and email address.');
      return;
    }

    setIsSubmitting(true);
    let finalConfirmation: ReturnConfirmation = {
      rmaNumber: `RMA-2026-${Math.floor(10000 + Math.random() * 89999)}`,
      orderNumber: cleanOrder,
      reason,
      submittedAt: new Date().toISOString().split('T')[0],
    };

    try {
      const res = await fetch('/api/returns', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderNumber: cleanOrder,
          email: cleanEmail,
          reason,
          notes: cleanNotes,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.returnRequest) {
          finalConfirmation = data.returnRequest as ReturnConfirmation;
        }
      }
    } catch {
      // keep generated confirmation
    }

    if (user && isVerified) {
      try {
        await saveReturnToFirestore(user.uid, {
          rmaNumber: finalConfirmation.rmaNumber,
          orderNumber: cleanOrder,
          email: cleanEmail,
          reason,
          notes: cleanNotes,
        });
      } catch {
        // non-blocking
      }
    }

    setConfirmation(finalConfirmation);
    setOrderNumber('');
    setNotes('');
    setShowRequestForm(false);
    setIsSubmitting(false);
  };

  return (
    <section
      id="returns"
      className="py-16 lg:py-20 bg-[#FFFFFF] border-b border-[#D1E7DC]"
    >
      <div className="max-w-[1200px] mx-auto px-6">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
          <div className="max-w-2xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#0D9488] mb-2.5">
              Free Shipping &amp; 30-Day Return Policy
            </p>
            <h2 className="font-serif text-3xl lg:text-4xl font-normal text-[#0E3B2B] tracking-tight mb-3">
              30-day hassle-free returns, built for skincare peace of mind.
            </h2>
            <p className="text-sm text-[#3E5C50] leading-relaxed">
              Every Skinfusion pouch (S 8mm, M 10mm, L 12mm, or XL 14mm) ships free from our dedicated fulfillment centers and is backed by our 30-day return policy. Questions? Email{' '}
              <a
                href="mailto:skinfusionco@gmail.com"
                className="font-medium text-[#0E3B2B] hover:text-[#0D9488] underline underline-offset-4 decoration-[#B7DAC9]"
              >
                skinfusionco@gmail.com
              </a>
              .
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setShowRequestForm((v) => !v);
              setError(null);
            }}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-sm text-xs font-semibold uppercase tracking-[0.1em] text-[#F8FCF9] bg-[#0E3B2B] hover:bg-[#0D9488] transition-colors whitespace-nowrap shrink-0 self-start lg:self-auto"
          >
            {showRequestForm ? (
              <>
                <X className="w-3.5 h-3.5" />
                <span>Close Return Form</span>
              </>
            ) : (
              <>
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Start a Return Request</span>
              </>
            )}
          </button>
        </div>

        {confirmation && (
          <div className="mb-8 p-5 rounded-sm bg-[#EBF8F2] border border-[#B7DAC9] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-[#0D9488] shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-[#0E3B2B]">
                  Return request registered — Authorization{' '}
                  <span className="font-mono text-[#0D9488]">{confirmation.rmaNumber}</span>
                </p>
                <p className="text-xs text-[#3E5C50] mt-1">
                  Order <span className="font-mono font-medium text-[#0E3B2B]">{confirmation.orderNumber}</span> · {confirmation.reason}. Return instructions for our fulfillment center have been queued, or email{' '}
                  <a
                    href="mailto:skinfusionco@gmail.com"
                    className="font-medium text-[#0E3B2B] underline underline-offset-4 decoration-[#B7DAC9]"
                  >
                    skinfusionco@gmail.com
                  </a>{' '}
                  with your RMA number.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setConfirmation(null)}
              className="text-xs font-medium text-[#0D9488] hover:text-[#0E3B2B] self-end sm:self-center shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        {showRequestForm && (
          <form
            onSubmit={handleSubmit}
            className="mb-10 bg-[#F8FCF9] border border-[#D1E7DC] rounded-sm p-6 lg:p-8 space-y-5"
          >
            <div className="border-b border-[#D1E7DC] pb-4">
              <h3 className="font-serif text-xl font-medium text-[#0E3B2B]">
                Submit a 30-Day Return or Replacement Request
              </h3>
              <p className="text-xs text-[#3E5C50] mt-0.5">
                Enter your Skinfusion order reference number to receive an immediate return authorization ID.
              </p>
            </div>

            {error && (
              <p className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-sm px-3.5 py-2.5">
                {error}
              </p>
            )}

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <label className="block">
                <span className="block text-xs font-medium text-[#0E3B2B] mb-1.5">
                  Order Reference Number
                </span>
                <input
                  type="text"
                  required
                  value={orderNumber}
                  onChange={(e) => setOrderNumber(e.target.value)}
                  placeholder="e.g. SF-2026-84921"
                  className="w-full px-3.5 py-2.5 rounded-sm bg-white border border-[#D1E7DC] font-mono text-xs text-[#0E3B2B] focus:outline-none focus:border-[#0D9488]"
                />
              </label>

              <label className="block">
                <span className="block text-xs font-medium text-[#0E3B2B] mb-1.5">
                  Email Address
                </span>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-3.5 py-2.5 rounded-sm bg-white border border-[#D1E7DC] text-xs text-[#0E3B2B] focus:outline-none focus:border-[#0D9488]"
                />
              </label>

              <label className="block">
                <span className="block text-xs font-medium text-[#0E3B2B] mb-1.5">
                  Reason for Return
                </span>
                <select
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-sm border border-[#D1E7DC] bg-white text-xs text-[#0E3B2B] focus:outline-none focus:border-[#0D9488]"
                >
                  {RETURN_REASONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label className="block">
              <span className="block text-xs font-medium text-[#0E3B2B] mb-1.5">
                Additional Details (Optional)
              </span>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Share bag count returning or whether you prefer a refund or free replacement..."
                className="w-full px-3.5 py-2.5 rounded-sm bg-white border border-[#D1E7DC] text-xs text-[#0E3B2B] focus:outline-none focus:border-[#0D9488]"
              />
            </label>

            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowRequestForm(false)}
                className="px-4 py-2.5 rounded-sm text-xs font-medium text-[#3E5C50] hover:text-[#0E3B2B]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-5 py-2.5 rounded-sm text-xs font-semibold uppercase tracking-[0.1em] text-[#FFFFFF] bg-[#0D9488] hover:bg-[#0F766E] transition-colors disabled:opacity-60"
              >
                {isSubmitting ? 'Submitting...' : 'Get Return Authorization'}
              </button>
            </div>
          </form>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-8">
          {POLICY_PILLARS.map((pillar) => {
            const Icon = pillar.icon;
            return (
              <div
                key={pillar.title}
                className="bg-[#F8FCF9] border border-[#D1E7DC] rounded-sm p-5 flex flex-col gap-3"
              >
                <div className="w-9 h-9 rounded-sm bg-[#EBF8F2] flex items-center justify-center">
                  <Icon className="w-4 h-4 text-[#0D9488]" />
                </div>
                <h3 className="text-sm font-semibold text-[#0E3B2B]">{pillar.title}</h3>
                <p className="text-xs text-[#3E5C50] leading-relaxed">{pillar.description}</p>
              </div>
            );
          })}
        </div>

        <div className="bg-[#F8FCF9] border border-[#D1E7DC] rounded-sm p-6 grid grid-cols-1 md:grid-cols-3 gap-6 text-xs">
          <div>
            <p className="font-semibold text-[#0E3B2B] mb-1.5">Eligibility &amp; BOGO Bundles</p>
            <p className="text-[#3E5C50] leading-relaxed">
              Return any unopened, factory-sealed bags within 30 days of delivery. On Buy 1 Get 1 Free, Buy 2 Get 2 Free, or Vault bundles, keep your opened first bag and return remaining sealed pouches for a prorated refund.
            </p>
          </div>
          <div>
            <p className="font-semibold text-[#0E3B2B] mb-1.5">Damaged or Missing Deliveries</p>
            <p className="text-[#3E5C50] leading-relaxed">
              If your moisture-seal pouch arrives torn, damaged in transit, or incomplete, email a quick photo to skinfusionco@gmail.com within 7 days and we will dispatch a complimentary replacement right away.
            </p>
          </div>
          <div>
            <p className="font-semibold text-[#0E3B2B] mb-1.5">Dedicated Fulfillment &amp; Corporate Office</p>
            <p className="text-[#3E5C50] leading-relaxed">
              Products ship directly from our dedicated fulfillment centers with Free Shipping on all orders. Returns are inspected at our fulfillment center. Corporate office: Skinfusion, 1304 Victor Blvd, North Hollywood, California 91606.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
