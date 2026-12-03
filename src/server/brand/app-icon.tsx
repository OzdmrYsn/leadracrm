import { ImageResponse } from "next/og";

// Uygulama simgesinin PNG çizimi (telefona kurulum, Apple ana ekranı). İşaret logo.tsx'teki LogoMark ile aynıdır:
// lagün yeşili zeminde aşağı doğru kısalan üç çubuk. Renkler token'lardan (accent, on-accent) kopyadır; görüntü
// üreticisi CSS değişkeni okuyamaz.
const ACCENT = "#14183A";
const ON_ACCENT = "#FFFFFF";

/** padded: Android'in "maskable" simgesinde kenarlar kırpılır; işaret güvenli alanın içine küçültülür. */
export function appIcon(size: number, { padded = false, rounded = false }: { padded?: boolean; rounded?: boolean } = {}) {
  const unit = (padded ? size * 0.72 : size) / 32;
  const bar = (top: number, width: number, opacity: number) => (
    <div style={{ position: "absolute", left: 8 * unit, top: top * unit, width: width * unit, height: 4 * unit, borderRadius: 2 * unit, background: ON_ACCENT, opacity }} />
  );
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: ACCENT, borderRadius: rounded ? size * 0.28 : 0 }}>
        <div style={{ position: "relative", display: "flex", width: 32 * unit, height: 32 * unit }}>
          {bar(8.5, 16, 1)}
          {bar(14, 11, 0.86)}
          {bar(19.5, 6, 0.72)}
        </div>
      </div>
    ),
    { width: size, height: size },
  );
}
