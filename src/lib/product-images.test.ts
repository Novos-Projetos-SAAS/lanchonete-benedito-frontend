import { describe, expect, it } from "vitest";
import { resolveProductImage } from "@/lib/product-images";

describe("imagens do cardápio", () => {
  it("usa a imagem cadastrada, sem espaços externos", () => {
    const product = { nome: "Barca P", descricao: null, imagem_url: " https://cdn.example.invalid/barca.webp " };
    expect(resolveProductImage(product)).toBe("https://cdn.example.invalid/barca.webp");
  });

  it.each(["Crepe", "Barca P", "Barca M - Copo de Crepes", "Barca G"])(
    "usa o estado sem imagem para %s sem cadastro",
    (nome) => {
      expect(resolveProductImage({ nome, descricao: null, imagem_url: null })).toBeNull();
    },
  );
});
