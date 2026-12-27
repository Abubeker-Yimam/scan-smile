import { ImageResponse } from "next/og";
import QRCode from "qrcode";
import { baseUrl } from "@/lib/codes";

/**
 * The picture Telegram, WhatsApp and Facebook show under a pasted link.
 *
 * Links to this site travel almost entirely by being pasted into a chat, and a
 * link with no image is a grey line of text people scroll past. This shows the
 * product itself — a guest card with its woven band and a working QR code —
 * beside the headline.
 *
 * Text is Latin only: the renderer's built-in font has no ግዕዝ, and an image
 * of empty boxes is worse than one in English.
 */
export const alt = "Scan & Smile — one scan, a lifetime of memories.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const INK = "#14100d";
const GOLD = "#c79a3f";
const COTTON = "#faf7f0";
const COFFEE = "#2a211a";
const ASH = "#6b6156";
const THREADS = ["#8E1F2F", "#1E5A46", "#D4A24C"];

/** The tibeb band, drawn as a run of coloured blocks. */
function Band({ width }: { width: number }) {
  const blocks = Math.floor(width / 12);
  return (
    <div style={{ display: "flex", width, height: 14 }}>
      {Array.from({ length: blocks }, (_, i) => (
        <div
          key={i}
          style={{ width: 12, height: 14, backgroundColor: THREADS[i % THREADS.length] }}
        />
      ))}
    </div>
  );
}

export default async function OpengraphImage() {
  const qr = await QRCode.toDataURL(`${baseUrl()}/g/DEMO247`, {
    errorCorrectionLevel: "M",
    margin: 0,
    width: 360,
    color: { dark: "#14100d", light: "#faf7f0" },
  });

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          backgroundColor: INK,
          padding: "0 80px",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", width: 560 }}>
          <div style={{ fontSize: 26, color: COTTON, opacity: 0.7, letterSpacing: 2 }}>
            Scan &amp; Smile
          </div>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              marginTop: 28,
              fontSize: 84,
              fontWeight: 800,
              lineHeight: 1.0,
              color: COTTON,
              letterSpacing: -2,
            }}
          >
            <span>One scan,</span>
            <span style={{ color: GOLD }}>a lifetime</span>
            <span>of memories</span>
          </div>
          <div style={{ marginTop: 32, fontSize: 28, lineHeight: 1.4, color: COTTON, opacity: 0.7 }}>
            Personal QR cards for weddings, Shengerena, graduations and every celebration in
            between.
          </div>
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            width: 384,
            backgroundColor: COTTON,
            boxShadow: "0 30px 80px rgba(0,0,0,0.6)",
          }}
        >
          <Band width={384} />
          <div style={{ marginTop: 26, fontSize: 15, letterSpacing: 4, color: ASH }}>
            WEDDING · 12 SEPTEMBER
          </div>
          <div style={{ marginTop: 12, fontSize: 38, fontWeight: 800, color: COFFEE }}>
            Bekele Alemu
          </div>
          <div style={{ marginTop: 4, fontSize: 15, letterSpacing: 4, color: ASH }}>TABLE 4</div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={qr} width={190} height={190} alt="" style={{ marginTop: 22 }} />
          <div style={{ marginTop: 16, fontSize: 18, letterSpacing: 5, color: COFFEE }}>
            DEMO247
          </div>
          <div style={{ marginTop: 8, marginBottom: 26, fontSize: 15, color: ASH }}>
            Scan for a message from Megersa &amp; Sara
          </div>
          <Band width={384} />
        </div>
      </div>
    ),
    size
  );
}
