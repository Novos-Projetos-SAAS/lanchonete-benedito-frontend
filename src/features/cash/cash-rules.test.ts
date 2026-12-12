import { describe, expect, it } from "vitest";
import { cashCsv, compositionTotals, decimal, paymentTotals, reportTotals, signedCents, summarizePeriod } from "./cash-rules";
import type { CashReportRow } from "@/types/cash";
const base: CashReportRow = { dia: "2026-12-11", tipo: "RECEBIMENTO", origem: "COMANDA", metodo: "DINHEIRO", vinculado: true, quantidade: "1", valor: "10.01" };
describe("relatório de caixa", () => {
  it("calcula valores negativos e separa suprimentos de receita", () => {
    expect(decimal(signedCents("-10.01"))).toBe("-10.01");
    expect(reportTotals([base, { ...base, tipo: "SUPRIMENTO", origem: "CAIXA", valor: "20.00" }, { ...base, tipo: "ESTORNO", origem: "ENTREGA", vinculado: false, valor: "2.00" }])).toEqual({ recebimentos: BigInt(1001), estornos: BigInt(200), liquido: BigInt(801), semCaixa: BigInt(-200) });
  });
  it("neutraliza fórmulas em texto exportado", () => { expect(cashCsv([{ ...base, metodo: "=1+1" }])).toContain('"\'=1+1"'); });
});

it("consolida formas de pagamento sem contar sangrias, suprimentos ou estornos como novas vendas", () => {
  const rows: CashReportRow[] = [
    { ...base, valor: "20.00" },
    { ...base, metodo: "PIX", valor: "22.00" },
    { ...base, metodo: "PIX_ONLINE", origem: "INFINITEPAY", valor: "10.00" },
    { ...base, metodo: "CREDITO_ONLINE", origem: "INFINITEPAY", valor: "15.00" },
    { ...base, metodo: "DEBITO", valor: "5.00" },
    { ...base, metodo: "PIX", tipo: "ESTORNO", valor: "2.00" },
    { ...base, tipo: "SUPRIMENTO", origem: "CAIXA", valor: "100.00" },
    { ...base, tipo: "SANGRIA", origem: "CAIXA", valor: "10.00" },
    { ...base, metodo: "DESCONHECIDO", valor: "3.00" },
  ];
  const result = paymentTotals(rows);
  expect(result.map(row => [row.label, decimal(row.received), decimal(row.refunded), decimal(row.net)])).toEqual([
    ["Dinheiro", "20.00", "0.00", "20.00"], ["Pix", "32.00", "2.00", "30.00"],
    ["Cartão de crédito", "15.00", "0.00", "15.00"], ["Cartão de débito", "5.00", "0.00", "5.00"], ["Outras formas", "3.00", "0.00", "3.00"],
  ]);
  expect(result.reduce((sum, row) => sum + row.net, BigInt(0))).toBe(reportTotals(rows).liquido);
});

it("concilia composição líquida e agrupa operador e dia sem duplicar vendas", () => {
  const rows: CashReportRow[] = [
    { ...base, usuario_id: "1", usuario_nome: "QA", valor: "22.00", produtos: "20.00", taxa_entrega: "2.00", descontos: "0.00", sem_composicao: "0.00" },
    { ...base, usuario_id: "1", usuario_nome: "QA", tipo: "ESTORNO", valor: "22.00", produtos: "20.00", taxa_entrega: "2.00", descontos: "0.00", sem_composicao: "0.00" },
    { ...base, usuario_id: null, valor: "5.00", produtos: "0.00", taxa_entrega: "0.00", descontos: "0.00", sem_composicao: "5.00" },
  ];
  const result = compositionTotals(rows);
  expect(result).toEqual({ produtos: BigInt(0), taxa: BigInt(0), descontos: BigInt(0), semComposicao: BigInt(500) });
  expect(summarizePeriod(rows, "operator")).toHaveLength(2);
  expect(summarizePeriod(rows, "day")[0].liquido).toBe(BigInt(500));
  expect(cashCsv(rows)).toContain("Taxa de entrega");
});
