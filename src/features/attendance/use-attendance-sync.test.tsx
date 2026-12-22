import { EventEmitter } from "node:events";
import { act, renderHook } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { expect, it, vi } from "vitest";
import { io } from "socket.io-client";
import { useAttendanceSync, useSearchTerm } from "./use-attendance-sync";

vi.mock("socket.io-client", () => ({ io: vi.fn() }));
vi.mock("@/lib/api-client", () => ({ API_REQUEST_BASE: "/api" }));
vi.mock("@/features/auth/auth-provider", () => ({
  useAuth: () => ({ user: { id: "7", nivel: "admin" } }),
}));

it("compartilha a conexão, reconcilia após queda e encerra ao sair", () => {
  const socket = Object.assign(new EventEmitter(), { connected: false, disconnect: vi.fn() });
  vi.mocked(io).mockReturnValue(socket as unknown as ReturnType<typeof io>);
  const client = new QueryClient();
  const invalidate = vi.spyOn(client, "invalidateQueries");
  const wrapper = ({ children }: { children: React.ReactNode }) =>
    <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  const first = renderHook(() => useAttendanceSync(), { wrapper });
  const second = renderHook(() => useAttendanceSync(), { wrapper });
  expect(io).toHaveBeenCalledTimes(1);
  expect(first.result.current.interval).toBe(15_000);
  act(() => { socket.connected = true; socket.emit("connect"); });
  expect(second.result.current.interval).toBe(60_000);
  vi.useFakeTimers();
  try {
    act(() => { socket.emit("modo_economico", 30_000); });
    expect(first.result.current.idleInterval).toBe(180_000);
    expect(second.result.current.emptyKitchenInterval).toBe(60_000);
    expect(second.result.current.kitchenInterval).toBe(30_000);
    expect(second.result.current.interval).toBe(60_000);
    act(() => { vi.advanceTimersByTime(30_000); });
    expect(second.result.current.idleInterval).toBe(60_000);
    act(() => { socket.emit("modo_economico", 300_000); socket.emit("modo_economico", 0); });
    expect(second.result.current.emptyKitchenInterval).toBe(30_000);
    act(() => { socket.emit("modo_economico", 300_000); });
    act(() => { socket.connected = false; socket.emit("disconnect"); });
    expect(second.result.current.idleInterval).toBe(15_000);
    act(() => { socket.connected = true; socket.emit("connect"); });
    expect(second.result.current.idleInterval).toBe(60_000);
  } finally {
    vi.useRealTimers();
  }
  invalidate.mockClear();
  act(() => { socket.emit("atendimento_atualizado"); });
  expect(invalidate).toHaveBeenCalledTimes(1);
  expect(invalidate).toHaveBeenCalledWith({ queryKey: ["attendance"] });
  first.unmount();
  expect(socket.disconnect).not.toHaveBeenCalled();
  act(() => { socket.connected = false; socket.emit("disconnect"); });
  expect(second.result.current.interval).toBe(15_000);
  invalidate.mockClear();
  act(() => { socket.connected = true; socket.emit("connect"); });
  expect(invalidate).toHaveBeenCalledWith({ queryKey: ["attendance"] });
  expect(invalidate).toHaveBeenCalledWith({ queryKey: ["admin-order"] });
  second.unmount();
  expect(socket.disconnect).toHaveBeenCalledTimes(1);
  expect(socket.listenerCount("atendimento_atualizado")).toBe(0);
});

it("agrupa a digitação antes de pesquisar", () => {
  vi.useFakeTimers();
  try {
    const hook = renderHook((value: string) => useSearchTerm(value), { initialProps: "" });
    hook.rerender("1");
    act(() => { vi.advanceTimersByTime(200); });
    hook.rerender("12");
    act(() => { vi.advanceTimersByTime(299); });
    expect(hook.result.current).toBe("");
    act(() => { vi.advanceTimersByTime(1); });
    expect(hook.result.current).toBe("12");
    hook.unmount();
  } finally {
    vi.useRealTimers();
  }
});
