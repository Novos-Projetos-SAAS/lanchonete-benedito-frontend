import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";
import { adminService } from "@/services/admin-service";
import { PrintingPage } from "./printing-page";

vi.mock("@/features/auth/auth-provider", () => ({
  useAuth: () => ({ user: { id: "1" }, hasPermission: () => true }),
}));
vi.mock("@/components/ui/toast", () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock("@/services/admin-service", () => ({
  adminService: { printJobs: vi.fn(), androidPrintStatus: vi.fn(), requestPrint: vi.fn() },
}));

function renderQueue(atrasos?: { pendentes: number; processamento_vencido: number }) {
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
  client.setQueryData(["android-print-status"], {
    configuracao: { metodo_impressao: "AGENTE_LEGADO" }, dispositivos: [], fila: { PENDENTE: 15 }, atrasos,
  });
  client.setQueryData(["print-jobs", "", 1], { items: [], pagination: { total: 0, total_pages: 0 } });
  return render(<QueryClientProvider client={client}><PrintingPage /></QueryClientProvider>);
}

describe("alerta de impressão", () => {
  it("usa os números da fila completa sem disparar nova impressão", () => {
    renderQueue({ pendentes: 3, processamento_vencido: 1 });
    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("3 impressões aguardam há pelo menos 5 minutos");
    expect(alert).toHaveTextContent("1 impressão passou do prazo de processamento");
    expect(adminService.requestPrint).not.toHaveBeenCalled();
  });

  it.each([undefined, { pendentes: 0, processamento_vencido: 0 }])("omite o aviso sem atrasos confirmados", (delays) => {
    renderQueue(delays);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
