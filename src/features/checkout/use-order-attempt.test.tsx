import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError, apiRequest } from "@/lib/api-client";
import { beginAttempt, readAttempt } from "@/lib/idempotency";
import { useOrderAttempt } from "./use-order-attempt";

vi.mock("@/lib/api-client", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/lib/api-client")>(),
  apiRequest: vi.fn(),
}));

const confirmed = { estado: "CONFIRMADO", pedido_id: "123", codigo_acompanhamento: "a".repeat(32), status: "PENDENTE" };

afterEach(() => {
  cleanup();
  localStorage.clear();
  sessionStorage.clear();
  vi.resetAllMocks();
});

describe("recuperação do envio", () => {
  it.each(["web", "admin-7"])("reconecta %s e recupera sem reenviar o pedido", async (scope) => {
    const onConfirmed = vi.fn();
    const create = vi.fn().mockRejectedValue(new ApiError("Sem internet", 0, "NETWORK_ERROR"));
    const { result } = renderHook(() => useOrderAttempt(scope, onConfirmed));
    await act(async () => { await result.current.send(create); });
    const attempt = readAttempt(scope);
    expect(attempt?.key).toEqual(create.mock.calls[0][0]);
    expect(result.current.blocked).toBe(true);
    vi.mocked(apiRequest).mockResolvedValueOnce(confirmed);
    act(() => { window.dispatchEvent(new Event("online")); });
    await waitFor(() => expect(onConfirmed).toHaveBeenCalledWith(confirmed, attempt, true));
    expect(apiRequest).toHaveBeenCalledWith(scope === "web" ? "/pedidos/recuperar" : "/admin/pedidos/recuperar", expect.objectContaining({
      method: "POST", csrf: scope !== "web", headers: { "Idempotency-Key": attempt?.key },
    }));
    expect(create).toHaveBeenCalledTimes(1);
    expect(readAttempt(scope)).toBeNull();
  });

  it("só libera outro envio após o servidor encerrar a tentativa anterior", async () => {
    await beginAttempt("web");
    vi.mocked(apiRequest).mockResolvedValueOnce({ estado: "NAO_RECEBIDO" });
    const confirmedOrder = vi.fn();
    const { result } = renderHook(() => useOrderAttempt("web", confirmedOrder));
    await waitFor(() => expect(readAttempt("web")).toBeNull());
    expect(result.current.blocked).toBe(false);
    expect(confirmedOrder).not.toHaveBeenCalled();
  });
});
