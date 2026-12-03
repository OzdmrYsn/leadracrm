import { Globe, MessageSquareText, Smartphone } from "lucide-react";
import { cn } from "@/components/ui/cn";
import { BRAND_MARKS } from "@/features/sources/brand-marks";
import type { ChannelKind } from "@/lib/types";

const marks: Partial<Record<ChannelKind, { path: string; hex: string }>> = {
  telegram: BRAND_MARKS.telegram,
  whatsapp: BRAND_MARKS.whatsapp,
  instagram: BRAND_MARKS.instagram,
  facebook: BRAND_MARKS.messenger,
  tiktok: BRAND_MARKS.tiktok,
  viber: BRAND_MARKS.viber,
};

/**
 * Kanalın küçük işareti: tanınan bir mesajlaşma markasıysa kendi renginde tek renk işareti, değilse genel bir simge.
 * Süstür; kanalın adı her zaman yanında yazar.
 */
export function ChannelIcon({ kind, className }: { kind: ChannelKind; className?: string }) {
  const mark = marks[kind];
  if (mark) {
    return (
      <svg viewBox="0 0 24 24" aria-hidden className={cn("size-3.5 shrink-0", className)} fill={mark.hex === "#000000" ? "currentColor" : mark.hex}>
        <path d={mark.path} />
      </svg>
    );
  }
  const Icon = kind === "livechat" ? MessageSquareText : kind === "sms" ? Smartphone : Globe;
  return <Icon aria-hidden className={cn("size-3.5 shrink-0 text-accent", className)} />;
}
