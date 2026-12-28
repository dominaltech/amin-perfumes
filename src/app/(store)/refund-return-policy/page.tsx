import React from "react";
import Link from "next/link";
import { ArrowLeft, Mail, MessageCircle, Phone, ShieldCheck } from "lucide-react";

export const metadata = {
  title: "Refund & Return Policy — AMiN Perfumes",
  description:
    "Read AMiN Perfumes' Within 7 Days Return policy for damaged, wrong, or defective orders.",
};

export default function RefundReturnPolicyPage() {
  const supportPhone = "+917020754990";
  const supportEmail = "concierge@aminperfumes.in";
  const waMessage = encodeURIComponent(
    "Hello AMiN Perfumes, I have a question regarding a return / refund."
  );

  return (
    <div className="min-h-[70vh] bg-[#FAF8F4] px-4 py-12 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-3xl border border-[#E8E2D7] bg-white p-6 sm:p-10">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-neutral-500 hover:text-[#141414]"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Home
        </Link>

        <div className="mt-5 flex items-center gap-2 text-[#B88933]">
          <ShieldCheck className="h-5 w-5" />
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em]">
            Customer Protection
          </p>
        </div>
        <h1 className="mt-1 font-serif text-3xl font-semibold text-[#141414] sm:text-4xl">
          Refund &amp; Return Policy
        </h1>
        <p className="mt-2 text-xs text-neutral-500">
          Last updated: December 2026
        </p>

        <div className="mt-6 space-y-5 text-sm leading-relaxed text-neutral-700">
          <section>
            <h2 className="font-serif text-xl font-semibold text-[#141414]">
              1. Within 7 Days Return Window
            </h2>
            <p className="mt-1.5">
              We offer a hassle-free{" "}
              <strong>Within 7 Days Return</strong> policy from the date of
              order delivery if the product is damaged, leaking, defective, or
              different from what you ordered.
            </p>
          </section>

          <section>
            <h2 className="font-serif text-xl font-semibold text-[#141414]">
              2. Conditions for Return
            </h2>
            <ul className="mt-1.5 list-disc space-y-1 pl-5">
              <li>
                The product must be unused, in its original packaging, with all
                seals and labels intact.
              </li>
              <li>
                An <strong>unboxing video</strong> is strongly recommended for
                damaged or missing item claims.
              </li>
              <li>
                Due to hygiene and safety reasons, opened or used attars,
                perfumes, and bakhoor cannot be returned unless damaged in transit.
              </li>
            </ul>
          </section>

          <section>
            <h2 className="font-serif text-xl font-semibold text-[#141414]">
              3. Reverse Pickup &amp; Refunds
            </h2>
            <p className="mt-1.5">
              Once your return request is approved, we will arrange a reverse
              pickup via our courier partner (ShipPrime). After the returned item
              is received and inspected, refunds are processed within{" "}
              <strong>5–7 business days</strong> to your original payment method
              (or via UPI/bank transfer for COD orders).
            </p>
          </section>

          <section className="rounded-lg border border-[#E8E2D7] bg-[#FAF8F4] p-5">
            <h2 className="font-serif text-lg font-semibold text-[#141414]">
              Need Help With a Return?
            </h2>
            <p className="mt-1 text-xs text-neutral-600">
              Reach out to our team directly with your Order Number:
            </p>
            <div className="mt-4 flex flex-wrap gap-2.5 text-xs font-semibold">
              <a
                href={`tel:${supportPhone}`}
                className="inline-flex items-center gap-1.5 rounded border border-[#E8E2D7] bg-white px-3.5 py-2 text-[#141414] hover:border-[#B88933]"
              >
                <Phone className="h-3.5 w-3.5 text-[#B88933]" /> {supportPhone}
              </a>
              <a
                href={`mailto:${supportEmail}?subject=${encodeURIComponent(
                  "Return / Refund Request - AMiN Perfumes"
                )}`}
                className="inline-flex items-center gap-1.5 rounded border border-[#E8E2D7] bg-white px-3.5 py-2 text-[#141414] hover:border-[#B88933]"
              >
                <Mail className="h-3.5 w-3.5 text-[#B88933]" /> {supportEmail}
              </a>
              <a
                href={`https://wa.me/917020754990?text=${waMessage}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded bg-emerald-600 px-3.5 py-2 text-white hover:bg-emerald-700"
              >
                <MessageCircle className="h-3.5 w-3.5" /> WhatsApp Support
              </a>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
