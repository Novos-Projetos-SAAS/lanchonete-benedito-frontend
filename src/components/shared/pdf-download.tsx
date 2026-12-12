"use client";
import { useRef, useState } from "react";
import { Button } from "@/components/ui";
import { apiErrorMessage } from "@/lib/api-errors";

export function PdfDownload({ load, filename, disabled = false, label = "Exportar PDF" }: { load: () => Promise<Response>; filename: string; disabled?: boolean; label?: string }) {
  const busy = useRef(false);
  const last = useRef(-Infinity);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  async function download() {
    if (disabled || busy.current || performance.now() - last.current < 2000) return;
    busy.current = true; setLoading(true); setError("");
    try {
      const response = await load();
      const blob = await response.blob();
      if (!blob.type.startsWith("application/pdf")) throw new Error("PDF inválido");
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url; anchor.download = filename;
      try { document.body.appendChild(anchor); anchor.click(); last.current = performance.now(); }
      finally { anchor.remove(); window.setTimeout(() => URL.revokeObjectURL(url), 3000); }
    } catch (cause) { setError(apiErrorMessage(cause, "Não foi possível exportar o PDF.")); }
    finally { busy.current = false; setLoading(false); }
  }
  return <div><Button type="button" variant="secondary" loading={loading} disabled={disabled} onClick={() => void download()}>{label}</Button>{error && <p role="alert">{error}</p>}</div>;
}
