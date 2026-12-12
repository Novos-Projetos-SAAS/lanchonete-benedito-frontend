import { describe, expect, it } from "vitest";
import { deliveryEstimate } from "./delivery-estimate";
describe("estimativa de entrega", () => {
  it("soma a taxa uma única vez, inclusive após mudança da configuração", () => {
    expect(deliveryEstimate(2000, "ENTREGA", "2.00", true)).toEqual({ feeCents: 200, totalCents: 2200 });
    expect(deliveryEstimate(2000, "ENTREGA", "5.00", true)).toEqual({ feeCents: 500, totalCents: 2500 });
  });
  it("retirada nunca tem taxa", () => {
    expect(deliveryEstimate(2000, "RETIRADA", "5.00", false)).toEqual({ feeCents: 0, totalCents: 2000 });
  });
  it("distingue entrega gratuita de configuração ausente, inválida ou indisponível", () => {
    expect(deliveryEstimate(2000, "ENTREGA", "0.00", true).totalCents).toBe(2000);
    for (const value of [undefined, null, "", "-5.00", "abc"]) expect(deliveryEstimate(2000, "ENTREGA", value, true).totalCents).toBeNull();
    expect(deliveryEstimate(2000, "ENTREGA", "5.00", false).totalCents).toBeNull();
  });
});
