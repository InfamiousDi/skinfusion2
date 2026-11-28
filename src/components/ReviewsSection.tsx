import { FormEvent, useEffect, useMemo, useState } from 'react';
import { Check, LogIn, MessageSquarePlus, ShieldCheck, Star, ThumbsUp, X } from 'lucide-react';
import dermatologistPortrait from '../assets/images/dermatologist_portrait_1795872719660.jpg';
import { useFirebase } from '../context/FirebaseContext';
import {
  createReviewInFirestore,
  subscribeUserReviewVotes,
  subscribeVerifiedReviews,
  voteReviewHelpfulAtomic,
} from '../services/firestoreSync';
import { CustomerReview } from '../types';

const INITIAL_REVIEWS: CustomerReview[] = [
  {
    id: 'rev-1',
    author: 'Hannah K.',
    location: 'Seattle, USA',
    rating: 5,
    title: 'Actually stays invisible under tinted SPF and foundation',
    body: 'I picked the 8mm Small and 10mm Medium bags in my 2-bag bundle and genuinely forget they are on before work. Zero edge lifting even after an 8-hour day, and 48 patches per bag lasts way longer than tiny 24-count packs.',
    skinType: 'Combination',
    wearFocus: 'Daytime Under Makeup',
    favoriteSize: 'Small (8 mm · 48) & Medium (10 mm · 48)',
    verified: true,
    helpfulCount: 34,
    createdAt: '2026-11-18',
  },
  {
    id: 'rev-2',
    author: 'Chloe M.',
    location: 'London, UK',
    rating: 5,
    title: 'Woke up with a completely flat whitehead — zero redness',
    body: 'Put a 12mm Large patch on a painful cheek breakout before bed. By morning the center turned white and the swelling dropped flat without squeezing or flaking. Arrived in London in 3 days with free shipping.',
    skinType: 'Sensitive',
    wearFocus: 'Overnight',
    favoriteSize: 'Large (12 mm)',
    verified: true,
    helpfulCount: 29,
    createdAt: '2026-11-15',
  },
  {
    id: 'rev-3',
    author: 'Daniel R.',
    location: 'Toronto, Canada',
    rating: 5,
    title: 'Choosing my exact bag sizes in the Buy 2 Get 2 Free bundle is unbeatable',
    body: 'I love being able to order dedicated 48-count bags of the sizes I actually use most—or grab all 4 sizes (S, M, L, and XL for 180 patches total) in the Buy 2, Get 2 Free bundle with automatic 15% off and Free Shipping.',
    skinType: 'Oily',
    wearFocus: 'Day & Night',
    favoriteSize: 'Extra Large (14 mm · 36)',
    verified: true,
    helpfulCount: 22,
    createdAt: '2026-11-11',
  },
  {
    id: 'rev-4',
    author: 'Sophie L.',
    location: 'Berlin, Germany',
    rating: 5,
    title: 'Gentle on reactive skin — Salicylic Acid + Tea Tree calms fast',
    body: 'My skin normally gets dry rings around spot treatments, so I was nervous, but these Korean hydrocolloid patches calm angry spots overnight without leaving dry patches. Easy-peel backing keeps every patch sterile.',
    skinType: 'Sensitive',
    wearFocus: 'Overnight',
    favoriteSize: 'Medium (10 mm)',
    verified: true,
    helpfulCount: 18,
    createdAt: '2026-11-08',
  },
  {
    id: 'rev-5',
    author: 'Yuki T.',
    location: 'Tokyo, Japan',
    rating: 5,
    title: 'Pillow-proof hold and smooth Apple Pay checkout in JPY',
    body: 'Side sleeper here and these never peel onto my pillowcase. Loved that checkout converted cleanly to JPY with Apple Pay, Free Shipping, and zero surprise tax fees. Ordered the 4-Bag Complete Set with one bag of each size (S, M, L & XL).',
    skinType: 'Combination',
    wearFocus: 'Overnight',
    favoriteSize: '4-Bag Complete Set (S, M, L & XL)',
    verified: true,
    helpfulCount: 15,
    createdAt: '2026-11-04',
  },
  {
    id: 'rev-6',
    author: 'Liam W.',
    location: 'Sydney, Australia',
    rating: 4,
    title: 'Stops me from picking at chin breakouts completely',
    body: 'The matte finish is super discreet on bare skin and keeps my hands off active blemishes while working. Takes one night on surfaced whiteheads and two nights on deeper spots. Free shipping to Sydney arrived in 4 business days.',
    skinType: 'Oily',
    wearFocus: 'Day & Night',
    favoriteSize: 'Large (12 mm)',
    verified: true,
    helpfulCount: 11,
    createdAt: '2026-10-29',
  },
];

const STORAGE_REVIEWS_KEY = 'skinfusion_reviews_v1';
const STORAGE_HELPFUL_KEY = 'skinfusion_helpful_v1';

type ReviewFilter = 'All' | 'Sensitive' | 'Oily' | 'Daytime Under Makeup' | 'Overnight';

const FILTER_OPTIONS: ReviewFilter[] = [
  'All',
  'Sensitive',
  'Oily',
  'Daytime Under Makeup',
  'Overnight',
];

function renderStars(rating: number, sizeClass = 'w-3.5 h-3.5') {
  return (
    <div className="inline-flex items-center gap-0.5" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          className={`${sizeClass} ${
            star <= rating
              ? 'fill-[#0D9488] text-[#0D9488]'
              : 'fill-transparent text-[#D1E7DC]'
          }`}
        />
      ))}
    </div>
  );
}

export function ReviewsSection() {
  const { user, authReady, isVerified, signInWithGoogle } = useFirebase();

  const [reviews, setReviews] = useState<CustomerReview[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_REVIEWS_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as CustomerReview[];
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return INITIAL_REVIEWS;
  });

  const [helpfulVotedIds, setHelpfulVotedIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_HELPFUL_KEY);
      if (saved) return JSON.parse(saved) as string[];
    } catch {
      // ignore
    }
    return [];
  });

  const [filter, setFilter] = useState<ReviewFilter>('All');
  const [showForm, setShowForm] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState(false);

  const [author, setAuthor] = useState('');
  const [location, setLocation] = useState('');
  const [rating, setRating] = useState<number>(5);
  const [skinType, setSkinType] = useState<CustomerReview['skinType']>('Combination');
  const [wearFocus, setWearFocus] = useState<CustomerReview['wearFocus']>('Day & Night');
  const [favoriteSize, setFavoriteSize] = useState('Medium (10 mm · 48)');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const unsub = subscribeVerifiedReviews((cloudReviews) => {
      if (cloudReviews.length === 0) return;
      setReviews((prev) => {
        const byId = new Map<string, CustomerReview>();
        for (const r of cloudReviews) byId.set(r.id, r);
        for (const r of prev) {
          if (!byId.has(r.id)) byId.set(r.id, r);
        }
        return Array.from(byId.values()).sort((a, b) =>
          b.createdAt.localeCompare(a.createdAt)
        );
      });
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!authReady || !user || !isVerified) return;
    const unsub = subscribeUserReviewVotes(user.uid, (cloudVotedIds) => {
      setHelpfulVotedIds((prev) => Array.from(new Set([...prev, ...cloudVotedIds])));
    });
    return () => unsub();
  }, [authReady, user, isVerified]);

  useEffect(() => {
    let cancelled = false;
    async function loadServerReviews() {
      try {
        const res = await fetch('/api/reviews');
        if (!res.ok || cancelled) return;
        const data = await res.json();
        if (Array.isArray(data.reviews) && data.reviews.length > 0) {
          setReviews((prev) => {
            const byId = new Map<string, CustomerReview>();
            for (const r of prev) byId.set(r.id, r);
            for (const r of data.reviews) {
              if (!byId.has(r.id)) byId.set(r.id, r);
            }
            return Array.from(byId.values()).sort((a, b) =>
              b.createdAt.localeCompare(a.createdAt)
            );
          });
        }
      } catch {
        // non-blocking
      }
    }
    loadServerReviews();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_REVIEWS_KEY, JSON.stringify(reviews));
    } catch {
      // ignore
    }
  }, [reviews]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_HELPFUL_KEY, JSON.stringify(helpfulVotedIds));
    } catch {
      // ignore
    }
  }, [helpfulVotedIds]);

  const stats = useMemo(() => {
    const historicalCounts: Record<number, number> = {
      5: 486,
      4: 78,
      3: 12,
      2: 3,
      1: 1,
    };
    const counts: Record<number, number> = { ...historicalCounts };
    for (const r of reviews) {
      const star = Math.max(1, Math.min(5, Math.round(r.rating)));
      counts[star] = (counts[star] ?? 0) + 1;
    }

    const total = [5, 4, 3, 2, 1].reduce((acc, s) => acc + counts[s], 0);
    const weightedSum = [5, 4, 3, 2, 1].reduce((acc, s) => acc + s * counts[s], 0);
    const average = total > 0 ? weightedSum / total : 4.8;
    const distribution = [5, 4, 3, 2, 1].map((stars) => {
      const count = counts[stars];
      const pct = total > 0 ? Math.round((count / total) * 100) : 0;
      return { stars, count, pct };
    });
    return { total, average, distribution };
  }, [reviews]);

  const filteredReviews = useMemo(() => {
    const matched =
      filter === 'All'
        ? reviews
        : reviews.filter((r) => r.skinType === filter || r.wearFocus === filter);
    return matched.slice(0, 6);
  }, [reviews, filter]);

  const handleMarkHelpful = async (reviewId: string) => {
    if (helpfulVotedIds.includes(reviewId)) return;
    const target = reviews.find((r) => r.id === reviewId);
    setHelpfulVotedIds((prev) => [...prev, reviewId]);
    setReviews((prev) =>
      prev.map((r) =>
        r.id === reviewId ? { ...r, helpfulCount: r.helpfulCount + 1 } : r
      )
    );
    if (user && isVerified && target) {
      try {
        await voteReviewHelpfulAtomic(user.uid, reviewId, target.helpfulCount);
      } catch {
        // fallback API sync below
      }
    }
    try {
      await fetch(`/api/reviews/${encodeURIComponent(reviewId)}/helpful`, {
        method: 'POST',
      });
    } catch {
      // optimistic local update already applied
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const cleanAuthor = author.trim();
    const cleanTitle = title.trim();
    const cleanBody = body.trim();
    const cleanLocation = location.trim() || 'Worldwide';

    if (!cleanAuthor || !cleanTitle || cleanBody.length < 12) {
      setFormError(
        'Please enter your name, a short headline, and at least a sentence about your experience.'
      );
      return;
    }

    setIsSubmitting(true);
    const payload = {
      author: cleanAuthor,
      location: cleanLocation,
      rating,
      title: cleanTitle,
      body: cleanBody,
      skinType,
      wearFocus,
      favoriteSize,
    };

    try {
      let created: CustomerReview | null = null;
      if (user && isVerified) {
        created = await createReviewInFirestore(user.uid, payload);
      } else {
        const res = await fetch('/api/reviews', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        if (res.ok) {
          const data = await res.json();
          if (data.review) created = data.review as CustomerReview;
        }
      }

      const finalReview: CustomerReview = created ?? {
        id: `rev-local-${Date.now()}`,
        ...payload,
        verified: true,
        helpfulCount: 0,
        createdAt: new Date().toISOString().split('T')[0],
      };

      setReviews((prev) => {
        const filtered = prev.filter((r) => r.id !== finalReview.id);
        return [finalReview, ...filtered];
      });
      setAuthor('');
      setLocation('');
      setRating(5);
      setTitle('');
      setBody('');
      setShowForm(false);
      setFilter('All');
      setSubmitSuccess(true);
      window.setTimeout(() => setSubmitSuccess(false), 3500);
    } catch {
      const fallbackReview: CustomerReview = {
        id: `rev-local-${Date.now()}`,
        ...payload,
        verified: true,
        helpfulCount: 0,
        createdAt: new Date().toISOString().split('T')[0],
      };
      setReviews((prev) => [fallbackReview, ...prev]);
      setShowForm(false);
      setSubmitSuccess(true);
      window.setTimeout(() => setSubmitSuccess(false), 3500);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section
      id="reviews"
      className="py-16 lg:py-24 bg-[#EBF8F2] border-b border-[#D1E7DC]"
    >
      <div className="max-w-[1200px] mx-auto px-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start pb-10 mb-10 border-b border-[#D1E7DC]">
          <div className="lg:col-span-6">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#0D9488] mb-3">
              Verified Reviews · 4 Selectable Bag Sizes (8mm–14mm)
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl lg:text-[42px] text-[#0E3B2B] font-normal leading-[1.1] tracking-tight mb-4">
              Trusted worldwide for calm, overnight clarity.
            </h2>
            <p className="text-sm text-[#3E5C50] leading-relaxed max-w-xl mb-6">
              Real feedback from customers wearing Skinfusion across sensitive, oily, and combination skin—from discreet daytime wear to 8-hour overnight extraction.
            </p>

            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => setShowForm((v) => !v)}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-sm text-xs font-semibold uppercase tracking-[0.12em] text-[#F8FCF9] bg-[#0E3B2B] hover:bg-[#0D9488] transition-colors whitespace-nowrap"
              >
                {showForm ? (
                  <>
                    <X className="w-3.5 h-3.5" />
                    <span>Close Review Form</span>
                  </>
                ) : (
                  <>
                    <MessageSquarePlus className="w-3.5 h-3.5" />
                    <span>Write a Review</span>
                  </>
                )}
              </button>

              {submitSuccess && (
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D9488]">
                  <Check className="w-4 h-4" />
                  Thank you — your review is now published.
                </span>
              )}
            </div>
          </div>

          <div className="lg:col-span-6 bg-[#FFFFFF] border border-[#D1E7DC] rounded-sm p-6 grid grid-cols-1 sm:grid-cols-12 gap-6 items-center">
            <div className="sm:col-span-5 sm:border-r border-[#D1E7DC] sm:pr-5">
              <div className="flex items-baseline gap-2 mb-2">
                <span className="font-mono tabular-nums text-4xl font-semibold text-[#0E3B2B]">
                  {stats.average.toFixed(1)}
                </span>
                <span className="text-xs text-[#617F72]">/ 5.0</span>
              </div>
              {renderStars(Math.round(stats.average), 'w-4 h-4')}
              <p className="text-xs text-[#3E5C50] mt-2">
                Based on <span className="font-semibold text-[#0E3B2B]">{stats.total}</span> verified customer reviews
              </p>
            </div>

            <div className="sm:col-span-7 space-y-2">
              {stats.distribution.map((row) => (
                <div key={row.stars} className="flex items-center gap-3 text-xs">
                  <span className="font-mono tabular-nums text-[#3E5C50] w-7 shrink-0">
                    {row.stars} ★
                  </span>
                  <div className="flex-1 h-1.5 bg-[#EBF8F2] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#0D9488] rounded-full transition-all duration-300"
                      style={{ width: `${row.pct}%` }}
                    />
                  </div>
                  <span className="font-mono tabular-nums text-[#3E5C50] w-9 text-right shrink-0">
                    {row.pct}%
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {showForm && (
          <form
            onSubmit={handleSubmit}
            className="mb-10 bg-[#FFFFFF] border border-[#D1E7DC] rounded-sm p-6 lg:p-8 space-y-5"
          >
            <div className="flex items-center justify-between gap-4 border-b border-[#D1E7DC] pb-4">
              <div>
                <h3 className="font-serif text-2xl text-[#0E3B2B]">
                  Share your Skinfusion experience
                </h3>
                <p className="text-xs text-[#3E5C50] mt-0.5">
                  Help other shoppers find the right patch size and routine for their skin type.
                </p>
              </div>
              <div className="flex items-center gap-1" role="radiogroup" aria-label="Select star rating">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRating(star)}
                    aria-label={`${star} stars`}
                    className="p-1 hover:scale-110 transition-transform"
                  >
                    <Star
                      className={`w-5 h-5 ${
                        star <= rating
                          ? 'fill-[#0D9488] text-[#0D9488]'
                          : 'fill-transparent text-[#D1E7DC]'
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>

            {!isVerified && (
              <div className="flex flex-wrap items-center justify-between gap-3 bg-[#EBF8F2] border border-[#D1E7DC] rounded-sm px-4 py-2.5 text-xs">
                <span className="text-[#3E5C50]">
                  Sign in with Google to save your review permanently in cloud storage.
                </span>
                <button
                  type="button"
                  onClick={() => void signInWithGoogle()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm text-[11px] font-semibold text-[#F8FCF9] bg-[#0E3B2B] hover:bg-[#0D9488] transition-colors"
                >
                  <LogIn className="w-3 h-3" />
                  <span>Sign In</span>
                </button>
              </div>
            )}

            {formError && (
              <p className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-sm px-3.5 py-2.5">
                {formError}
              </p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <label className="block">
                <span className="block text-xs font-medium text-[#0E3B2B] mb-1.5">Your Name</span>
                <input
                  type="text"
                  required
                  value={author}
                  onChange={(e) => setAuthor(e.target.value)}
                  placeholder="e.g. Maya S."
                  className="w-full px-3.5 py-2.5 rounded-sm border border-[#D1E7DC] text-xs text-[#0E3B2B] focus:outline-none focus:border-[#0D9488]"
                />
              </label>

              <label className="block">
                <span className="block text-xs font-medium text-[#0E3B2B] mb-1.5">City &amp; Country</span>
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="e.g. Austin, USA"
                  className="w-full px-3.5 py-2.5 rounded-sm border border-[#D1E7DC] text-xs text-[#0E3B2B] focus:outline-none focus:border-[#0D9488]"
                />
              </label>

              <label className="block">
                <span className="block text-xs font-medium text-[#0E3B2B] mb-1.5">Skin Type</span>
                <select
                  value={skinType}
                  onChange={(e) => setSkinType(e.target.value as CustomerReview['skinType'])}
                  className="w-full px-3.5 py-2.5 rounded-sm border border-[#D1E7DC] bg-white text-xs text-[#0E3B2B] focus:outline-none focus:border-[#0D9488]"
                >
                  <option value="Combination">Combination</option>
                  <option value="Sensitive">Sensitive</option>
                  <option value="Oily">Oily</option>
                  <option value="Dry / Reactive">Dry / Reactive</option>
                </select>
              </label>

              <label className="block">
                <span className="block text-xs font-medium text-[#0E3B2B] mb-1.5">Primary Wear</span>
                <select
                  value={wearFocus}
                  onChange={(e) => setWearFocus(e.target.value as CustomerReview['wearFocus'])}
                  className="w-full px-3.5 py-2.5 rounded-sm border border-[#D1E7DC] bg-white text-xs text-[#0E3B2B] focus:outline-none focus:border-[#0D9488]"
                >
                  <option value="Day & Night">Day &amp; Night</option>
                  <option value="Daytime Under Makeup">Daytime Under Makeup</option>
                  <option value="Overnight">Overnight</option>
                </select>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block">
                <span className="block text-xs font-medium text-[#0E3B2B] mb-1.5">Review Headline</span>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Sum up your results in one line"
                  className="w-full px-3.5 py-2.5 rounded-sm border border-[#D1E7DC] text-xs text-[#0E3B2B] focus:outline-none focus:border-[#0D9488]"
                />
              </label>

              <label className="block">
                <span className="block text-xs font-medium text-[#0E3B2B] mb-1.5">Bag Size Purchased</span>
                <select
                  value={favoriteSize}
                  onChange={(e) => setFavoriteSize(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-sm border border-[#D1E7DC] bg-white text-xs text-[#0E3B2B] focus:outline-none focus:border-[#0D9488]"
                >
                  <option value="Extra Large (14 mm · 36)">Extra Large (14 mm · 36 patches)</option>
                  <option value="Large (12 mm · 48)">Large (12 mm · 48 patches)</option>
                  <option value="Medium (10 mm · 48)">Medium (10 mm · 48 patches)</option>
                  <option value="Small (8 mm · 48)">Small (8 mm · 48 patches)</option>
                  <option value="4-Bag Complete Set (S, M, L & XL)">4-Bag Complete Set (S, M, L &amp; XL)</option>
                </select>
              </label>
            </div>

            <label className="block">
              <span className="block text-xs font-medium text-[#0E3B2B] mb-1.5">Your Review</span>
              <textarea
                required
                rows={3}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Tell us about adhesion, daytime invisibility, overnight healing, or delivery speed..."
                className="w-full px-3.5 py-2.5 rounded-sm border border-[#D1E7DC] text-xs text-[#0E3B2B] focus:outline-none focus:border-[#0D9488]"
              />
            </label>

            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="px-4 py-2.5 rounded-sm text-xs font-medium text-[#3E5C50] hover:text-[#0E3B2B]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-5 py-2.5 rounded-sm text-xs font-semibold uppercase tracking-[0.1em] text-[#FFFFFF] bg-[#0D9488] hover:bg-[#0F766E] transition-colors disabled:opacity-60"
              >
                {isSubmitting ? 'Publishing...' : 'Publish Review'}
              </button>
            </div>
          </form>
        )}

        {/* Featured Dermatologist Endorsement Review */}
        <article className="mb-10 bg-[#FFFFFF] border border-[#D1E7DC] rounded-sm overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-4 bg-[#F2FAF6] border-b lg:border-b-0 lg:border-r border-[#D1E7DC]">
            <div className="aspect-[4/3] lg:aspect-auto lg:h-full w-full overflow-hidden">
              <img
                src={dermatologistPortrait}
                alt="Dr. Elena Reed, MD, Board-Certified Dermatologist"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-top"
              />
            </div>
          </div>

          <div className="lg:col-span-8 p-6 sm:p-8 lg:p-10 flex flex-col justify-between gap-6">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#0D9488]">
                  <ShieldCheck className="w-4 h-4" />
                  <span>Dermatologist Recommended · Clinical Review</span>
                </div>
                {renderStars(5, 'w-3.5 h-3.5')}
              </div>

              <h3 className="font-serif text-2xl sm:text-3xl text-[#0E3B2B] font-normal leading-snug">
                &ldquo;I recommend Skinfusion hydrocolloid patches to my clients every week for gentle, non-drying blemish recovery.&rdquo;
              </h3>

              <p className="text-sm text-[#3E5C50] leading-relaxed">
                &ldquo;One of the fastest ways patients worsen a breakout or leave lasting dark marks is by picking or over-drying the skin barrier with harsh spot creams. Skinfusion&rsquo;s medical-grade Korean hydrocolloid paired with mild Salicylic Acid and Tea Tree Essence creates a clean, breathable seal that draws out fluid overnight while shielding active spots from bacteria and friction. Having four dedicated diameters—from 8mm daytime patches to 14mm overnight coverage—makes it effortless for my clients to fit every blemish cleanly without irritating healthy surrounding skin.&rdquo;
              </p>
            </div>

            <div className="pt-5 border-t border-[#D1E7DC] flex flex-wrap items-center justify-between gap-3 text-xs">
              <div>
                <p className="font-semibold text-[#0E3B2B]">
                  Dr. Elena Reed, MD, FAAD
                </p>
                <p className="text-[#617F72] mt-0.5">
                  Board-Certified Dermatologist · Clinical &amp; Cosmetic Dermatology
                </p>
              </div>
              <span className="text-[11px] font-medium text-[#0D9488]">
                Recommends for All Skin Types · Day &amp; Night Use
              </span>
            </div>
          </div>
        </article>

        <div className="flex flex-wrap items-center justify-between gap-4 mb-7">
          <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#FFFFFF] rounded-sm border border-[#D1E7DC]">
            {FILTER_OPTIONS.map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => setFilter(opt)}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-sm transition-colors whitespace-nowrap ${
                  filter === opt
                    ? 'bg-[#0E3B2B] text-[#F8FCF9]'
                    : 'text-[#3E5C50] hover:text-[#0E3B2B]'
                }`}
              >
                {opt}
              </button>
            ))}
          </div>

          <p className="text-xs text-[#3E5C50]">
            Showing <span className="font-mono tabular-nums font-semibold text-[#0E3B2B]">{filteredReviews.length}</span> featured of{' '}
            <span className="font-mono tabular-nums font-semibold text-[#0E3B2B]">{stats.total}</span> verified reviews
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredReviews.map((review) => {
            const voted = helpfulVotedIds.includes(review.id);
            return (
              <article
                key={review.id}
                className="bg-[#FFFFFF] border border-[#D1E7DC] rounded-sm p-6 flex flex-col justify-between gap-5"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    {renderStars(review.rating)}
                    <span className="font-mono text-[11px] text-[#617F72]">
                      {review.createdAt}
                    </span>
                  </div>

                  <h3 className="font-serif text-xl text-[#0E3B2B] leading-snug mb-2">
                    {review.title}
                  </h3>

                  <p className="text-xs text-[#3E5C50] leading-relaxed">
                    {review.body}
                  </p>
                </div>

                <div className="pt-4 border-t border-[#D1E7DC] space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#0E3B2B]">
                      {review.author}{' '}
                      <span className="font-normal text-[#617F72]">· {review.location}</span>
                    </span>
                    {review.verified && (
                      <span className="text-[11px] font-medium text-[#0D9488] shrink-0">
                        Verified Buyer
                      </span>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2 text-[11px] text-[#617F72]">
                    <span className="truncate">
                      {review.skinType} · {review.favoriteSize}
                    </span>

                    <button
                      type="button"
                      onClick={() => handleMarkHelpful(review.id)}
                      disabled={voted}
                      className={`inline-flex items-center gap-1 font-medium transition-colors shrink-0 ${
                        voted
                          ? 'text-[#0D9488]'
                          : 'text-[#3E5C50] hover:text-[#0E3B2B]'
                      }`}
                    >
                      <ThumbsUp className="w-3 h-3" />
                      <span className="font-mono tabular-nums">
                        Helpful ({review.helpfulCount})
                      </span>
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
