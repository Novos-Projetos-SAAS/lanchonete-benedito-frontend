import type { ErrorEnvelope, SuccessEnvelope } from "@/types/api";
import { resolveApiConnection } from "./api-url";

const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:3333/api/v1").replace(/\/$/, "");
const { apiBase: API_REQUEST_BASE } = resolveApiConnection(
  API_URL,
  process.env.NEXT_PUBLIC_SITE_URL,
  process.env.NEXT_PUBLIC_API_SAME_ORIGIN === "true",
);
const DEFAULT_TIMEOUT = 15_000;
export const SESSION_EXPIRED_EVENT = "lanchonete-benedito:session-expired";

let csrfToken: string | null = null;
let csrfPromise: Promise<string> | null = null;
let refreshPromise: Promise<boolean> | null = null;
const REFRESH_PENDING = "castro-pires:refresh-pending";
let pendingInMemory = false;

function setRefreshPending(pending: boolean) {
  try {
    if (pending) window.localStorage.setItem(REFRESH_PENDING, "1");
    else window.localStorage.removeItem(REFRESH_PENDING);
    pendingInMemory = false;
  } catch {
    pendingInMemory = pending;
  }
}

function isRefreshPending() {
  try {
    return pendingInMemory || window.localStorage.getItem(REFRESH_PENDING) === "1";
  } catch {
    return pendingInMemory;
  }
}

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code: string,
    public readonly requestId?: string,
    public readonly details?: ErrorEnvelope["details"],
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export interface ApiRequestOptions extends Omit<RequestInit, "body"> {
  body?: unknown;
  timeout?: number;
  csrf?: boolean;
  retryAuth?: boolean;
  raw?: boolean;
}

function isBodyInit(value: unknown): value is BodyInit {
  return typeof value === "string" || value instanceof FormData || value instanceof Blob || value instanceof URLSearchParams;
}

async function parseError(response: Response): Promise<ApiError> {
  let payload: Partial<ErrorEnvelope> = {};
  try {
    payload = (await response.json()) as ErrorEnvelope;
  } catch {
    // Respostas de infraestrutura podem não ser JSON.
  }
  const fallbackByStatus: Record<number, string> = {
    400: "Não foi possível processar os dados enviados.", 401: "Sua sessão expirou. Entre novamente.",
    403: "Você não tem permissão para realizar esta ação.", 404: "O registro solicitado não foi encontrado.",
    409: "A operação conflita com o estado atual do registro.", 413: "O conteúdo enviado excede o limite permitido.",
    422: "Revise os campos informados.", 429: "Muitas tentativas. Aguarde um momento e tente novamente.",
    500: "Ocorreu uma falha no servidor. Tente novamente.", 502: "O serviço está temporariamente indisponível.",
    503: "O serviço está temporariamente indisponível.", 504: "O serviço demorou para responder. Tente novamente.",
  };
  const message = typeof payload.message === "string" && payload.message.trim() ? payload.message.trim() : (fallbackByStatus[response.status] || (response.status >= 500 ? fallbackByStatus[500] : "Não foi possível concluir a solicitação."));
  const code = typeof payload.code === "string" && /^[A-Z0-9_]{2,100}$/.test(payload.code) ? payload.code : `HTTP_${response.status}`;
  const requestId = typeof payload.request_id === "string" ? payload.request_id.slice(0, 100) : undefined;
  const details = Array.isArray(payload.details) ? payload.details.filter((detail) => detail && typeof detail.path === "string" && typeof detail.message === "string").map((detail) => ({ path: detail.path!.slice(0, 200), message: detail.message!.slice(0, 500) })) : undefined;
  return new ApiError(
    message,
    response.status,
    code,
    requestId,
    details,
  );
}

async function fetchWithTimeout(path: string, options: ApiRequestOptions = {}) {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), options.timeout ?? DEFAULT_TIMEOUT);
  const headers = new Headers(options.headers);
  const body = options.body == null ? undefined : isBodyInit(options.body) ? options.body : JSON.stringify(options.body);
  if (body && !(body instanceof FormData) && !headers.has("content-type")) headers.set("content-type", "application/json");
  try {
    const rotating = path === "/auth/refresh" && options.method === "POST";
    // Persistir antes do envio também cobre abas encerradas antes de receber o cookie.
    if (rotating) setRefreshPending(true);
    const response = await fetch(`${API_REQUEST_BASE}${path}`, {
      ...options,
      body,
      headers,
      credentials: "include",
      signal: controller.signal,
      cache: "no-store",
    });
    const confirmed = response.ok && (path === "/auth/me" || path === "/auth/login");
    if (confirmed || (rotating && response.status < 500 && response.status !== 408)) setRefreshPending(false);
    return response;
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw new ApiError("O servidor demorou para responder. Tente novamente.", 408, "REQUEST_TIMEOUT");
    }
    throw new ApiError("Não foi possível conectar ao servidor. Verifique sua internet e tente novamente.", 0, "NETWORK_ERROR");
  } finally {
    window.clearTimeout(timeoutId);
  }
}

export async function getCsrfToken(force = false): Promise<string> {
  if (csrfToken && !force) return csrfToken;
  if (!csrfPromise) {
    csrfPromise = (async () => {
      const response = await fetchWithTimeout("/auth/csrf", { method: "GET", retryAuth: false });
      if (!response.ok) throw await parseError(response);
      const envelope = (await response.json()) as SuccessEnvelope<{ csrf_token: string }>;
      csrfToken = envelope.data.csrf_token;
      return csrfToken;
    })().finally(() => {
      csrfPromise = null;
    });
  }
  return csrfPromise;
}

async function sendRequest(path: string, options: ApiRequestOptions) {
  const method = (options.method || "GET").toUpperCase();
  if (!options.csrf || ["GET", "HEAD", "OPTIONS"].includes(method)) return fetchWithTimeout(path, options);
  const headers = new Headers(options.headers);
  headers.set("x-csrf-token", await getCsrfToken());
  const response = await fetchWithTimeout(path, { ...options, headers });
  // INVALID_CSRF é emitido antes de executar o controller da mutação.
  if (response.status !== 403 || (await parseError(response.clone())).code !== "INVALID_CSRF") return response;
  headers.set("x-csrf-token", await getCsrfToken(true));
  return fetchWithTimeout(path, { ...options, headers });
}

async function hasActiveSession() {
  const response = await fetchWithTimeout("/auth/me", { method: "GET", retryAuth: false });
  if (response.status === 401) return false;
  if (!response.ok) throw await parseError(response);
  return true;
}

async function rotateSession() {
  try {
    const response = await sendRequest("/auth/refresh", { method: "POST", csrf: true, retryAuth: false });
    if (response.status === 401) {
      clearCsrfToken();
      return false;
    }
    if (!response.ok) throw await parseError(response);
    return true;
  } catch (error) {
    // O servidor pode já ter girado o cookie. Nunca reenviar o refresh às cegas.
    if (error instanceof ApiError && [0, 408].includes(error.status) && isRefreshPending()) return hasActiveSession();
    throw error;
  }
}

async function refreshAcrossTabs(): Promise<boolean> {
  if (!navigator.locks) return isRefreshPending() ? hasActiveSession() : rotateSession();
  return await navigator.locks.request("castro-pires:session-refresh", async () => {
    // Outra aba pode ter renovado a sessão enquanto aguardávamos o bloqueio.
    if (await hasActiveSession()) return true;
    if (isRefreshPending()) return false;
    return rotateSession();
  });
}

async function refreshSession() {
  if (!refreshPromise) {
    refreshPromise = refreshAcrossTabs().finally(() => {
      refreshPromise = null;
    });
  }
  return refreshPromise;
}

function notifySessionExpired() {
  window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
}

function canRefreshPath(path: string) {
  return !["/auth/login", "/auth/refresh", "/auth/logout", "/auth/logout-all", "/auth/csrf"].includes(path);
}

export async function apiRequest<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  let response = await sendRequest(path, options);
  const canRefresh = options.retryAuth !== false && response.status === 401 && canRefreshPath(path);
  if (canRefresh) {
    if (await refreshSession()) {
      response = await sendRequest(path, { ...options, retryAuth: false });
      if (response.status === 401) notifySessionExpired();
    } else {
      notifySessionExpired();
    }
  }
  if (!response.ok) throw await parseError(response);
  if (options.raw) return response as T;
  if (response.status === 204) return null as T;
  const envelope = (await response.json()) as SuccessEnvelope<T>;
  return envelope.data;
}

export function clearCsrfToken() {
  csrfToken = null;
}

export function isVersionConflict(error: unknown) {
  return error instanceof ApiError && error.status === 409 && error.code === "ORDER_VERSION_CONFLICT";
}

export { API_URL, API_REQUEST_BASE };

