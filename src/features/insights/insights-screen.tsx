"use client";

import { useId, useState, type ReactNode } from "react";
import Link from "next/link";
import { Cable, ChartColumn, MessageSquare, TriangleAlert, Zap } from "lucide-react";
import { ScreenHeader } from "@/components/app/shell";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import { EmptyState, Skeleton } from "@/components/ui/feedback";
import { Select } from "@/components/ui/select";
import { eventText } from "@/features/chat/feed";
import { fill, useI18n } from "@/i18n";
import { formatAgo, formatMoney } from "@/lib/format";
import { useInsights, useNow, useSession } from "@/lib/hooks";
import type { Insights, LeadEvent } from "@/lib/types";

const RANGES = [7, 30, 65] as const;
const EVERYONE = "all";

const shortDay = (day: string, locale: string) => new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${day}T00:00:00Z`));

/** Eksen: en çok dört aralıklı, "temiz" adımlı (1, 2, 5, 10, 20 ...) bir ölçek. Üst değer en büyük değerin üstündeki ilk adımdır. */
function axis(max: number): { top: number; ticks: number[] } {
  const peak = Math.max(1, max);
  let step = 1;
  for (let power = 1; power < 1e9; power *= 10) {
    const found = [1, 2, 5].map((multiple) => multiple * power).find((candidate) => Math.ceil(peak / candidate) <= 4);
    if (found) {
      step = found;
      break;
    }
  }
  const top = Math.ceil(peak / step) * step;
  return { top, ticks: Array.from({ length: top / step + 1 }, (_, index) => top - index * step) };
}

/** Rapor kutusu: başlık ve isteğe bağlı açıklama üstte. flush: tablo ve listeler kutunun kenarına kadar uzanır. */
function Card({ title, body, flush = false, children, className }: { title: string; body?: string; flush?: boolean; children: ReactNode; className?: string }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className={cn("flex min-w-0 flex-col overflow-clip rounded-xl border bg-bg", className)}>
      <div className="flex flex-col gap-0.5 px-5 pt-4 pb-3">
        <h2 id={id} className="text-sm font-semibold text-fg">
          {title}
        </h2>
        {body ? <p className="text-sm text-muted">{body}</p> : null}
      </div>
      <div className={cn("flex min-w-0 flex-1 flex-col", !flush && "px-5 pb-5")}>{children}</div>
    </section>
  );
}

/**
 * Özet şeridindeki tek bir sayı: etiket, değer ve isteğe bağlı açıklama.
 * live: dönemden bağımsız, şu anki durum olduğunu söyleyen kısa not; açıklamanın yanında küçük bir noktayla durur.
 */
function Tile({ label, value, detail, live, alert = false }: { label: string; value: string; detail?: string; live?: string; alert?: boolean }) {
  return (
    <div className="flex min-w-0 flex-col gap-1 bg-bg px-4 py-4 sm:px-5">
      <dt className="text-sm text-muted">
        <span>{label}</span>
      </dt>
      <dd className={cn("text-xl", alert ? "text-danger" : "text-fg")}>{value}</dd>
      {detail || live ? (
        <dd className="flex min-w-0 items-center gap-2 text-xs text-muted">
          {detail ? <span className="truncate">{detail}</span> : null}
          {live ? (
            <span className="inline-flex shrink-0 items-center gap-1">
              <span aria-hidden className="size-1.5 rounded-pill bg-accent" />
              {live}
            </span>
          ) : null}
        </dd>
      ) : null}
    </div>
  );
}

/**
 * Günlük sütunlar: tek seri, tek renk. Sütun en çok 24 piksel kalındır, ucu yuvarlak, tabanı düzdür; komşu sütunlar
 * arasında 2 piksel boşluk kalır. En yoğun günün değeri sütunun üstünde yazar; üzerine gelince her günün değeri görünür.
 * Aynı veri altındaki tabloda da vardır (klavye ve ekran okuyucu için).
 */
function DailyChart({ data, locale }: { data: Insights["daily"]; locale: string }) {
  const { t } = useI18n();
  const { top, ticks } = axis(Math.max(...data.map((point) => point.created)));
  const total = data.reduce((sum, point) => sum + point.created, 0);
  const peak = data.reduce((best, point) => (point.created > best.created ? point : best), data[0]);
  const from = shortDay(data[0].day, locale);
  const to = shortDay(data[data.length - 1].day, locale);
  const summary = total === 0 ? fill(t.insights.dailyNone, { from, to }) : fill(t.insights.dailySummary, { from, to, total, peakDay: shortDay(peak.day, locale), peak: peak.created });
  const middle = data.length > 6 ? data[Math.floor((data.length - 1) / 2)] : null;

  return (
    <figure className="flex flex-1 flex-col gap-3">
      <figcaption className="text-sm text-muted">{summary}</figcaption>
      <div role="img" aria-label={summary} className="flex flex-1 gap-3 pt-2">
        <div aria-hidden className="relative h-44 w-5 shrink-0 text-right text-xs text-muted tabular-nums">
          {ticks.map((tick) => (
            <span key={tick} className="absolute right-0 translate-y-1/2 leading-none" style={{ bottom: `${(tick / top) * 100}%` }}>
              {tick}
            </span>
          ))}
        </div>
        <div aria-hidden className="relative h-44 min-w-0 flex-1">
          {ticks.map((tick) => (
            <span key={tick} className="absolute inset-x-0 border-t border-chart-grid" style={{ bottom: `${(tick / top) * 100}%` }} />
          ))}
          <div className="absolute inset-0 flex items-end gap-0.5">
            {data.map((point, index) => (
              // Sütunun tamamı (boş kısmı dahil) imleç alanıdır; değer küçük olsa da üzerine gelmek kolaydır.
              <div key={point.day} className="group relative flex h-full min-w-0 flex-1 items-end justify-center rounded-t-sm transition-colors hover:bg-surface">
                <div className="relative w-full max-w-6 rounded-t-sm bg-chart-1" style={{ height: `${(point.created / top) * 100}%` }}>
                  {total > 0 && point === peak ? (
                    <span className="absolute bottom-full left-1/2 mb-1 -translate-x-1/2 text-xs font-semibold text-fg tabular-nums group-hover:invisible">{point.created}</span>
                  ) : null}
                </div>
                <div
                  className={cn(
                    "pointer-events-none absolute bottom-full z-10 mb-1.5 hidden rounded-md bg-bg px-2.5 py-1.5 text-xs whitespace-nowrap shadow-pop group-hover:block",
                    index < data.length / 3 ? "left-0" : index > (data.length * 2) / 3 ? "right-0" : "left-1/2 -translate-x-1/2",
                  )}
                >
                  <span className="block font-semibold text-fg">{fill(t.insights.leadCount, { count: point.created })}</span>
                  <span className="block text-muted">{shortDay(point.day, locale)}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
      <div aria-hidden className="flex justify-between pl-8 text-xs text-muted">
        <span>{from}</span>
        {middle ? <span>{shortDay(middle.day, locale)}</span> : null}
        <span>{to}</span>
      </div>
      <details className="mt-1 text-sm">
        <summary className="w-fit cursor-pointer rounded-sm text-sm font-medium text-muted transition-colors hover:text-fg">{t.insights.dailyTable}</summary>
        {/* Kaydırılabilir alan klavyeyle de kaydırılabilsin diye odaklanabilir. */}
        <div tabIndex={0} role="region" aria-label={`${t.insights.dailyTitle}: ${t.insights.dailyTable}`} className="mt-2 max-h-60 overflow-y-auto rounded-lg border">
          <table className="w-full border-collapse text-left text-sm">
            <thead className="sticky top-0 bg-surface text-xs text-muted">
              <tr>
                <th scope="col" className="h-8 px-3 font-medium">
                  {t.insights.colDay}
                </th>
                <th scope="col" className="h-8 px-3 text-right font-medium">
                  {t.insights.created}
                </th>
              </tr>
            </thead>
            <tbody>
              {data.map((point) => (
                <tr key={point.day} className="border-t">
                  <th scope="row" className="h-8 px-3 font-normal text-fg">
                    {shortDay(point.day, locale)}
                  </th>
                  <td className="h-8 px-3 text-right text-fg tabular-nums">{point.created}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}

type BarRow = { key: string; name: string; count: number; detail?: string; color?: number };

/**
 * Ad, çubuk ve sayı: çubuklar aynı tabandan başlar, sayı her satırda yazar. Geniş kutuda üçü bir satırda, dar kutuda
 * çubuk adın altına iner. Aşamalar kendi renginde (panodaki gibi), diğerleri tek renk.
 */
function BarList({ rows }: { rows: BarRow[] }) {
  const { t } = useI18n();
  const max = Math.max(1, ...rows.map((row) => row.count));
  return (
    <ul className="@container flex flex-col gap-3.5">
      {rows.map((row) => (
        <li
          key={row.key}
          className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1.5 @md:grid-cols-[minmax(0,10rem)_minmax(0,1fr)_minmax(0,9rem)]"
        >
          <span className="flex min-w-0 items-center gap-2 text-sm text-fg">
            {row.color ? <span aria-hidden className="size-2 shrink-0 rounded-pill" style={{ background: `var(--stage-strong-${row.color})` }} /> : null}
            <span className="truncate">{row.name}</span>
          </span>
          <span aria-hidden className="col-span-2 row-start-2 block h-2 @md:col-span-1 @md:row-start-auto">
            <span
              className={cn("block h-full rounded-r-sm", !row.color && "bg-chart-1")}
              style={{ width: `${(row.count / max) * 100}%`, background: row.color ? `var(--stage-strong-${row.color})` : undefined }}
            />
          </span>
          <span className="flex items-baseline justify-end gap-2 text-sm whitespace-nowrap tabular-nums">
            <span className="text-fg">{fill(t.insights.leadCount, { count: row.count })}</span>
            {row.detail ? <span className="text-muted">{row.detail}</span> : null}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Tek bir oran: dolu kısım ve aynı tonun açık adımındaki zemin. */
function WinRate({ won, lost }: { won: number; lost: number }) {
  const { t } = useI18n();
  const id = useId();
  const closed = won + lost;
  if (closed === 0) return <p className="text-sm text-muted">{t.insights.winRateNone}</p>;
  const rate = Math.round((won / closed) * 100);
  return (
    <div className="flex flex-col gap-2.5">
      <p id={id} className="text-xl text-fg">
        %{rate}
      </p>
      <div role="meter" aria-labelledby={id} aria-valuemin={0} aria-valuemax={100} aria-valuenow={rate} aria-valuetext={`%${rate}`} className="h-2 overflow-hidden rounded-pill bg-chart-track">
        <div className="h-full rounded-pill bg-chart-1" style={{ width: `${rate}%` }} />
      </div>
      <p className="text-xs text-muted">{fill(t.insights.winRateDetail, { won, closed })}</p>
    </div>
  );
}

/** Etkinliği yapanın işareti: kişi ise avatarı, değilse (tetikleyici, kaynak, gelen mesaj) küçük bir simge. */
function Actor({ event, locale }: { event: LeadEvent; locale: string }) {
  if (event.actorKind === "user" && event.actorName) return <Avatar name={event.actorName} size="sm" locale={locale} decorative />;
  const Icon = event.actorKind === "automation" ? Zap : event.actorKind === "integration" ? Cable : MessageSquare;
  return (
    <span aria-hidden className="flex size-6 shrink-0 items-center justify-center rounded-pill bg-surface-strong text-muted">
      <Icon className="size-3.5" />
    </span>
  );
}

/** Raporlar: dönem özeti, günlük yeni lead'ler, aşama dağılımı, kayıp nedenleri, kişilere göre sonuçlar, son etkinlikler. */
export function InsightsScreen({ ws }: { ws: string }) {
  const { t } = useI18n();
  const session = useSession(ws);
  const now = useNow();
  const [days, setDays] = useState<number>(30);
  const [responsible, setResponsible] = useState(EVERYONE);
  const insights = useInsights(ws, days, responsible === EVERYONE ? "" : responsible);

  const locale = session.data?.workspace.locale ?? "tr-TR";
  const currency = session.data?.workspace.currency ?? "TRY";
  const money = (minor: number) => formatMoney(minor, currency, locale);
  const data = insights.data;
  // Boş durum yalnız süzgeçsiz görünümde: süzgeçle sıfır çıkması "veri yok" demek değildir.
  const empty = data && responsible === EVERYONE ? data.totals.created + data.totals.won + data.totals.lost + data.totals.open === 0 && data.events.length === 0 : false;
  const stageColor = new Map((session.data?.pipelines ?? []).flatMap((pipeline) => pipeline.stages).map((stage) => [stage.id, stage.color] as const));

  return (
    <>
      <ScreenHeader title={t.insights.title} />
      {/* Süzgeçler tek satırda, kapsadıkları her şeyin üstünde durur; altındaki bütün sayılar aynı dilimi gösterir. */}
      <div role="group" aria-label={t.insights.filters} className="flex shrink-0 flex-wrap items-center gap-2 border-b bg-bg px-4 py-2 md:px-5">
        <div className="min-w-0 flex-1 sm:w-40 sm:flex-none">
          <Select
            aria-label={t.insights.range}
            value={String(days)}
            onValueChange={(next) => setDays(Number(next))}
            className="h-8"
            options={RANGES.map((value) => ({ value: String(value), label: t.insights.ranges[value] }))}
          />
        </div>
        <div className="min-w-0 flex-1 sm:w-48 sm:flex-none">
          <Select
            aria-label={t.insights.responsible}
            value={responsible}
            onValueChange={setResponsible}
            className="h-8"
            options={[
              { value: EVERYONE, label: t.insights.everyone },
              ...(session.data?.users ?? []).map((user) => ({ value: user.id, label: user.name })),
              { value: "none", label: t.common.unassigned },
            ]}
          />
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {insights.isPending ? (
          <div aria-busy className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-4 py-6 md:px-8">
            <Skeleton className="h-24 w-full rounded-xl" />
            <div className="grid gap-4 lg:grid-cols-3">
              <Skeleton className="h-80 w-full rounded-xl lg:col-span-2" />
              <Skeleton className="h-80 w-full rounded-xl" />
            </div>
          </div>
        ) : insights.isError || !data ? (
          <EmptyState
            icon={<TriangleAlert />}
            title={t.common.loadFailed}
            action={
              <Button variant="secondary" onClick={() => void insights.refetch()}>
                {t.common.retry}
              </Button>
            }
          />
        ) : empty ? (
          <EmptyState icon={<ChartColumn />} title={t.insights.emptyTitle} body={t.insights.emptyBody} />
        ) : (
          // Yeni dönem yüklenirken eski rapor yerinde, soluk durur: düzen sıçramaz.
          <div className={cn("mx-auto flex w-full max-w-6xl flex-col gap-4 px-4 py-6 transition-opacity md:px-8", insights.isPlaceholderData && "opacity-60")}>
            <section aria-label={t.insights.summary}>
              <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border bg-border sm:grid-cols-3 xl:grid-cols-6">
                <Tile label={t.insights.created} value={String(data.totals.created)} />
                <Tile label={t.insights.won} value={String(data.totals.won)} detail={money(data.totals.wonMinor)} />
                <Tile label={t.insights.lost} value={String(data.totals.lost)} detail={money(data.totals.lostMinor)} />
                <Tile label={t.insights.open} value={String(data.totals.open)} detail={money(data.totals.openMinor)} live={t.insights.openNow} />
                <Tile label={t.insights.tasksDone} value={String(data.totals.tasksDone)} />
                <Tile label={t.insights.tasksOverdue} value={String(data.totals.tasksOverdue)} live={t.insights.openNow} alert={data.totals.tasksOverdue > 0} />
              </dl>
            </section>

            <div className="grid gap-4 lg:grid-cols-3">
              <Card title={t.insights.dailyTitle} className="lg:col-span-2">
                <DailyChart data={data.daily} locale={locale} />
              </Card>
              <div className="flex min-w-0 flex-col gap-4">
                <Card title={t.insights.winRate}>
                  <WinRate won={data.totals.won} lost={data.totals.lost} />
                </Card>
                <Card title={t.insights.lossTitle} className="flex-1">
                  {data.lossReasons.length === 0 ? (
                    <p className="text-sm text-muted">{t.insights.lossNone}</p>
                  ) : (
                    <BarList rows={data.lossReasons.map((reason) => ({ key: reason.id ?? "none", name: reason.name ?? t.insights.lossUnknown, count: reason.count }))} />
                  )}
                </Card>
              </div>
            </div>

            <div className="grid gap-4 lg:grid-cols-3">
              <Card title={t.insights.stagesTitle} className="lg:col-span-2">
                {data.stages.every((stage) => stage.count === 0) ? (
                  <p className="text-sm text-muted">{t.insights.stagesNone}</p>
                ) : (
                  <BarList
                    rows={data.stages.map((stage) => ({
                      key: stage.id,
                      name: new Set(data.stages.map((item) => item.pipeline)).size > 1 ? `${stage.pipeline} › ${stage.name}` : stage.name,
                      count: stage.count,
                      detail: stage.totalMinor > 0 ? money(stage.totalMinor) : undefined,
                      color: stageColor.get(stage.id) ?? 8,
                    }))}
                  />
                )}
              </Card>
              <Card title={t.insights.eventsTitle} flush>
                {data.events.length === 0 ? (
                  <p className="px-5 pb-5 text-sm text-muted">{t.insights.eventsNone}</p>
                ) : (
                  <ul className="flex flex-col divide-y border-t">
                    {data.events.map((event) => (
                      <li key={event.id} className="flex items-start gap-3 px-5 py-3">
                        <Actor event={event} locale={locale} />
                        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                          <Link
                            href={`/w/${ws}/leads/${event.leadId}`}
                            className="w-fit max-w-full truncate rounded-sm text-sm font-medium text-fg underline decoration-border-strong underline-offset-4 transition-colors hover:decoration-fg"
                          >
                            {event.leadName}
                          </Link>
                          <span className="text-sm break-words text-muted">{eventText(event, t)}</span>
                        </div>
                        <time dateTime={event.createdAt} className="shrink-0 pt-0.5 text-xs text-muted tabular-nums">
                          {formatAgo(event.createdAt, now, t.time)}
                        </time>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            </div>

            <Card title={t.insights.usersTitle} body={t.insights.usersBody} flush>
              {/* Dar ekranda yana kaydırılır; kaydırma alanı klavyeyle de kaydırılabilsin diye odaklanabilir. */}
              <div tabIndex={0} role="group" aria-label={t.insights.usersTitle} className="overflow-x-auto border-t">
                <table className="w-full min-w-xl border-collapse text-left text-sm">
                  <thead className="bg-surface text-xs whitespace-nowrap text-muted">
                    <tr className="border-b">
                      <th scope="col" className="h-9 px-5 font-medium">
                        {t.insights.colUser}
                      </th>
                      {[t.insights.created, t.insights.won, t.insights.lost, t.insights.winRate, t.insights.colWonAmount].map((label) => (
                        <th key={label} scope="col" className="h-9 pr-4 pl-4 text-right font-medium last:pr-5">
                          {label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {data.users.map((user) => {
                      const closed = user.won + user.lost;
                      return (
                        <tr key={user.id ?? "none"} className="border-b transition-colors last:border-b-0 hover:bg-surface">
                          <th scope="row" className="h-11 max-w-64 px-5 font-medium text-fg">
                            <span className="flex min-w-0 items-center gap-2.5">
                              {user.name ? (
                                <Avatar name={user.name} size="sm" locale={locale} decorative />
                              ) : (
                                <span aria-hidden className="size-6 shrink-0 rounded-pill border border-dashed border-border-strong" />
                              )}
                              {user.name ? <span className="truncate">{user.name}</span> : <span className="truncate font-normal text-muted">{t.insights.noOwner}</span>}
                            </span>
                          </th>
                          <td className="h-11 px-4 text-right text-fg tabular-nums">{user.created}</td>
                          <td className="h-11 px-4 text-right text-fg tabular-nums">{user.won}</td>
                          <td className="h-11 px-4 text-right text-fg tabular-nums">{user.lost}</td>
                          <td className="h-11 px-4 text-right text-fg tabular-nums">
                            {closed > 0 ? `%${Math.round((user.won / closed) * 100)}` : <span className="text-muted">{t.common.none}</span>}
                          </td>
                          <td className="h-11 pr-5 pl-4 text-right text-fg tabular-nums">
                            {user.wonMinor > 0 ? money(user.wonMinor) : <span className="text-muted">{t.common.none}</span>}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Card>
          </div>
        )}
      </div>
    </>
  );
}
