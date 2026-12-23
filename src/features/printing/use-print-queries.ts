"use client";

import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/features/auth/auth-provider";
import { useAdminRealtime } from "@/features/orders/use-admin-realtime";
import { adminService } from "@/services/admin-service";
import type { AndroidPrintStatus } from "@/types/domain";

// O resumo cobre todas as páginas e todos os dispositivos.
function idle(data: AndroidPrintStatus) {
  return !data.fila.PENDENTE && !data.fila.EM_PROCESSAMENTO &&
    !data.atrasos?.pendentes && !data.atrasos?.processamento_vencido;
}

export function usePrintQueries(status: string, page: number, pairing: boolean) {
  const { user } = useAuth();
  const { connected, economy } = useAdminRealtime(user?.nivel === "admin" || !!user?.permissoes?.includes("pedidos.listar"));
  const android = useQuery({
    queryKey: ["android-print-status"],
    queryFn: adminService.androidPrintStatus,
    refetchInterval: ({ state }) => {
      if (pairing || state.status !== "success" || !state.data || !idle(state.data)) return 15_000;
      if (!connected || state.data.dispositivos.some((d) => d.status === "ATIVO")) return 30_000;
      return economy ? 120_000 : 60_000;
    },
  });
  const jobs = useQuery({
    queryKey: ["print-jobs", status, page],
    queryFn: () => adminService.printJobs(status, page),
    refetchInterval: ({ state }) => {
      if (state.status !== "success" || !state.data || state.data.items.some(
        (job) => job.status === "PENDENTE" || job.status === "EM_PROCESSAMENTO",
      )) return 20_000;
      if (pairing || status || !connected || !android.isSuccess || !idle(android.data)) return 45_000;
      return economy ? 120_000 : 90_000;
    },
  });
  return { jobs, android };
}
