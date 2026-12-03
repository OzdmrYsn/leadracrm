"use client";

import { useId, useRef, useState } from "react";
import Link from "next/link";
import { Cable, Info, Lock, TriangleAlert } from "lucide-react";
import { ScreenHeader } from "@/components/app/shell";
import { Button, buttonClass } from "@/components/ui/button";
import { EmptyState, Notice, Skeleton } from "@/components/ui/feedback";
import { Dialog, DialogClose } from "@/components/ui/overlay";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/tag";
import { fill, useI18n } from "@/i18n";
import { errorText } from "@/lib/errors";
import { useAutomations, useDeleteAutomation, useSession, useTags, useUpdateAutomation } from "@/lib/hooks";
import { PLAN_LIMITS } from "@/lib/plans";
import type { Automation, AutomationInput, Id, Stage } from "@/lib/types";
import { AutomationDialog, useConditionLookup } from "./automation-dialog";
import { PipelineFlow } from "./pipeline-flow";
import { isInstalled, recipesFor } from "./recipes";
import { type Lookup } from "./summary";

type Editing = { stage: Stage; automation?: Automation; preset?: AutomationInput } | null;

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
  const conditionLookup = useConditionLookup(ws, session.data, tags.data ?? []);

  if (session.isPending) {
    return (
      <>
        <ScreenHeader title={t.automations.title} />
        <div aria-busy className="flex gap-3 overflow-hidden px-4 py-6 md:px-8">
          {[0, 1, 2, 3].map((item) => (
            <Skeleton key={item} className="h-80 w-72 shrink-0 rounded-2xl" />
          ))}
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
  const plan = session.data.subscription.plan;
  const canAutomate = PLAN_LIMITS[plan]?.automations ?? true;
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
        {/* Aşama sütunları ekranın bütün genişliğini kullanır; tarifler ve kaynak bağlantısı altta, okunur genişlikte. */}
        <section aria-labelledby={headingId} className="flex flex-col gap-4 px-4 pt-6 md:px-8 md:pt-8">
          <div className="flex max-w-4xl flex-col gap-1">
            <h2 id={headingId} className="text-sm font-semibold text-fg">
              {t.automations.triggersTitle}
            </h2>
            <p className="max-w-2xl text-sm text-pretty text-muted">{t.automations.triggersBody}</p>
          </div>
          {!canEdit || problem || !canAutomate ? (
            <div className="flex max-w-4xl flex-col gap-2">
              {canAutomate ? null : (
                <Notice tone="warning" icon={<Lock aria-hidden />}>
                  <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    {fill(t.automations.flow.planLocked, { plan: t.plans.names[plan] })}
                    <Link href={`/w/${ws}/settings/billing`} className="font-medium underline underline-offset-4">
                      {t.automations.flow.planLink}
                    </Link>
                  </span>
                </Notice>
              )}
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
          ) : null}
          <PipelineFlow
            ws={ws}
            pipeline={pipeline}
            automations={automations.data ?? []}
            loading={automations.isPending}
            canEdit={canEdit}
            canAutomate={canAutomate}
            lookup={lookup}
            conditionLookup={conditionLookup}
            toggling={update.isPending}
            onProblem={(error) => setProblem(error ? errorText(error, t) : null)}
            onAdd={(stage, from) => {
              trigger.current = from;
              setEditing({ stage });
            }}
            onEdit={(stage, automation, from) => {
              trigger.current = from;
              setEditing({ stage, automation });
            }}
            onRemove={(automation, summary, from) => {
              trigger.current = from;
              setRemoving({ automation, summary });
            }}
            onToggle={(automation, checked) => {
              setProblem(null);
              update.mutate({ id: automation.id, isActive: checked }, { onError: fail });
            }}
          />
        </section>

        <div className="mx-auto flex w-full max-w-4xl flex-col gap-8 px-4 py-6 md:px-8 md:py-8">

          {recipes.length > 0 && canAutomate ? (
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
