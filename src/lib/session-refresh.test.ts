import { afterEach, describe, expect, it, vi } from "vitest";
import { apiRequest, clearCsrfToken, SESSION_EXPIRED_EVENT } from "./api-client";

const success = (data: object = {}) => Response.json({ data });
const expired = () => Response.json({ code: "INVALID_SESSION" }, { status: 401 });
const csrf = () => success({ csrf_token: "csrf" });

describe("renovação da sessão", () => {
  const onExpired = vi.fn();
  afterEach(() => {
    window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired);
    onExpired.mockClear();
    clearCsrfToken();
    vi.unstubAllGlobals();
  });

  it("serializa abas independentes e consulta a sessão antes de girar o cookie compartilhado", async () => {
    vi.resetModules();
    const otherTab = await import("./api-client");
    let queue = Promise.resolve();
    const request = vi.fn((_name: string, run: () => Promise<void>) => {
      const result = queue.then(run);
      queue = result.then(() => undefined, () => undefined);
      return result;
    });
    vi.stubGlobal("navigator", { locks: { request } });
    let rotations = 0;
    vi.stubGlobal("fetch", vi.fn(async (url: string) => {
      if (url.endsWith("/auth/csrf")) return csrf();
      if (url.endsWith("/auth/refresh")) {
        rotations++;
        return success();
      }
      return rotations ? success({ id: "1" }) : expired();
    }));
    const result = await Promise.all([apiRequest("/auth/me"), otherTab.apiRequest("/auth/me")]);
    expect(result).toEqual([{ id: "1" }, { id: "1" }]);
    expect(rotations).toBe(1);
    expect(request).toHaveBeenCalledTimes(2);
    expect(request.mock.calls[0][0]).toBe(request.mock.calls[1][0]);
  });

  it.each([429, 503])("preserva o erro HTTP %i de refresh sem encerrar a sessão", async (status) => {
    window.addEventListener(SESSION_EXPIRED_EVENT, onExpired);
    const mock = vi.fn().mockResolvedValueOnce(expired()).mockResolvedValueOnce(csrf())
      .mockResolvedValueOnce(Response.json({}, { status }));
    vi.stubGlobal("fetch", mock);
    await expect(apiRequest("/auth/me")).rejects.toMatchObject({ status });
    expect(onExpired).not.toHaveBeenCalled();
    expect(mock).toHaveBeenCalledTimes(3);
  });

  it("confirma com GET se o cookie chegou após perda da resposta, sem repetir o refresh", async () => {
    window.addEventListener(SESSION_EXPIRED_EVENT, onExpired);
    const mock = vi.fn().mockResolvedValueOnce(expired()).mockResolvedValueOnce(csrf())
      .mockRejectedValueOnce(new TypeError("offline")).mockResolvedValueOnce(success({ id: "1" }))
      .mockResolvedValueOnce(success({ id: "1" }));
    vi.stubGlobal("fetch", mock);
    await expect(apiRequest("/auth/me")).resolves.toEqual({ id: "1" });
    expect(mock.mock.calls.filter(([url]) => url.endsWith("/auth/refresh"))).toHaveLength(1);
    expect(mock.mock.calls[3][0]).toMatch(/\/auth\/me$/);
    expect(onExpired).not.toHaveBeenCalled();
  });

  it("não repete a mutação nem emite expiração se a conexão cair no refresh", async () => {
    window.addEventListener(SESSION_EXPIRED_EVENT, onExpired);
    const mock = vi.fn().mockResolvedValueOnce(csrf()).mockResolvedValueOnce(expired())
      .mockRejectedValue(new TypeError("offline"));
    vi.stubGlobal("fetch", mock);
    await expect(apiRequest("/admin/teste", { method: "PATCH", csrf: true })).rejects.toMatchObject({ code: "NETWORK_ERROR" });
    expect(mock.mock.calls.filter(([url]) => url.endsWith("/admin/teste"))).toHaveLength(1);
    expect(onExpired).not.toHaveBeenCalled();
  });

  it.each(["/auth/login", "/auth/me"])("impede replay em outra aba após queda de rede até confirmar %s", async (confirmation) => {
    window.addEventListener(SESSION_EXPIRED_EVENT, onExpired);
    const disconnected = vi.fn().mockResolvedValueOnce(expired()).mockResolvedValueOnce(csrf())
      .mockRejectedValue(new TypeError("offline"));
    vi.stubGlobal("fetch", disconnected);
    await expect(apiRequest("/auth/me")).rejects.toMatchObject({ code: "NETWORK_ERROR" });
    expect(onExpired).not.toHaveBeenCalled();

    vi.resetModules();
    const otherTab = await import("./api-client");
    const useLocks = confirmation === "/auth/login";
    if (useLocks) vi.stubGlobal("navigator", { locks: { request: (_name: string, run: () => Promise<boolean>) => run() } });
    const reconnected = vi.fn(async (url: string) => url.endsWith("/auth/csrf") ? csrf() : expired());
    vi.stubGlobal("fetch", reconnected);
    await expect(otherTab.apiRequest("/admin/teste")).rejects.toMatchObject({ status: 401 });
    expect(reconnected.mock.calls.map(([url]) => url)).toEqual([expect.stringMatching(/\/admin\/teste$/), expect.stringMatching(/\/auth\/me$/)]);
    expect(onExpired).toHaveBeenCalledTimes(1);

    await expect(otherTab.apiRequest("/auth/login", { method: "POST" })).rejects.toMatchObject({ status: 401 });
    await expect(otherTab.apiRequest("/auth/me")).rejects.toMatchObject({ status: 401 });
    expect(reconnected.mock.calls.some(([url]) => url.endsWith("/auth/refresh"))).toBe(false);

    reconnected.mockResolvedValueOnce(success({ id: "1" }));
    await otherTab.apiRequest(confirmation, { method: confirmation === "/auth/login" ? "POST" : "GET" });
    reconnected.mockResolvedValueOnce(expired());
    if (useLocks) reconnected.mockResolvedValueOnce(expired());
    reconnected.mockResolvedValueOnce(csrf())
      .mockResolvedValueOnce(success()).mockResolvedValueOnce(success({ id: "1" }));
    await expect(otherTab.apiRequest("/auth/me")).resolves.toEqual({ id: "1" });
    expect(reconnected.mock.calls.filter(([url]) => url.endsWith("/auth/refresh"))).toHaveLength(1);
  });

  it("pede login local quando o servidor confirma o 401 após a perda da resposta do refresh", async () => {
    window.addEventListener(SESSION_EXPIRED_EVENT, onExpired);
    const mock = vi.fn().mockResolvedValueOnce(expired()).mockResolvedValueOnce(csrf())
      .mockRejectedValueOnce(new TypeError("offline")).mockResolvedValueOnce(expired());
    vi.stubGlobal("fetch", mock);
    await expect(apiRequest("/auth/me")).rejects.toMatchObject({ status: 401 });
    expect(onExpired).toHaveBeenCalledTimes(1);
    expect(mock.mock.calls.filter(([url]) => url.endsWith("/auth/refresh"))).toHaveLength(1);
  });

  it("recupera o CSRF vencido somente após a rejeição explícita do middleware", async () => {
    const mock = vi.fn().mockResolvedValueOnce(csrf())
      .mockResolvedValueOnce(Response.json({ code: "INVALID_CSRF" }, { status: 403 }))
      .mockResolvedValueOnce(success({ csrf_token: "novo" })).mockResolvedValueOnce(success({ ok: true }));
    vi.stubGlobal("fetch", mock);
    await expect(apiRequest("/admin/teste", { method: "POST", csrf: true })).resolves.toEqual({ ok: true });
    expect(mock.mock.calls[3][1].headers.get("x-csrf-token")).toBe("novo");
  });

  it("não repete uma mutação rejeitada por falta de permissão", async () => {
    const mock = vi.fn().mockResolvedValueOnce(csrf())
      .mockResolvedValueOnce(Response.json({ code: "FORBIDDEN" }, { status: 403 }));
    vi.stubGlobal("fetch", mock);
    await expect(apiRequest("/admin/teste", { method: "POST", csrf: true })).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(mock).toHaveBeenCalledTimes(2);
  });
});
