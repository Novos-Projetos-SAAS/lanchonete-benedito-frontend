import type { CashReportRow } from "@/types/cash";

export function signedCents(value: string) {
  const match = /^(-?)(\d+)(?:\.(\d{1,2}))?$/.exec(value);
  if (!match) throw new Error("Valor inválido.");
  return (match[1] ? BigInt(-1) : BigInt(1)) * (BigInt(match[2]) * BigInt(100) + BigInt((match[3] ?? "").padEnd(2, "0")));
}
export const displayMoney = (value: string) => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(Number(value));
export const decimal = (cents: bigint) => {
  const abs = cents < BigInt(0) ? -cents : cents;
  return `${cents < BigInt(0) ? "-" : ""}${abs / BigInt(100)}.${String(abs % BigInt(100)).padStart(2, "0")}`;
};
export function reportTotals(rows: CashReportRow[]) {
  const result = { recebimentos: BigInt(0), estornos: BigInt(0), liquido: BigInt(0), semCaixa: BigInt(0) };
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
