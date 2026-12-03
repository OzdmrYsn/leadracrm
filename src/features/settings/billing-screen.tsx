"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Check, FlaskConical, Info, TriangleAlert } from "lucide-react";
import { SettingsSection, settingsCard, settingsCardBody, settingsCardFooter, settingsEmpty, settingsPage } from "@/components/app/settings-frame";
import { Button } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import { EmptyState, Notice, Skeleton } from "@/components/ui/feedback";
import { Field, Input } from "@/components/ui/field";
import { Dialog, DialogClose } from "@/components/ui/overlay";
import { Badge } from "@/components/ui/tag";
import { fill, useI18n } from "@/i18n";
import { daysLeft, MAX_SEATS, periodTotal, type Billing, type BillingPeriod, type SubscriptionState } from "@/lib/billing";
import { errorText } from "@/lib/errors";
import { formatDate, formatMoney } from "@/lib/format";
import { useBilling, useCancelSubscription, useChangePlan, useChangeSeats, useNow, useResumeSubscription, useSession, useStartCheckout } from "@/lib/hooks";
import { isPaidPlan, type PaidPlan } from "@/lib/plans";
import type { Workspace } from "@/lib/types";
import { PlanPicker } from "./plan-picker";

const TONE: Record<SubscriptionState, "info" | "success" | "warning" | "danger"> = { trialing: "info", active: "success", past_due: "warning", expired: "danger", canceled: "danger" };

function seatValue(text: string): number | null {
  const value = Number(text);
  return /^\d{1,3}$/.test(text.trim()) && value >= 1 && value <= MAX_SEATS ? value : null;
}

/** Abonelik başlatma formu: ödeme dönemi, plan ve koltuk sayısı. Ödeme, sağlayıcının sayfasında yapılır. */
function SubscribeForm({ ws, billing, workspace }: { ws: string; billing: Billing; workspace: Workspace }) {
  const { t } = useI18n();
  const b = t.billing;
  const id = useId();
  const checkout = useStartCheckout(ws);
  const { subscription, price } = billing;
  const [seats, setSeats] = useState(String(Math.max(subscription.seatsUsed, 1)));
  const [period, setPeriod] = useState<BillingPeriod>("month");
  // Deneme Pro'nun özellikleriyle açıldığı için varsayılan Pro: kullanılan hiçbir şey kapanmaz. Eski abonelik varsa onun planı.
  const [plan, setPlan] = useState<PaidPlan>(isPaidPlan(subscription.plan) ? subscription.plan : "pro");
  const [submitted, setSubmitted] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const count = seatValue(seats);
  const seatError = !submitted ? undefined : count === null ? b.seatsInvalid : count < subscription.seatsUsed ? fill(b.seatsBelow, { count: subscription.seatsUsed }) : undefined;
  const money = (minor: number) => formatMoney(minor, price.currency, workspace.locale);

  function submit(event: FormEvent) {
    event.preventDefault();
    setSubmitted(true);
    setProblem(null);
    if (count === null || count < subscription.seatsUsed) return;
    checkout.mutate({ plan, seats: count, period }, { onSuccess: ({ url }) => window.location.assign(url), onError: (error) => setProblem(errorText(error, t)) });
  }

  return (
    <form onSubmit={submit} noValidate className={settingsCard}>
      <div className={cn(settingsCardBody, "gap-5")}>
        {problem ? (
          <Notice tone="danger" icon={<TriangleAlert aria-hidden />}>
            {problem}
          </Notice>
        ) : null}
        <fieldset className="min-w-0">
          <legend className="mb-1.5 text-sm font-medium text-fg">{b.period}</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {(["month", "year"] as const).map((option) => {
              const selected = period === option;
              return (
                <label
                  key={option}
                  className={cn(
                    "relative flex cursor-pointer items-start gap-3 rounded-lg border p-4 transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus",
                    selected ? "border-accent bg-accent-soft/40" : "border-border-strong bg-bg hover:bg-surface",
                  )}
                >
                  {/* Seçim düğmesi kartın tamamını kaplar (dokunma hedefi kart kadardır); görünen işaret yanındaki dairedir. */}
                  <input
                    type="radio"
                    name={`${id}-period`}
                    value={option}
                    checked={selected}
                    onChange={() => setPeriod(option)}
                    className="absolute inset-0 size-full cursor-pointer opacity-0"
                  />
                  <span
                    aria-hidden
                    className={cn("mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-pill border bg-bg", selected ? "border-accent" : "border-border-input")}
                  >
                    {selected ? <span className="size-2 rounded-pill bg-accent" /> : null}
                  </span>
                  <span className="flex flex-col gap-0.5">
                    <span className="text-sm font-medium text-fg">{b.periods[option]}</span>
                    <span className="text-xs text-muted">{option === "year" ? fill(b.yearNote, { months: 12 - price.yearMonths }) : b.monthNote}</span>
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>
        <PlanPicker name={`${id}-plan`} value={plan} onChange={setPlan} period={period} locale={workspace.locale} />
        <Field id={`${id}-seats`} label={b.seats} hint={fill(b.seatsHint, { count: subscription.seatsUsed })} error={seatError} required>
          <Input
            id={`${id}-seats`}
            inputMode="numeric"
            value={seats}
            onChange={(event) => setSeats(event.target.value)}
            maxLength={3}
            className="max-w-32 tabular-nums"
            aria-invalid={seatError ? true : undefined}
            aria-describedby={`${id}-seats-note`}
          />
        </Field>
        <div className="flex flex-col gap-1 rounded-lg bg-surface px-4 py-3.5">
          <p className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <span className="text-sm text-muted tabular-nums">{fill(b.perSeat, { plan: t.plans.names[plan], price: money(price.plans[plan]) })}</span>
            <span className="text-xl font-semibold text-fg tabular-nums">
              {count !== null ? fill(period === "year" ? b.totalYear : b.totalMonth, { total: money(periodTotal(price, plan, count, period)) }) : "—"}
            </span>
          </p>
        </div>
        {!billing.canPay ? <Notice tone="info">{b.noProvider}</Notice> : null}
        {billing.sandbox ? (
          <Notice tone="warning" icon={<FlaskConical aria-hidden />}>
            {b.sandbox}
          </Notice>
        ) : null}
      </div>
      <div className={settingsCardFooter}>
        <Button type="submit" variant="primary" loading={checkout.isPending} disabled={!billing.canPay}>
          {b.goToPayment}
        </Button>
      </div>
    </form>
  );
}

/** Etkin abonelikte plan değiştirme. Kurumsal plan görüşmeyle yönetilir, burada değişmez. */
function PlanForm({ ws, billing, workspace, onFlash }: { ws: string; billing: Billing; workspace: Workspace; onFlash: (text: string | null) => void }) {
  const { t } = useI18n();
  const b = t.billing;
  const id = useId();
  const change = useChangePlan(ws);
  const { subscription } = billing;
  const current = isPaidPlan(subscription.plan) ? subscription.plan : null;
  const [plan, setPlan] = useState<PaidPlan>(current ?? "pro");
  const [problem, setProblem] = useState<string | null>(null);

  if (!current) return <Notice tone="info">{t.errors.plan_managed}</Notice>;

  function submit(event: FormEvent) {
    event.preventDefault();
    setProblem(null);
    onFlash(null);
    change.mutateAsync(plan).then(
      () => onFlash(fill(b.planSaved, { plan: t.plans.names[plan] })),
      (error) => setProblem(errorText(error, t)),
    );
  }

  return (
    <form onSubmit={submit} noValidate className={settingsCard}>
      <div className={cn(settingsCardBody, "gap-4")}>
        {problem ? (
          <Notice tone="danger" icon={<TriangleAlert aria-hidden />}>
            {problem}
          </Notice>
        ) : null}
        <PlanPicker name={`${id}-plan`} value={plan} onChange={setPlan} period={subscription.period ?? "month"} current={current} locale={workspace.locale} />
      </div>
      <div className={cn(settingsCardFooter, "flex-wrap items-center gap-3")}>
        <p className="mr-auto text-xs text-muted">{b.planChangeNote}</p>
        <Button type="submit" variant="primary" loading={change.isPending} disabled={plan === current}>
          {b.changePlan}
        </Button>
      </div>
    </form>
  );
}

/** Etkin abonelik: plan ve koltuk sayısını değiştirme, tek tıkla iptal. */
function ManageForm({ ws, billing, workspace, onFlash }: { ws: string; billing: Billing; workspace: Workspace; onFlash: (text: string | null) => void }) {
  const { t } = useI18n();
  const b = t.billing;
  const id = useId();
  const change = useChangeSeats(ws);
  const cancel = useCancelSubscription(ws);
  const resume = useResumeSubscription(ws);
  const { subscription } = billing;
  const [seats, setSeats] = useState(String(subscription.seats));
  const [submitted, setSubmitted] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const cancelButton = useRef<HTMLButtonElement>(null);

  const count = seatValue(seats);
  const seatError = !submitted ? undefined : count === null ? b.seatsInvalid : count < subscription.seatsUsed ? fill(b.seatsBelow, { count: subscription.seatsUsed }) : undefined;
  const end = subscription.currentPeriodEnd ? formatDate(subscription.currentPeriodEnd, workspace.locale, workspace.timezone, workspace.dateFormat) : "";
  const fail = (error: unknown) => setProblem(errorText(error, t));

  function submit(event: FormEvent) {
    event.preventDefault();
    setSubmitted(true);
    setProblem(null);
    onFlash(null);
    if (count === null || count < subscription.seatsUsed) return;
    // Sonuç gelince bu form yeni koltuk sayısıyla yeniden kurulur; bildirim bu yüzden üst bileşende durur.
    change.mutateAsync(count).then(() => onFlash(fill(b.seatsSaved, { count })), fail);
  }

  return (
    <div className="flex flex-col gap-4">
      {problem ? (
        <Notice tone="danger" icon={<TriangleAlert aria-hidden />}>
          {problem}
        </Notice>
      ) : null}
      {subscription.state === "active" ? <PlanForm key={subscription.plan} ws={ws} billing={billing} workspace={workspace} onFlash={onFlash} /> : null}
      {subscription.state === "active" ? (
        <form onSubmit={submit} noValidate className={settingsCard}>
          <div className={settingsCardBody}>
            <Field id={`${id}-seats`} label={b.seats} hint={fill(b.seatsHint, { count: subscription.seatsUsed })} error={seatError} required>
              <Input
                id={`${id}-seats`}
                inputMode="numeric"
                value={seats}
                onChange={(event) => setSeats(event.target.value)}
                maxLength={3}
                className="max-w-32 tabular-nums"
                aria-invalid={seatError ? true : undefined}
                aria-describedby={`${id}-seats-note`}
              />
            </Field>
          </div>
          <div className={settingsCardFooter}>
            <Button type="submit" variant="primary" loading={change.isPending} disabled={count === subscription.seats}>
              {b.updateSeats}
            </Button>
          </div>
        </form>
      ) : null}
      <div className="flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        {subscription.cancelAtPeriodEnd ? (
          <>
            <p className="text-sm text-fg">{fill(b.canceledUntil, { date: end })}</p>
            <Button
              className="self-start sm:self-auto"
              loading={resume.isPending}
              onClick={() => {
                onFlash(null);
                resume.mutateAsync(undefined).then(() => onFlash(b.resumed), fail);
              }}
            >
              {b.resume}
            </Button>
          </>
        ) : (
          <>
            <p className="text-sm text-pretty text-muted">{b.cancelNote}</p>
            <Button ref={cancelButton} className="self-start sm:self-auto" onClick={() => setConfirming(true)}>
              {b.cancel}
            </Button>
          </>
        )}
      </div>
      <Dialog
        title={b.cancelTitle}
        description={fill(b.cancelBody, { date: end })}
        closeLabel={t.common.close}
        open={confirming}
        onOpenChange={setConfirming}
        returnFocusTo={cancelButton}
        footer={
          <>
            <DialogClose asChild>
              <Button variant="ghost">{b.keep}</Button>
            </DialogClose>
            <Button
              variant="danger"
              loading={cancel.isPending}
              onClick={() => {
                onFlash(null);
                cancel.mutateAsync(undefined).then(
                  () => setConfirming(false),
                  (error) => {
                    fail(error);
                    setConfirming(false);
                  },
                );
              }}
            >
              {b.cancelConfirm}
            </Button>
          </>
        }
      >
        {null}
      </Dialog>
    </div>
  );
}

/** Ayarlar › Faturalandırma: abonelik durumu, koltuklar, ödeme dönemi, iptal ve faturalar. */
export function BillingScreen({ ws }: { ws: string }) {
  const { t } = useI18n();
  const b = t.billing;
  const session = useSession(ws);
  const isAdmin = session.data?.user.isAdmin ?? false;
  const billing = useBilling(ws, isAdmin);
  const now = useNow();
  const router = useRouter();
  const returned = useSearchParams().get("checkout");
  const [notice] = useState(returned);
  const [flash, setFlash] = useState<string | null>(null);

  useEffect(() => {
    if (returned) router.replace(`/w/${ws}/settings/billing`);
  }, [returned, router, ws]);

  if (session.isPending || (isAdmin && billing.isPending)) {
    return (
      <div aria-busy className="flex flex-col gap-4">
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-4 w-72" />
        <Skeleton className="h-24 w-full rounded-xl" />
        <Skeleton className="h-72 w-full rounded-xl" />
      </div>
    );
  }
  if (!session.data || (isAdmin && !billing.data)) {
    return (
      <div className="flex flex-1 items-center justify-center p-6">
        <EmptyState
          icon={<TriangleAlert />}
          title={t.common.loadFailed}
          action={
            <Button variant="secondary" onClick={() => void (session.data ? billing.refetch() : session.refetch())}>
              {t.common.retry}
            </Button>
          }
        />
      </div>
    );
  }

  const workspace = session.data.workspace;
  const subscription = billing.data?.subscription ?? session.data.subscription;
  const date = (iso: string | null) => (iso ? formatDate(iso, workspace.locale, workspace.timezone, workspace.dateFormat) : "");
  const detail: Record<SubscriptionState, string> = {
    trialing: fill(b.detail.trialing, { days: daysLeft(subscription.trialEndsAt, now), date: date(subscription.trialEndsAt) }),
    active: subscription.cancelAtPeriodEnd
      ? fill(b.canceledUntil, { date: date(subscription.currentPeriodEnd) })
      : fill(b.detail.active, { period: subscription.period ? b.periods[subscription.period] : "", date: date(subscription.currentPeriodEnd) }),
    past_due: b.detail.past_due,
    expired: b.detail.expired,
    canceled: b.detail.canceled,
  };

  const usage = billing.data?.usage ?? null;
  const count = (n: number) => new Intl.NumberFormat(workspace.locale).format(n);
  const seatShare = subscription.seats > 0 ? Math.min(100, Math.round((subscription.seatsUsed / subscription.seats) * 100)) : 0;

  return (
    <div className={settingsPage}>
      <SettingsSection title={b.title} description={b.body}>
        {notice === "success" ? (
          <Notice tone="success" icon={<Check aria-hidden />}>
            {b.paid}
          </Notice>
        ) : notice === "canceled" ? (
          <Notice tone="warning" icon={<Info aria-hidden />}>
            {b.notPaid}
          </Notice>
        ) : null}
        {flash ? (
          <div role="status">
            <Notice tone="success" icon={<Check aria-hidden />}>
              {flash}
            </Notice>
          </div>
        ) : null}
        {/* Özet: durum ve sonraki adım solda, koltuk kullanımı sağda (ince çubuk yalnız süstür; sayı yazılıdır). */}
        <div className="flex flex-col gap-4 rounded-xl border p-4 sm:flex-row sm:items-center sm:justify-between sm:gap-8 sm:p-5">
          <div className="flex min-w-0 flex-col items-start gap-2">
            <span className="flex flex-wrap items-center gap-2">
              <Badge tone={TONE[subscription.state]}>{b.states[subscription.state]}</Badge>
              {subscription.plan !== "trial" ? <span className="text-sm font-semibold text-fg">{fill(b.planNow, { plan: t.plans.names[subscription.plan] })}</span> : null}
            </span>
            <p className="text-sm text-pretty text-fg">{detail[subscription.state]}</p>
            {subscription.plan === "trial" && subscription.state === "trialing" ? <p className="text-xs text-muted">{b.trialPlan}</p> : null}
            {usage ? (
              <p className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted tabular-nums">
                <span>
                  {usage.leadLimit === null
                    ? fill(b.usageLeadsUnlimited, { used: count(usage.leads) })
                    : fill(b.usageLeads, { used: count(usage.leads), limit: count(usage.leadLimit) })}
                </span>
                <span>
                  {usage.channelLimit === null ? fill(b.usageChannelsUnlimited, { used: usage.channels }) : fill(b.usageChannels, { used: usage.channels, limit: usage.channelLimit })}
                </span>
              </p>
            ) : null}
          </div>
          <div className="flex w-full shrink-0 flex-col gap-2 sm:w-44">
            <p className="flex items-baseline justify-between gap-3">
              <span className="text-xs text-muted">{b.seatsUsedLabel}</span>
              <span className="text-base font-semibold text-fg tabular-nums">{fill(b.seatsUsed, { used: subscription.seatsUsed, seats: subscription.seats })}</span>
            </p>
            <span aria-hidden className="block h-1.5 overflow-hidden rounded-pill bg-surface-strong">
              <span className="block h-full rounded-pill bg-accent" style={{ width: `${seatShare}%` }} />
            </span>
          </div>
        </div>
        {!isAdmin || !billing.data ? (
          <Notice tone="info">{b.adminOnly}</Notice>
        ) : subscription.state === "active" || (subscription.state === "past_due" && subscription.cancelAtPeriodEnd) ? (
          <ManageForm key={`${subscription.plan}-${subscription.seats}-${subscription.cancelAtPeriodEnd}`} ws={ws} billing={billing.data} workspace={workspace} onFlash={setFlash} />
        ) : (
          <SubscribeForm ws={ws} billing={billing.data} workspace={workspace} />
        )}
        <ul className="flex flex-col gap-2 pt-1 text-sm text-muted">
          {b.promises.map((promise) => (
            <li key={promise} className="flex items-start gap-2.5">
              <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-success" />
              {promise}
            </li>
          ))}
        </ul>
      </SettingsSection>

      {isAdmin && billing.data ? (
        <SettingsSection title={b.invoices}>
          {billing.data.invoices.length === 0 ? (
            <p className={settingsEmpty}>{b.noInvoices}</p>
          ) : (
            <div className="overflow-x-auto rounded-xl border">
              <table className="w-full min-w-md border-collapse text-left text-sm">
                <thead className="bg-surface text-xs text-muted">
                  <tr className="border-b">
                    <th scope="col" className="h-9 px-4 font-medium">
                      {b.colDate}
                    </th>
                    <th scope="col" className="h-9 px-3 font-medium">
                      {b.colDetail}
                    </th>
                    <th scope="col" className="h-9 px-3 text-right font-medium">
                      {b.colAmount}
                    </th>
                    <th scope="col" className="h-9 px-4 font-medium">
                      {b.colStatus}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {billing.data.invoices.map((invoice) => (
                    <tr key={invoice.id} className="transition-colors hover:bg-surface">
                      <td className="h-11 px-4 whitespace-nowrap text-fg tabular-nums">{date(invoice.createdAt)}</td>
                      <td className="h-11 px-3 text-muted">{fill(b.invoiceDetail, { plan: t.plans.names[invoice.plan], seats: invoice.seats, period: b.periods[invoice.period] })}</td>
                      <td className="h-11 px-3 text-right font-medium whitespace-nowrap text-fg tabular-nums">{formatMoney(invoice.amountMinor, invoice.currency, workspace.locale)}</td>
                      <td className="h-11 px-4">
                        <Badge tone={invoice.status === "paid" ? "success" : "danger"}>{b.invoiceStatus[invoice.status]}</Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </SettingsSection>
      ) : null}
    </div>
  );
}
