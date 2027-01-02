import { ShopSettings } from "./types";

export function computeUniversalDelivery(
  subtotal: number,
  settings: Pick<ShopSettings, "deliveryCharge" | "freeDeliveryAbove">
) {
  const baseCharge = Math.max(
    0,
    Math.round(Number(settings.deliveryCharge ?? 0))
  );
  const threshold = Math.max(
    0,
    Math.round(Number(settings.freeDeliveryAbove ?? 0))
  );
  const isAlwaysFree = baseCharge <= 0;
  const isFree = isAlwaysFree || (threshold > 0 && subtotal >= threshold);
  const charge = isFree ? 0 : baseCharge;
  const remainingForFree =
    !isFree && threshold > 0 ? Math.max(0, threshold - subtotal) : 0;

  return {
    charge,
    isFree,
    isAlwaysFree,
    threshold,
    baseCharge,
    remainingForFree,
  };
}
