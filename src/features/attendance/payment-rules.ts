import { centsToMoney } from "@/lib/money";
import type { LocalPaymentMethod, TabPaymentInput } from "@/types/attendance";

export type PaymentDraft = { key: string; method: string; amount: string; tendered: string };
export function parsePaymentCents(value: string): number | null {
  const normalized = value.trim().replace(",", ".");
  if (!/^(0|[1-9]\d{0,9})(\.\d{1,2})?$/.test(normalized)) return null;
  const [whole, decimal = ""] = normalized.split(".");
  return Number(whole) * 100 + Number(decimal.padEnd(2, "0"));
}
export function splitAmounts(total: number, people: number): number[] {
  if (!Number.isSafeInteger(total) || !Number.isInteger(people) || people < 1 || people > 20 || total < people) throw new Error("Divisão inválida.");
  return Array.from({ length: people }, (_, i) => Math.floor(total / people) + (i < total % people ? 1 : 0));
}
export function checkPayments(total: number, drafts: PaymentDraft[], methods: LocalPaymentMethod[]) {
  let allocated = 0, change = 0;
  const payments: TabPaymentInput[] = [];
  let valid = drafts.length >= 1 && drafts.length <= 20;
  for (const row of drafts) {
    const amount = parsePaymentCents(row.amount);
    const method = methods.find((m) => m.id === row.method);
    const tendered = row.tendered.trim() ? parsePaymentCents(row.tendered) : amount;
    allocated += amount ?? 0;
    if (!method || amount == null || amount <= 0 || tendered == null || tendered < amount || (method.codigo !== "DINHEIRO" && tendered !== amount)) { valid = false; continue; }
    change += tendered - amount;
    payments.push({ metodo_pagamento_id: method.id, valor: centsToMoney(amount), valor_entregue: centsToMoney(tendered) });
  }
  return { allocated, change, payments, valid: valid && total > 0 && allocated === total };
}
