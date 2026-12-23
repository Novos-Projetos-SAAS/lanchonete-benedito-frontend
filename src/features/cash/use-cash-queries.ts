"use client";

import { useEffect, useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { cashService } from "@/services/cash-service";

const historyKey = ["cash-history"] as const;

export function useCashQueries(page: number) {
  const client = useQueryClient();
  // O backend não emite todos os movimentos de caixa pelo Socket.IO.
  const current = useQuery({
    queryKey: ["attendance", "cash", "current"],
    queryFn: cashService.current,
    refetchInterval: 15_000,
  });
  const history = useQuery({
    queryKey: [...historyKey, page],
    queryFn: () => cashService.history(page),
    staleTime: 0,
    // A contingência cobre um turno inteiro aberto e fechado entre duas leituras.
    refetchInterval: ({ state }) => current.isError || state.status === "error" ? 15_000 : 120_000,
  });

  const shiftId = current.data === undefined ? undefined : current.data?.caixa.id ?? null;
  const previous = useRef(shiftId);
  useEffect(() => {
    if (shiftId === undefined) return;
    if (previous.current !== undefined && previous.current !== shiftId) {
      void client.invalidateQueries({ queryKey: historyKey });
    }
    previous.current = shiftId;
  }, [client, shiftId]);

  return { current, history };
}
