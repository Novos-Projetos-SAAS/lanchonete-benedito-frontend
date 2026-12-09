import { ImageResponse } from "next/og";

export const runtime = "nodejs";
export const alt = "Lanchonete Benedito";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", height: "100%", width: "100%", background: "#000000", color: "#FEF0EF", fontFamily: "sans-serif", padding: 96, borderBottom: "24px solid #B80C09" }}>
      <div style={{ display: "flex", fontSize: 46, fontWeight: 700 }}>Lanchonete</div>
      <div style={{ display: "flex", fontSize: 120, fontWeight: 900, color: "#FFB100", letterSpacing: -5 }}>Benedito</div>
      <div style={{ display: "flex", fontSize: 34, marginTop: 24 }}>Cardápio e pedidos</div>
    </div>,
    size,
  );
}
