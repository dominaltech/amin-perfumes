"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Quote, Star } from "lucide-react";
import { ProductReview } from "@/lib/types";

function StarRow({ rating }: { rating: number }) {
  return (
    <div className="flex items-center gap-0.5" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          className={`h-3.5 w-3.5 ${
            n <= rating
              ? "fill-[#B88933] text-[#B88933]"
              : "fill-transparent text-[#D6C9BC]"
          }`}
        />
      ))}
    </div>
  );
}

function ReviewTextCard({ review }: { review: ProductReview }) {
  return (
    <article className="flex h-full flex-col justify-between border border-[#E6DDD5] bg-[#F8F5F2] p-6 sm:p-7 text-left">
      <div>
        <div className="flex items-center justify-between gap-2">
          <StarRow rating={review.rating} />
          <Quote className="h-4 w-4 text-[#B88933]/70 shrink-0" />
        </div>
        <p className="mt-4 text-xs sm:text-sm leading-relaxed text-[#3B2C23] whitespace-pre-line">
          &ldquo;{review.comment}&rdquo;
        </p>
      </div>

      <div className="mt-5 flex items-end justify-between gap-3 border-t border-[#E6DDD5] pt-4">
        <div className="min-w-0">
          <p className="truncate font-serif text-base font-semibold text-[#654D3E]">
            {review.reviewerName}
          </p>
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#8C705F]">
            {review.orderNo ? "Verified Buyer" : "Client Review"}
          </p>
        </div>
        {review.productName && (
          <span className="truncate text-[10px] font-medium text-[#8C705F] max-w-[140px]">
            {review.productName}
          </span>
        )}
      </div>
    </article>
  );
}

export function HomeReviewsSection() {
  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  const touchStartX = useRef<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/reviews?home=1", { cache: "no-store" })
      .then((r) => (r.ok ? (r.json() as Promise<{ reviews?: ProductReview[] }>) : null))
      .then((data) => {
        if (!cancelled && data && Array.isArray(data.reviews)) {
          setReviews(data.reviews);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (reviews.length <= 1 || paused) return;
    const timer = window.setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % reviews.length);
    }, 4200);
    return () => window.clearInterval(timer);
  }, [reviews.length, paused]);

  if (!loaded || reviews.length === 0) return null;

  const safeIdx = activeIdx % reviews.length;

  const goPrev = () => {
    setActiveIdx((prev) => (prev - 1 + reviews.length) % reviews.length);
  };

  const goNext = () => {
    setActiveIdx((prev) => (prev + 1) % reviews.length);
  };

  return (
    <section
      aria-label="Customer Reviews"
      className="border-t border-[#E6DDD5] bg-white py-12 sm:py-16"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#B88933]">
              Words From Our Connoisseurs
            </p>
            <h2 className="mt-1 text-lg sm:text-2xl font-medium tracking-[0.06em] uppercase text-[#654D3E]">
              Client Reviews
            </h2>
          </div>

          {reviews.length > 1 && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={goPrev}
                aria-label="Previous review"
                className="flex h-9 w-9 items-center justify-center border border-[#E6DDD5] bg-white text-[#654D3E] hover:border-[#654D3E] cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={goNext}
                aria-label="Next review"
                className="flex h-9 w-9 items-center justify-center border border-[#E6DDD5] bg-white text-[#654D3E] hover:border-[#654D3E] cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>

        {/* Exactly 1 review enabled: Single static text review (no slider) */}
        {reviews.length === 1 ? (
          <div className="mx-auto mt-7 max-w-2xl">
            <ReviewTextCard review={reviews[0]} />
          </div>
        ) : (
          /* Multiple reviews enabled: Auto-sliding responsive review container */
          <div
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
            onTouchStart={(e) => {
              setPaused(true);
              touchStartX.current = e.touches[0]?.clientX ?? null;
            }}
            onTouchEnd={(e) => {
              if (touchStartX.current !== null) {
                const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
                const diff = touchStartX.current - endX;
                if (Math.abs(diff) > 36) {
                  if (diff > 0) goNext();
                  else goPrev();
                }
                touchStartX.current = null;
              }
              setPaused(false);
            }}
            className="mt-7 overflow-hidden"
          >
            <div
              className="flex transition-transform duration-700 ease-out"
              style={{ transform: `translateX(-${safeIdx * 100}%)` }}
            >
              {reviews.map((_, slideIndex) => {
                const second = reviews[(slideIndex + 1) % reviews.length];
                const third = reviews[(slideIndex + 2) % reviews.length];
                return (
                  <div
                    key={`review-slide-${slideIndex}`}
                    className={`w-full shrink-0 grid gap-4 sm:gap-5 ${
                      reviews.length >= 3
                        ? "grid-cols-1 md:grid-cols-2 lg:grid-cols-3"
                        : "grid-cols-1 md:grid-cols-2"
                    }`}
                  >
                    <div>
                      <ReviewTextCard review={reviews[slideIndex]} />
                    </div>
                    <div className="hidden md:block">
                      <ReviewTextCard review={second} />
                    </div>
                    {reviews.length >= 3 && (
                      <div className="hidden lg:block">
                        <ReviewTextCard review={third} />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="mt-6 flex items-center justify-center gap-2">
              {reviews.map((rev, i) => (
                <button
                  key={rev.id}
                  type="button"
                  onClick={() => setActiveIdx(i)}
                  aria-label={`Show review ${i + 1}`}
                  className={`h-1.5 rounded-full transition-all cursor-pointer ${
                    i === safeIdx ? "w-7 bg-[#654D3E]" : "w-2 bg-[#D6C9BC]"
                  }`}
                />
              ))}
            </div>
          </div>
        )}

        <div className="mt-6 text-center">
          <Link
            href="/orders"
            className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#8C705F] hover:text-[#654D3E] hover:underline"
          >
            Bought a fragrance? Share your review in My Orders
          </Link>
        </div>
      </div>
    </section>
  );
}

