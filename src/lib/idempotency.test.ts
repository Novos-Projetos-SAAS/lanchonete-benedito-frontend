import { beforeEach, describe, expect, it } from "vitest";
import { beginAttempt, clearAttempt, readAttempt } from "./idempotency";

describe("tentativas de pedido", () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it("só permite um envio pendente mesmo com dois cliques ou dados alterados", async () => {
    const first = await beginAttempt("web");
    const retry = await beginAttempt("web");
    expect(first.created).toBe(true);
    expect(retry.created).toBe(false);
    expect(retry.attempt.key).toBe(first.attempt.key);
    expect(readAttempt("web")).toEqual(first.attempt);
    clearAttempt("web", first.attempt.key);
    const next = await beginAttempt("web");
    expect(next.attempt.key).not.toBe(first.attempt.key);
    clearAttempt("web", first.attempt.key);
    expect(readAttempt("web")).toEqual(next.attempt);
  });

  it("separa clientes, operadores e sessões de trabalho", async () => {
    const attempts = await Promise.all(["web", "admin-1", "admin-2"].map((scope) => beginAttempt(scope)));
    expect(new Set(attempts.map(({ attempt }) => attempt.key)).size).toBe(3);
  });

  it("recupera a tentativa anterior sem guardar dados do cliente", () => {
    const key = crypto.randomUUID();
    sessionStorage.setItem("lanchonete-benedito.checkout.attempt", JSON.stringify({ key, body: "Dados pessoais", createdAt: new Date().toISOString() }));
    expect(readAttempt("web")?.key).toBe(key);
    expect(sessionStorage.getItem("lanchonete-benedito.checkout.attempt")).toBeNull();
    expect(JSON.stringify(localStorage)).not.toContain("Dados pessoais");
  });
});
