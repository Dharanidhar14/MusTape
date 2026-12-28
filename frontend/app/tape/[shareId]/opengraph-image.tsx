import { ImageResponse } from "next/og";
import { shellThemes } from "@/lib/design-tokens";
import { fetchTapePreview } from "@/lib/mustape";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OpenGraphImage({
  params
}: {
  params: Promise<{ shareId: string }>;
}) {
  const { shareId } = await params;
  const preview = await fetchTapePreview(shareId);
  const theme = shellThemes[preview?.shellTheme || "ivory"] || shellThemes.ivory;
  const hidden = !preview || preview.hidden;
  const title = hidden ? "A sealed MusTape" : preview.title;
  const subtitle = hidden
    ? "Open when the room gets quiet."
    : `For ${preview.recipient} · ${preview.songCount} ${preview.songCount === 1 ? "trace" : "traces"}`;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(135deg, #f9f4ea 0%, #eadec9 100%)",
          fontFamily: "Georgia, serif",
          padding: 48
        }}
      >
        <div
          style={{
            width: 780,
            height: 450,
            borderRadius: 34,
            background: theme.swatch,
            border: `4px solid ${theme.accent}`,
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            padding: 36,
            boxShadow: "0 30px 70px rgba(31,27,24,0.28)"
          }}
        >
          <div
            style={{
              flex: 1,
              borderRadius: 20,
              background: "#fdfaf4",
              border: "2px solid rgba(31,27,24,0.14)",
              padding: "28px 34px",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between"
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                <div
                  style={{
                    width: 42,
                    height: 42,
                    borderRadius: 8,
                    background: theme.accent,
                    color: "#fdfaf4",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: 22,
                    fontWeight: 700
                  }}
                >
                  A
                </div>
                <div style={{ fontSize: 18, letterSpacing: 4, color: "#7a6652", textTransform: "uppercase" }}>
                  MUSTAPE · KEEPSAKE
                </div>
              </div>
              <div style={{ fontSize: 18, color: theme.accent }}>
                {preview?.isTimeLocked ? "TIME CAPSULE" : preview?.hasPasscode ? "LOCKED" : "SEALED"}
              </div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <div style={{ fontSize: 54, fontWeight: 700, color: "#1f1b18", lineHeight: 1.05 }}>
                {title.slice(0, 34)}
              </div>
              <div style={{ fontSize: 26, color: "#625345", fontStyle: "italic" }}>{subtitle}</div>
            </div>

            <div
              style={{
                height: 86,
                borderRadius: 16,
                background: "#1c1613",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "0 72px"
              }}
            >
              <div
                style={{
                  width: 58,
                  height: 58,
                  borderRadius: 999,
                  background: "#efe5d4",
                  border: "8px solid #5e3623",
                  display: "flex"
                }}
              />
              <div style={{ color: "#e5d7c1", fontSize: 18, letterSpacing: 4 }}>HI-FI · C-90</div>
              <div
                style={{
                  width: 58,
                  height: 58,
                  borderRadius: 999,
                  background: "#efe5d4",
                  border: "8px solid #5e3623",
                  display: "flex"
                }}
              />
            </div>
          </div>
        </div>
      </div>
    ),
    { ...size }
  );
}
