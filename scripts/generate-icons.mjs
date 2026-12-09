import sharp from "sharp";
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const target = path.join(root, "public", "icons");
const source = path.join(target, "icon-source.svg");
await mkdir(target, { recursive: true });

for (const size of [192, 512]) {
  await sharp(source).resize(size, size).png().toFile(path.join(target, "icon-" + size + ".png"));
}
await sharp(source).resize(342, 342)
  .extend({ top: 85, bottom: 85, left: 85, right: 85, background: "#000000" })
  .png().toFile(path.join(target, "icon-maskable-512.png"));

const favicon = await sharp(source).resize(48, 48).png().toBuffer();
await writeFile(path.join(target, "favicon-48.png"), favicon);
const icoHeader = Buffer.alloc(22);
icoHeader.writeUInt16LE(1, 2);
icoHeader.writeUInt16LE(1, 4);
icoHeader.writeUInt8(48, 6);
icoHeader.writeUInt8(48, 7);
icoHeader.writeUInt16LE(1, 10);
icoHeader.writeUInt16LE(32, 12);
icoHeader.writeUInt32LE(favicon.length, 14);
icoHeader.writeUInt32LE(icoHeader.length, 18);
await writeFile(path.join(root, "src", "app", "favicon.ico"), Buffer.concat([icoHeader, favicon]));

console.log("Ícones da Lanchonete Benedito gerados.");
