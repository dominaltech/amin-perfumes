"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, MessageSquarePlus, Star } from "lucide-react";
import { storeFetch } from "@/lib/api";
import { useAppState } from "@/components/providers/AppStateProvider";
import { OrderItem, ProductReview } from "@/lib/types";

interface OrderItemReviewBoxProps {
  orderId: string;
  orderNo: string;
  defaultName: string;
  items: OrderItem[];
  myReviews: Record<string, ProductReview>;
  onSaved: (review: ProductReview) => void;
}

export function OrderItemReviewBox({
  orderId,
  orderNo,
  defaultName,
  items,
  myReviews,
  onSaved,
}: OrderItemReviewBoxProps) {
  const { showToast } = useAppState();
  const [openProductId, setOpenProductId] = useState<string | null>(null);
  const [reviewerName, setReviewerName] = useState(defaultName);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [saving, setSaving] = useState(false);

  // Deduplicate by productId cleanly so multi-variant orders show 1 review prompt per fragrance
  const uniqueProducts: Array<{
    productId: string;
    productName: string;
    image: string;
  }> = [];
  const seen = new Set<string>();
  for (const item of items) {
    if (!item.productId || seen.has(item.productId)) continue;
    seen.add(item.productId);
    uniqueProducts.push({
      productId: item.productId,
      productName: item.productName,
      image: item.image,
    });
  }

  useEffect(() => {
    if (!openProductId) return;
    const existing = myReviews[openProductId];
    setReviewerName(existing?.reviewerName || defaultName || "");
    setRating(existing?.rating || 5);
    setComment(existing?.comment || "");
  }, [openProductId, myReviews, defaultName]);

  if (uniqueProducts.length === 0) return null;

  const handleSubmit = async (e: React.FormEvent, productId: string) => {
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
            orderId,
            reviewerName: reviewerName.trim(),
            rating,
            comment: comment.trim(),
          }),
        }
      );
      onSaved(res.review);
      showToast(res.message || "Thank you! Review saved.");
      setOpenProductId(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not save review.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mt-4 border-t border-[#E8E2D7] bg-[#FAF8F4] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#654D3E]">
          Leave a Review for Order {orderNo}
        </p>
        <p className="text-[11px] text-neutral-500">
          Your feedback helps other connoisseurs choose
        </p>
      </div>

      <div className="mt-3 space-y-2.5">
        {uniqueProducts.map((prod) => {
          const existing = myReviews[prod.productId];
          const isOpen = openProductId === prod.productId;
          return (
            <div
              key={prod.productId}
              className="border border-[#E8E2D7] bg-white p-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  {prod.image && (
                    <img
                      src={prod.image}
                      alt={prod.productName}
                      className="h-9 w-9 shrink-0 rounded border border-[#E8E2D7] object-cover"
                    />
                  )}
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-[#141414]">
                      {prod.productName}
                    </p>
                    {existing && (
                      <p className="inline-flex items-center gap-1 text-[10px] font-medium text-emerald-700">
                        <CheckCircle2 className="h-3 w-3" /> Reviewed ({existing.rating}/5)
                      </p>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setOpenProductId(isOpen ? null : prod.productId)
                  }
                  className="inline-flex items-center gap-1.5 border border-[#654D3E] px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#654D3E] hover:bg-[#654D3E] hover:text-white cursor-pointer"
                >
                  <MessageSquarePlus className="h-3.5 w-3.5" />
                  {isOpen ? "Close" : existing ? "Edit Review" : "Write Review"}
                </button>
              </div>

              {isOpen && (
                <form
                  onSubmit={(e) => void handleSubmit(e, prod.productId)}
                  className="mt-3 space-y-3 border-t border-[#F4EFE6] pt-3"
                >
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="block text-[10px] font-semibold uppercase tracking-wider text-neutral-600">
                        Your Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={reviewerName}
                        onChange={(e) => setReviewerName(e.target.value)}
                        placeholder="Enter your name"
                        className="mt-1 w-full border border-[#E8E2D7] px-3 py-2 text-xs outline-none focus:border-[#654D3E]"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold uppercase tracking-wider text-neutral-600">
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

                  <div>
                    <label className="block text-[10px] font-semibold uppercase tracking-wider text-neutral-600">
                      Your Review *
                    </label>
                    <textarea
                      required
                      rows={3}
                      value={comment}
                      onChange={(e) => setComment(e.target.value)}
                      placeholder="Share how this fragrance smelled, lasted, and made you feel..."
                      className="mt-1 w-full border border-[#E8E2D7] px-3 py-2 text-xs outline-none focus:border-[#654D3E]"
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[10px] text-neutral-500">
                      Verified purchase •{" "}
                      <Link href="/products" className="underline">
                        AMiN Perfumes
                      </Link>
                    </span>
                    <button
                      type="submit"
                      disabled={saving}
                      className="bg-[#141414] px-5 py-2 text-[11px] font-semibold uppercase tracking-wider text-white hover:bg-[#654D3E] disabled:opacity-50 cursor-pointer"
                    >
                      {saving
                        ? "Saving..."
                        : existing
                        ? "Update Review"
                        : "Submit Review"}
                    </button>
                  </div>
                </form>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

