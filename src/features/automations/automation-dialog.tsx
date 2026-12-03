"use client";

import { useId, useState, type FormEvent, type RefObject } from "react";
import { TriangleAlert } from "lucide-react";
import { Button, segmentClass, segmentRail } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import { Notice } from "@/components/ui/feedback";
import { Field, Input } from "@/components/ui/field";
import { Dialog, DialogClose } from "@/components/ui/overlay";
import { Select } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/toggle";
import { fill, useI18n } from "@/i18n";
import { errorText } from "@/lib/errors";
import { useCreateAutomation, useFields, useSourceOptions, useUpdateAutomation } from "@/lib/hooks";
import type { Automation, AutomationAction, AutomationEvent, AutomationInput, Id, Pipeline, Session, Stage, Tag } from "@/lib/types";
import { buildConditions, CheckList, ConditionsEditor, toDraft, type ConditionLookup, type DraftCondition } from "./conditions-editor";
import { DELAY_OPTIONS, delayLabel, DUE_OPTIONS, dueLabel } from "./summary";

type Kind = AutomationAction["kind"];
const KINDS: Kind[] = ["change_responsible", "add_task", "change_stage", "edit_tags"];
const LEAD = "lead";

function AutomationForm({
  formId,
  create,
  update,
  session,
  pipeline,
  stage,
  automation,
  preset,
  tags,
  lookup,
  onDone,
}: {
  formId: string;
  create: ReturnType<typeof useCreateAutomation>;
  update: ReturnType<typeof useUpdateAutomation>;
  session: Session;
  pipeline: Pipeline;
  stage: Stage;
  automation?: Automation;
  /** Hazır tarif: yeni tetikleyicinin alanları bununla dolu açılır; kayıt yine yeni tetikleyici olarak yapılır. */
  preset?: AutomationInput;
  tags: Tag[];
  lookup: ConditionLookup;
  onDone: () => void;
}) {
  const { t } = useI18n();
  const a = t.automations;
  const modeId = useId();
  // Gelen talepler aşamasına lead taşınamaz; orada yalnız "oluşturuldu" olayı anlamlıdır.
  const events: AutomationEvent[] = stage.kind === "incoming" ? ["lead_created"] : ["entered_or_created", "stage_entered", "lead_created"];
  const targets = pipeline.stages.filter((item) => item.kind !== "incoming" && item.id !== stage.id).sort((x, y) => x.sort - y.sort);
  const current = automation;
  // Alanların ilk değerleri: düzenlenen tetikleyici, yoksa seçilen tarif.
  const seed: AutomationAction & { onEvent?: AutomationEvent } | undefined = automation ?? preset;

  const [onEvent, setOnEvent] = useState<AutomationEvent>(seed?.onEvent && events.includes(seed.onEvent) ? seed.onEvent : events[0]);
  const [delay, setDelay] = useState(String(automation?.delaySeconds ?? preset?.delaySeconds ?? 0));
  const [drafts, setDrafts] = useState<DraftCondition[]>((automation?.conditions ?? preset?.conditions ?? []).map(toDraft));
  const [applyNow, setApplyNow] = useState(false);
  const [kind, setKind] = useState<Kind>(seed?.kind ?? "change_responsible");
  const [mode, setMode] = useState<"user" | "round_robin">(seed?.kind === "change_responsible" ? seed.settings.mode : "round_robin");
  const [userId, setUserId] = useState<Id>(seed?.kind === "change_responsible" && seed.settings.mode === "user" ? seed.settings.userId : session.user.id);
  const [userIds, setUserIds] = useState<Id[]>(
    seed?.kind === "change_responsible" && seed.settings.mode === "round_robin" ? seed.settings.userIds : session.users.map((user) => user.id),
  );
  const task = seed?.kind === "add_task" ? seed.settings : null;
  const [typeId, setTypeId] = useState<Id>(task?.typeId ?? session.taskTypes[0]?.id ?? "");
  const [text, setText] = useState(task?.text ?? "");
  const [due, setDue] = useState(String(task?.dueInMinutes ?? 1440));
  const [responsible, setResponsible] = useState<string>(task?.responsible ?? LEAD);
  const [targetId, setTargetId] = useState<Id>(seed?.kind === "change_stage" ? seed.settings.stageId : (targets[0]?.id ?? ""));
  const [add, setAdd] = useState<Id[]>(seed?.kind === "edit_tags" ? seed.settings.add : []);
  const [remove, setRemove] = useState<Id[]>(seed?.kind === "edit_tags" ? seed.settings.remove : []);
  const [error, setError] = useState<string | null>(null);

  function action(): AutomationAction | string {
    switch (kind) {
      case "change_responsible":
        if (mode === "user") return { kind, settings: { mode, userId } };
        // Sıra, ekip listesindeki sıradır.
        return userIds.length === 0 ? a.usersRequired : { kind, settings: { mode, userIds: session.users.filter((user) => userIds.includes(user.id)).map((user) => user.id) } };
      case "add_task":
        return { kind, settings: { typeId, text: text.trim(), dueInMinutes: Number(due), responsible } };
      case "change_stage":
        return targetId ? { kind, settings: { stageId: targetId } } : a.targetRequired;
      case "edit_tags":
        return add.length + remove.length === 0 ? a.tagsRequired : { kind, settings: { add, remove } };
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const built = action();
    if (typeof built === "string") {
      setError(built);
      return;
    }
    const conditions = buildConditions(drafts, t);
    if (typeof conditions === "string") {
      setError(conditions);
      return;
    }
    setError(null);
    const input = { stageId: stage.id, onEvent, conditions, delaySeconds: Number(delay), ...built, ...(applyNow ? { applyToExisting: true } : {}) };
    const options = { onSuccess: onDone, onError: (problem: unknown) => setError(errorText(problem, t)) };
    if (current) update.mutate({ id: current.id, ...input, isActive: current.isActive }, options);
    else create.mutate(input, options);
  }

  const dueOptions = [...new Set([...DUE_OPTIONS, Number(due)])].sort((x, y) => x - y);
  const delayOptions = [...new Set([...DELAY_OPTIONS, Number(delay)])].sort((x, y) => x - y);

  return (
    <form id={formId} onSubmit={submit} noValidate className="flex flex-col gap-5">
      {error ? (
        <Notice tone="danger" icon={<TriangleAlert aria-hidden />}>
          {error}
        </Notice>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Field id="automation-event" label={a.when}>
          <Select
            id="automation-event"
            value={onEvent}
            onValueChange={(next) => setOnEvent(next as AutomationEvent)}
            options={events.map((item) => ({ value: item, label: a.events[item] }))}
          />
        </Field>
        <Field id="automation-delay" label={a.delay}>
          <Select id="automation-delay" value={delay} onValueChange={setDelay} options={delayOptions.map((seconds) => ({ value: String(seconds), label: delayLabel(seconds, t) }))} />
        </Field>
      </div>
      {Number(delay) > 0 ? <p className="-mt-3 text-xs text-muted">{a.delayHint}</p> : null}

      <ConditionsEditor drafts={drafts} lookup={lookup} onChange={setDrafts} />

      {/* Eylem ve ayarları tek bir gri kutuda: önce ne yapılacağı, altında o eylemin ayrıntıları. */}
      <div className="flex flex-col gap-4 rounded-lg border bg-surface p-4">
        <Field id="automation-kind" label={a.action}>
          <Select id="automation-kind" value={kind} onValueChange={(next) => setKind(next as Kind)} options={KINDS.map((item) => ({ value: item, label: a.kinds[item] }))} />
        </Field>

        {kind === "change_responsible" ? (
          <>
            <div className="flex flex-col gap-1.5">
              <span id={modeId} className="text-sm font-medium text-fg">
                {a.mode}
              </span>
              <div role="group" aria-labelledby={modeId} className={cn(segmentRail, "self-start")}>
                <button type="button" aria-pressed={mode === "round_robin"} className={segmentClass(mode === "round_robin")} onClick={() => setMode("round_robin")}>
                  {a.modeRoundRobin}
                </button>
                <button type="button" aria-pressed={mode === "user"} className={segmentClass(mode === "user")} onClick={() => setMode("user")}>
                  {a.modeUser}
                </button>
              </div>
            </div>
            {mode === "user" ? (
              <Field id="automation-user" label={a.user}>
                <Select id="automation-user" value={userId} onValueChange={setUserId} options={session.users.map((user) => ({ value: user.id, label: user.name }))} />
              </Field>
            ) : (
              <div className="flex flex-col gap-1.5">
                <CheckList legend={a.users} items={session.users} selected={userIds} onChange={setUserIds} />
                <p className="text-xs text-muted">{a.usersHint}</p>
              </div>
            )}
          </>
        ) : null}

        {kind === "add_task" ? (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="automation-task-type" label={a.taskType}>
                <Select id="automation-task-type" value={typeId} onValueChange={setTypeId} options={session.taskTypes.map((type) => ({ value: type.id, label: type.name }))} />
              </Field>
              <Field id="automation-task-due" label={a.taskDue}>
                <Select id="automation-task-due" value={due} onValueChange={setDue} options={dueOptions.map((minutes) => ({ value: String(minutes), label: dueLabel(minutes, t) }))} />
              </Field>
            </div>
            <Field id="automation-task-text" label={a.taskText}>
              <Input id="automation-task-text" value={text} onChange={(event) => setText(event.target.value)} placeholder={t.tasks.textPlaceholder} maxLength={2000} />
            </Field>
            <Field id="automation-task-responsible" label={a.taskResponsible}>
              <Select
                id="automation-task-responsible"
                value={responsible}
                onValueChange={setResponsible}
                options={[{ value: LEAD, label: a.leadResponsible }, ...session.users.map((user) => ({ value: user.id, label: user.name }))]}
              />
            </Field>
          </>
        ) : null}

        {kind === "change_stage" ? (
          <Field id="automation-target" label={a.targetStage}>
            <Select
              id="automation-target"
              value={targetId}
              onValueChange={setTargetId}
              options={targets.map((item) => ({ value: item.id, label: item.name, swatch: `--stage-${item.color}` }))}
            />
          </Field>
        ) : null}

        {kind === "edit_tags" ? (
          tags.length === 0 ? (
            <p className="text-sm text-muted">{a.noTags}</p>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              <CheckList legend={a.tagsAdd} items={tags} selected={add} onChange={(next) => (setAdd(next), setRemove(remove.filter((id) => !next.includes(id))))} />
              <CheckList legend={a.tagsRemove} items={tags} selected={remove} onChange={(next) => (setRemove(next), setAdd(add.filter((id) => !next.includes(id))))} />
            </div>
          )
        ) : null}
      </div>

      <label className="flex cursor-pointer items-start gap-2.5 text-sm text-fg">
        <Checkbox checked={applyNow} onCheckedChange={(checked) => setApplyNow(checked === true)} className="mt-0.5" />
        <span className="flex flex-col gap-0.5">
          <span>{a.applyExisting}</span>
          <span className="text-xs text-muted">{fill(a.applyExistingHint, { stage: stage.name })}</span>
        </span>
      </label>
    </form>
  );
}

/** Koşul düzenleyicisinin seçenekleri: etiketler, kişiler, alanlar ve kaynaklar (kanallar, lead kapıları, aktarma, elle). */
export function useConditionLookup(ws: string, session: Session | undefined, tags: Tag[]): ConditionLookup {
  const { t } = useI18n();
  const fields = useFields(ws, "lead");
  const sources = useSourceOptions(ws);
  return {
    tags,
    users: session?.users ?? [],
    fields: fields.data ?? [],
    sources: [
      ...(sources.data ?? []).map((source) => ({ key: source.key, label: source.channelKind ? `${t.chat.channel[source.channelKind]}: ${source.name}` : source.name })),
      { key: "import", label: t.automations.conditions.sourceImport },
      { key: "manual", label: t.automations.conditions.sourceManual },
    ],
    currency: session?.workspace.currency ?? "TRY",
    locale: session?.workspace.locale ?? "tr-TR",
  };
}

/** Tetikleyici ekleme ve düzenleme penceresi. Aşama sabittir: tetikleyici, eklendiği aşamaya aittir. */
export function AutomationDialog({
  ws,
  session,
  pipeline,
  stage,
  automation,
  preset,
  tags,
  open,
  onOpenChange,
  returnFocusTo,
}: {
  ws: string;
  session: Session;
  pipeline: Pipeline;
  stage: Stage;
  automation?: Automation;
  preset?: AutomationInput;
  tags: Tag[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  returnFocusTo?: RefObject<HTMLElement | null>;
}) {
  const { t } = useI18n();
  const formId = useId();
  // Gönderim durumu pencerede tutulur: düğmeler pencerenin alt şeridindedir, form'a id ile bağlanır.
  const create = useCreateAutomation(ws);
  const update = useUpdateAutomation(ws);
  const lookup = useConditionLookup(ws, session, tags);
  return (
    <Dialog
      title={automation ? t.automations.editTitle : t.automations.newTitle}
      description={fill(t.automations.stageLine, { stage: stage.name })}
      closeLabel={t.common.close}
      open={open}
      onOpenChange={onOpenChange}
      returnFocusTo={returnFocusTo}
      footer={
        <>
          <DialogClose asChild>
            <Button variant="ghost">{t.common.cancel}</Button>
          </DialogClose>
          <Button type="submit" form={formId} variant="primary" loading={create.isPending || update.isPending}>
            {automation ? t.common.save : t.automations.submit}
          </Button>
        </>
      }
    >
      <AutomationForm
        formId={formId}
        create={create}
        update={update}
        session={session}
        pipeline={pipeline}
        stage={stage}
        automation={automation}
        preset={preset}
        tags={tags}
        lookup={lookup}
        onDone={() => onOpenChange(false)}
      />
    </Dialog>
  );
}
