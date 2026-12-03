/** Sınıf adlarını birleştirir; boş ve yanlış değerleri atar. */
export function cn(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

/**
 * Varsayılan bir sınıfı, çağıran aynı türden bir sınıf verdiyse atlar. Sınıf birleştirici olmadığından (tailwind-merge yok)
 * "h-9" ile "h-8" yan yana kalırsa hangisinin kazanacağı belirsizdir; boyut gibi ezilmesi beklenen değerler bununla verilir.
 * Örn. fallback("h-9", className, /(^|\s)h-/) → className "h-8" içeriyorsa "" döner.
 */
export function fallback(value: string, className: string | undefined, pattern: RegExp): string {
  return className && pattern.test(className) ? "" : value;
}
