"use client";

import { useId, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Cable, CalendarPlus, Info, Kanban, Pencil, Plus, Tags, Trash2, TriangleAlert, UserRoundCheck, Zap, type LucideIcon } from "lucide-react";
import { ScreenHeader } from "@/components/app/shell";
import { Button, buttonClass } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import { EmptyState, Notice, Skeleton } from "@/components/ui/feedback";
import { Dialog, DialogClose } from "@/components/ui/overlay";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/tag";
import { Switch } from "@/components/ui/toggle";
import { fill, useI18n } from "@/i18n";
import { errorText } from "@/lib/errors";
import { useAutomations, useDeleteAutomation, useSession, useTags, useUpdateAutomation } from "@/lib/hooks";
import type { Automation, AutomationInput, Id, Stage } from "@/lib/types";
import { AutomationDialog } from "./automation-dialog";
import { isInstalled, recipesFor } from "./recipes";
import { describeAction, type Lookup } from "./summary";

type Editing = { stage: Stage; automation?: Automation; preset?: AutomationInput } | null;

/** Eylemin simgesi: satırı göz ucuyla tanımaya yarar; ne yaptığını yanındaki cümle söyler. */
const KIND_ICONS: Record<Automation["kind"], LucideIcon> = {
  change_responsible: UserRoundCheck,
  add_task: CalendarPlus,
  change_stage: Kanban,
  edit_tags: Tags,
};

export function AutomationsScreen({ ws }: { ws: string }) {
  const { t } = useI18n();
  const headingId = useId();
  const session = useSession(ws);
  const tags = useTags(ws);
  const [pipelineId, setPipelineId] = useState<Id | null>(null);
  const pipelines = session.data?.pipelines ?? [];
  const pipeline = pipelines.find((item) => item.id === pipelineId) ?? pipelines.find((item) => item.isMain) ?? pipelines[0];
  const automations = useAutomations(ws, pipeline?.id);
  const update = useUpdateAutomation(ws);
  const remove = useDeleteAutomation(ws);

  const [editing, setEditing] = useState<Editing>(null);
  const [removing, setRemoving] = useState<{ automation: Automation; summary: string } | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const trigger = useRef<HTMLElement | null>(null);

  if (session.isPending) {
    return (
      <>
        <ScreenHeader title={t.automations.title} />
        <div aria-busy className="mx-auto flex w-full max-w-4xl flex-col gap-3 px-4 py-6 md:px-8">
          <Skeleton className="h-14 w-full rounded-xl" />
          <Skeleton className="h-72 w-full rounded-xl" />
        </div>
      </>
    );
  }
  if (!session.data || !pipeline) {
    return (
      <>
        <ScreenHeader title={t.automations.title} />
        <EmptyState
          icon={<TriangleAlert />}
          title={t.common.loadFailed}
          action={
            <Button variant="secondary" onClick={() => void session.refetch()}>
              {t.common.retry}
            </Button>
          }
        />
      </>
    );
  }

  const canEdit = session.data.user.isAdmin;
  const stages = pipeline.stages.slice().sort((a, b) => a.sort - b.sort);
  const lookup: Lookup = { users: session.data.users, stages: pipeline.stages, tags: tags.data ?? [], taskTypes: session.data.taskTypes };
  const recipes = canEdit ? recipesFor(pipeline, session.data, t) : [];
  const fail = (error: unknown) => setProblem(errorText(error, t));

  return (
    <>
      <ScreenHeader title={t.automations.title}>
        {pipelines.length > 1 ? (
          <div className="w-56">
            <Select
              aria-label={t.automations.pipelineLabel}
              value={pipeline.id}
              onValueChange={setPipelineId}
              className="h-8"
              options={pipelines.map((item) => ({ value: item.id, label: item.name }))}
            />
          </div>
        ) : null}
      </ScreenHeader>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto flex w-full max-w-4xl flex-col gap-8 px-4 py-6 md:px-8 md:py-8">
          {canEdit && !problem ? null : (
            <div className="flex flex-col gap-2">
              {canEdit ? null : (
                <Notice tone="info" icon={<Info aria-hidden />}>
                  {t.automations.adminOnly}
                </Notice>
              )}
              {problem ? (
                <Notice tone="danger" icon={<TriangleAlert aria-hidden />}>
                  {problem}
                </Notice>
              ) : null}
            </div>
          )}

          {recipes.length > 0 ? (
            <section id="tarifler" aria-labelledby={`${headingId}-recipes`} className="flex scroll-mt-4 flex-col gap-4">
              <div className="flex flex-col gap-1">
                <h2 id={`${headingId}-recipes`} className="text-sm font-semibold text-fg">
                  {t.automations.recipesTitle}
                </h2>
                <p className="max-w-2xl text-sm text-pretty text-muted">{t.automations.recipesBody}</p>
              </div>
              <ul className="flex flex-col divide-y overflow-clip rounded-2xl bg-bg shadow-card">
                {recipes.map((recipe) => {
                  const copy = t.automations.recipes[recipe.key];
                  const installed = automations.data ? isInstalled(recipe, automations.data) : false;
                  return (
                    <li key={recipe.key} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
                      <div className="flex min-w-0 flex-1 basis-64 items-start gap-3">
                        {/* Tarifin kurulacağı aşama: aşamanın pastel tonunda küçük bir karo ve renk noktası, panodaki gibi. */}
                        <span
                          aria-hidden
                          className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg"
                          style={{ background: `color-mix(in oklab, var(--stage-${recipe.stage.color}) 80%, var(--bg))` }}
                        >
                          <span className="size-2 rounded-pill" style={{ background: `var(--stage-strong-${recipe.stage.color})` }} />
                        </span>
                        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                          <h3 className="text-sm font-semibold text-fg">{copy.title}</h3>
                          <p className="text-sm text-pretty text-muted">{fill(copy.body, { stage: recipe.stage.name, task: copy.task })}</p>
                        </div>
                      </div>
                      {installed ? (
                        <Badge tone="success">{t.automations.recipeInstalled}</Badge>
                      ) : (
                        <Button
                          variant="secondary"
                          size="sm"
                          className="max-sm:ml-11"
                          disabled={automations.isPending}
                          onClick={(event) => {
                            trigger.current = event.currentTarget;
                            setEditing({ stage: recipe.stage, preset: recipe.preset });
                          }}
                        >
                          {t.automations.recipeInstall}
                          <span className="sr-only">{`: ${copy.title}`}</span>
                        </Button>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          ) : null}

          <section aria-labelledby={headingId} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1">
              <h2 id={headingId} className="text-sm font-semibold text-fg">
                {t.automations.triggersTitle}
              </h2>
              <p className="max-w-2xl text-sm text-pretty text-muted">{t.automations.triggersBody}</p>
            </div>
            {automations.isPending ? (
              <Skeleton className="h-72 w-full rounded-xl" />
            ) : (
              // Aşamalar pipeline sırasıyla tek kutuda; her aşamanın tetikleyicileri adının altında, girintili satırlarda.
              <ul className="flex flex-col divide-y overflow-clip rounded-xl border bg-bg">
                {stages.map((stage) => {
                  const list = (automations.data ?? []).filter((item) => item.stageId === stage.id);
                  return (
                    <li key={stage.id} className="flex flex-col">
                      <div className="flex min-h-14 items-center gap-3 px-4 py-2.5">
                        <span aria-hidden className="size-2.5 shrink-0 rounded-pill" style={{ background: `var(--stage-strong-${stage.color})` }} />
                        <div className="flex min-w-0 flex-1 flex-col">
                          <h3 className="truncate text-sm font-semibold text-fg">{stage.name}</h3>
                          {list.length === 0 ? <p className="text-xs text-muted">{t.automations.none}</p> : null}
                        </div>
                        {canEdit ? (
                          <Button
                            variant="ghost"
                            size="sm"
                            icon={<Plus aria-hidden />}
                            aria-label={fill(t.automations.addFor, { stage: stage.name })}
                            onClick={(event) => {
                              trigger.current = event.currentTarget;
                              setEditing({ stage });
                            }}
                          >
                            {/* Dar ekranda yalnız simge görünür; adı aria-label taşır. */}
                            <span className="sr-only sm:not-sr-only">{t.automations.add}</span>
                          </Button>
                        ) : null}
                      </div>
                      {list.length > 0 ? (
                        <ul className="flex flex-col gap-1.5 px-3 pb-3 sm:pl-9">
                          {list.map((automation) => {
                            const summary = describeAction(automation, lookup, t);
                            const Icon = KIND_ICONS[automation.kind];
                            return (
                              <li key={automation.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg bg-surface py-2 pr-2 pl-3">
                                {/* Tetikleyici → eylem: önce ne zaman, sonra ne yapılacağı. */}
                                <div className="flex min-w-0 flex-1 basis-60 flex-wrap items-center gap-x-2 gap-y-1">
                                  <Badge icon={<Zap aria-hidden />}>{t.automations.eventShort[automation.onEvent]}</Badge>
                                  <ArrowRight aria-hidden className="size-3.5 shrink-0 text-muted" />
                                  <span className="flex min-w-0 items-center gap-2">
                                    {/* Kapalı tetikleyici soluk durur; açık/kapalı durumu yanındaki anahtar da söyler. */}
                                    <span
                                      aria-hidden
                                      className={cn(
                                        "flex size-6 shrink-0 items-center justify-center rounded-md",
                                        automation.isActive ? "bg-accent-soft text-accent" : "bg-surface-strong text-muted",
                                      )}
                                    >
                                      <Icon className="size-3.5" />
                                    </span>
                                    <span className={cn("min-w-0 text-sm font-medium break-words", automation.isActive ? "text-fg" : "text-muted")}>{summary}</span>
                                  </span>
                                </div>
                                {canEdit ? (
                                  <div className="ml-auto flex items-center gap-0.5">
                                    <Switch
                                      checked={automation.isActive}
                                      disabled={update.isPending}
                                      aria-label={fill(t.automations.activeLabel, { summary })}
                                      className="mr-1.5"
                                      onCheckedChange={(checked) => {
                                        setProblem(null);
                                        update.mutate({ id: automation.id, isActive: checked }, { onError: fail });
                                      }}
                                    />
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      iconOnly
                                      aria-label={fill(t.automations.edit, { summary })}
                                      onClick={(event) => {
                                        trigger.current = event.currentTarget;
                                        setEditing({ stage, automation });
                                      }}
                                    >
                                      <Pencil aria-hidden />
                                    </Button>
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      iconOnly
                                      aria-label={fill(t.automations.remove, { summary })}
                                      onClick={(event) => {
                                        trigger.current = event.currentTarget;
                                        setRemoving({ automation, summary });
                                      }}
                                    >
                                      <Trash2 aria-hidden />
                                    </Button>
                                  </div>
                                ) : null}
                              </li>
                            );
                          })}
                        </ul>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl bg-surface px-4 py-3">
            <span aria-hidden className="flex size-8 shrink-0 items-center justify-center rounded-md border bg-bg text-muted shadow-xs">
              <Cable className="size-4" />
            </span>
            <p className="min-w-0 flex-1 basis-56 text-sm text-fg">{t.sources.fromAutomations}</p>
            <Link href={`/w/${ws}/sources`} className={buttonClass({ variant: "secondary", size: "sm" })}>
              {t.sources.fromAutomationsLink}
            </Link>
          </div>
        </div>
      </div>

      {editing ? (
        <AutomationDialog
          ws={ws}
          session={session.data}
          pipeline={pipeline}
          stage={editing.stage}
          automation={editing.automation}
          preset={editing.preset}
          tags={tags.data ?? []}
          open
          onOpenChange={(next) => (next ? undefined : setEditing(null))}
          returnFocusTo={trigger}
        />
      ) : null}

      <Dialog
        title={t.automations.removeBody}
        closeLabel={t.common.close}
        open={removing !== null}
        onOpenChange={(next) => (next ? undefined : setRemoving(null))}
        returnFocusTo={trigger}
        footer={
          <>
            <DialogClose asChild>
              <Button variant="ghost">{t.common.cancel}</Button>
            </DialogClose>
            <Button
              variant="danger"
              loading={remove.isPending}
              onClick={() => removing && remove.mutate(removing.automation.id, { onSuccess: () => setRemoving(null), onError: fail })}
            >
              {t.automations.removeConfirm}
            </Button>
          </>
        }
      >
        <p className="rounded-lg bg-surface px-3 py-2.5 text-sm font-medium text-fg">{removing?.summary}</p>
      </Dialog>
    </>
  );
}
