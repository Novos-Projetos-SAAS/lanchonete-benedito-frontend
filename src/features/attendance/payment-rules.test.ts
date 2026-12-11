import { describe, expect, it } from "vitest";
import { checkPayments, parsePaymentCents, splitAmounts } from "./payment-rules";
const methods = [{ id: "1", codigo: "PIX", nome: "Pix" }, { id: "2", codigo: "DINHEIRO", nome: "Dinheiro" }] as const;
describe("fechamento de comanda", () => {
  it("divide centavos sem perder saldo", () => { expect(splitAmounts(1000, 3)).toEqual([334, 333, 333]); });
  it("aceita valores decimais e calcula troco sem aumentar receita", () => {
    expect(parsePaymentCents("12,01")).toBe(1201);
    expect(parsePaymentCents("0,001")).toBeNull();
    expect(checkPayments(11501, [{ key: "a", method: "1", amount: "50,01", tendered: "" }, { key: "b", method: "2", amount: "65", tendered: "70" }], [...methods])).toMatchObject({ valid: true, allocated: 11501, change: 500 });
  });
  it("rejeita divergencia e troco sem dinheiro", () => {
    expect(checkPayments(1000, [{ key: "a", method: "1", amount: "10", tendered: "20" }], [...methods]).valid).toBe(false);
    expect(checkPayments(1000, [{ key: "a", method: "1", amount: "9,99", tendered: "" }], [...methods]).valid).toBe(false);
  });
});
