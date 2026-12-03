import { cn, fallback } from "@/components/ui/cn";
import { tr } from "@/i18n/tr";

/**
 * İşaret: yuvarlak köşeli bir kare içinde, aşağı doğru kısalan üç çubuk (gelen talepten satışa daralan huni).
 * Karo bulunduğu yerin rengini (currentColor) alır; çubuklar karonun üstünde açık renkte durur.
 * inverse: koyu zeminde karo açık, çubuklar koyu olur. Logo özeti replica/brand.md içinde.
 */
export function LogoMark({ className, inverse = false }: { className?: string; inverse?: boolean }) {
  const bar = inverse ? "var(--rail-bg)" : "var(--on-accent)";
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={cn(fallback("size-7", className, /(^|\s)size-/), "shrink-0", className)}>
      <rect width="32" height="32" rx="6" fill="currentColor" />
      <rect x="8" y="8.5" width="16" height="4" rx="2" fill={bar} />
      <rect x="8" y="14" width="11" height="4" rx="2" fill={bar} opacity="0.86" />
      <rect x="8" y="19.5" width="6" height="4" rx="2" fill={bar} opacity="0.72" />
    </svg>
  );
}

/** İşaret ve ürün adı. İşaret vurgu rengindedir; adın rengi bulunduğu yerden gelir. mono verilirse koyu zemine göre çizilir. */
export function Logo({ className, mono = false }: { className?: string; mono?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2 font-display text-lg font-semibold tracking-tight", className)}>
      <LogoMark className={mono ? "text-on-ink" : "text-accent"} inverse={mono} />
      {tr.app.name}
    </span>
  );
}
