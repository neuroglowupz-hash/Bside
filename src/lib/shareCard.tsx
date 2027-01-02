import { ImageResponse } from "next/og";

/** The picture shown under a link to the front page or the quiz maker. */
export const SHARE_SIZE = { width: 1200, height: 630 };

export function shareCard(big: string, small: string, address: string) {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", padding: 36, background: "#bfdfff" }}>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", width: "100%", height: "100%", background: "#ffffff", borderRadius: 40, border: "4px solid #8fbde8", color: "#0f1a30", textAlign: "center", padding: "0 70px" }}>
          <div style={{ display: "flex", fontSize: 52, fontWeight: 700, color: "#1c55b8", marginBottom: 30 }}>bside</div>
          <div style={{ display: "flex", justifyContent: "center", fontSize: 82, fontWeight: 700, lineHeight: 1.1 }}>{big}</div>
          <div style={{ display: "flex", justifyContent: "center", fontSize: 36, color: "#5a6b8c", marginTop: 30 }}>{small}</div>
          <div style={{ display: "flex", fontSize: 32, color: "#1c55b8", marginTop: 40 }}>{address}</div>
        </div>
      </div>
    ),
    SHARE_SIZE,
  );
}
