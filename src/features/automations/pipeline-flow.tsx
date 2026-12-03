"use client";

import { useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, CalendarPlus, Ellipsis, Kanban, Pencil, Plus, Tags, Trash2, UserRoundCheck, Zap, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import { Field, Input } from "@/components/ui/field";
import { NameInput } from "@/components/ui/name-input";
import { Dialog, DialogClose, Menu, Popover } from "@/components/ui/overlay";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/feedback";
import { type StageColor } from "@/components/ui/tag";
import { Switch } from "@/components/ui/toggle";
import { fill, useI18n } from "@/i18n";
import { useBoard, useCreateStage, useDeleteStage, useOptimisticOrder, useReorderStages, useUpdateStage } from "@/lib/hooks";
import type { Automation, Id, Pipeline, Stage } from "@/lib/types";
import { ColorButton, StageDot } from "../board/pipeline-dialogs";
import { describeCondition, type ConditionLookup } from "./conditions-editor";
import { delayLabel, describeAction, type Lookup } from "./summary";

/** Eylemin simgesi: kartı göz ucuyla tanımaya yarar; ne yaptığını yanındaki cümle söyler. */
const KIND_ICONS: Record<Automation["kind"], LucideIcon> = {
  change_responsible: UserRoundCheck,
  add_task: CalendarPlus,
  change_stage: Kanban,
  edit_tags: Tags,
};

/** Kullanılmayan ilk palet rengi: yeni aşamalar birbirinden ayrılsın. */
function freeColor(stages: Stage[]): StageColor {
  const used = new Set(stages.map((stage) => stage.color));
  return (([1, 2, 3, 5, 7, 4, 6, 8] as StageColor[]).find((item) => !used.has(item)) ?? 1) as StageColor;
}

/** Sütunların arasındaki "+": oraya yeni bir aşama ekler. */
function InsertStage({ before, disabled, onAdd }: { before: Stage; disabled: boolean; onAdd: (name: string) => Promise<unknown> }) {
  const { t } = useI18n();
  const f = t.automations.flow;
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const label = fill(f.insertBefore, { stage: before.name });

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (name.trim() === "") return;
    setBusy(true);
    try {
      await onAdd(name.trim());
      setName("");
      setOpen(false);
    } catch {
      // Hata iletisini ekranın üstündeki bildirim gösterir; ad kutuda kalır.
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="relative flex w-7 shrink-0 justify-center">
      <Popover
        label={label}
        open={open}
        onOpenChange={setOpen}
        className="w-72"
        trigger={
          <button
            type="button"
            disabled={disabled}
            aria-label={label}
            title={label}
            className="absolute top-3 z-10 flex size-6 items-center justify-center rounded-pill border bg-bg text-muted shadow-xs transition-colors hover:border-accent hover:text-accent disabled:cursor-not-allowed disabled:opacity-40 data-[state=open]:border-accent data-[state=open]:text-accent"
          >
            <Plus aria-hidden className="size-3.5" />
          </button>
        }
      >
        <form onSubmit={submit} className="flex flex-col gap-3">
          <Field id={`insert-${before.id}`} label={f.newStageName}>
            <Input id={`insert-${before.id}`} value={name} onChange={(event) => setName(event.target.value)} maxLength={100} autoFocus />
          </Field>
          <Button type="submit" variant="primary" size="sm" loading={busy} disabled={name.trim() === ""} className="self-end">
            {f.addStage}
          </Button>
        </form>
      </Popover>
    </div>
  );
}

export function PipelineFlow({
  ws,
  pipeline,
  automations,
  loading,
  canEdit,
  canAutomate,
  lookup,
  conditionLookup,
  toggling,
  onProblem,
  onAdd,
  onEdit,
  onRemove,
  onToggle,
}: {
  ws: string;
  pipeline: Pipeline;
  automations: Automation[];
  loading: boolean;
  canEdit: boolean;
  /** Plan otomasyona izin veriyor mu (Temel'de vermez). */
  canAutomate: boolean;
  lookup: Lookup;
  conditionLookup: ConditionLookup;
  toggling: boolean;
  onProblem: (error: unknown | null) => void;
  onAdd: (stage: Stage, from: HTMLElement) => void;
  onEdit: (stage: Stage, automation: Automation, from: HTMLElement) => void;
  onRemove: (automation: Automation, summary: string, from: HTMLElement) => void;
  onToggle: (automation: Automation, checked: boolean) => void;
}) {
  const { t } = useI18n();
  const a = t.automations;
  const f = a.flow;
  const board = useBoard(ws, pipeline.id);
  const createStage = useCreateStage(ws, pipeline.id);
  const updateStage = useUpdateStage(ws);
  const reorder = useReorderStages(ws, pipeline.id);
  const deleteStage = useDeleteStage(ws);
  const [deleting, setDeleting] = useState<Stage | null>(null);
  const [moveTo, setMoveTo] = useState<Id>("");
  const [announcement, setAnnouncement] = useState("");

  const sorted = pipeline.stages.slice().sort((x, y) => x.sort - y.sort);
  const ordering = useOptimisticOrder(
    sorted.filter((stage) => stage.kind === "open"),
    (ids) => reorder.mutateAsync(ids),
  );
  const open = ordering.shown;
  const incoming = pipeline.incomingEnabled ? sorted.find((stage) => stage.kind === "incoming") : undefined;
  const closing = sorted.filter((stage) => stage.kind === "won" || stage.kind === "lost");
  const columns = [...(incoming ? [incoming] : []), ...open, ...closing];
  const counts = new Map((board.data?.columns ?? []).map((column) => [column.stage.id, column.count]));
  const editing = canEdit && !createStage.isPending && !deleteStage.isPending;

  const fail = (error: unknown) => onProblem(error);
  const tracked = <T,>(work: Promise<T>): Promise<T> =>
    work.then(
      (result) => {
        onProblem(null);
        return result;
      },
      (error: unknown) => {
        fail(error);
        throw error;
      },
    );

  /** Yeni aşama önce sona eklenir, sonra istenen yere sıralanır. */
  async function insertAt(position: number, name: string) {
    const created = await tracked(createStage.mutateAsync({ name, color: freeColor(open) }));
    const ids = open.map((stage) => stage.id);
    ids.splice(position, 0, created.id);
    await tracked(reorder.mutateAsync(ids));
    setAnnouncement(fill(f.stageAdded, { name }));
  }

  function askDelete(stage: Stage) {
    onProblem(null);
    setDeleting(stage);
    setMoveTo(open.find((item) => item.id !== stage.id)?.id ?? "");
  }

  function removeStage(stage: Stage, target: Id | undefined) {
    deleteStage.mutate(
      { stageId: stage.id, moveTo: target },
      {
        onError: fail,
        onSuccess: () => {
          onProblem(null);
          setDeleting(null);
          setAnnouncement(fill(t.pipeline.stageDeleted, { name: stage.name }));
        },
      },
    );
  }

  const deletingCount = deleting ? (counts.get(deleting.id) ?? 0) : 0;

  return (
    <>
      <p role="status" aria-live="polite" className="sr-only">
        {announcement}
      </p>
      {/* Aşamalar soldan sağa, panodaki sırayla; her sütunun tetikleyicileri kendi altında. */}
      <ol aria-label={f.columnsLabel} className="-mx-4 flex items-stretch overflow-x-auto px-4 pb-3 md:-mx-8 md:px-8">
        {columns.map((stage, index) => {
          const list = automations.filter((item) => item.stageId === stage.id);
          const openIndex = open.findIndex((item) => item.id === stage.id);
          const isOpen = stage.kind === "open";
          // "+" açık aşamaların önüne ve ilk kapanış aşamasının önüne konur.
          const insertHere = canEdit && (isOpen || stage.id === closing[0]?.id);
          const position = isOpen ? openIndex : open.length;
          return (
            <li key={stage.id} className="flex shrink-0">
              {insertHere ? (
                <InsertStage before={stage} disabled={!editing} onAdd={(name) => insertAt(position, name)} />
              ) : index > 0 ? (
                <div aria-hidden className="w-3 shrink-0" />
              ) : null}
              <section aria-label={stage.name} className="flex w-72 shrink-0 flex-col rounded-2xl bg-surface">
                <header className="flex flex-col gap-2 px-2 pt-2">
                  <div className="flex min-h-9 items-center gap-1">
                    {canEdit && stage.kind !== "incoming" ? (
                      <ColorButton stage={stage} disabled={!editing} onPick={(color) => updateStage.mutate({ stageId: stage.id, color }, { onError: fail, onSuccess: () => onProblem(null) })} />
                    ) : (
                      <span className="flex size-8 shrink-0 items-center justify-center">
                        <StageDot color={stage.color} />
                      </span>
                    )}
                    {canEdit && stage.kind !== "incoming" ? (
                      <span className="contents [&_input]:border-transparent [&_input]:bg-transparent [&_input]:font-semibold [&_input]:shadow-none">
                        <NameInput
                          key={stage.name}
                          value={stage.name}
                          label={fill(t.pipeline.stageName, { name: stage.name })}
                          disabled={!editing}
                          onSave={(name) => tracked(updateStage.mutateAsync({ stageId: stage.id, name }))}
                        />
                      </span>
                    ) : (
                      <h3 className="min-w-0 flex-1 truncate px-2 text-sm font-semibold text-fg">{stage.name}</h3>
                    )}
                    <span className="shrink-0 px-1 text-xs text-muted tabular-nums" title={f.leadCount}>
                      {counts.get(stage.id) ?? ""}
                    </span>
                    {canEdit && isOpen ? (
                      <Menu
                        trigger={
                          <Button variant="ghost" size="sm" iconOnly aria-label={fill(f.stageMenu, { stage: stage.name })}>
                            <Ellipsis aria-hidden />
                          </Button>
                        }
                        items={[
                          { label: f.moveLeft, icon: <ArrowLeft aria-hidden />, disabled: openIndex === 0, onSelect: () => ordering.move(openIndex, -1, fail) },
                          { label: f.moveRight, icon: <ArrowRight aria-hidden />, disabled: openIndex === open.length - 1, onSelect: () => ordering.move(openIndex, 1, fail) },
                          { kind: "separator" },
                          { label: f.deleteStage, icon: <Trash2 aria-hidden />, danger: true, disabled: open.length <= 1, onSelect: () => askDelete(stage) },
                        ]}
                      />
                    ) : null}
                  </div>
                  <span aria-hidden className="mx-1 h-0.5 rounded-pill" style={{ background: `var(--stage-strong-${stage.color})` }} />
                </header>

                <div className="flex flex-1 flex-col gap-2 p-2">
                  {canEdit ? (
                    <button
                      type="button"
                      disabled={!canAutomate}
                      aria-label={fill(a.addFor, { stage: stage.name })}
                      onClick={(event) => onAdd(stage, event.currentTarget)}
                      className="flex h-9 items-center justify-center gap-1.5 rounded-xl border border-dashed border-border-strong text-sm font-medium text-muted transition-colors hover:border-accent hover:bg-bg hover:text-accent disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:border-border-strong disabled:hover:bg-transparent disabled:hover:text-muted"
                    >
                      <Plus aria-hidden className="size-4" />
                      {a.add}
                    </button>
                  ) : null}
                  {loading ? (
                    <Skeleton className="h-24 w-full rounded-xl" />
                  ) : list.length === 0 ? (
                    canEdit ? null : <p className="px-1 py-2 text-xs text-muted">{a.none}</p>
                  ) : (
                    <ul className="flex flex-col gap-2">
                      {list.map((automation) => {
                        const summary = describeAction(automation, lookup, t);
                        const Icon = KIND_ICONS[automation.kind];
                        const when = automation.delaySeconds > 0 ? fill(f.whenLater, { event: a.eventShort[automation.onEvent], delay: delayLabel(automation.delaySeconds, t) }) : a.eventShort[automation.onEvent];
                        return (
                          <li key={automation.id} className={cn("flex flex-col gap-2 rounded-xl bg-bg p-3 shadow-card", !automation.isActive && "opacity-70")}>
                            <p className="flex items-center gap-1.5 text-xs font-medium text-muted">
                              <Zap aria-hidden className="size-3.5 shrink-0" />
                              <span className="min-w-0">{when}</span>
                            </p>
                            {automation.conditions.length > 0 ? (
                              <ul aria-label={a.conditions.title} className="flex flex-col gap-1 border-l-2 border-border pl-2">
                                {automation.conditions.map((condition, at) => (
                                  <li key={at} className="text-xs text-pretty text-fg">
                                    {describeCondition(condition, conditionLookup, t)}
                                  </li>
                                ))}
                              </ul>
                            ) : null}
                            <p className="flex items-start gap-2">
                              <span
                                aria-hidden
                                className={cn("flex size-6 shrink-0 items-center justify-center rounded-md", automation.isActive ? "bg-accent-soft text-accent" : "bg-surface-strong text-muted")}
                              >
                                <Icon className="size-3.5" />
                              </span>
                              <span className={cn("min-w-0 pt-0.5 text-sm font-medium break-words", automation.isActive ? "text-fg" : "text-muted")}>{summary}</span>
                            </p>
                            {canEdit ? (
                              <div className="-mb-1 flex items-center justify-end gap-0.5 border-t pt-2">
                                <Switch
                                  checked={automation.isActive}
                                  disabled={toggling || (!canAutomate && !automation.isActive)}
                                  aria-label={fill(a.activeLabel, { summary })}
                                  className="mr-auto"
                                  onCheckedChange={(checked) => onToggle(automation, checked)}
                                />
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  iconOnly
                                  disabled={!canAutomate}
                                  aria-label={fill(a.edit, { summary })}
                                  onClick={(event) => onEdit(stage, automation, event.currentTarget)}
                                >
                                  <Pencil aria-hidden />
                                </Button>
                                <Button variant="ghost" size="sm" iconOnly aria-label={fill(a.remove, { summary })} onClick={(event) => onRemove(automation, summary, event.currentTarget)}>
                                  <Trash2 aria-hidden />
                                </Button>
                              </div>
                            ) : null}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              </section>
            </li>
          );
        })}
      </ol>

      <Dialog
        title={deleting ? fill(f.deleteTitle, { name: deleting.name }) : ""}
        closeLabel={t.common.close}
        open={deleting !== null}
        onOpenChange={(next) => (next ? undefined : setDeleting(null))}
        footer={
          <>
            <DialogClose asChild>
              <Button variant="ghost">{t.common.cancel}</Button>
            </DialogClose>
            <Button
              variant="danger"
              loading={deleteStage.isPending}
              disabled={deletingCount > 0 && !moveTo}
              onClick={() => deleting && removeStage(deleting, deletingCount > 0 ? moveTo : undefined)}
            >
              {t.pipeline.deleteConfirm}
            </Button>
          </>
        }
      >
        {deleting ? (
          deletingCount > 0 ? (
            <div className="flex flex-col gap-4">
              <p className="text-sm text-fg">{fill(t.pipeline.deleteMoveBody, { name: deleting.name, count: deletingCount })}</p>
              <Field id="flow-move-to" label={t.pipeline.moveTo}>
                <Select
                  id="flow-move-to"
                  value={moveTo}
                  onValueChange={setMoveTo}
                  options={open.filter((item) => item.id !== deleting.id).map((item) => ({ value: item.id, label: item.name, swatch: `--stage-${item.color}` }))}
                />
              </Field>
            </div>
          ) : (
            <p className="text-sm text-fg">{f.deleteEmpty}</p>
          )
        ) : null}
      </Dialog>
    </>
  );
}
