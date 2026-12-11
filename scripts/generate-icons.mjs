import sharp from "sharp";
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const target = path.join(root, "public", "icons");
const source = path.join(target, "cp-mark.png");
const background = "#080812";
const renderIcon = (size) => sharp(source).resize(size, size, { fit: "contain" }).flatten({ background });
await mkdir(target, { recursive: true });

for (const size of [192, 512]) {
  await renderIcon(size).png().toFile(path.join(target, "icon-" + size + ".png"));
}
await renderIcon(342)
  .extend({ top: 85, bottom: 85, left: 85, right: 85, background })
  .png().toFile(path.join(target, "icon-maskable-512.png"));
await renderIcon(512).png().toFile(path.join(root, "src", "app", "icon.png"));

const faviconPng = await renderIcon(48).png().toBuffer();
await writeFile(path.join(target, "favicon-48.png"), faviconPng);
// O Turbopack exige PNG RGBA para a entrada de 32 bits do ICO.
const favicon = await sharp(faviconPng).ensureAlpha().png().toBuffer();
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

console.log("Ícones da Castro Pires gerados.");
