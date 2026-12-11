const LEGACY_KEY = "lanchonete-benedito.checkout.attempt";
const storageKey = (scope: string) => `${LEGACY_KEY}.${scope}`;

export interface CheckoutAttempt {
  key: string;
  createdAt: string;
  cartRevision?: string;
}

export function createIdempotencyKey() {
  return crypto.randomUUID();
}

export function readAttempt(scope: string): CheckoutAttempt | null {
  const stored = localStorage.getItem(storageKey(scope));
  const legacy = !stored && scope === "web" ? sessionStorage.getItem(LEGACY_KEY) : null;
  const raw = stored ?? legacy;
  if (!raw) return null;
  const { key, createdAt, cartRevision } = JSON.parse(raw);
  if (typeof key !== "string" || !key || !Number.isFinite(Date.parse(createdAt))) {
    throw new Error("Tentativa de pedido inválida.");
  }
  const attempt = { key, createdAt, cartRevision };
  if (legacy) {
    localStorage.setItem(storageKey(scope), JSON.stringify(attempt));
    sessionStorage.removeItem(LEGACY_KEY);
  }
  return attempt;
}

export async function beginAttempt(scope: string, cartRevision?: string) {
  function reserve() {
    const existing = readAttempt(scope);
    if (existing) return { created: false, attempt: existing };
    const now = new Date();
    const attempt = {
      key: `cp2.${now.getTime()}.${createIdempotencyKey()}`,
      createdAt: now.toISOString(),
      cartRevision,
    };
    localStorage.setItem(storageKey(scope), JSON.stringify(attempt));
    return { created: true, attempt };
  }
  return navigator.locks ? navigator.locks.request(storageKey(scope), reserve) : reserve();
}

export function clearAttempt(scope: string, key: string) {
  if (readAttempt(scope)?.key === key) localStorage.removeItem(storageKey(scope));
}

