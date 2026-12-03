"use client";

import { useId, useRef, useState, type KeyboardEvent } from "react";
import { BarChart3, CalendarCheck2, Kanban, MessagesSquare } from "lucide-react";
import { cn } from "@/components/ui/cn";
import { tr } from "@/i18n/tr";
import { BoardShot, InboxShot, ReportShot, TodayShot } from "./shots";

const ICONS = [MessagesSquare, Kanban, CalendarCheck2, BarChart3] as const;
const SHOTS = [InboxShot, BoardShot, TodayShot, ReportShot] as const;

/**
 * İlk ekrandaki ürün turu: dört sekme, her biri ürünün bir ekranını büyük bir panelde gösterir. Sekmeler ok tuşlarıyla
 * gezilir (WAI-ARIA sekme düzeni); yalnız seçili panel çizilir.
 */
export function ProductTour() {
  const t = tr.landing.tour;
  const id = useId();
  const [active, setActive] = useState(0);
  const tabs = useRef<Array<HTMLButtonElement | null>>([]);

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const last = t.tabs.length - 1;
    const next = event.key === "ArrowRight" ? (active === last ? 0 : active + 1) : event.key === "ArrowLeft" ? (active === 0 ? last : active - 1) : event.key === "Home" ? 0 : event.key === "End" ? last : null;
    if (next === null) return;
    event.preventDefault();
    setActive(next);
    tabs.current[next]?.focus();
  }

  const Shot = SHOTS[active];
  return (
    <div className="flex flex-col items-center gap-6">
      <div role="tablist" aria-label={t.label} onKeyDown={onKeyDown} className="flex max-w-full gap-1 overflow-x-auto px-1 pb-1">
        {t.tabs.map((tab, index) => {
          const Icon = ICONS[index];
          const selected = index === active;
          return (
            <button
              key={tab.label}
              ref={(element) => {
                tabs.current[index] = element;
              }}
              type="button"
              role="tab"
              id={`${id}-tab-${index}`}
              aria-selected={selected}
              aria-controls={`${id}-panel`}
              tabIndex={selected ? 0 : -1}
              onClick={() => setActive(index)}
              className={cn(
                "inline-flex h-11 shrink-0 items-center gap-2 rounded-pill px-4 text-sm font-medium whitespace-nowrap transition-colors",
                selected ? "bg-mkt-ink text-mkt-on-ink" : "text-mkt-ink hover:bg-mkt-mint-card",
              )}
            >
              <Icon aria-hidden className="size-4" strokeWidth={2} />
              {tab.label}
            </button>
          );
        })}
      </div>
      <div
        role="tabpanel"
        id={`${id}-panel`}
        aria-labelledby={`${id}-tab-${active}`}
        className="relative w-full overflow-hidden rounded-3xl bg-linear-to-br from-mkt-mint-strong via-mkt-mint-card to-mkt-ice-strong px-3 pt-6 sm:px-10 sm:pt-10 lg:px-16 lg:pt-14"
      >
        {/* Ekran panelin altına taşar; alt kenar ekranın devam ettiğini sezdirir. */}
        <div key={active} className="motion-fade -mb-6 h-[340px] sm:-mb-8 sm:h-[460px] lg:h-[520px]">
          <Shot alt={t.tabs[active].alt} className="h-[380px] sm:h-[500px] lg:h-[560px]" />
        </div>
      </div>
    </div>
  );
}
