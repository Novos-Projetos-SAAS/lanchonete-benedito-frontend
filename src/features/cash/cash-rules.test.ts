import { describe, expect, it } from "vitest";
import { cashCsv, decimal, reportTotals, signedCents } from "./cash-rules";
import type { CashReportRow } from "@/types/cash";
const base: CashReportRow = { dia: "2026-12-11", tipo: "RECEBIMENTO", origem: "COMANDA", metodo: "DINHEIRO", vinculado: true, quantidade: "1", valor: "10.01" };
describe("relatório de caixa", () => {
  it("calcula valores negativos e separa suprimentos de receita", () => {
    expect(decimal(signedCents("-10.01"))).toBe("-10.01");
    expect(reportTotals([base, { ...base, tipo: "SUPRIMENTO", origem: "CAIXA", valor: "20.00" }, { ...base, tipo: "ESTORNO", origem: "ENTREGA", vinculado: false, valor: "2.00" }])).toEqual({ recebimentos: BigInt(1001), estornos: BigInt(200), liquido: BigInt(801), semCaixa: BigInt(-200) });
  });
  it("neutraliza fórmulas em texto exportado", () => { expect(cashCsv([{ ...base, metodo: "=1+1" }])).toContain('"\'=1+1"'); });
});
