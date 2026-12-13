import { ImageResponse } from "next/og";
import { brand } from "@/config/brand";

// The picture a shared link shows (E2-S6): a navy card with the brand name, a headline and a gold line. One layout for the
// home page and every course, so previews look like one family. It is drawn by `next/og`, which cannot read our CSS tokens,
// so the colours below are the literal values of `brand-700`, `brand-800`, `sun-500`, `paper` in globals.css (the same
// exception `themeColor` makes in the root layout).

export const SHARE_CARD_SIZE = { width: 1200, height: 630 } as const;
export const SHARE_CARD_TYPE = "image/png";

const NAVY = "#103c6d"; // brand-700
const NAVY_DEEP = "#0c3159"; // brand-800
const GOLD = "#d5aa65"; // sun-500
const PAPER = "#fbf8f5"; // paper

/** Long titles shrink so they stay inside the card (the card is 1200 wide). */
const headlineSize = (text: string) => (text.length > 70 ? 52 : text.length > 40 ? 64 : 80);

export function shareCard({ eyebrow, headline, footer }: { eyebrow: string; headline: string; footer: string }) {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: "72px 80px",
        background: `linear-gradient(135deg, ${NAVY} 0%, ${NAVY_DEEP} 100%)`,
        color: PAPER,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
        <div style={{ width: 56, height: 6, background: GOLD, borderRadius: 3 }} />
        <div style={{ fontSize: 40, letterSpacing: 8, fontWeight: 700 }}>{brand.name}</div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
        <div style={{ fontSize: 30, color: GOLD, letterSpacing: 2 }}>{eyebrow}</div>
        <div style={{ fontSize: headlineSize(headline), lineHeight: 1.1, fontWeight: 700 }}>{headline}</div>
      </div>
      <div style={{ fontSize: 28, opacity: 0.8 }}>{footer}</div>
    </div>,
    SHARE_CARD_SIZE,
  );
}
