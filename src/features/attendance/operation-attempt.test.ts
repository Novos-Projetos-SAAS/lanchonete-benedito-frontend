// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { attemptScope, clearAttempt, readAttempt, saveAttempt, closeAttempt, launchAttempt, moveAttempt } from "./operation-attempt";
const body = { chave: "ed7c8549-a57d-4666-80e2-426cf467d925", versao: 3, pagamentos: [{ metodo_pagamento_id: "1", valor: "20.00" }] };
afterEach(() => sessionStorage.clear());
describe("retomada de operações", () => {
  it("reenvia a mesma composição da pizza depois de recarregar", () => {
    const scope = attemptScope("1", "launch", "5");
    const pizza = { chave: body.chave, versao: 3, itens: [{ produto_id: "10", segundo_sabor_id: "11", quantidade: 1, adicionais: [] }] };
    expect(saveAttempt(scope, pizza)).toBe(true);
    expect(readAttempt(scope, launchAttempt)).toEqual(pizza);
  });
  it("preserva a mesma chave e dados ao remontar a tela, sem sobrescrever uma tentativa", () => {
    const scope = attemptScope("1", "close", "5");
    expect(saveAttempt(scope, body)).toBe(true);
    expect(readAttempt(scope, closeAttempt)).toEqual(body);
    expect(saveAttempt(scope, { ...body, chave: "fd7c8549-a57d-4666-80e2-426cf467d925" })).toBe(false);
    clearAttempt(scope, "outra");
    expect(readAttempt(scope, closeAttempt)).toEqual(body);
    clearAttempt(scope, body.chave);
    expect(readAttempt(scope, closeAttempt)).toBeNull();
  });
  it("isola usuário, comanda e tipo de operação e rejeita dados inválidos", () => {
    const scope = attemptScope("1", "close", "5");
    expect(saveAttempt(scope, body)).toBe(true);
    expect(readAttempt(attemptScope("2", "close", "5"), closeAttempt)).toBeNull();
    expect(readAttempt(attemptScope("1", "close", "6"), closeAttempt)).toBeNull();
    expect(readAttempt(scope, moveAttempt)).toBeNull();
    expect(saveAttempt(null, body)).toBe(false);
  });
});
