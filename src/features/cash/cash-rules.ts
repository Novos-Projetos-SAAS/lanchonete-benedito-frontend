import type { CashGroup, CashReportRow } from "@/types/cash";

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
  const header = ["Data", "Tipo", "Origem", "Forma", "Vinculado a caixa", "Quantidade", "Valor", "Operador", "Produtos", "Taxa de entrega", "Descontos", "Sem composição"];
  return [header, ...rows.map((row) => [row.dia, row.tipo, row.origem, row.metodo, row.vinculado ? "Sim" : "Não", String(row.quantidade), row.valor.replace(".", ","), row.usuario_nome || (row.usuario_id ? `Operador #${row.usuario_id}` : "Sistema / não identificado"), ...[row.produtos, row.taxa_entrega, row.descontos, row.sem_composicao].map(value => value?.replace(".", ",") ?? "")])].map((line) => line.map(cell).join(";")).join("\r\n");
}

export function paymentTotals(rows: CashGroup[]) {
  const zero = BigInt(0);
  const buckets = ["Dinheiro", "Pix", "Cartão de crédito", "Cartão de débito", "Outras formas"] as const;
  type Bucket = typeof buckets[number];
  const values = Object.fromEntries(buckets.map(label => [label, { received: zero, refunded: zero }])) as Record<Bucket, { received: bigint; refunded: bigint }>;
  for (const row of rows) {
    if (row.tipo !== "RECEBIMENTO" && row.tipo !== "ESTORNO") continue;
    const bucket: Bucket = row.metodo === "DINHEIRO" ? "Dinheiro" : ["PIX", "PIX_ONLINE"].includes(row.metodo) ? "Pix" : ["CREDITO", "CREDITO_ONLINE"].includes(row.metodo) ? "Cartão de crédito" : row.metodo === "DEBITO" ? "Cartão de débito" : "Outras formas";
    values[bucket][row.tipo === "RECEBIMENTO" ? "received" : "refunded"] += signedCents(row.valor);
  }
  return buckets.map(label => ({ label, ...values[label], net: values[label].received - values[label].refunded }));
}

export function compositionTotals(rows: CashReportRow[]) {
  const result = { produtos: BigInt(0), taxa: BigInt(0), descontos: BigInt(0), semComposicao: BigInt(0) };
  for (const row of rows) {
    if (row.tipo !== "RECEBIMENTO" && row.tipo !== "ESTORNO") continue;
    const sign = row.tipo === "RECEBIMENTO" ? BigInt(1) : BigInt(-1);
    result.produtos += sign * signedCents(row.produtos ?? "0.00");
    result.taxa += sign * signedCents(row.taxa_entrega ?? "0.00");
    result.descontos += sign * signedCents(row.descontos ?? "0.00");
    result.semComposicao += sign * signedCents(row.sem_composicao ?? row.valor);
  }
  return result;
}
export function summarizePeriod(rows: CashReportRow[], by: "day" | "operator") {
  const groups = new Map<string, { label: string; rows: CashReportRow[] }>();
  for (const row of rows) {
    const key = by === "day" ? row.dia : row.usuario_id ?? "system";
    const label = by === "day" ? row.dia : row.usuario_nome || (row.usuario_id ? `Operador #${row.usuario_id}` : "Sistema / não identificado");
    const group = groups.get(key) ?? { label, rows: [] };
    group.rows.push(row);
    groups.set(key, group);
  }
  return Array.from(groups, ([key, group]) => ({
    key, label: group.label, ...reportTotals(group.rows),
    sangrias: group.rows.filter(row => row.tipo === "SANGRIA").reduce((sum, row) => sum + signedCents(row.valor), BigInt(0)),
    suprimentos: group.rows.filter(row => row.tipo === "SUPRIMENTO").reduce((sum, row) => sum + signedCents(row.valor), BigInt(0)),
  })).sort((a, b) => a.label.localeCompare(b.label, "pt-BR"));
}
