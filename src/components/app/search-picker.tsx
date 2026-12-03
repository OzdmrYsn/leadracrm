"use client";

import { useId, useState, type ReactNode } from "react";
import { LoaderCircle, Plus } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Spinner } from "@/components/ui/feedback";
import { SearchInput } from "@/components/ui/field";
import { Popover } from "@/components/ui/overlay";
import { useI18n } from "@/i18n";
import { errorText } from "@/lib/errors";

export type PickerItem = { id: string; title: string; subtitle?: string | null };

/**
 * Arayıp seçmeye yarayan açılır panel: kişi, şirket, lead.
 * onPick başarıyla dönünce kapanır. onCreate verilirse, yazılan adla yeni kayıt oluşturup onu seçer.
 */
export function SearchPicker({
  trigger,
  label,
  searchLabel,
  placeholder,
  hint,
  noMatch,
  items,
  loading,
  query,
  onQueryChange,
  open,
  onOpenChange,
  onPick,
  onCreate,
  createLabel,
  locale,
}: {
  trigger: ReactNode;
  /** Panelin okunur adı. */
  label: string;
  searchLabel: string;
  placeholder: string;
  /** Arama boşken ve sonuç yokken gösterilir. */
  hint: string;
  noMatch: string;
  items: PickerItem[];
  loading: boolean;
  query: string;
  onQueryChange: (query: string) => void;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onPick: (id: string) => Promise<unknown>;
  /** Yazılan adla kayıt oluşturur ve kimliğini döndürür. */
  onCreate?: (name: string) => Promise<string>;
  createLabel?: string;
  locale: string;
}) {
  const { t } = useI18n();
  const id = useId();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const name = query.trim();

  async function run(work: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try {
      await work();
      onOpenChange(false);
      onQueryChange("");
    } catch (problem) {
      setError(errorText(problem, t));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Popover trigger={trigger} label={label} open={open} onOpenChange={onOpenChange}>
      <label htmlFor={id} className="sr-only">
        {searchLabel}
      </label>
      <SearchInput id={id} value={query} onChange={(event) => onQueryChange(event.target.value)} placeholder={placeholder} maxLength={255} />
      {error ? (
        <p role="alert" className="text-xs text-danger">
          {error}
        </p>
      ) : null}
      {loading ? (
        <div className="px-1 py-1">
          <Spinner label={t.common.loading} />
        </div>
      ) : items.length > 0 ? (
        // Seçenekler menü öğeleri gibi: tam genişlik satır, üstüne gelince gri.
        <ul className="-mx-1.5 flex max-h-64 flex-col overflow-y-auto">
          {items.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                disabled={busy}
                onClick={() => void run(() => onPick(item.id))}
                className="flex min-h-10 w-full items-center gap-2.5 rounded-md px-1.5 py-1 text-left transition-colors hover:bg-surface-strong disabled:opacity-50"
              >
                <Avatar name={item.title} size="sm" locale={locale} decorative />
                <span className="flex min-w-0 flex-col">
                  <span className="truncate text-sm font-medium text-fg">{item.title}</span>
                  {item.subtitle ? <span className="truncate text-xs text-muted">{item.subtitle}</span> : null}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="px-1 text-sm text-muted">{name ? noMatch : hint}</p>
      )}
      {onCreate && name ? (
        <div className="-mx-3 -mb-3 border-t p-1.5">
          <button
            type="button"
            disabled={busy}
            aria-busy={busy || undefined}
            onClick={() => void run(async () => onPick(await onCreate(name)))}
            className="flex h-9 w-full items-center gap-2.5 rounded-md px-1.5 text-left text-sm font-medium text-fg transition-colors hover:bg-surface-strong disabled:cursor-not-allowed disabled:opacity-50"
          >
            <span aria-hidden className="flex size-6 shrink-0 items-center justify-center rounded-pill bg-accent-soft text-accent">
              {busy ? <LoaderCircle className="size-3.5 animate-spin" /> : <Plus className="size-3.5" />}
            </span>
            <span className="truncate">{createLabel}</span>
          </button>
        </div>
      ) : null}
    </Popover>
  );
}
