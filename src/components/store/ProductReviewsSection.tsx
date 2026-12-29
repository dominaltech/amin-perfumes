"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Star } from "lucide-react";
import { storeFetch } from "@/lib/api";
import { useAppState } from "@/components/providers/AppStateProvider";
import { ProductReview } from "@/lib/types";

interface ProductReviewsApiResponse {
  reviews: ProductReview[];
  canReview: boolean;
  eligibleOrder: { id: string; orderNo: string } | null;
  existingReview: ProductReview | null;
}

export function ProductReviewsSection({
  productId,
  productName,
  initialRating,
  initialCount,
}: {
  productId: string;
  productName: string;
  initialRating: number;
  initialCount: number;
}) {
  const { activeCustomer, showToast } = useAppState();
  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [canReview, setCanReview] = useState(false);
  const [eligibleOrder, setEligibleOrder] = useState<{
    id: string;
    orderNo: string;
  } | null>(null);
  const [existingReview, setExistingReview] = useState<ProductReview | null>(
    null
  );
  const [loading, setLoading] = useState(true);

  const [reviewerName, setReviewerName] = useState("");
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [saving, setSaving] = useState(false);

  const loadReviews = useCallback(async () => {
    setLoading(true);
    try {
      const data = await storeFetch<ProductReviewsApiResponse>(
        `/reviews?productId=${encodeURIComponent(productId)}`,
        { cache: "no-store" }
      );
      setReviews(Array.isArray(data.reviews) ? data.reviews : []);
      setCanReview(Boolean(data.canReview));
      setEligibleOrder(data.eligibleOrder ?? null);
      setExistingReview(data.existingReview ?? null);
      if (data.existingReview) {
        setReviewerName(data.existingReview.reviewerName);
        setRating(data.existingReview.rating);
        setComment(data.existingReview.comment);
      } else if (activeCustomer?.name) {
        setReviewerName(activeCustomer.name);
      }
    } catch {
      setReviews([]);
    } finally {
      setLoading(false);
    }
  }, [productId, activeCustomer?.name]);

  useEffect(() => {
    void loadReviews();
  }, [loadReviews]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewerName.trim()) {
      showToast("Please enter your name.");
      return;
    }
    if (!comment.trim()) {
      showToast("Please write your review.");
      return;
    }
    setSaving(true);
    try {
      const res = await storeFetch<{ review: ProductReview; message?: string }>(
        "/reviews",
        {
          method: "POST",
          body: JSON.stringify({
            productId,
            orderId: eligibleOrder?.id,
            reviewerName: reviewerName.trim(),
            rating,
            comment: comment.trim(),
          }),
        }
      );
      showToast(res.message || "Thank you! Review submitted.");
      await loadReviews();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not submit review.");
    } finally {
      setSaving(false);
    }
  };

  const displayCount = reviews.length > 0 ? reviews.length : initialCount;
  const displayRating =
    reviews.length > 0
      ? Number(
          (
            reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length
          ).toFixed(1)
        )
      : initialRating;

  return (
    <section
      aria-label="Product Reviews"
      className="mt-14 border-t border-[#E6DDD5] pt-12"
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#B88933]">
            Verified Connoisseur Feedback
          </p>
          <h2 className="mt-1 font-serif text-3xl font-semibold text-[#654D3E]">
            Reviews for {productName}
          </h2>
        </div>

        <div className="flex items-center gap-2 border border-[#E6DDD5] bg-[#F8F5F2] px-4 py-2 text-xs">
          <div className="flex items-center gap-0.5">
            {[1, 2, 3, 4, 5].map((n) => (
              <Star
                key={n}
                className={`h-3.5 w-3.5 ${
                  n <= Math.round(displayRating)
                    ? "fill-[#B88933] text-[#B88933]"
                    : "text-[#D6C9BC]"
                }`}
              />
            ))}
          </div>
          <span className="font-bold text-[#654D3E]">{displayRating}</span>
          <span className="text-[#8C705F]">
            ({displayCount} {displayCount === 1 ? "review" : "reviews"})
          </span>
        </div>
      </div>

      {/* Verified Buyer Review Composer — shown ONLY to customers who purchased this product */}
      {canReview && (
        <form
          onSubmit={handleSubmit}
          className="mt-6 border border-[#E6DDD5] bg-[#F8F5F2] p-5 sm:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#654D3E]">
                {existingReview ? "Update Your Verified Review" : "Write a Review"}
              </p>
              <p className="mt-0.5 text-[11px] text-[#8C705F]">
                Verified purchase
                {eligibleOrder?.orderNo ? ` (${eligibleOrder.orderNo})` : ""} — also manageable anytime in{" "}
                <Link href="/orders" className="underline">
                  My Orders
                </Link>
              </p>
            </div>
            {existingReview && (
              <span className="inline-flex items-center gap-1 bg-emerald-50 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-emerald-700">
                <CheckCircle2 className="h-3.5 w-3.5" /> Submitted
              </span>
            )}
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#654D3E]">
                Your Name *
              </label>
              <input
                type="text"
                required
                value={reviewerName}
                onChange={(e) => setReviewerName(e.target.value)}
                placeholder="Enter your name"
                className="mt-1 w-full border border-[#E6DDD5] bg-white px-3 py-2 text-xs outline-none focus:border-[#654D3E]"
              />
            </div>
            <div>
              <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#654D3E]">
                Rating
              </label>
              <div className="mt-1.5 flex items-center gap-1.5">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setRating(n)}
                    aria-label={`Rate ${n} stars`}
                    className="p-0.5 cursor-pointer"
                  >
                    <Star
                      className={`h-5 w-5 transition-colors ${
                        n <= rating
                          ? "fill-[#B88933] text-[#B88933]"
                          : "text-[#D6C9BC]"
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-4">
            <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#654D3E]">
              Your Review *
            </label>
            <textarea
              required
              rows={3}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder={`Share your experience with ${productName}...`}
              className="mt-1 w-full border border-[#E6DDD5] bg-white px-3 py-2 text-xs outline-none focus:border-[#654D3E]"
            />
          </div>

          <div className="mt-4 flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="btn-ajmal-dark px-6 py-2.5 text-[11px] disabled:opacity-50"
            >
              {saving
                ? "Saving..."
                : existingReview
                ? "Update Review"
                : "Submit Review"}
            </button>
          </div>
        </form>
      )}

      {/* Existing Verified Reviews */}
      {loading ? (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2].map((n) => (
            <div key={n} className="h-32 animate-pulse bg-[#F8F5F2]" />
          ))}
        </div>
      ) : reviews.length === 0 ? (
        <div className="mt-6 border border-[#E6DDD5] bg-[#F8F5F2] p-6 text-center text-xs text-[#8C705F]">
          No customer reviews yet for {productName}.
          {!canReview && (
            <>
              {" "}
              Verified buyers can leave a review from{" "}
              <Link href="/orders" className="font-semibold text-[#654D3E] underline">
                My Orders
              </Link>{" "}
              after purchase.
            </>
          )}
        </div>
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {reviews.map((rev) => (
            <article
              key={rev.id}
              className="flex flex-col justify-between border border-[#E6DDD5] bg-[#F8F5F2] p-5"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-0.5">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <Star
                        key={n}
                        className={`h-3.5 w-3.5 ${
                          n <= rev.rating
                            ? "fill-[#B88933] text-[#B88933]"
                            : "text-[#D6C9BC]"
                        }`}
                      />
                    ))}
                  </div>
                  <span className="text-[10px] text-[#8C705F]">
                    {new Date(rev.createdAt).toLocaleDateString("en-IN", {
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                    })}
                  </span>
                </div>

                <p className="mt-3 text-xs leading-relaxed text-[#3B2C23] whitespace-pre-line">
                  {rev.comment}
                </p>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-[#E6DDD5] pt-3">
                <p className="font-serif text-sm font-semibold text-[#654D3E]">
                  {rev.reviewerName}
                </p>
                <span className="text-[10px] font-semibold uppercase tracking-wider text-emerald-700">
                  {rev.orderNo ? "Verified Buyer" : "Client"}
                </span>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

