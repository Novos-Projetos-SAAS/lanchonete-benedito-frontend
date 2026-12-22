"use client";

export { useSearchTerm } from "@/lib/use-search-term";
import { useAuth } from "@/features/auth/auth-provider";
import { useAdminRealtime } from "@/features/orders/use-admin-realtime";

export function useAttendanceSync(enabled = true) {
  const { user, hasPermission } = useAuth();
  const canReceive = user?.nivel === "admin" || hasPermission("comandas.listar") || hasPermission("mesas.listar");
  const { connected, economy } = useAdminRealtime(enabled && canReceive);
  const interval = connected ? 60_000 : 15_000;
  const kitchenInterval = Math.min(interval, 30_000);
  return {
    connected, interval, kitchenInterval,
    idleInterval: economy ? 180_000 : interval,
    emptyKitchenInterval: economy ? 60_000 : kitchenInterval,
  };
}
