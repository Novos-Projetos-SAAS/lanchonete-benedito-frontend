import type { CashReportRow } from "@/types/cash";

export function signedCents(value: string) {
  const match = /^(-?)(\d+)(?:\.(\d{1,2}))?$/.exec(value);
  if (!match) throw new Error("Valor inválido.");
  return (match[1] ? -1n : 1n) * (BigInt(match[2]) * 100n + BigInt((match[3] ?? "").padEnd(2, "0")));
}
export const displayMoney = (value: string) => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(Number(value));
export const decimal = (cents: bigint) => {
  const abs = cents < 0n ? -cents : cents;
  return `${cents < 0n ? "-" : ""}${abs / 100n}.${String(abs % 100n).padStart(2, "0")}`;
};
export function reportTotals(rows: CashReportRow[]) {
  const result = { recebimentos: 0n, estornos: 0n, liquido: 0n, semCaixa: 0n };
  for (const row of rows) {
    const value = signedCents(row.valor);
    if (row.tipo === "RECEBIMENTO") { result.recebimentos += value; if (!row.vinculado) result.semCaixa += value; }
    if (row.tipo === "ESTORNO") { result.estornos += value; if (!row.vinculado) result.semCaixa -= value; }
  }
  result.liquido = result.recebimentos - result.estornos;
  return result;
}
export function cashCsv(rows: CashReportRow[]) {
  const cell = (value: string) => '"' + (/^[=+@\-\t\r\n]/.test(value) ? "'" : "") + value.replaceAll('"', '""') + '"';
  const header = ["Data", "Tipo", "Origem", "Forma", "Vinculado a caixa", "Quantidade", "Valor"];
  return [header, ...rows.map((row) => [row.dia, row.tipo, row.origem, row.metodo, row.vinculado ? "Sim" : "Não", String(row.quantidade), row.valor.replace(".", ",")])].map((line) => line.map(cell).join(";")).join("\r\n");
}
