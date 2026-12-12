import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { CashReportRow } from "@/types/cash";
import { CashCsvDownload } from "./cash-csv-download";

const rows: CashReportRow[] = [{ dia: "2026-12-11", tipo: "RECEBIMENTO", origem: "COMANDA", metodo: "DINHEIRO", vinculado: true, quantidade: "1", valor: "85.00" }];

describe("exportação CSV do caixa", () => {
  it("não permite exportar antes de consultar", () => {
    render(<CashCsvDownload enabled={false} rows={rows} filename="recebimentos.csv" />);
    expect(screen.getByRole("button", { name: "Exportar CSV" })).toBeDisabled();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });

  it("usa um único download nativo e bloqueia cinco cliques consecutivos", () => {
    const clock = vi.spyOn(performance, "now").mockReturnValue(100);
    const synthetic = vi.spyOn(HTMLAnchorElement.prototype, "click");
    const { rerender } = render(<CashCsvDownload enabled rows={rows} filename="recebimentos.csv" />);
    const anchor = screen.getByRole("link", { name: "Exportar CSV" });
    expect(anchor).toHaveAttribute("download", "recebimentos.csv");
    expect(decodeURIComponent(anchor.getAttribute("href")!)).toContain('"85,00"');
    const allowed: boolean[] = [];
    const observe = (event: Event) => {
      allowed.push(!event.defaultPrevented);
      event.preventDefault(); // Evita navegar no jsdom depois de observar a trava.
    };
    document.addEventListener("click", observe);
    try {
      for (let index = 0; index < 5; index += 1) fireEvent.click(anchor);
      expect(allowed).toEqual([true, false, false, false, false]);
      rerender(<CashCsvDownload enabled rows={[...rows]} filename="recebimentos.csv" />);
      fireEvent.click(screen.getByRole("link"));
      expect(allowed.at(-1)).toBe(false);
      clock.mockReturnValue(2200);
      fireEvent.click(screen.getByRole("link"));
      expect(allowed.at(-1)).toBe(true);
      expect(synthetic).not.toHaveBeenCalled();
    } finally { document.removeEventListener("click", observe); }
  });
});
