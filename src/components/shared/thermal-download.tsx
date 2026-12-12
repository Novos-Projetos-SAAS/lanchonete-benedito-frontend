"use client";
import { useId, useState } from "react";
import { Field, Select } from "@/components/ui";
import { PdfDownload } from "./pdf-download";

export function ThermalDownload({ load, filename, disabled = false }: { load: (width: "58" | "80") => Promise<Response>; filename: string; disabled?: boolean }) {
  const [width, setWidth] = useState<"58" | "80">("80");
  const id = useId();
  return <div className="stack">
    <Field label="Largura da bobina" htmlFor={id}><Select id={id} value={width} onChange={event => setWidth(event.target.value === "58" ? "58" : "80")}><option value="80">80 mm</option><option value="58">58 mm</option></Select></Field>
    <PdfDownload load={() => load(width)} filename={`${filename}-${width}mm.pdf`} label="Baixar comprovante térmico" disabled={disabled} />
    <p className="muted">Abra o PDF e imprima na impressora térmica em tamanho real (100%), com a bobina correspondente. Documento não fiscal.</p>
  </div>;
}
