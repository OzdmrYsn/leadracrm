"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { Check, Minus } from "lucide-react";
import { cn } from "@/components/ui/cn";
import { monthlyPrice, planFeatures } from "@/features/settings/plan-picker";
import { fill } from "@/i18n/fill";
import { tr } from "@/i18n/tr";
import type { BillingPeriod } from "@/lib/billing";
import { formatMoney } from "@/lib/format";
import { PAID_PLANS, PLAN_CURRENCY, PLAN_PRICES, YEAR_MONTHS } from "@/lib/plans";

const t = tr.landing.pricing;
const p = tr.plans;
const LOCALE = "tr-TR";
const money = (minor: number) => formatMoney(minor, PLAN_CURRENCY, LOCALE);

/**
 * Fiyatlar: dönem seçimi ve dört kart. Pro koyu kartta durur: deneme o planla açılır (bir övgü değil, olgu).
 * Kurumsal kartta fiyat yazmaz; görüşmeyle belirlenir.
 */
export function Pricing({ cta }: { cta: string }) {
  const id = useId();
  const [period, setPeriod] = useState<BillingPeriod>("month");

  return (
    <div className="mt-10 flex flex-col items-center gap-10">
      <fieldset className="flex flex-col items-center gap-2">
        <legend className="sr-only">{t.periodLabel}</legend>
        <div className="flex rounded-pill bg-mkt-mint p-1">
          {(["month", "year"] as const).map((option) => {
            const selected = period === option;
            return (
              <label
                key={option}
                className={cn(
                  "relative flex h-11 cursor-pointer items-center gap-2 rounded-pill px-5 text-[15px] font-semibold transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-mkt-ink",
                  selected ? "bg-bg text-mkt-ink shadow-mkt-sm" : "text-mkt-ink-soft hover:text-mkt-ink",
                )}
              >
                <input type="radio" name={`${id}-period`} value={option} checked={selected} onChange={() => setPeriod(option)} className="absolute inset-0 size-full cursor-pointer opacity-0" />
                {option === "month" ? t.monthly : t.yearly}
                {option === "year" ? <span className="rounded-pill bg-mkt-green px-2 py-0.5 text-xs text-mkt-on-ink">{t.save}</span> : null}
              </label>
            );
          })}
        </div>
      </fieldset>

      <ul className="grid w-full gap-4 md:grid-cols-2 xl:grid-cols-4">
        {PAID_PLANS.map((plan) => {
          const dark = plan === "pro";
          return (
            <li key={plan} className={cn("flex flex-col gap-6 rounded-3xl p-7", dark ? "bg-mkt-ink text-mkt-on-ink" : "bg-mkt-mint-card text-mkt-ink")}>
              <div className="flex flex-col gap-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xl font-semibold">{p.names[plan]}</h3>
                  {dark ? <span className="rounded-pill bg-mkt-mint-strong px-2.5 py-1 text-xs font-semibold text-mkt-ink">{t.trialBadge}</span> : null}
                </div>
                <p className={cn("text-sm text-pretty", dark ? "text-mkt-on-ink/75" : "text-mkt-ink-soft")}>{p.blurbs[plan]}</p>
              </div>
              <div className="flex flex-col gap-1">
                <p className="flex flex-wrap items-baseline gap-x-2">
                  <span className="text-mkt-display font-semibold tracking-tight tabular-nums">{money(monthlyPrice(plan, period))}</span>
                  <span className={cn("text-sm whitespace-nowrap", dark ? "text-mkt-on-ink/75" : "text-mkt-ink-soft")}>{p.perSeatMonth}</span>
                </p>
                <p className={cn("text-xs tabular-nums", dark ? "text-mkt-on-ink/75" : "text-mkt-ink-soft")}>
                  {period === "year"
                    ? fill(t.billedYearly, { total: money(PLAN_PRICES[plan] * YEAR_MONTHS) })
                    : fill(p.yearlyEquivalent, { price: money(monthlyPrice(plan, "year")) })}
                </p>
              </div>
              <ul className={cn("flex flex-1 flex-col gap-3 border-t pt-5 text-[15px]", dark ? "border-mkt-on-ink/20" : "border-mkt-line")}>
                {planFeatures(plan, tr, LOCALE).map((feature) => (
                  <li key={feature.text} className={cn("flex items-start gap-2.5", !feature.included && (dark ? "text-mkt-on-ink/60" : "text-mkt-ink-soft"))}>
                    {feature.included ? (
                      <Check aria-hidden className={cn("mt-0.5 size-4 shrink-0", dark ? "text-mkt-mint-strong" : "text-mkt-green")} strokeWidth={3} />
                    ) : (
                      <Minus aria-hidden className="mt-0.5 size-4 shrink-0" />
                    )}
                    {feature.text}
                  </li>
                ))}
              </ul>
              <Link
                href="/signup"
                className={cn(
                  "inline-flex h-12 items-center justify-center rounded-pill px-6 text-[15px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2",
                  dark ? "bg-mkt-mint-strong text-mkt-ink hover:brightness-95 focus-visible:outline-mkt-on-ink" : "bg-mkt-ink text-mkt-on-ink hover:bg-mkt-ink-hover focus-visible:outline-mkt-ink",
                )}
              >
                {cta}
                <span className="sr-only">{`: ${p.names[plan]}`}</span>
              </Link>
            </li>
          );
        })}
        <li className="flex flex-col gap-6 rounded-3xl border-2 border-mkt-line p-7">
          <div className="flex flex-col gap-2">
            <h3 className="text-xl font-semibold">{p.names.enterprise}</h3>
            <p className="text-sm text-pretty text-mkt-ink-soft">{p.blurbs.enterprise}</p>
          </div>
          <div className="flex flex-col gap-1">
            <p className="text-mkt-title">{p.contact}</p>
            <p className="text-xs text-mkt-ink-soft">{p.contactBody}</p>
          </div>
          <ul className="flex flex-1 flex-col gap-3 border-t border-mkt-line pt-5 text-[15px]">
            {[p.leadsUnlimited, p.channelsUnlimited, p.automations, t.enterpriseExtra].map((text) => (
              <li key={text} className="flex items-start gap-2.5">
                <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-mkt-green" strokeWidth={3} />
                {text}
              </li>
            ))}
          </ul>
        </li>
      </ul>

      <p className="max-w-3xl text-center text-sm text-pretty text-mkt-ink-soft">{p.everyPlan}</p>
    </div>
  );
}
