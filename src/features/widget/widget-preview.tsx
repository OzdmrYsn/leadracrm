"use client";

// Önizleme sayfası: yönetici pencereyi kendi sitesine eklemeden önce burada dener. Sayfa bir müşteri sitesinin yerine
// geçer ve yerleştirme kodundaki betiği (public/widget.js) aynen yükler; düğme gerçek sitede nasıl çalışacaksa öyle çalışır.
import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { TriangleAlert } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { Notice } from "@/components/ui/feedback";
import { useI18n } from "@/i18n";
import { api, ApiError } from "@/lib/api";
import type { WidgetConfig } from "@/lib/types";

/** Sitenin yerini tutan soluk iskelet: üst menü, başlık ve birkaç içerik kutusu. Yalnız süstür. */
function SiteSketch() {
  const bar = "rounded-pill bg-surface-strong";
  return (
    <div aria-hidden className="overflow-hidden rounded-xl border bg-bg shadow-card">
      <div className="flex items-center justify-between gap-4 border-b px-5 py-3.5">
        <span className="flex items-center gap-2">
          <span className="size-6 rounded-md bg-surface-strong" />
          <span className={`h-2.5 w-20 ${bar}`} />
        </span>
        <span className="hidden items-center gap-4 sm:flex">
          <span className={`h-2 w-12 ${bar}`} />
          <span className={`h-2 w-14 ${bar}`} />
          <span className={`h-2 w-10 ${bar}`} />
          <span className="h-7 w-20 rounded-md bg-surface-strong" />
        </span>
      </div>
      <div className="flex flex-col gap-3 px-5 pt-8 pb-6 sm:px-8">
        <span className={`h-4 w-3/4 max-w-sm ${bar}`} />
        <span className={`h-4 w-1/2 max-w-xs ${bar}`} />
        <span className={`mt-2 h-2.5 w-5/6 max-w-md ${bar}`} />
        <span className={`h-2.5 w-2/3 max-w-sm ${bar}`} />
      </div>
      <div className="grid grid-cols-1 gap-3 px-5 pb-6 sm:grid-cols-3 sm:px-8 sm:pb-8">
        {[0, 1, 2].map((item) => (
          <span key={item} className="flex flex-col gap-2.5 rounded-lg bg-surface p-4">
            <span className="h-16 rounded-md bg-surface-strong" />
            <span className={`h-2.5 w-3/4 ${bar}`} />
            <span className={`h-2 w-1/2 ${bar}`} />
          </span>
        ))}
      </div>
    </div>
  );
}

export function WidgetPreview({ widgetId }: { widgetId: string }) {
  const { t } = useI18n();
  const w = t.widget;
  const config = useQuery({
    queryKey: ["widget", widgetId, "config"],
    queryFn: () => api.get<WidgetConfig>(`/api/widget/${widgetId}/config`),
    retry: (count, error) => !(error instanceof ApiError && error.status === 404) && count < 2,
  });

  useEffect(() => {
    const script = document.createElement("script");
    script.src = "/widget.js";
    script.async = true;
    script.setAttribute("data-chat-widget", widgetId);
    document.body.appendChild(script);
    return () => {
      script.remove();
      for (const frame of document.querySelectorAll(`iframe[data-chat-widget="${CSS.escape(widgetId)}"]`)) frame.remove();
    };
  }, [widgetId]);

  return (
    <main className="flex min-h-dvh flex-col bg-canvas">
      <header className="flex h-(--layout-header) shrink-0 items-center px-4 md:px-8">
        <Logo />
      </header>
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-8 px-4 pt-6 pb-28 md:px-8 md:pt-10">
        <div className="flex max-w-2xl flex-col gap-2">
          <h1 className="text-xl text-balance text-fg">{w.previewLead}</h1>
          <p className="text-base text-pretty text-muted">{w.previewBody}</p>
        </div>
        {config.isError ? (
          <Notice tone="warning" icon={<TriangleAlert aria-hidden />}>
            {w.previewOff}
          </Notice>
        ) : null}
        <SiteSketch />
      </div>
    </main>
  );
}
