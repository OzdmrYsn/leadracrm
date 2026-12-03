"use client";

import { useEffect, useId, useState, type KeyboardEvent, type RefObject } from "react";
import { useRouter } from "next/navigation";
import { Dialog as D } from "radix-ui";
import { Building2, CornerDownLeft, ListChecks, Search, X, type LucideIcon } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import { fill, useI18n } from "@/i18n";
import { useDebounced, useSearch, useSession } from "@/lib/hooks";

type Kind = "leads" | "contacts" | "companies";
type Hit = { id: string; name: string; detail: string | null; href: string };

const KINDS: Kind[] = ["leads", "contacts", "companies"];
/** Kişiler baş harfli avatarla, lead ve şirketler küçük simge kutusuyla gösterilir. */
const ICONS: Record<Exclude<Kind, "contacts">, LucideIcon> = { leads: ListChecks, companies: Building2 };

function HitMark({ kind, name, locale }: { kind: Kind; name: string; locale?: string }) {
  if (kind === "contacts") return <Avatar name={name} size="sm" locale={locale} decorative />;
  const Icon = ICONS[kind];
  return (
    <span aria-hidden className="flex size-6 shrink-0 items-center justify-center rounded-md border bg-bg text-muted shadow-xs">
      <Icon className="size-3.5" />
    </span>
  );
}

function SearchBody({ ws, onDone }: { ws: string; onDone: () => void }) {
  const { t } = useI18n();
  const router = useRouter();
  const id = useId();
  const session = useSession(ws);
  const locale = session.data?.workspace.locale;
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const settled = useDebounced(query, 200).trim();
  const results = useSearch(ws, settled);
  const ready = settled.length >= 2 && results.data !== undefined;
  // Yazı durulmadan ya da yeni sonuç gelmeden görünen liste bir önceki sorgunundur.
  const stale = query.trim() !== settled || results.isPlaceholderData;

  const groups = ready
    ? KINDS.map((kind) => ({ kind, hits: results.data[kind].map((hit): Hit => ({ ...hit, href: `/w/${ws}/${kind}/${hit.id}` })) })).filter((group) => group.hits.length > 0)
    : [];
  const flat = groups.flatMap((group) => group.hits);
  // Her grubun ilk sonucunun düz listedeki sırası.
  const offsets = groups.map((_, at) => groups.slice(0, at).reduce((sum, group) => sum + group.hits.length, 0));
  const current = Math.min(active, flat.length - 1);
  const optionId = (index: number) => `${id}-option-${index}`;
  const activeId = flat.length > 0 ? optionId(current) : undefined;

  // Ok tuşlarıyla gezerken seçili sonuç görünür kalsın.
  useEffect(() => {
    if (activeId) document.getElementById(activeId)?.scrollIntoView({ block: "nearest" });
  }, [activeId]);

  function go(hit: Hit) {
    onDone();
    router.push(hit.href);
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (flat.length === 0) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActive((current + 1) % flat.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((current - 1 + flat.length) % flat.length);
    } else if (event.key === "Home") {
      event.preventDefault();
      setActive(0);
    } else if (event.key === "End") {
      event.preventDefault();
      setActive(flat.length - 1);
    } else if (event.key === "Enter") {
      event.preventDefault();
      // Eski sorgunun sonucunu açma: hızlı yazıp Enter'a basan kullanıcı yanlış kayda gitmesin.
      if (!stale) go(flat[current]);
    }
  }

  const status =
    settled.length < 2
      ? t.search.hint
      : results.isError
        ? t.common.loadFailed
        : !ready
          ? t.common.loading
          : flat.length === 0
            ? fill(t.search.noMatch, { query: settled })
            : fill(t.search.count, { count: flat.length });

  return (
    // Girdi satırı kaydırılan alanın içinde ama üstte sabit durur: kaydırılan bölge odaklanabilir bir öğe içerir.
    <div className="min-h-0 scroll-pt-16 overflow-y-auto overscroll-contain">
      {/* Arama satırı: çerçevesiz büyük girdi; pencerenin üst kenarı onun kutusudur. */}
      <div className="sticky top-0 z-10 flex items-center gap-3 border-b bg-bg px-4">
        <Search aria-hidden className="size-5 shrink-0 text-muted" />
        <label htmlFor={`${id}-input`} className="sr-only">
          {t.search.label}
        </label>
        <input
          id={`${id}-input`}
          type="search"
          role="combobox"
          aria-expanded={flat.length > 0}
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          aria-activedescendant={activeId}
          autoComplete="off"
          // Pencere açılınca odak doğrudan arama kutusuna gelir (ilk odaklanabilir öğe kapat düğmesi olurdu).
          autoFocus
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setActive(0);
          }}
          onKeyDown={onKeyDown}
          placeholder={t.search.placeholder}
          maxLength={120}
          className="h-14 min-w-0 flex-1 bg-transparent text-base text-fg outline-none placeholder:text-muted [&::-webkit-search-cancel-button]:hidden"
        />
        <D.Close asChild>
          <Button variant="ghost" size="sm" iconOnly aria-label={t.common.close} className="-mr-2">
            <X aria-hidden />
          </Button>
        </D.Close>
      </div>

      <div>
        <p role="status" aria-live="polite" className={cn("px-4 py-10 text-center text-sm text-muted", flat.length > 0 && "sr-only")}>
          {status}
        </p>
        <div
          id={`${id}-list`}
          role="listbox"
          aria-label={t.search.results}
          aria-busy={stale || undefined}
          className={cn("flex flex-col gap-2 p-2 transition-opacity", flat.length === 0 && "hidden")}
        >
          {groups.map((group, groupAt) => (
            <div key={group.kind} role="group" aria-labelledby={`${id}-${group.kind}`} className="flex flex-col">
              <p id={`${id}-${group.kind}`} className="px-2 pt-1.5 pb-1 text-xs font-medium text-muted">
                {t.search.groups[group.kind]}
              </p>
              {group.hits.map((hit, hitAt) => {
                const position = offsets[groupAt] + hitAt;
                const selected = position === current;
                return (
                  // Klavye girdi alanından yönetilir (aria-activedescendant); satırın kendisi yalnız fareyle tıklanır.
                  <div
                    key={hit.id}
                    id={optionId(position)}
                    role="option"
                    aria-selected={selected}
                    onClick={() => go(hit)}
                    onMouseMove={() => setActive(position)}
                    className={cn("flex min-h-10 cursor-pointer items-center gap-3 rounded-md px-2 py-1.5", selected && "bg-surface-strong")}
                  >
                    <HitMark kind={group.kind} name={hit.name} locale={locale} />
                    {/* Dar ekranda ayrıntı ikinci satırda, genişte adın yanında soluk yazar. */}
                    <span className="flex min-w-0 flex-1 flex-col sm:flex-row sm:items-baseline sm:gap-2.5">
                      <span className="max-w-full shrink-0 truncate text-sm font-medium text-fg sm:max-w-[60%]">{hit.name}</span>
                      {hit.detail ? <span className="min-w-0 truncate text-xs text-muted sm:text-sm">{hit.detail}</span> : null}
                    </span>
                    <CornerDownLeft aria-hidden className={cn("size-4 shrink-0 text-muted", selected ? "visible" : "invisible")} />
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Genel arama: lead, kişi ve şirketlerde arar; ↑ ↓ ile gezilir, Enter kaydı açar. Komut paleti gibi üstte açılır. */
export function SearchDialog({
  ws,
  open,
  onOpenChange,
  returnFocusTo,
}: {
  ws: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  returnFocusTo?: RefObject<HTMLElement | null>;
}) {
  const { t } = useI18n();
  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      <D.Portal>
        <D.Overlay className="motion-fade fixed inset-0 z-40 bg-overlay" />
        <D.Content
          aria-describedby={undefined}
          onCloseAutoFocus={(event) => {
            if (returnFocusTo?.current) {
              event.preventDefault();
              returnFocusTo.current.focus();
            }
          }}
          className="fixed top-3 left-1/2 z-50 flex max-h-[calc(100dvh-1.5rem)] w-[calc(100vw-1.5rem)] max-w-xl -translate-x-1/2 flex-col overflow-hidden rounded-xl bg-bg shadow-modal md:top-[12vh] md:max-h-[min(36rem,76vh)]"
        >
          <D.Title className="sr-only">{t.search.title}</D.Title>
          <SearchBody ws={ws} onDone={() => onOpenChange(false)} />
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}
