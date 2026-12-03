"use client";

import { useRef, useState, type ComponentProps } from "react";
import { CalendarDays } from "lucide-react";
import { cn } from "./cn";
import { controlClass, ghostControlClass } from "./field";

const DOTTED = /^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/;
const ISO = /^(\d{4})-(\d{2})-(\d{2})$/;

/** "gg.aa.yyyy" ya da "yyyy-aa-gg" yazımını takvim gününe (yyyy-aa-gg) çevirir; geçersizse null. */
export function parseDay(text: string): string | null {
  const value = text.trim();
  const dotted = DOTTED.exec(value);
  const iso = ISO.exec(value);
  const [year, month, day] = dotted ? [Number(dotted[3]), Number(dotted[2]), Number(dotted[1])] : iso ? [Number(iso[1]), Number(iso[2]), Number(iso[3])] : [0, 0, 0];
  if (!year) return null;
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/** Takvim gününü (yyyy-aa-gg) Türkiye yazımına çevirir: gg.aa.yyyy. */
export function formatDay(day: string): string {
  const iso = ISO.exec(day);
  return iso ? `${iso[3]}.${iso[2]}.${iso[1]}` : day;
}

type DateInputProps = Omit<ComponentProps<"input">, "value" | "onChange" | "type"> & {
  id: string;
  /** Takvim günü (yyyy-aa-gg) ya da boş. */
  value: string;
  /** Geçerli bir gün yazılınca ya da seçilince yyyy-aa-gg; kutu boşalınca ""; yazı henüz geçerli bir gün değilse null. */
  onChange: (day: string | null) => void;
  /** Takvim düğmesinin okunur adı. */
  pickLabel: string;
  variant?: "default" | "ghost";
};

/**
 * Tarih kutusu: tarayıcının diline bakmadan Türkiye yazımıyla (gg.aa.yyyy) gösterir ve yazdırır. Yanındaki düğme
 * tarayıcının takvimini açar. Yazılan değer geçerli bir gün olunca bildirilir; odaktan çıkınca biçimlenir.
 */
export function DateInput({ id, value, onChange, pickLabel, variant = "default", className, onBlur, ...props }: DateInputProps) {
  const [draft, setDraft] = useState<string | null>(null);
  const picker = useRef<HTMLInputElement>(null);
  const shown = draft ?? formatDay(value);
  const invalid = draft !== null && draft.trim() !== "" && parseDay(draft) === null;

  return (
    <span className={cn("relative flex items-center", className)}>
      <input
        {...props}
        id={id}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        placeholder="gg.aa.yyyy"
        value={shown}
        aria-invalid={props["aria-invalid"] ?? (invalid || undefined)}
        onChange={(event) => {
          const text = event.target.value;
          setDraft(text);
          onChange(text.trim() === "" ? "" : parseDay(text));
        }}
        onBlur={(event) => {
          if (draft === null || draft.trim() === "" || parseDay(draft) !== null) setDraft(null);
          onBlur?.(event);
        }}
        className={cn(variant === "ghost" ? ghostControlClass : controlClass, variant === "ghost" ? "h-8 pr-9" : "h-9 pr-10", "tabular-nums")}
      />
      <button
        type="button"
        aria-label={pickLabel}
        title={pickLabel}
        disabled={props.disabled}
        onClick={() => {
          const element = picker.current;
          if (!element) return;
          try {
            element.showPicker();
          } catch {
            element.focus();
          }
        }}
        className="absolute right-1 flex size-7 items-center justify-center rounded-sm text-muted transition-colors hover:bg-surface-strong hover:text-fg disabled:opacity-50"
      >
        <CalendarDays aria-hidden className="size-4" />
      </button>
      {/* Tarayıcının takvimi: görünmez kutu, yalnız düğmeyle açılır. */}
      <input
        ref={picker}
        type="date"
        tabIndex={-1}
        aria-hidden
        value={value}
        onChange={(event) => {
          setDraft(null);
          onChange(event.target.value);
        }}
        className="pointer-events-none absolute right-0 bottom-0 size-0 border-0 p-0 opacity-0"
      />
    </span>
  );
}
