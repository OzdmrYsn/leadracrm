import { cn } from "./cn";

type Size = "xs" | "sm" | "md" | "lg";

const sizes: Record<Size, string> = {
  xs: "size-4 text-2xs leading-none",
  sm: "size-6 text-2xs",
  md: "size-8 text-xs",
  lg: "size-10 text-sm",
};

/** Baş harfleri verir. Yerel ayar önemlidir: Türkçede "i" → "İ". */
export function initials(name: string, locale?: string): string {
  return name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => Array.from(word)[0] ?? "")
    .join("")
    .toLocaleUpperCase(locale);
}

// Her ada hep aynı renk düşer; liste ve panoda kişiler renkten de ayırt edilir. Zemin açık ton, harfler aynı rengin koyusu.
const tints = [1, 2, 3, 4, 5, 6, 7];

function tintOf(name: string): number {
  let sum = 0;
  for (const char of name) sum = (sum * 31 + (char.codePointAt(0) ?? 0)) % 9973;
  return tints[sum % tints.length];
}

/** Baş harfli avatar. Ad zaten yanında yazıyorsa decorative verin; yalnız başına duruyorsa ad okunur. */
export function Avatar({
  name,
  size = "md",
  locale,
  decorative = false,
  className,
}: {
  name: string;
  size?: Size;
  locale?: string;
  decorative?: boolean;
  className?: string;
}) {
  return (
    <span
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : name}
      aria-hidden={decorative || undefined}
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-pill font-semibold tracking-tight text-fg ring-1 ring-fg/5 select-none ring-inset",
        sizes[size],
        className,
      )}
      style={{
        background: `var(--stage-${tintOf(name)})`,
        color: `color-mix(in oklab, var(--stage-strong-${tintOf(name)}) 50%, var(--text))`,
      }}
    >
      {(size === "xs" ? initials(name, locale).slice(0, 1) : initials(name, locale)) || "?"}
    </span>
  );
}
