import { describe, expect, it } from "vitest";
import { nextKitchenAction } from "./kitchen-rules";
describe("produção presencial", () => {
  it("avança uma etapa por vez e usa rótulos próprios de atendimento", () => {
    expect(nextKitchenAction.PENDENTE.status).toBe("EM_PREPARO");
    expect(nextKitchenAction.EM_PREPARO.status).toBe("PRONTO_PARA_RETIRADA");
    expect(nextKitchenAction.PRONTO_PARA_RETIRADA).toEqual({ status: "ENTREGUE", label: "Confirmar servido" });
  });
});
