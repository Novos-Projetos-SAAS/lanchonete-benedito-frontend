"use client";

import { useSyncExternalStore } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAttendanceSync } from "./use-attendance-sync";
import { attendanceService } from "@/services/attendance-service";
import { kitchenQueryKey, readyToServe } from "./kitchen-rules";

const mobileNav = "(max-width: 63.999rem)";

function subscribeToMobileNav(onChange: () => void) {
  const media = window.matchMedia?.(mobileNav);
  media?.addEventListener("change", onChange);
  return () => media?.removeEventListener("change", onChange);
}

const isMobileNavVisible = () => window.matchMedia?.(mobileNav).matches ?? false;
const serverSnapshot = () => false;

export function KitchenReadyCount() {
  const mobile = useSyncExternalStore(subscribeToMobileNav, isMobileNavVisible, serverSnapshot);
  const { kitchenInterval, emptyKitchenInterval } = useAttendanceSync(mobile);
  const { data, isError } = useQuery({
    queryKey: kitchenQueryKey(1, readyToServe),
    queryFn: () => attendanceService.kitchen(1, readyToServe),
    enabled: mobile,
    refetchInterval: ({ state }) => state.status === "success" && state.data?.pagination.total === 0
      ? emptyKitchenInterval : kitchenInterval,
  });
  if (!mobile) return null;
  const count = isError ? 0 : data?.pagination.total ?? 0;

  return <span role="status" aria-atomic="true">
    {count > 0 && <><span className="attendance-ready-count" aria-hidden>{count > 99 ? "99+" : count}</span>
      <span className="sr-only">{count === 1 ? "1 pedido pronto" : `${count} pedidos prontos`}</span></>}
  </span>;
}
