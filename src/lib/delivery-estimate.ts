import type { DeliveryType } from "@/types/domain";
import { moneyToCents } from "./money";

// A ausência de configuração nunca equivale a entrega gratuita.
export function deliveryEstimate(subtotal: number, type: DeliveryType, fee: string | null | undefined, available: boolean) {
  if (type === "RETIRADA") return { feeCents: 0, totalCents: subtotal };
  if (!available || fee == null || !/^(0|[1-9]\d{0,9})(\.\d{1,2})?$/.test(fee)) return { feeCents: null, totalCents: null };
  const feeCents = moneyToCents(fee);
  return { feeCents, totalCents: subtotal + feeCents };
}
