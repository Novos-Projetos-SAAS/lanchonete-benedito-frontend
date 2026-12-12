"use client";

import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { io } from "socket.io-client";
import { API_REQUEST_BASE } from "@/lib/api-client";
import styles from "./attendance-styles";
import { useAuth } from "@/features/auth/auth-provider";

export function AttendanceConnection() {
  const client = useQueryClient();
  const { user } = useAuth();
  const userId = user?.id;
  const [connected, setConnected] = useState(false);
  useEffect(() => {
    if (!userId) return;
    const origin = new URL(API_REQUEST_BASE, window.location.origin).origin;
    const socket = io(`${origin}/admin`, { withCredentials: true, transports: ["websocket", "polling"] });
    const refresh = () => { void client.invalidateQueries({ queryKey: ["attendance"] }); };
    const onConnect = () => { setConnected(true); refresh(); };
    const onDisconnect = () => setConnected(false);
    socket.on("connect", onConnect);
    socket.on("disconnect", onDisconnect);
    socket.on("connect_error", onDisconnect);
    socket.on("atendimento_atualizado", refresh);
    return () => {
      socket.off("connect", onConnect);
      socket.off("disconnect", onDisconnect);
      socket.off("connect_error", onDisconnect);
      socket.off("atendimento_atualizado", refresh);
      socket.disconnect();
    };
  }, [client, userId]);
  return <p className={styles.connection} data-connected={!!(connected && userId)} role="status">{connected && userId ? "Sincronização em tempo real ativa" : "Atualização periódica ativa · reconectando ao tempo real"}</p>;
}
