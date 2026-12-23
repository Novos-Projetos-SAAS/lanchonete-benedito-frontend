import { act, cleanup, renderHook } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, expect, it, vi } from "vitest";
import { cashService } from "@/services/cash-service";
import { useCashQueries } from "./use-cash-queries";

vi.mock("@/services/cash-service", () => ({
  cashService: { current: vi.fn(), history: vi.fn() },
}));

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.resetAllMocks();
});

const advance = (ms = 5) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });

function renderCash() {
  vi.useFakeTimers();
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  vi.mocked(cashService.current).mockResolvedValue(null);
  vi.mocked(cashService.history).mockImplementation(async (page) => ({
    items: [], pagination: { page, limit: 20, total: 0, total_pages: 0 },
  }));
  const hook = renderHook((page) => useCashQueries(page), {
    initialProps: 1,
    wrapper: ({ children }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>,
  });
  return { hook, client };
}

it("consulta o caixa a cada 15 s e o histórico uma vez a cada dois minutos", async () => {
  const { hook } = renderCash();
  await advance();
  await advance(120_000);
  expect(cashService.current).toHaveBeenCalledTimes(9);
  expect(cashService.history).toHaveBeenCalledTimes(2);
  hook.unmount();
  await advance(120_000);
  expect(cashService.current).toHaveBeenCalledTimes(9);
  expect(cashService.history).toHaveBeenCalledTimes(2);
});

it("revalida por mudança de turno, fechamento e paginação sem repetir por sangria", async () => {
  const { client, hook } = renderCash();
  await advance();
  const key = ["attendance", "cash", "current"];
  const update = async (id: string | null, revision: number) => {
    client.setQueryData(key, id ? { caixa: { id }, revisao_movimentos: revision } : null);
    await advance();
  };
  await update("1", 1);
  expect(cashService.history).toHaveBeenCalledTimes(2);
  await update("1", 2);
  expect(cashService.history).toHaveBeenCalledTimes(2);
  await update("2", 1);
  expect(cashService.history).toHaveBeenCalledTimes(3);
  await update(null, 0);
  expect(cashService.history).toHaveBeenCalledTimes(4);
  hook.rerender(2);
  await advance();
  expect(cashService.history).toHaveBeenLastCalledWith(2);
});

it("recupera o histórico após erro no intervalo original de 15 segundos", async () => {
  const { hook } = renderCash();
  await advance();
  expect(hook.result.current.history.isSuccess).toBe(true);
  vi.mocked(cashService.history).mockRejectedValueOnce(new Error("offline"));
  await act(async () => { await hook.result.current.history.refetch(); });
  await advance();
  expect(hook.result.current.history.isError).toBe(true);
  await advance(15_005);
  expect(cashService.history).toHaveBeenCalledTimes(3);
  expect(hook.result.current.history.isSuccess).toBe(true);
});
