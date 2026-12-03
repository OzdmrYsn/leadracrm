"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Check } from "lucide-react";
import { buttonClass } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import { fill, useI18n } from "@/i18n";
import { useSession, useSetupProgress } from "@/lib/hooks";
import type { SetupProgress } from "@/lib/types";

const hiddenKey = (ws: string) => `leadra:kurulum-gizli:${ws}`;

/**
 * İlk kurulum listesi (yalnız yönetici): yeni çalışma alanında kalan beş adım. Adımlar gerçek veriden okunur; hepsi
 * bitince liste kendiliğinden kalkar. "Listeyi gizle" yalnız bu tarayıcıda gizler (kolaylık; veri değildir).
 */
export function SetupChecklist({ ws }: { ws: string }) {
  const { t } = useI18n();
  const s = t.home.setup;
  const progress = useSetupProgress(ws, true);
  const answers = useSession(ws).data?.onboarding.answers ?? null;
  const [hidden, setHidden] = useState<boolean | null>(null);
  useEffect(() => {
    let value = false;
    try {
      value = localStorage.getItem(hiddenKey(ws)) === "1";
    } catch {
      // Depo kapalıysa liste görünür kalır.
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- tarayıcı deposu yalnız tarayıcıda okunabilir
    setHidden(value);
  }, [ws]);

  const data = progress.data;
  if (!data || hidden !== false) return null;
  const root = `/w/${ws}`;
  // İlk giriş yanıtları listeyi kişiselleştirir: yalnız çalışan bir yönetici davet adımını görmez, seçilen kanallar
  // kaynak adımında yazar.
  const steps: Array<{ key: keyof SetupProgress; href: string }> = [
    { key: "pipeline", href: `${root}/pipelines` },
    { key: "source", href: `${root}/sources` },
    { key: "lead", href: `${root}/pipelines` },
    { key: "automation", href: `${root}/automations#tarifler` },
    ...(answers?.teamSize === "solo" ? [] : [{ key: "team" as const, href: `${root}/settings/users` }]),
  ];
  const chosen = (answers?.channels ?? []).filter((choice) => choice !== "other").map((choice) => t.onboarding.channels.options[choice]);
  const done = steps.filter((step) => data[step.key]).length;
  if (done === steps.length) return null;

  function hide() {
    try {
      localStorage.setItem(hiddenKey(ws), "1");
    } catch {
      // Depo kapalıysa yalnız bu açılışta gizlenir.
    }
    setHidden(true);
  }

  return (
    <section aria-labelledby="home-setup" className="flex flex-col gap-4 rounded-2xl bg-bg p-5 shadow-card md:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h2 id="home-setup" className="text-base font-semibold text-fg">
            {s.title}
          </h2>
          <p className="text-sm text-muted">{fill(s.progress, { done, total: steps.length })}</p>
        </div>
        <button type="button" onClick={hide} className="-mx-1 inline-flex min-h-8 items-center rounded-sm px-1 text-sm font-medium text-muted underline-offset-4 transition-colors hover:text-fg hover:underline">
          {s.hide}
        </button>
      </div>
      {/* Her adım bir parça: tamamlanan adımınki yeşile döner. */}
      <div aria-hidden className="flex gap-1">
        {steps.map((step) => (
          <span key={step.key} className={cn("h-1.5 flex-1 rounded-pill", data[step.key] ? "bg-accent-bright" : "bg-surface-strong")} />
        ))}
      </div>
      <ol className="flex flex-col divide-y border-y">
        {steps.map((step, index) => {
          const finished = data[step.key];
          const copy = s.steps[step.key];
          return (
            <li key={step.key} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
              {/* Numara ve metin birlikte durur; dar ekranda düğme alt satıra, metnin hizasına iner. */}
              <div className="flex min-w-0 flex-1 basis-60 items-start gap-3">
                <span
                  aria-hidden
                  className={cn(
                    "flex size-7 shrink-0 items-center justify-center rounded-pill text-sm font-semibold tabular-nums",
                    finished ? "bg-accent-bright text-on-accent" : "bg-accent text-on-accent",
                  )}
                >
                  {finished ? <Check className="size-4" strokeWidth={2.5} /> : index + 1}
                </span>
                <div className="flex min-w-0 flex-1 flex-col gap-0.5 pt-0.5">
                  <p className={cn("text-sm font-semibold", finished ? "text-muted line-through decoration-border-strong" : "text-fg")}>
                    {copy.title}
                    <span className="sr-only">{finished ? `, ${s.doneLabel}` : ""}</span>
                  </p>
                  {finished ? null : (
                    <p className="text-sm text-pretty text-muted">
                      {step.key === "source" && chosen.length > 0 ? fill(s.sourceChosen, { names: new Intl.ListFormat("tr-TR").format(chosen) }) : copy.body}
                    </p>
                  )}
                </div>
              </div>
              {finished ? null : (
                <Link href={step.href} className={buttonClass({ variant: "secondary", size: "sm", className: "max-sm:ml-10" })}>
                  {copy.action}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
