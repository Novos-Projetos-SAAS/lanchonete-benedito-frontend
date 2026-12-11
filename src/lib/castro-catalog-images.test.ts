import { createHash } from "node:crypto";
import { readFile, stat } from "node:fs/promises";
import { resolve, relative } from "node:path";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { resolveProductImage } from "@/lib/product-images";

interface ImageEntry {
  categoria: string;
  categoriaCadastro: string;
  nome: string;
  nomeCadastro: string;
  tipo: string;
  arquivo: string;
  urlPath: string;
  imagem_url: string | null;
  status: "pronta" | "pendente";
  dimensoes: { largura: number; altura: number } | null;
  bytes: number | null;
  sha256: string | null;
  origem: string | null;
  motivoPendencia?: string;
}
interface Manifest {
  baseUrl: string;
  total: number;
  prontas: number;
  pendentes: number;
  produtos: ImageEntry[];
}

const root = process.cwd();
const manifest = JSON.parse(await readFile(resolve(root, "docs/catalogo-imagens.json"), "utf8")) as Manifest;

describe("catálogo de imagens Castro Pires", () => {
  it("cobre 45 cadastros sem associações ou caminhos duplicados", () => {
    expect(manifest.total).toBe(45);
    expect(manifest.produtos).toHaveLength(45);
    expect(manifest.prontas + manifest.pendentes).toBe(45);
    expect(new Set(manifest.produtos.map((item) => JSON.stringify([item.categoriaCadastro, item.nomeCadastro]))).size).toBe(45);
    expect(new Set(manifest.produtos.map((item) => item.urlPath)).size).toBe(45);
    expect(manifest.produtos.filter((item) => item.status === "pronta")).toHaveLength(manifest.prontas);
    expect(manifest.produtos.filter((item) => item.status === "pendente")).toHaveLength(manifest.pendentes);
  });

  it("valida os WebP reais, metadados, hash e URL dos itens prontos", async () => {
    for (const item of manifest.produtos) {
      const file = resolve(root, item.arquivo);
      expect(relative(root, file).startsWith("..")).toBe(false);
      expect(item.arquivo).toBe("public" + item.urlPath);
      if (item.status === "pendente") {
        expect(item.imagem_url).toBeNull();
        expect(item.motivoPendencia).toBeTruthy();
        await expect(stat(file)).rejects.toThrow();
        expect(resolveProductImage({ nome: item.nomeCadastro, descricao: null, imagem_url: item.imagem_url })).toBeNull();
        continue;
      }
      const bytes = await readFile(file);
      const image = await sharp(bytes).metadata();
      expect(image.format).toBe("webp");
      expect([image.width, image.height]).toEqual([1200, 1200]);
      expect(item.dimensoes).toEqual({ largura: 1200, altura: 1200 });
      expect(item.bytes).toBe(bytes.length);
      expect(item.sha256).toBe(createHash("sha256").update(bytes).digest("hex"));
      expect(item.origem).toContain("geração própria");
      const url = new URL(item.imagem_url!);
      expect(url.origin).toBe(manifest.baseUrl);
      expect(url.pathname).toBe(item.urlPath);
      expect(url.protocol).toBe("https:");
      expect(resolveProductImage({ nome: item.nomeCadastro, descricao: null, imagem_url: item.imagem_url })).toBe(item.imagem_url);
    }
  });
});
