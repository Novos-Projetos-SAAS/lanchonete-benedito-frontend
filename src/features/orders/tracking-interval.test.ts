import { expect, it } from "vitest";
import { trackingInterval } from "./tracking-interval";

it("encerra somente após a conclusão sem pendências", () => {
  expect(trackingInterval()).toBe(30_000);
  expect(trackingInterval({ status: "EM_PREPARO" })).toBe(30_000);
  expect(trackingInterval({ status: "CANCELADO" })).toBe(false);
  expect(trackingInterval({ status: "ENTREGUE", status_pagamento: "PAGO" })).toBe(false);
  expect(trackingInterval({ status: "ENTREGUE", status_pagamento: "PENDENTE" })).toBe(30_000);
});

it("mantém a conciliação online mesmo após cancelamento", () => {
  const pagamento = { fluxo: "INFINITEPAY", liberado_operacionalmente: false } as const;
  expect(trackingInterval({ status: "CANCELADO", pagamento }, 15_000)).toBe(15_000);
  expect(trackingInterval({ status: "CANCELADO", pagamento: { ...pagamento, estado: "EXPIRADO" } })).toBe(false);
  expect(trackingInterval({ status: "CANCELADO", pagamento: { ...pagamento, estado: "EXPIRADO", verificacao_pendente: true } })).toBe(30_000);
});
