"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { cn } from "./cn";

export type SortDirection = "asc" | "desc";
export type SortState<K extends string> = { key: K; direction: SortDirection };

/** Tablo sıralama durumu. Aynı sütun yeniden seçilince yön değişir; yeni sütun artan başlar. */
export function useSort<K extends string>(initial: SortState<K>) {
  const [sort, setSort] = useState(initial);
  return {
    sort,
    toggle: (key: K) =>
      setSort((current) => (current.key === key ? { key, direction: current.direction === "asc" ? "desc" : "asc" } : { key, direction: "asc" })),
    directionOf: (key: K): SortDirection | null => (sort.key === key ? sort.direction : null),
  };
}

/*
 * Liste tablosu: beyaz sayfanın üstünde tam genişlik. İlk ve son sütun, başlık ve araç çubuğuyla aynı kenara
 * (px-4 md:px-5) hizalanır. Çizgiler hücrelerdedir (border-separate): yapışkan başlığın alt çizgisi kaydırırken de kalır.
 */
const cellPad = "px-3 first:pl-4 last:pr-4 md:first:pl-5 md:last:pr-5";

export const tableClass = "w-full border-separate border-spacing-0 text-left text-sm";
export const theadClass = "sticky top-0 z-10";
/** Başlık hücresi: bg-surface, küçük ve soluk; büyük harf değil. */
export const headCell = cn("h-9 border-b bg-surface py-0 text-xs font-medium whitespace-nowrap text-muted", cellPad);
/** Satır: üstüne gelince hafif dolgu. Seçiliyse accent-soft. */
export function rowClass(selected = false): string {
  return cn("transition-colors", selected ? "bg-accent-soft" : "hover:bg-surface");
}
/** Gövde hücresi: satır yüksekliği ~44 px. */
export const bodyCell = cn("h-11 border-b py-1.5 align-middle", cellPad);
/** Kaydın adı: koyu ve orta kalın; bağlantıysa altı çizgisi üstüne gelince belirir. */
export const nameLink = "block truncate rounded-sm font-medium text-fg decoration-border-input underline-offset-4 hover:underline";
/** İkincil sütunlardaki bağlantı (ör. kişinin şirketi). */
export const subtleLink = "truncate rounded-sm text-fg decoration-border-input underline-offset-4 hover:underline";

/** Sütun başlığı. onSort verilirse sıralama düğmesi olur; yön ekran okuyucuya aria-sort ile söylenir. */
export function SortTh({
  label,
  direction,
  onSort,
  title,
  align,
  colSpan,
  className,
}: {
  label: string;
  /** Tablo bu sütuna göre sıralıysa yönü. */
  direction?: SortDirection | null;
  onSort?: () => void;
  title?: string;
  align?: "right";
  colSpan?: number;
  /** Genişlik gibi ek sınıflar (ör. "w-28"). */
  className?: string;
}) {
  return (
    <th
      scope="col"
      colSpan={colSpan}
      aria-sort={direction ? (direction === "asc" ? "ascending" : "descending") : undefined}
      className={cn(headCell, align === "right" && "text-right", className)}
    >
      {onSort ? (
        <button
          type="button"
          onClick={onSort}
          title={title}
          className={cn(
            "group/sort -mx-1 inline-flex h-6 items-center gap-1 rounded-sm px-1 transition-colors hover:text-fg",
            align === "right" && "flex-row-reverse",
            direction && "text-fg",
          )}
        >
          {label}
          {direction === "asc" ? (
            <ArrowUp aria-hidden className="size-3" />
          ) : direction === "desc" ? (
            <ArrowDown aria-hidden className="size-3" />
          ) : (
            <ArrowUpDown aria-hidden className="size-3 opacity-0 transition-opacity group-hover/sort:opacity-100 group-focus-visible/sort:opacity-100" />
          )}
        </button>
      ) : (
        <span className="inline-flex h-6 items-center">{label}</span>
      )}
    </th>
  );
}
