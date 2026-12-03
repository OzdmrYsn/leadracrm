"use client";

import { useState, type FormEvent, type RefObject } from "react";
import { ExternalLink, TriangleAlert } from "lucide-react";
import { Button, buttonClass } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import { Notice } from "@/components/ui/feedback";
import { Field, Input, Textarea } from "@/components/ui/field";
import { Dialog, DialogClose } from "@/components/ui/overlay";
import { Select } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/toggle";
import { CopyBox } from "@/features/sources/connect-dialog";
import { fill, useI18n } from "@/i18n";
import { errorText } from "@/lib/errors";
import { useCreateIntake, useFields, useUpdateIntake } from "@/lib/hooks";
import type { Intake, Pipeline, Tag, WebForm, WebFormField, WebFormFieldKey } from "@/lib/types";

const NO_TAG = "none";
const STANDARD = ["contact", "phone", "email", "company", "message"] as const;

type Row = { key: WebFormFieldKey; name: string; ask: boolean; label: string; required: boolean };

/** Formun herkese açık adresi ve sitelere eklenecek çerçeve kodu. */
export function formLinks(publicId: string, title: string) {
  const origin = typeof window === "undefined" ? "" : window.location.origin;
  const url = `${origin}/f/${publicId}`;
  const embed = `<iframe src="${url}?embed=1" title="${title.replace(/"/g, "&quot;")}" style="width:100%;max-width:560px;height:640px;border:0" loading="lazy"></iframe>`;
  return { url, embed };
}

/** Oluşturulan ya da düzenlenen formun bağlantısı ve ekleme kodu. */
export function FormLinks({ intake }: { intake: Intake }) {
  const { t } = useI18n();
  if (!intake.publicId) return null;
  const { url, embed } = formLinks(intake.publicId, intake.form?.title || intake.name);
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <CopyBox label={t.webForm.link} value={url} />
        <p className="text-xs text-muted">{t.webForm.linkHint}</p>
      </div>
      <div className="flex flex-col gap-1">
        <CopyBox label={t.webForm.embed} value={embed} multiline rows={3} />
        <p className="text-xs text-muted">{t.webForm.embedHint}</p>
      </div>
      <a href={url} target="_blank" rel="noopener noreferrer" className={cn(buttonClass({ size: "sm" }), "self-start")}>
        <ExternalLink aria-hidden />
        {t.webForm.open}
      </a>
    </div>
  );
}

/**
 * Web formu oluşturma ve düzenleme penceresi: hangi bilgilerin sorulacağı, soruların yazısı, zorunluluk,
 * lead'in düşeceği aşama ve etiket, düğme ve teşekkür metni. Oluşturunca formun bağlantısı ve ekleme kodu gösterilir.
 */
export function FormDialog({
  ws,
  open,
  onOpenChange,
  pipelines,
  defaultPipelineId,
  tags,
  intake,
  returnFocusTo,
}: {
  ws: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  pipelines: Pipeline[];
  defaultPipelineId: string;
  tags: Tag[];
  /** Verilirse düzenleme; verilmezse yeni form. */
  intake?: Intake | null;
  returnFocusTo?: RefObject<HTMLElement | null>;
}) {
  const { t } = useI18n();
  const [created, setCreated] = useState<Intake | null>(null);
  return (
    <Dialog
      title={created ? t.webForm.readyTitle : intake ? t.webForm.editTitle : t.webForm.newTitle}
      description={created ? undefined : t.webForm.builderBody}
      closeLabel={t.common.close}
      open={open}
      onOpenChange={(next) => {
        if (!next) setCreated(null);
        onOpenChange(next);
      }}
      returnFocusTo={returnFocusTo}
    >
      {created ? (
        <div className="flex flex-col gap-5">
          <FormLinks intake={created} />
          <div className="flex justify-end">
            <DialogClose asChild>
              <Button variant="primary">{t.common.close}</Button>
            </DialogClose>
          </div>
        </div>
      ) : open ? (
        <div className="flex flex-col gap-5">
          {intake ? (
            <details className="group rounded-lg border">
              <summary className="cursor-pointer list-none px-3 py-2.5 text-sm font-medium text-fg marker:hidden">{t.webForm.link}</summary>
              <div className="border-t p-3">
                <FormLinks intake={intake} />
              </div>
            </details>
          ) : null}
          <FormEditor
          key={intake?.id ?? "new"}
          ws={ws}
          pipelines={pipelines}
          defaultPipelineId={defaultPipelineId}
          tags={tags}
          intake={intake ?? null}
          onSaved={(saved) => (intake ? onOpenChange(false) : setCreated(saved))}
          onCancel={() => onOpenChange(false)}
        />
        </div>
      ) : null}
    </Dialog>
  );
}

function FormEditor({
  ws,
  pipelines,
  defaultPipelineId,
  tags,
  intake,
  onSaved,
  onCancel,
}: {
  ws: string;
  pipelines: Pipeline[];
  defaultPipelineId: string;
  tags: Tag[];
  intake: Intake | null;
  onSaved: (intake: Intake) => void;
  onCancel: () => void;
}) {
  const { t } = useI18n();
  const w = t.webForm;
  const create = useCreateIntake(ws);
  const update = useUpdateIntake(ws);
  const customFields = (useFields(ws, "lead").data ?? []).filter((field) => field.type !== "multiselect");

  const targetsOf = (pipelineId: string) =>
    (pipelines.find((item) => item.id === pipelineId)?.stages ?? []).filter((stage) => stage.kind === "incoming" || stage.kind === "open").sort((a, b) => a.sort - b.sort);
  const firstTarget = (pipelineId: string) => {
    const targets = targetsOf(pipelineId);
    // Formdan gelen talep önce "gelen talepler"e düşer; yoksa ilk açık aşamaya.
    return targets.find((stage) => stage.kind === "incoming")?.id ?? targets[0]?.id ?? "";
  };

  const existing = new Map((intake?.form?.fields ?? []).map((field) => [field.key, field]));
  const initialRows: Row[] = STANDARD.map((key) => {
    const field = existing.get(key);
    const defaults = { contact: [true, true], phone: [true, true], email: [true, false], company: [false, false], message: [true, false] }[key];
    return { key, name: w.fieldNames[key], ask: intake ? Boolean(field) : defaults[0], label: field?.label ?? w.fields[key], required: field?.required ?? defaults[1] };
  });

  const [name, setName] = useState(intake?.name ?? w.sourceName);
  const [title, setTitle] = useState(intake?.form?.title ?? "");
  const [intro, setIntro] = useState(intake?.form?.intro ?? "");
  const [rows, setRows] = useState<Row[]>(initialRows);
  const [custom, setCustom] = useState<Record<string, Omit<Row, "key" | "name">>>(() =>
    Object.fromEntries((intake?.form?.fields ?? []).filter((field) => field.key.startsWith("custom:")).map((field) => [field.key, { ask: true, label: field.label, required: field.required }])),
  );
  const [pipelineId, setPipelineId] = useState(intake?.pipelineId ?? defaultPipelineId);
  const [stageId, setStageId] = useState(intake?.stageId ?? firstTarget(defaultPipelineId));
  const [tagId, setTagId] = useState(intake?.tagId ?? NO_TAG);
  const [submitLabel, setSubmitLabel] = useState(intake?.form?.submitLabel ?? "");
  const [successMessage, setSuccessMessage] = useState(intake?.form?.successMessage ?? "");
  const [errors, setErrors] = useState<{ name?: string; fields?: string; form?: string }>({});

  const customRows: Row[] = customFields.map((field) => {
    const key = `custom:${field.id}` as const;
    const state = custom[key];
    return { key, name: field.name, ask: state?.ask ?? false, label: state?.label ?? field.name, required: state?.required ?? false };
  });

  const patchRow = (key: WebFormFieldKey, patch: Partial<Row>) => {
    if (key.startsWith("custom:")) {
      const current = customRows.find((row) => row.key === key)!;
      setCustom((all) => ({ ...all, [key]: { ask: current.ask, label: current.label, required: current.required, ...patch } }));
    } else setRows((all) => all.map((row) => (row.key === key ? { ...row, ...patch } : row)));
    setErrors({});
  };

  function submit(event: FormEvent) {
    event.preventDefault();
    const fields: WebFormField[] = [...rows, ...customRows]
      .filter((row) => row.ask)
      .map((row) => ({ key: row.key, label: row.label.trim() || row.name, required: row.required }));
    const next: { name?: string; fields?: string } = {};
    if (name.trim() === "") next.name = t.intakes.nameRequired;
    if (!fields.some((field) => field.key === "contact" || field.key === "phone" || field.key === "email")) next.fields = w.needContact;
    if (next.name || next.fields) {
      setErrors(next);
      return;
    }
    const form: WebForm = { title: title.trim(), intro: intro.trim(), fields, submitLabel: submitLabel.trim(), successMessage: successMessage.trim() };
    const tag = tagId === NO_TAG ? null : tagId;
    const fail = (problem: unknown) => setErrors({ form: errorText(problem, t) });
    if (intake) update.mutate({ id: intake.id, name, stageId, tagId: tag, form }, { onSuccess: onSaved, onError: fail });
    else create.mutate({ name, kind: "form", provider: "web_form", stageId, tagId: tag, form }, { onSuccess: (result) => onSaved(result.intake), onError: fail });
  }

  const renderRow = (row: Row) => (
    <li key={row.key} className={cn("grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-3 py-2", !row.ask && "text-muted")}>
      <Checkbox checked={row.ask} onCheckedChange={(checked) => patchRow(row.key, { ask: checked === true })} aria-label={fill(w.ask, { name: row.name })} />
      <Input
        value={row.label}
        onChange={(event) => patchRow(row.key, { label: event.target.value })}
        disabled={!row.ask}
        maxLength={80}
        aria-label={fill(w.labelFor, { name: row.name })}
        className="h-8"
      />
      <label className={cn("flex items-center gap-2 text-xs", row.ask ? "text-fg" : "text-muted")}>
        <Checkbox checked={row.required} disabled={!row.ask} onCheckedChange={(checked) => patchRow(row.key, { required: checked === true })} aria-label={fill(w.requiredFor, { name: row.name })} />
        <span aria-hidden>{w.requiredShort}</span>
      </label>
    </li>
  );

  const stages = targetsOf(pipelineId);
  const busy = create.isPending || update.isPending;

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-5">
      {errors.form ? (
        <Notice tone="danger" icon={<TriangleAlert aria-hidden />}>
          {errors.form}
        </Notice>
      ) : null}
      <Field id="form-name" label={w.name} hint={w.nameHint} error={errors.name} required>
        <Input
          id="form-name"
          value={name}
          onChange={(event) => {
            setName(event.target.value);
            setErrors({});
          }}
          maxLength={120}
          autoComplete="off"
          aria-invalid={errors.name ? true : undefined}
          aria-describedby="form-name-note"
          required
          autoFocus
        />
      </Field>
      <Field id="form-title" label={w.formTitle} hint={w.formTitleHint}>
        <Input id="form-title" value={title} onChange={(event) => setTitle(event.target.value)} maxLength={120} placeholder={name} aria-describedby="form-title-note" />
      </Field>
      <Field id="form-intro" label={w.intro} hint={w.introHint}>
        <Textarea id="form-intro" value={intro} onChange={(event) => setIntro(event.target.value)} maxLength={1000} rows={2} className="min-h-16" aria-describedby="form-intro-note" />
      </Field>

      <fieldset className="flex flex-col gap-2" aria-describedby="form-fields-note">
        <legend className="pb-1 text-sm font-medium text-fg">{w.fieldsTitle}</legend>
        <ul className="flex flex-col divide-y overflow-hidden rounded-lg border">{rows.map(renderRow)}</ul>
        {customRows.length > 0 ? (
          <>
            <p className="pt-2 text-xs font-medium text-muted">{w.customTitle}</p>
            <ul className="flex flex-col divide-y overflow-hidden rounded-lg border">{customRows.map(renderRow)}</ul>
          </>
        ) : null}
        <p id="form-fields-note" role={errors.fields ? "alert" : undefined} className={errors.fields ? "text-xs text-danger" : "text-xs text-muted"}>
          {errors.fields ?? w.fieldsHint}
        </p>
      </fieldset>

      {pipelines.length > 1 ? (
        <Field id="form-pipeline" label={t.sources.pipeline}>
          <Select
            id="form-pipeline"
            value={pipelineId}
            onValueChange={(next) => {
              setPipelineId(next);
              setStageId(firstTarget(next));
            }}
            options={pipelines.map((item) => ({ value: item.id, label: item.name }))}
          />
        </Field>
      ) : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="form-stage" label={t.intakes.stage}>
          <Select id="form-stage" value={stageId} onValueChange={setStageId} options={stages.map((stage) => ({ value: stage.id, label: stage.name, swatch: `--stage-${stage.color}` }))} />
        </Field>
        <Field id="form-tag" label={t.intakes.tag}>
          <Select id="form-tag" value={tagId} onValueChange={setTagId} options={[{ value: NO_TAG, label: t.intakes.noTag }, ...tags.map((tag) => ({ value: tag.id, label: tag.name }))]} />
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="form-submit-label" label={w.submitLabel}>
          <Input id="form-submit-label" value={submitLabel} onChange={(event) => setSubmitLabel(event.target.value)} maxLength={40} placeholder={w.defaultSubmit} />
        </Field>
      </div>
      <Field id="form-success" label={w.successMessage}>
        <Textarea id="form-success" value={successMessage} onChange={(event) => setSuccessMessage(event.target.value)} maxLength={400} rows={2} className="min-h-16" placeholder={w.defaultSuccess} />
      </Field>

      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={onCancel}>
          {t.common.cancel}
        </Button>
        <Button type="submit" variant="primary" loading={busy}>
          {intake ? w.save : w.create}
        </Button>
      </div>
    </form>
  );
}
