import { z } from "zod";

const id = z.string().regex(/^[1-9]\d{0,18}$/);
const key = z.string().uuid();
const version = z.number().int().nonnegative();
const money = z.string().regex(/^\d{1,12}(?:\.\d{1,2})?$/);
const base = { chave: key, versao: version };
export const closeAttempt = z.object({ ...base, pagamentos: z.array(z.object({ metodo_pagamento_id: id, valor: money, valor_entregue: money.optional() })).min(1).max(20) });
export const refundAttempt = z.object({ ...base, motivo: z.string().min(1).max(500), devolucao_confirmada: z.literal(true) });
export const launchAttempt = z.object({ ...base, itens: z.array(z.object({ produto_id: id, segundo_sabor_id: id.optional(), tipo_pao_id: id.nullish(), quantidade: z.number().int().min(1).max(50), adicionais: z.array(z.object({ adicional_id: id, quantidade: z.number().int().positive() })), observacoes: z.string().max(300).nullish() })).min(1).max(30), observacoes: z.string().max(500).nullish() });
export const moveAttempt = z.object({ ...base, revisao_movimentos: version, tipo: z.enum(["SANGRIA", "SUPRIMENTO"]), valor: money, motivo: z.string().min(1).max(500) });
export const statementPrintAttempt = z.object({ chave: key });

export function attemptScope(userId: string | undefined, action: string, resource: string) {
  return userId ? ["benedito:attempt:v1", userId, action, resource].map(encodeURIComponent).join(":") : null;
}
export function readAttempt<T>(scope: string | null, schema: z.ZodType<T>): T | null {
  if (!scope || typeof window === "undefined") return null;
  try { const raw = window.sessionStorage.getItem(scope); if (!raw) return null; const result = schema.safeParse(JSON.parse(raw)); return result.success ? result.data : null; }
  catch { return null; }
}
export function saveAttempt<T extends { chave: string }>(scope: string | null, body: T) {
  if (!scope) return false;
  try {
    const storage = window.sessionStorage;
    const prior = storage.getItem(scope);
    if (prior && JSON.parse(prior).chave !== body.chave) return false;
    storage.setItem(scope, JSON.stringify(body));
    return true;
  } catch { return false; }
}
export function clearAttempt(scope: string | null, chave: string) {
  if (!scope) return;
  try { const storage = window.sessionStorage; const raw = storage.getItem(scope); if (raw && JSON.parse(raw).chave === chave) storage.removeItem(scope); } catch { /* Não sobrescrever uma tentativa de estado desconhecido. */ }
}
