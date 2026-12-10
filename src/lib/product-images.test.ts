import { describe, expect, it } from "vitest";
import { resolveProductImage } from "@/lib/product-images";

describe("imagens do cardápio", () => {
  it("usa a imagem cadastrada, sem espaços externos", () => {
    const product = { nome: "X-Salada", descricao: null, imagem_url: " https://cdn.example.invalid/x-salada.webp " };
    expect(resolveProductImage(product)).toBe("https://cdn.example.invalid/x-salada.webp");
  });

  it.each([null, undefined, "", "  "])("usa o estado sem imagem com URL %j", (imagem_url) => {
    expect(resolveProductImage({ nome: "X-Salada", descricao: null, imagem_url })).toBeNull();
  });
});
