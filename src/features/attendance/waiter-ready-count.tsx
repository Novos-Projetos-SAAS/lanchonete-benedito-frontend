"use client";

import { useQuery } from "@tanstack/react-query";
import { attendanceService } from "@/services/attendance-service";
import { kitchenQueryKey, readyToServe } from "./kitchen-rules";

export function WaiterReadyCount() {
  const { data, isError } = useQuery({
    queryKey: kitchenQueryKey(1, readyToServe),
    queryFn: () => attendanceService.kitchen(1, readyToServe),
    refetchInterval: 15000,
  });
  const count = isError ? 0 : data?.pagination.total ?? 0;

  return <span role="status" aria-atomic="true">
    {count > 0 && <><span className="waiter-ready-count" aria-hidden>{count > 99 ? "99+" : count}</span>
      <span className="sr-only">{count === 1 ? "1 pedido pronto" : `${count} pedidos prontos`}</span></>}
  </span>;
}
