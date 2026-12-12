"use client";

import { useMemo, useRef, type MouseEvent } from "react";
import { Button } from "@/components/ui";
import type { CashReportRow } from "@/types/cash";
import { cashCsv } from "./cash-rules";

const DOWNLOAD_COOLDOWN_MS = 2000;

export function CashCsvDownload({ enabled, rows, filename }: { enabled: boolean; rows: CashReportRow[]; filename: string }) {
  const lastDownload = useRef(-Infinity);
  const href = useMemo(() => enabled ? `data:text/csv;charset=utf-8,${encodeURIComponent("\ufeff" + cashCsv(rows))}` : "", [enabled, rows]);

  function guard(event: MouseEvent<HTMLAnchorElement>) {
    // A trava é síncrona: independe de renderizações e de eventos em sequência.
    const now = performance.now();
    if (!enabled || now - lastDownload.current < DOWNLOAD_COOLDOWN_MS) {
      event.preventDefault();
      return;
    }
    lastDownload.current = now;
  }

  if (!enabled) return <Button type="button" variant="secondary" disabled>Exportar CSV</Button>;

  // O navegador inicia o download diretamente; não dispare um segundo click().
  return <a className="button button--secondary button--md" href={href} download={filename} onClick={guard}>Exportar CSV</a>;
}
