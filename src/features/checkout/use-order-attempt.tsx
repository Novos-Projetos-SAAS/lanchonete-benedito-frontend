"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui";
import { ApiError, apiRequest } from "@/lib/api-client";
import { beginAttempt, clearAttempt, readAttempt, type CheckoutAttempt } from "@/lib/idempotency";
import type { OrderSummary } from "@/types/domain";

type Recovery = { estado: "NAO_RECEBIDO" } | (OrderSummary & { estado: "CONFIRMADO" });
type Phase = "idle" | "checking" | "uncertain" | "expired" | "missing" | "storage";

export function useOrderAttempt(
  scope: string | null,
  onConfirmed: (order: OrderSummary, attempt: CheckoutAttempt, recovered: boolean) => void,
) {
  const [phase, setPhase] = useState<Phase>("idle");
  const busy = useRef(false);
  const expiredKey = useRef<string | null>(null);
  const confirm = useCallback((order: OrderSummary, attempt: CheckoutAttempt, recovered: boolean) => {
    if (!scope || !order.pedido_id || !order.codigo_acompanhamento) throw new Error("Confirmação incompleta.");
    onConfirmed(order, attempt, recovered);
    clearAttempt(scope, attempt.key);
  }, [onConfirmed, scope]);

  const recover = useCallback(async () => {
    if (!scope || busy.current) return;
    busy.current = true;
    let attempt: CheckoutAttempt | null = null;
    try {
      attempt = readAttempt(scope);
      if (!attempt) {
        setPhase("idle");
        return;
      }
      if (Date.now() - Date.parse(attempt.createdAt) >= 86400000) {
        expiredKey.current = attempt.key;
        setPhase("expired");
        return;
      }
      setPhase("checking");
      const admin = scope !== "web";
      const result = await apiRequest<Recovery>(admin ? "/admin/pedidos/recuperar" : "/pedidos/recuperar", {
        method: "POST", headers: { "Idempotency-Key": attempt.key }, csrf: admin, retryAuth: admin,
      });
      if (result.estado === "CONFIRMADO") confirm(result, attempt, true);
      else if (result.estado === "NAO_RECEBIDO") {
        clearAttempt(scope, attempt.key);
        setPhase("missing");
      } else setPhase("uncertain");
    } catch (error) {
      if (attempt && error instanceof ApiError && error.code === "IDEMPOTENCY_EXPIRED") {
        expiredKey.current = attempt.key;
        setPhase("expired");
      } else setPhase(attempt ? "uncertain" : "storage");
    } finally {
      busy.current = false;
    }
  }, [scope, confirm]);

  useEffect(() => {
    const timer = window.setTimeout(recover, 0);
    window.addEventListener("online", recover);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("online", recover);
    };
  }, [recover]);

  async function send(create: (key: string) => Promise<OrderSummary>, cartRevision?: string) {
    if (!scope || busy.current || (phase !== "idle" && phase !== "missing")) return;
    busy.current = true;
    let attempt: CheckoutAttempt | undefined;
    try {
      const reservation = await beginAttempt(scope, cartRevision);
      if (!reservation.created) {
        setPhase("uncertain");
        return;
      }
      attempt = reservation.attempt;
      const order = await create(attempt.key);
      confirm(order, attempt, false);
    } catch (error) {
      if (!attempt) {
        setPhase("storage");
        return;
      }
      if (error instanceof ApiError && [400, 401, 403, 404, 409, 422].includes(error.status)
        && !error.code.startsWith("IDEMPOTENCY_")) {
        clearAttempt(scope, attempt.key);
        setPhase("idle");
        throw error;
      }
      setPhase("uncertain");
    } finally {
      busy.current = false;
    }
  }

  function closeExpired() {
    if (!scope) return;
    try {
      if (expiredKey.current) clearAttempt(scope, expiredKey.current);
      expiredKey.current = null;
      setPhase("idle");
    } catch { setPhase("storage"); }
  }

  const blocked = phase !== "idle" && phase !== "missing";
  const notice = phase !== "idle" && (
    <div role="status" className="stack">
      {phase === "checking" && <p>Conferindo o envio do pedido…</p>}
      {phase === "uncertain" && <>
        <p>Envio em confirmação. Confira se a loja recebeu o pedido antes de tentar novamente.</p>
        <Button type="button" onClick={recover}>Verificar pedido</Button>
      </>}
      {phase === "missing" && <p>A loja não recebeu a tentativa anterior. Confira os dados e envie novamente.</p>}
      {phase === "expired" && <>
        <p>A tentativa expirou. Confira com a loja se o pedido já foi registrado.</p>
        <Button type="button" onClick={closeExpired}>Já conferi com a loja</Button>
      </>}
      {phase === "storage" && <>
        <p>Não foi possível consultar o envio salvo. Verifique o armazenamento do navegador.</p>
        <Button type="button" onClick={recover}>Tentar novamente</Button>
      </>}
    </div>
  );
  return { send, notice, blocked };
}
