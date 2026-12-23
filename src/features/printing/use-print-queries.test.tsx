import { EventEmitter } from "node:events";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, renderHook } from "@testing-library/react";
import { io } from "socket.io-client";
import { afterEach, expect, it, vi } from "vitest";
import { adminService } from "@/services/admin-service";
import type { AndroidPrintStatus } from "@/types/domain";
import { usePrintQueries } from "./use-print-queries";

vi.mock("socket.io-client", () => ({ io: vi.fn() }));
vi.mock("@/lib/api-client", () => ({ API_REQUEST_BASE: "/api" }));
vi.mock("@/features/auth/auth-provider", () => ({
  useAuth: () => ({ user: { id: "1", nivel: "admin" } }),
}));
vi.mock("@/services/admin-service", () => ({
  adminService: { printJobs: vi.fn(), androidPrintStatus: vi.fn() },
}));

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.resetAllMocks();
});

const advance = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });

async function panel(options: { pairing?: boolean; active?: boolean; pending?: boolean } = {}) {
  vi.useFakeTimers();
  const socket = Object.assign(new EventEmitter(), { connected: false, disconnect: vi.fn() });
  vi.mocked(io).mockReturnValue(socket as unknown as ReturnType<typeof io>);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  vi.mocked(adminService.androidPrintStatus).mockResolvedValue({
    configuracao: { metodo_impressao: "ANDROID_BLUETOOTH", imprimir_automaticamente: true, imprimir_pedidos_painel: true },
    dispositivos: options.active ? [{ status: "ATIVO" }] as AndroidPrintStatus["dispositivos"] : [],
    fila: options.pending ? { PENDENTE: 1 } : {},
  });
  vi.mocked(adminService.printJobs).mockResolvedValue({
    items: options.pending ? [{ id: "1", status: "PENDENTE" }] : [],
    pagination: { page: 1, limit: 10, total: 0, total_pages: 0 },
  });
  renderHook(() => usePrintQueries("", 1, !!options.pairing), {
    wrapper: ({ children }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>,
  });
  await advance(5);
  act(() => { socket.connected = true; socket.emit("connect"); });
  return socket;
}

it("reduz consultas ociosas e reconcilia eventos, queda e reconexão", async () => {
  const socket = await panel();
  await advance(180_000);
  expect(adminService.androidPrintStatus).toHaveBeenCalledTimes(4);
  expect(adminService.printJobs).toHaveBeenCalledTimes(3);
  act(() => { socket.emit("impressao_disponivel"); });
  await advance(5);
  expect(adminService.androidPrintStatus).toHaveBeenCalledTimes(5);
  expect(adminService.printJobs).toHaveBeenCalledTimes(4);
  act(() => { socket.connected = false; socket.emit("disconnect"); });
  await advance(45_005);
  expect(adminService.androidPrintStatus).toHaveBeenCalledTimes(6);
  expect(adminService.printJobs).toHaveBeenCalledTimes(5);
  act(() => { socket.connected = true; socket.emit("connect"); });
  await advance(5);
  expect(adminService.androidPrintStatus).toHaveBeenCalledTimes(7);
  expect(adminService.printJobs).toHaveBeenCalledTimes(6);
});

it("preserva acompanhamento de aparelhos ativos", async () => {
  await panel({ active: true });
  await advance(30_005);
  expect(adminService.androidPrintStatus).toHaveBeenCalledTimes(2);
});

it.each([{ pairing: true }, { pending: true }])("preserva acompanhamento de pareamento ou trabalho %o", async (options) => {
  await panel(options);
  await advance(20_005);
  expect(adminService.androidPrintStatus).toHaveBeenCalledTimes(2);
  expect(adminService.printJobs).toHaveBeenCalledTimes("pending" in options ? 2 : 1);
});
