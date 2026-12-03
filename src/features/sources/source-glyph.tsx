import { cn } from "@/components/ui/cn";
import type { SourceDef } from "./catalog";

/**
 * Kaynağın simgesi: tanınan bir markaysa onun tek renk işareti, değilse genel bir simge.
 * Renk bulunduğu yerden gelir (currentColor). Süs amaçlıdır; kaynağın adı her zaman yanında yazar.
 */
export function SourceGlyph({ source, className, strokeWidth }: { source: SourceDef; className?: string; strokeWidth?: number }) {
  if (source.brand) {
    return (
      <svg viewBox="0 0 24 24" aria-hidden className={className} fill="currentColor">
        <path d={source.brand.path} />
      </svg>
    );
  }
  const Icon = source.icon;
  return <Icon aria-hidden className={className} strokeWidth={strokeWidth} />;
}

const markSizes = {
  sm: "size-8 rounded-md [&_svg]:size-4",
  md: "size-9 rounded-lg [&_svg]:size-4.5",
  lg: "size-10 rounded-lg [&_svg]:size-5",
} as const;

/**
 * Kaynağın işaret karosu: beyaz, ince çerçeveli küçük kutuda markanın kendi renginde işareti. Markası olmayan kaynakta
 * genel simge kaynağın sırının rengini (catalog.ts tint, aşama paleti) alır; siyah marka metin rengine döner. Süstür.
 */
export function SourceMark({ source, size = "md" }: { source: SourceDef; size?: keyof typeof markSizes }) {
  const color = source.brand ? (source.brand.hex === "#000000" ? "var(--text)" : source.brand.hex) : `var(--stage-strong-${source.tint})`;
  return (
    <span aria-hidden className={cn("flex shrink-0 items-center justify-center border bg-bg shadow-xs", markSizes[size])} style={{ color }}>
      <SourceGlyph source={source} />
    </span>
  );
}
