import type { OrderSummary } from "@/types/domain";

export function trackingInterval(order?: OrderSummary, fallback = 30_000): number | false {
  const payment = order?.pagamento;
  if (payment?.fluxo === "INFINITEPAY") {
    if (payment.verificacao_pendente || payment.estado === "PAGO_EM_REVISAO") return fallback;
    if (!payment.liberado_operacionalmente && payment.estado !== "EXPIRADO") return fallback;
  }
  if (order?.status === "CANCELADO") return false;
  if (order?.status === "ENTREGUE" && order.status_pagamento !== "PENDENTE") return false;
  return 30_000;
}
