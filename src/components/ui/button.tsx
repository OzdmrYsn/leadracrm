import type { ComponentProps, ReactNode } from "react";
import { LoaderCircle } from "lucide-react";
import { cn, fallback } from "./cn";

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "sm" | "md" | "lg";
/** Yalnız ghost düğmede: ikincil eylemler soluk (muted), yıkıcı eylemler kırmızı (danger) yazılır. */
type Tone = "default" | "muted" | "danger";

const base =
  "inline-flex shrink-0 items-center justify-center gap-1.5 rounded-pill font-semibold whitespace-nowrap transition-[background-color,border-color,box-shadow,color] select-none disabled:cursor-not-allowed disabled:opacity-50 aria-disabled:cursor-not-allowed aria-disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0";

// Düğmeler haptır (tanıtım sayfasındaki gibi). Birincil lacivert ve dolu; ikincil beyaz, ince çerçeveli; hayalet yalnız
// üstüne gelince belirir.
const variants: Record<Variant, string> = {
  primary:
    "bg-accent text-on-accent shadow-btn hover:bg-accent-hover active:bg-accent-hover",
  secondary: "border border-border-strong bg-bg text-fg hover:border-fg/40 hover:bg-surface active:bg-surface-strong [&_svg]:text-muted",
  ghost: "bg-transparent hover:bg-surface-strong active:bg-surface-strong",
  danger: "bg-danger text-on-danger shadow-xs hover:brightness-95 active:brightness-90",
};

// Ghost düğmenin yazı rengi tondan gelir; className ile ezmeye gerek kalmaz (cn sınıfları birleştirmez).
const ghostTones: Record<Tone, string> = {
  default: "text-fg [&_svg]:text-muted",
  muted: "text-muted hover:text-fg",
  danger: "text-danger hover:bg-danger-soft active:bg-danger-soft",
};

const sizes: Record<Size, string> = {
  sm: "h-8 px-3.5 text-sm",
  md: "h-9 px-4 text-sm",
  lg: "h-11 px-6 text-base",
};

const iconOnlySizes: Record<Size, string> = {
  sm: "size-8",
  md: "size-9",
  lg: "size-11",
};

type ButtonProps = ComponentProps<"button"> & {
  variant?: Variant;
  size?: Size;
  /** Yüklenirken etiket yerinde kalır; düğme tıklanamaz ve ekran okuyucuya meşgul bildirilir. */
  loading?: boolean;
  icon?: ReactNode;
  /** Yalnız simge gösterir. aria-label zorunludur. */
  iconOnly?: boolean;
  tone?: Tone;
};

/** Düğme görünümlü bağlantılar (<Link>, <a>) için aynı sınıflar. */
export function buttonClass({ variant = "secondary", size = "md", tone = "default", className }: { variant?: Variant; size?: Size; tone?: Tone; className?: string } = {}): string {
  return cn(base, variants[variant], variant === "ghost" && ghostTones[tone], sizes[size], className);
}

export function Button({
  variant = "secondary",
  size = "md",
  loading = false,
  icon,
  iconOnly = false,
  tone = "default",
  className,
  children,
  disabled,
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(base, variants[variant], variant === "ghost" && ghostTones[tone], iconOnly ? fallback(iconOnlySizes[size], className, /(^|\s)size-/) : sizes[size], className)}
      {...props}
    >
      {loading ? <LoaderCircle aria-hidden className="animate-spin" /> : icon}
      {children}
    </button>
  );
}

/** Aç/kapat düğmesi: hızlı süzgeç ve görünüm seçimi gibi iki durumlu seçimler. Durum aria-pressed ile bildirilir. */
export function ToggleButton({ pressed, className, type = "button", ...props }: ComponentProps<"button"> & { pressed: boolean }) {
  return (
    <button
      type={type}
      aria-pressed={pressed}
      className={cn(
        "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-pill border px-3 text-sm font-medium whitespace-nowrap transition-colors [&_svg]:size-3.5",
        pressed
          ? "border-transparent bg-accent-soft text-accent-bright"
          : "border-transparent text-muted hover:bg-surface-strong hover:text-fg",
        className,
      )}
      {...props}
    />
  );
}

/**
 * Bölümlü seçim (pano/liste, açık/tümü gibi). Gri bir rayın içinde seçili parça beyaz ve kabarık durur.
 * Her parça bir bağlantı ya da düğme olabilir; seçili olana aria-current ya da aria-pressed verin.
 */
export function segmentClass(selected: boolean): string {
  return cn(
    "inline-flex h-7 items-center gap-1.5 rounded-pill px-3 text-sm font-medium whitespace-nowrap transition-colors [&_svg]:size-3.5",
    selected ? "bg-bg text-fg shadow-seg" : "text-muted hover:text-fg",
  );
}

export const segmentRail = "inline-flex items-center gap-0.5 rounded-pill bg-surface-strong p-0.5";
