import { NextRequest, NextResponse } from "next/server";
import { getAuthCustomerId } from "@/lib/server/auth";
import { getSupabaseAdmin } from "@/lib/server/supabase";

export const dynamic = "force-dynamic";

function serializeReview(row: Record<string, unknown>) {
  return {
    id: String(row.id ?? ""),
    productId: row.productId ? String(row.productId) : null,
    productName: String(row.productName ?? ""),
    customerId: row.customerId ? String(row.customerId) : null,
    orderId: row.orderId ? String(row.orderId) : null,
    orderNo: row.orderNo ? String(row.orderNo) : null,
    reviewerName: String(row.reviewerName ?? ""),
    rating: Math.min(5, Math.max(1, Number(row.rating ?? 5))),
    comment: String(row.comment ?? ""),
    showOnProduct: Boolean(row.showOnProduct ?? true),
    showOnHome: Boolean(row.showOnHome ?? false),
    sortOrder: Number(row.sortOrder ?? 0),
    createdAt: String(row.createdAt ?? new Date().toISOString()),
    updatedAt: row.updatedAt ? String(row.updatedAt) : undefined,
  };
}

function isMissingTableError(err: { message?: string; code?: string } | null) {
  if (!err) return false;
  const msg = `${err.code ?? ""} ${err.message ?? ""}`.toLowerCase();
  return (
    msg.includes("productreview") &&
    (msg.includes("does not exist") ||
      msg.includes("could not find") ||
      msg.includes("schema cache") ||
      msg.includes("42p01") ||
      msg.includes("pgrst205"))
  );
}

async function recalculateProductStats(
  sb: ReturnType<typeof getSupabaseAdmin>,
  productId: string
) {
  const { data: rows } = await sb
    .from("ProductReview")
    .select("rating")
    .eq("productId", productId)
    .eq("showOnProduct", true);

  const list = rows ?? [];
  const reviewCount = list.length;
  const avg =
    reviewCount > 0
      ? Number(
          (
            list.reduce((sum, r) => sum + Number(r.rating ?? 5), 0) / reviewCount
          ).toFixed(1)
        )
      : 4.8;

  await sb
    .from("Product")
    .update({
      rating: avg,
      reviewCount,
      updatedAt: new Date().toISOString(),
    })
    .eq("id", productId);
}

async function findEligiblePurchaseOrder(
  sb: ReturnType<typeof getSupabaseAdmin>,
  customerId: string,
  productId: string,
  preferredOrderId?: string
): Promise<{ id: string; orderNo: string } | null> {
  const { data: orders } = await sb
    .from("Order")
    .select(
      "id, orderNo, orderStatus, paymentStatus, createdAt, items:OrderItem(variant:Variant(productId))"
    )
    .eq("customerId", customerId)
    .neq("orderStatus", "CANCELLED")
    .neq("paymentStatus", "FAILED")
    .order("createdAt", { ascending: false });

  const matching = (orders ?? []).filter((ord) => {
    const items = Array.isArray(ord.items) ? ord.items : [];
    return items.some((it) => {
      const variant = Array.isArray(it.variant) ? it.variant[0] : it.variant;
      return String((variant as { productId?: string } | null)?.productId ?? "") === productId;
    });
  });

  if (matching.length === 0) return null;
  if (preferredOrderId) {
    const exact = matching.find((m) => String(m.id) === preferredOrderId);
    if (exact) return { id: String(exact.id), orderNo: String(exact.orderNo) };
  }
  return {
    id: String(matching[0].id),
    orderNo: String(matching[0].orderNo),
  };
}

export async function GET(req: NextRequest) {
  try {
    const sb = getSupabaseAdmin();
    const sp = req.nextUrl.searchParams;
    const isHome = sp.get("home") === "1";
    const isMy = sp.get("my") === "1";
    const productId = (sp.get("productId") ?? "").trim();

    if (isHome) {
      const { data, error } = await sb
        .from("ProductReview")
        .select("*")
        .eq("showOnHome", true)
        .order("sortOrder", { ascending: true })
        .order("createdAt", { ascending: false })
        .limit(30);

      if (error) {
        if (isMissingTableError(error)) {
          return NextResponse.json({ reviews: [] });
        }
        return NextResponse.json({ message: error.message }, { status: 500 });
      }
      return NextResponse.json({
        reviews: (data ?? []).map((r) => serializeReview(r as Record<string, unknown>)),
      });
    }

    if (isMy) {
      const customerId = getAuthCustomerId(req);
      if (!customerId) {
        return NextResponse.json({ reviews: [] });
      }
      const { data, error } = await sb
        .from("ProductReview")
        .select("*")
        .eq("customerId", customerId)
        .order("createdAt", { ascending: false });

      if (error) {
        if (isMissingTableError(error)) {
          return NextResponse.json({ reviews: [] });
        }
        return NextResponse.json({ message: error.message }, { status: 500 });
      }
      return NextResponse.json({
        reviews: (data ?? []).map((r) => serializeReview(r as Record<string, unknown>)),
      });
    }

    if (productId) {
      const customerId = getAuthCustomerId(req);
      const { data, error } = await sb
        .from("ProductReview")
        .select("*")
        .eq("productId", productId)
        .eq("showOnProduct", true)
        .order("createdAt", { ascending: false });

      if (error) {
        if (isMissingTableError(error)) {
          return NextResponse.json({
            reviews: [],
            canReview: false,
            eligibleOrder: null,
            existingReview: null,
          });
        }
        return NextResponse.json({ message: error.message }, { status: 500 });
      }

      let canReview = false;
      let eligibleOrder: { id: string; orderNo: string } | null = null;
      let existingReview: ReturnType<typeof serializeReview> | null = null;

      if (customerId) {
        const [orderMatch, ownRes] = await Promise.all([
          findEligiblePurchaseOrder(sb, customerId, productId),
          sb
            .from("ProductReview")
            .select("*")
            .eq("customerId", customerId)
            .eq("productId", productId)
            .maybeSingle(),
        ]);
        if (orderMatch) {
          canReview = true;
          eligibleOrder = orderMatch;
        }
        if (ownRes.data) {
          existingReview = serializeReview(ownRes.data as Record<string, unknown>);
        }
      }

      return NextResponse.json({
        reviews: (data ?? []).map((r) => serializeReview(r as Record<string, unknown>)),
        canReview,
        eligibleOrder,
        existingReview,
      });
    }

    return NextResponse.json({ reviews: [] });
  } catch (err) {
    return NextResponse.json(
      { message: err instanceof Error ? err.message : "Failed to load reviews" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const customerId = getAuthCustomerId(req);
    if (!customerId) {
      return NextResponse.json({ message: "Please sign in to submit a review." }, { status: 401 });
    }

    const body = (await req.json()) as {
      productId?: string;
      orderId?: string;
      reviewerName?: string;
      rating?: number;
      comment?: string;
    };

    const productId = String(body.productId ?? "").trim();
    const preferredOrderId = String(body.orderId ?? "").trim();
    const reviewerName = String(body.reviewerName ?? "").trim().slice(0, 80);
    const comment = String(body.comment ?? "").trim().slice(0, 1500);
    const ratingRaw = Number(body.rating ?? 5);
    const rating = Number.isFinite(ratingRaw)
      ? Math.min(5, Math.max(1, Math.round(ratingRaw)))
      : 5;

    if (!productId) {
      return NextResponse.json({ message: "Product is required." }, { status: 400 });
    }
    if (!reviewerName) {
      return NextResponse.json({ message: "Please enter your name." }, { status: 400 });
    }
    if (!comment) {
      return NextResponse.json({ message: "Please write your review." }, { status: 400 });
    }

    const sb = getSupabaseAdmin();
    const { data: prodRow } = await sb
      .from("Product")
      .select("id, name")
      .eq("id", productId)
      .maybeSingle();

    if (!prodRow) {
      return NextResponse.json({ message: "Product not found." }, { status: 404 });
    }

    const eligibleOrder = await findEligiblePurchaseOrder(
      sb,
      customerId,
      productId,
      preferredOrderId || undefined
    );

    if (!eligibleOrder) {
      return NextResponse.json(
        { message: "Only customers who have purchased this fragrance can submit a review." },
        { status: 403 }
      );
    }

    const { data: existing } = await sb
      .from("ProductReview")
      .select("id")
      .eq("customerId", customerId)
      .eq("productId", productId)
      .maybeSingle();

    let savedRow: Record<string, unknown> | null = null;
    if (existing?.id) {
      const { data, error } = await sb
        .from("ProductReview")
        .update({
          productName: String(prodRow.name),
          orderId: eligibleOrder.id,
          orderNo: eligibleOrder.orderNo,
          reviewerName,
          rating,
          comment,
          updatedAt: new Date().toISOString(),
        })
        .eq("id", existing.id)
        .select("*")
        .single();
      if (error) {
        return NextResponse.json({ message: error.message }, { status: 400 });
      }
      savedRow = data as Record<string, unknown>;
    } else {
      const { data, error } = await sb
        .from("ProductReview")
        .insert({
          productId,
          productName: String(prodRow.name),
          customerId,
          orderId: eligibleOrder.id,
          orderNo: eligibleOrder.orderNo,
          reviewerName,
          rating,
          comment,
          showOnProduct: true,
          showOnHome: false,
          sortOrder: 0,
        })
        .select("*")
        .single();
      if (error) {
        return NextResponse.json({ message: error.message }, { status: 400 });
      }
      savedRow = data as Record<string, unknown>;
    }

    await recalculateProductStats(sb, productId);

    return NextResponse.json({
      review: serializeReview(savedRow),
      message: existing?.id
        ? "Your review has been updated."
        : "Thank you! Your review has been submitted.",
    });
  } catch (err) {
    return NextResponse.json(
      { message: err instanceof Error ? err.message : "Failed to save review" },
      { status: 500 }
    );
  }
}

