"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { CalendarCheck, Check, ChevronLeft, ChevronRight, Plus, TriangleAlert } from "lucide-react";
import { ScreenHeader } from "@/components/app/shell";
import { Button, segmentClass, segmentRail } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import { EmptyState, Skeleton } from "@/components/ui/feedback";
import { fill, useI18n } from "@/i18n";
import { addDays, addMonths, dayOf, dayRange, monthGrid, weekDays, zonedToUtc } from "@/lib/dates";
import { formatTime } from "@/lib/format";
import { useNow, useSession, useTasks } from "@/lib/hooks";
import type { Task, TaskType } from "@/lib/types";
import { TaskDialog } from "./task-dialog";
import { taskHref, TaskRow } from "./task-list";

type View = "day" | "week" | "month";

/** Gün etiketleri saat diliminden bağımsız olsun diye günün öğlesi alınır. */
const noon = (day: string, timeZone: string) => zonedToUtc(day, "12:00", timeZone);

/**
 * Görev türünün rengi: türün listedeki sırasına göre aşama paletinden, hep aynı sırayla. Kırmızı (6) gecikmeye ayrılmıştır,
 * listede yoktur; paletten fazla tür gri kalır. Renk süstür: türün adı görevin başlığında ve ipucunda yazar.
 */
const TYPE_TONES = [1, 5, 7, 4, 3, 2] as const;
function typeTone(typeId: string, types: TaskType[]): number {
  const index = types.findIndex((type) => type.id === typeId);
  return TYPE_TONES[index] ?? 8;
}

/**
 * Takvim hücresindeki görev: açık olan türünün açık tonunda, geciken kırmızı, tamamlanan soluk.
 * stacked: haftanın dar sütununda saat üstte, metin altta iki satıra kadar; ayda tek satır.
 */
function Chip({
  ws,
  task,
  now,
  locale,
  timeZone,
  tone,
  stacked = false,
}: {
  ws: string;
  task: Task;
  now: number;
  locale: string;
  timeZone: string;
  tone: number;
  stacked?: boolean;
}) {
  const { t } = useI18n();
  const done = task.completedAt !== null;
  const overdue = !done && new Date(task.dueAt).getTime() < now;
  const icon = done ? <Check aria-hidden className="size-3 shrink-0" /> : overdue ? <TriangleAlert aria-hidden className="size-3 shrink-0" /> : null;
  const time = <span className={cn("shrink-0 tabular-nums", !done && !overdue && "text-muted")}>{formatTime(task.dueAt, locale, timeZone)}</span>;
  return (
    <Link
      href={taskHref(ws, task)}
      title={`${task.text || task.typeName} · ${task.target.name}`}
      className={cn(
        // min-h-6: aynı güne birden çok görev düşünce alt alta dizilen bağlantılar en az 24 piksel yüksek kalır.
        "flex min-h-6 min-w-0 rounded-sm border px-1.5 text-xs transition-[filter,background-color]",
        stacked ? "flex-col gap-0.5 py-1" : "items-center gap-1.5",
        done
          ? "border-border-strong bg-surface text-muted hover:bg-surface-strong"
          : overdue
            ? "border-danger bg-danger-soft text-danger hover:brightness-95"
            : "text-fg hover:brightness-95",
      )}
      style={done || overdue ? undefined : { background: `var(--stage-${tone})`, borderColor: `color-mix(in oklab, var(--stage-strong-${tone}) 30%, transparent)` }}
    >
      {stacked ? (
        <span className="flex items-center gap-1">
          {icon}
          {time}
        </span>
      ) : (
        <>
          {icon}
          {time}
        </>
      )}
      <span className={cn(stacked ? "line-clamp-2 break-words" : "truncate", !done && "font-medium")}>{task.text || task.typeName}</span>
      {done ? <span className="sr-only">{t.tasks.done}</span> : overdue ? <span className="sr-only">{t.tasks.overdue}</span> : null}
    </Link>
  );
}

export function CalendarScreen({ ws }: { ws: string }) {
  const { t } = useI18n();
  const session = useSession(ws);
  const now = useNow();
  const timeZone = session.data?.workspace.timezone ?? "UTC";
  const locale = session.data?.workspace.locale ?? "tr-TR";
  const dateFormat = session.data?.workspace.dateFormat ?? "text";
  const types = session.data?.taskTypes ?? [];
  const today = dayOf(now, timeZone);

  const [view, setView] = useState<View>("week");
  const [anchor, setAnchor] = useState<string | null>(null);
  const [scope, setScope] = useState<"me" | "all">("me");
  const [adding, setAdding] = useState(false);
  const addRef = useRef<HTMLButtonElement>(null);

  const day = anchor ?? today;
  const days = view === "day" ? [day] : view === "week" ? weekDays(day) : monthGrid(day);
  const range = dayRange(days[0], days[days.length - 1], timeZone);
  const responsible = scope === "me" ? "me" : undefined;
  const tasks = useTasks(ws, { ...range, responsible, status: "all" }, Boolean(session.data));
  // Geciken açık görevler: görünen aralıktan bağımsız, her zaman görünür.
  const overdue = useTasks(ws, { to: new Date(Math.floor(now / 60_000) * 60_000).toISOString(), responsible, status: "open" }, Boolean(session.data));

  const byDay = new Map<string, Task[]>();
  for (const task of tasks.data ?? []) {
    const key = dayOf(task.dueAt, timeZone);
    byDay.set(key, [...(byDay.get(key) ?? []), task]);
  }
  const late = (overdue.data ?? []).filter((task) => new Date(task.dueAt).getTime() < now);

  const format = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale, { timeZone, ...options });
  const heading =
    view === "month"
      ? format({ month: "long", year: "numeric" }).format(noon(day, timeZone))
      : view === "day"
        ? format({ dateStyle: "full" }).format(noon(day, timeZone))
        : format({ day: "numeric", month: "short", year: "numeric" }).formatRange(noon(days[0], timeZone), noon(days[6], timeZone));
  const weekday = (value: string) => format({ weekday: "short" }).format(noon(value, timeZone));
  const dayLabel = (value: string) => format({ day: "numeric", month: "long", weekday: "long" }).format(noon(value, timeZone));

  function shift(direction: -1 | 1) {
    setAnchor(view === "day" ? addDays(day, direction) : view === "week" ? addDays(day, direction * 7) : addMonths(day, direction));
  }

  function openDay(value: string) {
    setAnchor(value);
    setView("day");
  }

  const chip = (task: Task, stacked = false) => (
    <Chip key={task.id} ws={ws} task={task} now={now} locale={locale} timeZone={timeZone} tone={typeTone(task.typeId, types)} stacked={stacked} />
  );

  return (
    <>
      <ScreenHeader title={t.calendar.title}>
        <div role="group" aria-label={t.calendar.scopeLabel} className={segmentRail}>
          <button type="button" aria-pressed={scope === "me"} className={segmentClass(scope === "me")} onClick={() => setScope("me")}>
            {t.calendar.mine}
          </button>
          <button type="button" aria-pressed={scope === "all"} className={segmentClass(scope === "all")} onClick={() => setScope("all")}>
            {t.calendar.everyone}
          </button>
        </div>
        <Button ref={addRef} variant="primary" size="sm" icon={<Plus aria-hidden />} onClick={() => setAdding(true)} disabled={!session.data}>
          {t.tasks.add}
        </Button>
      </ScreenHeader>

      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b bg-bg px-4 py-2 md:px-5">
        <div className="flex min-w-0 items-center gap-2">
          <Button size="sm" onClick={() => setAnchor(null)} disabled={day === today}>
            {t.calendar.today}
          </Button>
          <div className="flex items-center">
            <Button variant="ghost" size="sm" iconOnly aria-label={t.calendar.previous} onClick={() => shift(-1)}>
              <ChevronLeft aria-hidden />
            </Button>
            <Button variant="ghost" size="sm" iconOnly aria-label={t.calendar.next} onClick={() => shift(1)}>
              <ChevronRight aria-hidden />
            </Button>
          </div>
          {/* Tarih aralığı sunucuda ve tarayıcıda farklı ICU ile biçimlenebilir (ince boşluk); metin istemcide düzelir. */}
          <h2 aria-live="polite" suppressHydrationWarning className="min-w-0 truncate text-sm font-semibold text-fg tabular-nums">
            {heading}
          </h2>
        </div>
        <div role="group" aria-label={t.calendar.viewLabel} className={segmentRail}>
          {(["day", "week", "month"] as const).map((option) => (
            <button key={option} type="button" aria-pressed={view === option} className={segmentClass(view === option)} onClick={() => setView(option)}>
              {t.calendar.views[option]}
            </button>
          ))}
        </div>
      </div>

      {/* Geniş ekranda gecikenler sağda ayrı bir sütunda durur; dar ekranda takvimin üstündedir. */}
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto xl:flex-row xl:overflow-hidden">
        {late.length > 0 ? (
          <section
            aria-label={fill(t.calendar.overdue, { count: late.length })}
            className="flex shrink-0 flex-col gap-3 border-b bg-surface px-4 py-4 md:px-5 xl:order-last xl:w-88 xl:overflow-y-auto xl:border-b-0 xl:border-l"
          >
            <h3 className="flex items-center gap-2 text-sm font-semibold text-fg">
              <span aria-hidden className="flex size-6 items-center justify-center rounded-md bg-danger-soft text-danger">
                <TriangleAlert className="size-3.5" />
              </span>
              {fill(t.calendar.overdue, { count: late.length })}
            </h3>
            <ul className="flex flex-col gap-2">
              {late.map((task) => (
                <TaskRow key={task.id} ws={ws} task={task} now={now} locale={locale} timeZone={timeZone} dateFormat={dateFormat} showTarget />
              ))}
            </ul>
          </section>
        ) : null}

        <div className="flex min-w-0 flex-1 flex-col p-3 md:p-4 xl:min-h-0 xl:overflow-y-auto">
          {tasks.isPending || !session.data ? (
            <div aria-busy className="flex flex-1 flex-col gap-2">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="min-h-40 w-full flex-1 rounded-xl" />
            </div>
          ) : tasks.isError ? (
            <EmptyState
              icon={<TriangleAlert />}
              title={t.common.loadFailed}
              action={
                <Button variant="secondary" onClick={() => void tasks.refetch()}>
                  {t.common.retry}
                </Button>
              }
            />
          ) : view === "day" ? (
            (byDay.get(day) ?? []).length === 0 ? (
              <EmptyState icon={<CalendarCheck />} title={t.calendar.emptyRange} />
            ) : (
              <ul className="mx-auto flex w-full max-w-3xl flex-col gap-2 py-2">
                {(byDay.get(day) ?? []).map((task) => (
                  <TaskRow key={task.id} ws={ws} task={task} now={now} locale={locale} timeZone={timeZone} dateFormat={dateFormat} showTarget />
                ))}
              </ul>
            )
          ) : view === "week" ? (
            // Hafta: tek kutu, günler ince çizgilerle ayrılır. Dar ekranda günler alt alta, tarih solda.
            <ol className="grid flex-1 grid-cols-1 divide-y overflow-clip rounded-xl border bg-bg md:grid-cols-7 md:divide-x md:divide-y-0">
              {days.map((value, index) => {
                const list = byDay.get(value) ?? [];
                const isToday = value === today;
                return (
                  <li key={value} className={cn("flex min-w-0 gap-3 p-2 md:min-h-96 md:flex-col md:gap-2", index >= 5 && "bg-surface")}>
                    <button
                      type="button"
                      onClick={() => openDay(value)}
                      aria-current={isToday ? "date" : undefined}
                      className="flex w-11 shrink-0 flex-col items-center gap-0.5 self-start rounded-md py-1 text-left transition-colors hover:bg-surface-strong md:w-full md:flex-row md:justify-between md:py-0.5 md:pr-0.5 md:pl-1.5"
                    >
                      <span className={cn("text-xs", isToday ? "font-semibold text-accent" : "text-muted")}>{weekday(value)}</span>
                      <span
                        className={cn(
                          "flex size-7 items-center justify-center rounded-pill text-sm font-semibold tabular-nums",
                          isToday ? "bg-accent text-on-accent" : value < today ? "text-muted" : "text-fg",
                        )}
                      >
                        {Number(value.slice(8))}
                      </span>
                      <span className="sr-only">{fill(t.calendar.dayTasks, { day: dayLabel(value), count: list.length })}</span>
                    </button>
                    <div className="flex min-w-0 flex-1 flex-col gap-1 py-1 md:py-0">
                      {list.length === 0 ? <span className="px-1 py-0.5 text-xs text-muted">{t.calendar.emptyDay}</span> : list.map((task) => chip(task, true))}
                    </div>
                  </li>
                );
              })}
            </ol>
          ) : (
            <div className="flex flex-1 flex-col overflow-clip rounded-xl border bg-bg">
              <div aria-hidden className="grid grid-cols-7 border-b bg-surface">
                {days.slice(0, 7).map((value) => (
                  <span key={value} className="px-1 py-1.5 text-center text-xs text-muted sm:px-2.5 sm:text-left">
                    {weekday(value)}
                  </span>
                ))}
              </div>
              <ol className="grid flex-1 auto-rows-fr grid-cols-7">
                {days.map((value, index) => {
                  const list = byDay.get(value) ?? [];
                  const outside = value.slice(0, 7) !== day.slice(0, 7);
                  const isToday = value === today;
                  return (
                    <li
                      key={value}
                      className={cn(
                        "flex min-h-16 min-w-0 flex-col items-center gap-1 p-1 sm:min-h-28 sm:items-stretch sm:p-1.5",
                        index % 7 !== 6 && "border-r",
                        index < days.length - 7 && "border-b",
                        outside && "bg-surface",
                      )}
                    >
                      <button
                        type="button"
                        onClick={() => openDay(value)}
                        aria-label={fill(t.calendar.dayTasks, { day: dayLabel(value), count: list.length })}
                        aria-current={isToday ? "date" : undefined}
                        className={cn(
                          "flex size-7 shrink-0 items-center justify-center rounded-pill text-xs font-semibold tabular-nums transition-colors",
                          isToday ? "bg-accent text-on-accent hover:bg-accent-hover" : outside ? "text-muted hover:bg-surface-strong" : "text-fg hover:bg-surface-strong",
                        )}
                      >
                        {Number(value.slice(8))}
                      </button>
                      <div className="hidden min-w-0 flex-col gap-1 self-stretch sm:flex">
                        {list.slice(0, 3).map((task) => chip(task))}
                        {list.length > 3 ? <span className="px-1.5 text-xs text-muted">{fill(t.calendar.more, { count: list.length - 3 })}</span> : null}
                      </div>
                      {list.length > 0 ? (
                        <span aria-hidden className="flex h-4 min-w-4 items-center justify-center rounded-pill bg-accent-soft px-1 text-2xs text-accent tabular-nums sm:hidden">
                          {list.length}
                        </span>
                      ) : null}
                    </li>
                  );
                })}
              </ol>
            </div>
          )}
        </div>
      </div>

      {session.data ? (
        <TaskDialog ws={ws} session={session.data} initialDay={view === "day" ? day : undefined} open={adding} onOpenChange={setAdding} returnFocusTo={addRef} />
      ) : null}
    </>
  );
}
