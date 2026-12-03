"use client";

import { Check, Minus } from "lucide-react";
import { cn } from "@/components/ui/cn";
import { Badge } from "@/components/ui/tag";
import { fill, useI18n } from "@/i18n";
import type { Messages } from "@/i18n/tr";
import type { BillingPeriod } from "@/lib/billing";
import { formatMoney } from "@/lib/format";
import { PAID_PLANS, PLAN_CURRENCY, PLAN_LIMITS, PLAN_PRICES, yearlyMonthly, type PaidPlan, type PlanKey } from "@/lib/plans";

/** Planın sınırları, okunur satırlar olarak. included false: planda yok (çizgiyle gösterilir). */
export function planFeatures(plan: PlanKey, t: Messages, locale: string): Array<{ text: string; included: boolean }> {
  const p = t.plans;
  const limits = PLAN_LIMITS[plan];
  const count = (n: number) => new Intl.NumberFormat(locale).format(n);
  return [
    { text: limits.leadsPerSeat === null ? p.leadsUnlimited : fill(p.leads, { count: count(limits.leadsPerSeat) }), included: true },
    { text: limits.channels === null ? p.channelsUnlimited : fill(p.channels, { count: limits.channels }), included: true },
    { text: limits.automations ? p.automations : p.noAutomations, included: limits.automations },
  ];
}

/** Dönem için kullanıcı başına aylık fiyat (yıllıkta aylık karşılığı), küçük birimde. */
export const monthlyPrice = (plan: PaidPlan, period: BillingPeriod) => (period === "year" ? yearlyMonthly(plan) : PLAN_PRICES[plan]);

/**
 * Plan seçimi: üç ücretli plan seçilebilir kart, Kurumsal yalnız bilgi satırı. Kart bir radyo düğmesidir; dokunma hedefi
 * kartın tamamıdır. current: şu anki plan (etiketle gösterilir).
 */
export function PlanPicker({
  name,
  value,
  onChange,
  period,
  current,
  locale,
}: {
  name: string;
  value: PaidPlan;
  onChange: (plan: PaidPlan) => void;
  period: BillingPeriod;
  current?: PlanKey;
  locale: string;
}) {
  const { t } = useI18n();
  const p = t.plans;
  const money = (minor: number) => formatMoney(minor, PLAN_CURRENCY, locale);

  return (
    <fieldset className="flex min-w-0 flex-col gap-3">
      <legend className="mb-1.5 text-sm font-medium text-fg">{t.billing.planLegend}</legend>
      <div className="grid gap-3 lg:grid-cols-3">
        {PAID_PLANS.map((plan) => {
          const selected = value === plan;
          return (
            <label
              key={plan}
              className={cn(
                "relative flex cursor-pointer flex-col gap-3 rounded-xl border p-4 transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus",
                selected ? "border-accent bg-accent-soft/40" : "border-border-strong bg-bg hover:bg-surface",
              )}
            >
              <input type="radio" name={name} value={plan} checked={selected} onChange={() => onChange(plan)} className="absolute inset-0 size-full cursor-pointer opacity-0" />
              <span className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2">
                  <span
                    aria-hidden
                    className={cn("flex size-4 shrink-0 items-center justify-center rounded-pill border bg-bg", selected ? "border-accent" : "border-border-input")}
                  >
                    {selected ? <span className="size-2 rounded-pill bg-accent" /> : null}
                  </span>
                  <span className="text-base font-semibold text-fg">{p.names[plan]}</span>
                </span>
                {current === plan ? <Badge tone="success">{t.billing.planCurrent}</Badge> : null}
              </span>
              <span className="flex flex-wrap items-baseline gap-x-1.5">
                <span className="text-2xl font-semibold tracking-tight text-fg tabular-nums">{money(monthlyPrice(plan, period))}</span>
                <span className="text-xs whitespace-nowrap text-muted">{p.perSeatMonth}</span>
              </span>
              <span className="text-xs text-pretty text-muted">{p.blurbs[plan]}</span>
              <ul className="flex flex-col gap-1.5 border-t pt-3 text-sm">
                {planFeatures(plan, t, locale).map((feature) => (
                  <li key={feature.text} className={cn("flex items-start gap-2", feature.included ? "text-fg" : "text-muted")}>
                    {feature.included ? <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-success" /> : <Minus aria-hidden className="mt-0.5 size-4 shrink-0" />}
                    {feature.text}
                  </li>
                ))}
              </ul>
            </label>
          );
        })}
      </div>
      <div className="flex flex-col gap-1 rounded-xl border border-dashed px-4 py-3 sm:flex-row sm:items-baseline sm:justify-between sm:gap-6">
        <p className="text-sm text-fg">
          <span className="font-semibold">{p.names.enterprise}</span>
          <span className="text-muted"> · {p.blurbs.enterprise}</span>
        </p>
        <p className="shrink-0 text-sm text-muted">
          <span className="font-medium text-fg">{p.contact}</span> · {p.contactBody}
        </p>
      </div>
      <p className="text-xs text-pretty text-muted">{p.everyPlan}</p>
    </fieldset>
  );
}
