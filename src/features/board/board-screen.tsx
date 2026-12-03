"use client";

import { useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { ArrowDown, ArrowUp, Check, ChevronDown, Ellipsis, FlaskConical, Funnel, Inbox, Kanban, LayoutList, List, PartyPopper, Pencil, Plus, TriangleAlert } from "lucide-react";
import { ScreenHeader } from "@/components/app/shell";
import { Button, buttonClass, segmentClass, segmentRail } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import { Confetti } from "@/components/ui/confetti";
import { LeadCard, StageFrieze, StageHeader, type LeadCardProps } from "@/components/ui/crm";
import { EmptyState, Notice, Skeleton } from "@/components/ui/feedback";
import { Menu, type MenuItem } from "@/components/ui/overlay";
import { FilterBar } from "@/features/filter/filter-bar";
import { emptyFilter, isFiltered, toLeadFilter, type LeadFilterState } from "@/features/filter/filter-state";
import { fill, useI18n } from "@/i18n";
import { ApiError } from "@/lib/api";
import { errorText } from "@/lib/errors";
import { formatMoney } from "@/lib/format";
import { keys, useBoard, useDebounced, useFields, useMoveLead, useNow, useReorderPipelines, useSession, useSimulateInbound } from "@/lib/hooks";
import { canAdd } from "@/lib/rights";
import type { BoardColumn, LeadSummary, Stage } from "@/lib/types";
import { cardContent, type CardContext } from "./card-content";
import { CardFieldsDialog } from "./card-fields-dialog";
import { LossReasonDialog } from "./loss-reason-dialog";
import { NewLeadDialog } from "./new-lead-dialog";
import { EditPipelineDialog, NewPipelineDialog } from "./pipeline-dialogs";
import { PipelineSetup } from "./pipeline-setup";

const isDev = process.env.NODE_ENV !== "production";

type CardProps = {
  ws: string;
  lead: LeadSummary;
  /** Kartın gösterecekleri: pano ayarına göre süzülmüş (card-content). */
  content: LeadCardProps;
  /** Pano ayarında görev uyarısı açık mı? */
  taskWarning: boolean;
  stages: Stage[];
  currentStage: Stage;
  onMove: (lead: LeadSummary, stage: Stage) => void;
};

/** Sürüklenebilir kart. Klavye ve ekran okuyucu için aynı işlem kart menüsündedir. */
function BoardCard({ ws, lead, content, taskWarning, stages, currentStage, onMove }: CardProps) {
  const { t } = useI18n();
  const { setNodeRef, listeners, isDragging } = useDraggable({ id: lead.id });

  const firstOpen = stages.find((stage) => stage.kind === "open");
  const targets = stages.filter((stage) => stage.id !== currentStage.id && stage.kind !== "incoming");
  const items: MenuItem[] = targets.map((stage) => ({
    label: currentStage.kind === "incoming" && stage.id === firstOpen?.id ? t.board.accept : fill(t.board.moveTo, { stage: stage.name }),
    onSelect: () => onMove(lead, stage),
  }));

  return (
    <li ref={setNodeRef} {...listeners} className={cn("touch-none", isDragging && "opacity-40")}>
      <LeadCard
        {...content}
        noTaskLabel={taskWarning && currentStage.kind === "open" && !lead.hasTask ? t.board.noTask : undefined}
        href={`/w/${ws}/leads/${lead.id}`}
        actions={
          <Menu
            items={items}
            trigger={
              <Button
                variant="ghost"
                size="sm"
                iconOnly
                aria-label={fill(t.board.cardMenu, { name: lead.name })}
                className="size-7 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 data-[state=open]:opacity-100 pointer-coarse:opacity-100"
              >
                <Ellipsis aria-hidden />
              </Button>
            }
          />
        }
      />
    </li>
  );
}

function Column({
  column,
  children,
  hint,
  dragging,
  locale,
  currency,
  quickAdd,
}: {
  column: BoardColumn;
  children: ReactNode;
  hint?: string;
  dragging: boolean;
  locale: string;
  currency: string;
  /** Sütunun başındaki hızlı ekleme düğmesi (yalnız ilk açık aşamada). */
  quickAdd?: ReactNode;
}) {
  const { t } = useI18n();
  const { setNodeRef, isOver } = useDroppable({ id: column.stage.id, disabled: column.stage.kind === "incoming" });
  return (
    <section
      ref={setNodeRef}
      id={`lane-${column.stage.id}`}
      aria-label={column.stage.name}
      // Sütun nane zeminin üstünde açık durur; kimliği başlığın altındaki renk şerididir. Kartlar beyaz ve yumuşak gölgelidir.
      className={cn(
        "flex max-h-full w-(--layout-board-column) shrink-0 scroll-ml-4 flex-col gap-2.5 rounded-2xl px-2 pt-2 pb-2 transition-[background-color,box-shadow]",
        isOver && "bg-accent-soft ring-2 ring-accent-bright/40",
        dragging && !isOver && column.stage.kind !== "incoming" && "bg-bg/50 ring-1 ring-border-strong ring-inset",
      )}
    >
      <StageHeader
        name={column.stage.name}
        color={column.stage.color}
        countLabel={fill(t.board.leadCount, { count: column.count })}
        total={column.totalMinor > 0 ? formatMoney(column.totalMinor, currency, locale) : undefined}
      />
      {hint ? <p className="px-1.5 text-xs text-muted">{hint}</p> : null}
      {quickAdd}
      {column.leads.length > 0 ? (
        <ul className="-mx-1 flex min-h-0 flex-col gap-2 overflow-y-auto px-1 pb-1">{children}</ul>
      ) : (
        <p className="rounded-xl border border-dashed border-border-strong px-3 py-8 text-center text-sm text-muted">{t.board.emptyColumn}</p>
      )}
    </section>
  );
}

/** Sürükleme sırasında görünen kapatma bölgesi (kazanıldı / kaybedildi). */
function CloseZone({ stage, label }: { stage: Stage; label: string }) {
  const { setNodeRef, isOver } = useDroppable({ id: stage.id });
  return (
    <div
      ref={setNodeRef}
      className={cn(
        "flex h-14 flex-1 items-center justify-center rounded-2xl border-2 border-dashed text-sm font-semibold transition-colors",
        stage.kind === "won" ? "border-success text-success" : "border-danger text-danger",
        isOver && (stage.kind === "won" ? "bg-success-soft" : "bg-danger-soft"),
      )}
    >
      {label}
    </div>
  );
}

export function BoardScreen({ ws }: { ws: string }) {
  const { t } = useI18n();
  const router = useRouter();
  const pathname = usePathname();
  const pipelineId = useSearchParams().get("p") ?? "main";
  const session = useSession(ws);
  // Oturum yüklenene kadar düğme yerinde durur; yüklendikten sonra ekleme yetkisi yoksa gizlenir.
  const mayAdd = !session.data || canAdd(session.data, "leads");
  const now = useNow();
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

  const [filterState, setFilterState] = useState<LeadFilterState>(emptyFilter);
  const settledQuery = useDebounced(filterState.query);
  const filter = toLeadFilter(filterState, "board", settledQuery);
  const board = useBoard(ws, pipelineId, filter);
  const move = useMoveLead(ws, keys.board(ws, pipelineId, filter));
  const simulate = useSimulateInbound(ws);
  const reorder = useReorderPipelines(ws);

  const [activeId, setActiveId] = useState<string | null>(null);
  const [dialog, setDialog] = useState<"lead" | "newPipeline" | "editPipeline" | "cardFields" | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  // Zorunlu alanı boş olduğu için taşınamayan lead: adı ve doldurulacak alanlar, karta giden bağlantıyla söylenir.
  const [required, setRequired] = useState<{ leadId: string; text: string } | null>(null);
  const leadFields = useFields(ws, "lead");
  const contactFields = useFields(ws, "contact");
  const [lossFor, setLossFor] = useState<{ id: string; name: string } | null>(null);
  // Kazanılan satışın kutlaması: renkli bloklar ve kısa bir şerit. Süstür; duyuru aşağıdaki durum satırından yapılır.
  const [win, setWin] = useState<{ burst: number; name: string; amount: string } | null>(null);
  // Sütundan hızlı ekleme: pencere o aşama seçili açılır, kapanınca odak sütundaki düğmeye döner.
  const [quickStage, setQuickStage] = useState<string | null>(null);
  const addButtonRef = useRef<HTMLButtonElement>(null);
  const quickAddRef = useRef<HTMLButtonElement>(null);
  const pipelineMenuRef = useRef<HTMLButtonElement>(null);

  const locale = session.data?.workspace.locale ?? "tr-TR";
  const pipelines = session.data?.pipelines ?? [];
  const pipeline = pipelines.find((item) => item.id === board.data?.pipeline.id) ?? board.data?.pipeline;
  const columns = board.data?.columns ?? [];
  const stages = columns.map((column) => column.stage);
  const allLeads = columns.flatMap((column) => column.leads);
  const activeLead = allLeads.find((lead) => lead.id === activeId) ?? null;
  const visible = columns.filter(
    (column) => column.stage.kind === "open" || (column.stage.kind === "incoming" && column.count > 0),
  );
  const firstOpenId = stages.find((stage) => stage.kind === "open")?.id;
  const won = stages.find((stage) => stage.kind === "won");
  const lost = stages.find((stage) => stage.kind === "lost");
  const totalOpen = visible.reduce((sum, column) => sum + column.count, 0);
  // Başlıktaki özet bordürle aynı şeyi sayar: gelen talepler de açık iştir (liste ekranının "Açık" görünümü de sayar).
  const openCount = visible.reduce((sum, column) => sum + column.count, 0);
  const openMinor = visible.reduce((sum, column) => sum + column.totalMinor, 0);
  const filtered = isFiltered(filterState, "board");
  // Ara aşaması olmayan pano önce kurulur (hazır aşama yoktur).
  const needsSetup = Boolean(board.data) && !firstOpenId;
  const workspace = session.data?.workspace;
  const cardFields = pipeline?.cardFields ?? [];
  const cardContext: CardContext = {
    fields: cardFields,
    customFields: [...(leadFields.data ?? []), ...(contactFields.data ?? [])],
    now,
    workspace: { locale, timezone: workspace?.timezone ?? "Europe/Istanbul", dateFormat: workspace?.dateFormat ?? "text" },
    t,
  };
  const taskWarning = cardFields.includes("task");
  const missingPipeline = board.error instanceof ApiError && board.error.status === 404;

  function switchPipeline(id: string) {
    setProblem(null);
    router.replace(id === "main" ? pathname : `${pathname}?p=${encodeURIComponent(id)}`, { scroll: false });
  }

  function moveLead(lead: LeadSummary, stage: Stage) {
    if (lead.stageId === stage.id) return;
    setProblem(null);
    setRequired(null);
    move.mutate(
      { leadId: lead.id, stageId: stage.id, expectedStageId: lead.stageId },
      {
        onSuccess: () => {
          setAnnouncement(fill(t.board.moved, { name: lead.name, stage: stage.name }));
          if (stage.kind === "won") {
            const burst = Date.now();
            setWin({ burst, name: lead.name, amount: lead.priceMinor > 0 ? formatMoney(lead.priceMinor, board.data?.currency ?? "TRY", locale) : "" });
            window.setTimeout(() => setWin((current) => (current?.burst === burst ? null : current)), 4500);
          }
          if (stage.kind === "lost" && (session.data?.lossReasons.length ?? 0) > 0) setLossFor({ id: lead.id, name: lead.name });
        },
        onError: (error) => {
          if (error instanceof ApiError && error.code === "required_fields" && error.fields) {
            const names = (leadFields.data ?? []).filter((field) => error.fields?.[field.id]).map((field) => field.name);
            setRequired({ leadId: lead.id, text: fill(t.board.requiredMissing, { name: lead.name, fields: names.join(", ") }) });
            return;
          }
          setProblem(error instanceof ApiError && error.status === 409 ? fill(t.board.moveConflict, { name: lead.name }) : errorText(error, t));
        },
      },
    );
  }

  function onDragStart(event: DragStartEvent) {
    setActiveId(String(event.active.id));
  }

  function onDragEnd(event: DragEndEvent) {
    setActiveId(null);
    const lead = allLeads.find((item) => item.id === event.active.id);
    const stage = stages.find((item) => item.id === event.over?.id);
    if (lead && stage) moveLead(lead, stage);
  }

  // Seçili pipeline'ı listede bir sıra oynatır. Ana pipeline her zaman baştadır; yalnız diğerleri yer değiştirir.
  const others = pipelines.filter((item) => !item.isMain);
  const place = others.findIndex((item) => item.id === pipeline?.id);
  function shiftPipeline(step: -1 | 1) {
    const target = place + step;
    if (!pipeline || place < 0 || target < 0 || target >= others.length) return;
    const next = [...others];
    [next[place], next[target]] = [next[target], next[place]];
    setProblem(null);
    reorder.mutate([...pipelines.filter((item) => item.isMain), ...next].map((item) => item.id), {
      onSuccess: () => setAnnouncement(fill(t.pipeline.reordered, { name: pipeline.name, position: target + 2 })),
      onError: (error) => setProblem(errorText(error, t)),
    });
  }
  const orderItems: MenuItem[] =
    session.data?.user.isAdmin && place >= 0 && others.length > 1
      ? [
          { label: t.pipeline.listUp, icon: <ArrowUp aria-hidden />, onSelect: () => shiftPipeline(-1), disabled: place === 0 },
          { label: t.pipeline.listDown, icon: <ArrowDown aria-hidden />, onSelect: () => shiftPipeline(1), disabled: place === others.length - 1 },
        ]
      : [];

  const pipelineItems: MenuItem[] = [
    ...pipelines.map(
      (item): MenuItem => ({
        label: item.id === pipeline?.id ? fill(t.pipeline.current, { name: item.name }) : item.name,
        icon: item.id === pipeline?.id ? <Check aria-hidden /> : <span aria-hidden className="size-4" />,
        onSelect: () => switchPipeline(item.isMain ? "main" : item.id),
      }),
    ),
    { kind: "separator" },
    { label: t.pipeline.edit, icon: <Pencil aria-hidden />, onSelect: () => setDialog("editPipeline"), disabled: !pipeline },
    ...(session.data?.user.isAdmin
      ? [{ label: t.cardFields.menu, icon: <LayoutList aria-hidden />, onSelect: () => setDialog("cardFields"), disabled: !pipeline } satisfies MenuItem]
      : []),
    ...orderItems,
    { label: t.pipeline.create, icon: <Plus aria-hidden />, onSelect: () => setDialog("newPipeline") },
  ];

  return (
    <>
      <ScreenHeader
        title={pipeline?.name ?? t.board.title}
        after={
          <Menu
            align="start"
            items={pipelineItems}
            trigger={
              <Button ref={pipelineMenuRef} variant="ghost" size="sm" iconOnly aria-label={t.pipeline.menu} disabled={!session.data}>
                <ChevronDown aria-hidden />
              </Button>
            }
          />
        }
      >
        {board.data && openCount > 0 ? (
          <p className="hidden items-center gap-2 pr-1 text-sm text-muted xl:flex">
            <span>{fill(t.board.summary, { count: openCount })}</span>
            {openMinor > 0 ? (
              <span className="rounded-sm bg-surface-strong px-1.5 py-0.5 font-semibold text-fg tabular-nums">{formatMoney(openMinor, board.data.currency, locale)}</span>
            ) : null}
          </p>
        ) : null}
        <nav aria-label={t.board.title} className={segmentRail}>
          <span aria-current="page" className={segmentClass(true)}>
            <Kanban aria-hidden />
            {t.board.viewBoard}
          </span>
          <Link href={`/w/${ws}/leads`} className={segmentClass(false)}>
            <List aria-hidden />
            {t.board.viewList}
          </Link>
        </nav>
        {isDev ? (
          <Button
            variant="ghost"
            size="sm"
            icon={<FlaskConical aria-hidden />}
            loading={simulate.isPending}
            onClick={() => simulate.mutate({}, { onSuccess: () => setAnnouncement(t.board.simulated) })}
          >
            <span className="sr-only lg:not-sr-only">{t.board.simulate}</span>
          </Button>
        ) : null}
        {mayAdd ? (
          <Button
            ref={addButtonRef}
            data-primary-action
            variant="primary"
            size="sm"
            icon={<Plus aria-hidden />}
            onClick={() => {
              setQuickStage(null);
              setDialog("lead");
            }}
            disabled={!session.data || !pipeline || needsSetup}
            title={needsSetup ? t.pipeline.setup.needStagesForLead : undefined}
          >
            <span className="sr-only sm:not-sr-only">{t.board.addLead}</span>
          </Button>
        ) : null}
      </ScreenHeader>

      {board.data && visible.length > 0 ? (
        <div className="shrink-0 border-b bg-bg px-4 py-3 md:px-5">
          <StageFrieze
            scroll
            label={t.board.frieze}
            tiles={visible.map((column) => ({
              id: column.stage.id,
              name: column.stage.name,
              color: column.stage.color,
              countLabel: fill(t.board.leadCount, { count: column.count }),
              total: column.totalMinor > 0 ? formatMoney(column.totalMinor, board.data.currency, locale) : undefined,
              weight: column.totalMinor,
            }))}
            actionHint={() => t.board.friezeGo}
            onSelect={(id) =>
              document.getElementById(`lane-${id}`)?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", inline: "start", block: "nearest" })
            }
          />
        </div>
      ) : null}

      {needsSetup ? null : <FilterBar ws={ws} session={session.data} scope="board" value={filterState} onChange={setFilterState} />}

      <p role="status" aria-live="polite" className="sr-only">
        {announcement}
      </p>
      <Confetti burst={win?.burst ?? 0} />
      {win ? (
        <div aria-hidden data-surface="dark" className="motion-block pointer-events-none fixed top-5 left-1/2 z-50 flex max-w-[90vw] -translate-x-1/2 items-center gap-3 rounded-lg bg-ink px-5 py-3 text-on-ink shadow-modal">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-highlight text-on-highlight">
            <PartyPopper className="size-5" />
          </span>
          <span className="flex min-w-0 flex-col">
            <span className="text-xs font-semibold text-highlight">{t.board.wonBanner}</span>
            <span className="flex min-w-0 items-baseline gap-2 font-display text-base font-semibold">
              <span className="truncate">{win.name}</span>
              {win.amount ? <span className="shrink-0 text-highlight tabular-nums">{win.amount}</span> : null}
            </span>
          </span>
        </div>
      ) : null}

      {required ? (
        <div className="px-4 pt-3">
          <Notice tone="warning" icon={<TriangleAlert aria-hidden />}>
            <span className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span>{required.text}</span>
              <Link href={`/w/${ws}/leads/${required.leadId}`} className="rounded-sm font-semibold text-fg underline underline-offset-4">
                {t.board.requiredOpen}
              </Link>
            </span>
          </Notice>
        </div>
      ) : null}

      {problem ? (
        <div className="px-4 pt-3">
          <Notice tone="warning" icon={<TriangleAlert aria-hidden />}>
            {problem}
          </Notice>
        </div>
      ) : null}

      {board.isPending ? (
        <div aria-busy className="flex flex-1 gap-4 overflow-hidden p-4">
          {[0, 1, 2].map((index) => (
            <div key={index} className="flex w-(--layout-board-column) shrink-0 flex-col gap-2">
              <Skeleton className="h-14 w-full" />
              <Skeleton className="h-24 w-full" />
              <Skeleton className="h-24 w-full" />
            </div>
          ))}
        </div>
      ) : board.isError || !board.data ? (
        <div className="flex flex-1 items-center justify-center p-6">
          <EmptyState
            icon={<TriangleAlert />}
            title={missingPipeline ? t.common.notFound : t.common.loadFailed}
            action={
              missingPipeline ? (
                <Button variant="secondary" onClick={() => switchPipeline("main")}>
                  {t.lead.backToBoard}
                </Button>
              ) : (
                <Button variant="secondary" onClick={() => void board.refetch()}>
                  {t.common.retry}
                </Button>
              )
            }
          />
        </div>
      ) : needsSetup && pipeline ? (
        <div className="flex min-h-0 flex-1 flex-col bg-canvas">
          <PipelineSetup key={pipeline.id} ws={ws} pipeline={pipeline} isAdmin={session.data?.user.isAdmin ?? false} onDone={setAnnouncement} />
        </div>
      ) : (
        <DndContext sensors={sensors} onDragStart={onDragStart} onDragEnd={onDragEnd} onDragCancel={() => setActiveId(null)}>
          {/* Sütunların arkası açık nane zemindir; kartlar bunun üstünde beyaz durur. */}
          <div className="flex min-h-0 flex-1 flex-col bg-canvas">
            {totalOpen === 0 ? (
              <div className="px-4 pt-4">
                <div className="rounded-2xl bg-bg shadow-card">
                  {filtered ? (
                    <EmptyState
                      icon={<Funnel />}
                      title={t.filter.filteredEmptyTitle}
                      body={t.filter.filteredEmptyBody}
                      action={
                        <Button variant="secondary" size="sm" onClick={() => setFilterState(emptyFilter)}>
                          {t.filter.clear}
                        </Button>
                      }
                    />
                  ) : (
                    <EmptyState
                      icon={<Inbox />}
                      title={t.board.emptyBoardTitle}
                      body={t.board.emptyBoardBody}
                      action={
                        mayAdd || session.data?.user.isAdmin ? (
                          <span className="flex flex-wrap items-center justify-center gap-2">
                            {mayAdd ? (
                              <Button variant="primary" size="sm" icon={<Plus aria-hidden />} onClick={() => setDialog("lead")}>
                                {t.board.addLead}
                              </Button>
                            ) : null}
                            {/* Yeni çalışma alanında kalan kurulum adımları Bugün ekranındadır. */}
                            {session.data?.user.isAdmin ? (
                              <Link href={`/w/${ws}/home`} className={buttonClass({ variant: "secondary", size: "sm" })}>
                                {t.board.setupSteps}
                              </Link>
                            ) : null}
                          </span>
                        ) : undefined
                      }
                    />
                  )}
                </div>
              </div>
            ) : null}
            <div className="flex min-h-0 flex-1 items-stretch gap-3 overflow-auto p-3 md:p-4">
              {visible.map((column) => (
                <Column
                  key={column.stage.id}
                  column={column}
                  dragging={activeId !== null}
                  locale={locale}
                  currency={board.data.currency}
                  hint={column.stage.kind === "incoming" ? t.board.incomingHint : undefined}
                  quickAdd={
                    mayAdd && column.stage.id === firstOpenId ? (
                      <button
                        ref={quickAddRef}
                        type="button"
                        aria-label={fill(t.board.quickAddLabel, { stage: column.stage.name })}
                        onClick={() => {
                          setQuickStage(column.stage.id);
                          setDialog("lead");
                        }}
                        className="flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-border-strong text-sm font-medium text-muted transition-colors hover:border-solid hover:bg-bg hover:text-fg"
                      >
                        <Plus aria-hidden className="size-4" />
                        {t.board.quickAdd}
                      </button>
                    ) : undefined
                  }
                >
                  {column.leads.map((lead) => (
                    <BoardCard
                      key={lead.id}
                      ws={ws}
                      lead={lead}
                      content={cardContent(lead, cardContext)}
                      taskWarning={taskWarning}
                      stages={stages}
                      currentStage={column.stage}
                      onMove={moveLead}
                    />
                  ))}
                </Column>
              ))}
            </div>
            {activeId !== null && won && lost ? (
              <div role="group" aria-label={t.board.closeZones} className="flex shrink-0 gap-3 border-t bg-bg p-3">
                <CloseZone stage={won} label={t.board.dropWon} />
                <CloseZone stage={lost} label={t.board.dropLost} />
              </div>
            ) : null}
          </div>
          <DragOverlay>
            {activeLead ? (
              <div className="w-(--layout-board-column)">
                <LeadCard {...cardContent(activeLead, cardContext)} dragging />
              </div>
            ) : null}
          </DragOverlay>
        </DndContext>
      )}

      {session.data && pipeline ? (
        <>
          <NewLeadDialog
            ws={ws}
            session={session.data}
            pipelineId={pipeline.id}
            stageId={quickStage ?? undefined}
            open={dialog === "lead"}
            onOpenChange={(open) => setDialog(open ? "lead" : null)}
            returnFocusTo={quickStage ? quickAddRef : addButtonRef}
          />
          <EditPipelineDialog
            ws={ws}
            session={session.data}
            pipeline={pipeline}
            open={dialog === "editPipeline"}
            onOpenChange={(open) => setDialog(open ? "editPipeline" : null)}
            returnFocusTo={pipelineMenuRef}
          />
          <CardFieldsDialog
            ws={ws}
            pipeline={pipeline}
            workspace={session.data.workspace}
            sample={allLeads[0] ?? null}
            open={dialog === "cardFields"}
            onOpenChange={(open) => setDialog(open ? "cardFields" : null)}
            onSaved={setAnnouncement}
            returnFocusTo={pipelineMenuRef}
          />
        </>
      ) : null}
      <LossReasonDialog ws={ws} lead={lossFor} reasons={session.data?.lossReasons ?? []} onClose={() => setLossFor(null)} />
      <NewPipelineDialog
        ws={ws}
        open={dialog === "newPipeline"}
        onOpenChange={(open) => setDialog(open ? "newPipeline" : null)}
        onCreated={switchPipeline}
        returnFocusTo={pipelineMenuRef}
      />
    </>
  );
}
