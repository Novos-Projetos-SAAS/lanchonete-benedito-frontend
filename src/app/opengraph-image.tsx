import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { STORE_MARK, STORE_NAME } from "@/lib/brand";

export const runtime = "nodejs";
export const alt = STORE_NAME;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OpenGraphImage() {
  const mark = await readFile(join(process.cwd(), "public", STORE_MARK));
  return new ImageResponse(
    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 48, height: "100%", width: "100%", background: "#080812", color: "#fffaf3", fontFamily: "sans-serif", borderBottom: "12px solid #eeb83f" }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- ImageResponse rasteriza esta marca no servidor. */}
      <img src={`data:image/png;base64,${mark.toString("base64")}`} width={220} height={220} alt="" />
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", fontSize: 88, fontWeight: 900 }}>{STORE_NAME}</div>
        <div style={{ display: "flex", fontSize: 34, marginTop: 12 }}>Cardápio e pedidos</div>
      </div>
    </div>,
    size,
  );
}
