"use client";

import { useCallback, useSyncExternalStore } from "react";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { io } from "socket.io-client";
import { useAuth } from "@/features/auth/auth-provider";
import { API_REQUEST_BASE } from "@/lib/api-client";
import { queryKeys } from "@/lib/query-keys";

function createSession(client: QueryClient) {
  const origin = new URL(API_REQUEST_BASE, window.location.origin).origin;
  const socket = io(`${origin}/admin`, { withCredentials: true, transports: ["websocket", "polling"] });
  const listeners = new Set<() => void>();
  const seen = new Set<string>();
  const notify = () => listeners.forEach((listener) => listener());
  const invalidate = (queryKey: readonly unknown[]) => void client.invalidateQueries({ queryKey });
  const attendance = () => invalidate(["attendance"]);
  const printing = () => {
    invalidate(["print-jobs"]);
    invalidate(["android-print-status"]);
  };
  const notifications = () => {
    invalidate(queryKeys.notifications);
    invalidate(queryKeys.unreadNotifications);
  };
  const reconcile = () => {
    invalidate(["admin-orders"]);
    invalidate(["admin-order"]);
    invalidate(queryKeys.storeStatus);
    notifications();
    attendance();
  };
  const order = (payload: { event_id?: string; pedido_id?: string }) => {
    if (payload.event_id) {
      if (seen.has(payload.event_id)) return;
      seen.add(payload.event_id);
      if (seen.size > 100) seen.delete(seen.values().next().value!);
    }
    invalidate(["admin-orders"]);
    if (payload.pedido_id) invalidate(queryKeys.order(String(payload.pedido_id)));
  };
  let wasConnected = false;
  socket.on("connect", () => {
    notify();
    reconcile();
    if (wasConnected) printing();
    wasConnected = true;
  });
  let economy = false;
  let expiry: ReturnType<typeof setTimeout> | undefined;
  function reset() {
    clearTimeout(expiry);
    economy = false;
    notify();
  }
  socket.on("modo_economico", (duration: number) => {
    if (!socket.connected || !Number.isFinite(duration) || duration <= 0) {
      if (economy) reconcile();
      reset();
      return;
    }
    clearTimeout(expiry);
    economy = true;
    expiry = setTimeout(reset, Math.min(duration, 300_000));
    notify();
  });
  socket.on("disconnect", reset);
  socket.on("connect_error", reset);
  socket.on("impressao_disponivel", printing);
  socket.on("atendimento_atualizado", attendance);
  socket.on("novo_pedido_recebido", order);
  socket.on("pedido_atualizado", order);
  socket.on("loja_atualizada", reconcile);
  socket.on("notificacao_recebida", (payload) => { notifications(); order(payload); });
  return { socket, listeners, reset, snapshot: () => socket.connected ? (economy ? 2 : 1) : 0 };
}

const sessions = new WeakMap<QueryClient, Map<string, ReturnType<typeof createSession>>>();
const disconnected = () => 0;

export function useAdminRealtime(enabled = true) {
  const client = useQueryClient();
  const { user } = useAuth();
  const id = enabled && user?.id ? String(user.id) : undefined;
  const subscribe = useCallback((listener: () => void) => {
    if (!id) return () => {};
    const users = sessions.get(client) ?? new Map<string, ReturnType<typeof createSession>>();
    sessions.set(client, users);
    const session = users.get(id) ?? createSession(client);
    users.set(id, session);
    session.listeners.add(listener);
    return () => {
      session.listeners.delete(listener);
      if (session.listeners.size === 0) {
        session.reset();
        session.socket.removeAllListeners();
        session.socket.disconnect();
        users.delete(id);
      }
    };
  }, [client, id]);
  const state = useSyncExternalStore(subscribe,
    () => id ? sessions.get(client)?.get(id)?.snapshot() ?? 0 : 0, disconnected);
  return { connected: state > 0, economy: state === 2 };
}
