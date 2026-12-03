"use client";

import { useId, useState, type RefObject } from "react";
import { TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LeadCard } from "@/components/ui/crm";
import { Notice } from "@/components/ui/feedback";
import { Dialog } from "@/components/ui/overlay";
import { Checkbox } from "@/components/ui/toggle";
import { useI18n } from "@/i18n";
import { BUILTIN_CARD_FIELDS, CARD_FIELD_GROUPS, customFieldKey, type CardFieldKey } from "@/lib/card-fields";
import { errorText } from "@/lib/errors";
import { useFields, useNow, useUpdatePipeline } from "@/lib/hooks";
import type { CustomField, LeadSummary, Pipeline, Workspace } from "@/lib/types";
import { cardContent } from "./card-content";

/**
 * Kartta neler görüneceğini seçtirir (pipeline başına, yalnız yönetici). Solda bilgiler gruplar halinde, sağda
 * panodaki ilk kartın canlı önizlemesi durur; pano boşsa örnek bir kart gösterilir. Seçilmeyen bilgi kayıtta kalır,
 * yalnız kartta gösterilmez.
 */
export function CardFieldsDialog({
  ws,
  pipeline,
  workspace,
  sample,
  open,
  onOpenChange,
  onSaved,
  returnFocusTo,
}: {
  ws: string;
  pipeline: Pipeline;
  workspace: Workspace;
  /** Önizlemede gösterilecek lead (panodaki ilk kart). */
  sample: LeadSummary | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: (message: string) => void;
  returnFocusTo?: RefObject<HTMLElement | null>;
}) {
  const { t } = useI18n();
  return (
    <Dialog wide title={t.cardFields.title} description={t.cardFields.description} closeLabel={t.common.close} open={open} onOpenChange={onOpenChange} returnFocusTo={returnFocusTo}>
      {/* Pencere her açılışta kayıtlı ayardan başlar. */}
      {open ? <CardFieldsForm key={pipeline.id} ws={ws} pipeline={pipeline} workspace={workspace} sample={sample} onDone={() => onOpenChange(false)} onSaved={onSaved} /> : null}
    </Dialog>
  );
}

function CardFieldsForm({
  ws,
  pipeline,
  workspace,
  sample,
  onDone,
  onSaved,
}: {
  ws: string;
  pipeline: Pipeline;
  workspace: Workspace;
  sample: LeadSummary | null;
  onDone: () => void;
  onSaved: (message: string) => void;
}) {
  const { t } = useI18n();
  const c = t.cardFields;
  const id = useId();
  const now = useNow();
  const update = useUpdatePipeline(ws, pipeline.id);
  const leadFields = useFields(ws, "lead");
  const contactFields = useFields(ws, "contact");
  const customFields: CustomField[] = [...(leadFields.data ?? []), ...(contactFields.data ?? [])];
  const [chosen, setChosen] = useState<CardFieldKey[]>(pipeline.cardFields);
  const [problem, setProblem] = useState<string | null>(null);

  function toggle(key: CardFieldKey, on: boolean) {
    setChosen((current) => (on ? [...current.filter((item) => item !== key), key] : current.filter((item) => item !== key)));
  }

  // Kayıt sırası: hazır bilgiler sabit sırada, özel alanlar seçildikleri sırada.
  function ordered(): CardFieldKey[] {
    const builtins = BUILTIN_CARD_FIELDS.filter((key) => chosen.includes(key));
    const custom = chosen.filter((key) => key.startsWith("field:") && customFields.some((field) => customFieldKey(field.id) === key));
    return [...builtins, ...custom];
  }

  function save() {
    setProblem(null);
    update.mutate(
      { cardFields: ordered() },
      {
        onSuccess: () => {
          onSaved(c.saved);
          onDone();
        },
        onError: (error) => setProblem(errorText(error, t)),
      },
    );
  }

  const preview = sample ?? sampleLead(t, pipeline, customFields);
  const content = cardContent(preview, { fields: ordered(), customFields, now, workspace, t });

  const option = (key: CardFieldKey, label: string, note?: string) => {
    const optionId = `${id}-${key}`;
    return (
      <li key={key} className="flex items-start gap-3 rounded-lg px-2 py-1.5 hover:bg-surface">
        <Checkbox id={optionId} checked={chosen.includes(key)} onCheckedChange={(value) => toggle(key, value === true)} className="mt-0.5" />
        <label htmlFor={optionId} className="flex min-w-0 flex-1 cursor-pointer flex-col text-sm text-fg">
          {label}
          {note ? <span className="text-xs text-muted">{note}</span> : null}
        </label>
      </li>
    );
  };

  return (
    <div className="flex flex-col gap-5">
      {problem ? (
        <Notice tone="danger" icon={<TriangleAlert aria-hidden />}>
          {problem}
        </Notice>
      ) : null}
      <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,17rem)]">
        <div className="flex flex-col gap-4">
          {CARD_FIELD_GROUPS.map((group) => (
            <fieldset key={group.key} className="flex flex-col gap-1">
              <legend className="mb-1 px-2 text-xs font-semibold text-muted">{c.groups[group.key]}</legend>
              <ul className="grid gap-0.5 sm:grid-cols-2">{group.fields.map((key) => option(key, c.items[key]))}</ul>
            </fieldset>
          ))}
          <fieldset className="flex flex-col gap-1">
            <legend className="mb-1 px-2 text-xs font-semibold text-muted">{c.groups.custom}</legend>
            {customFields.length > 0 ? (
              <ul className="grid gap-0.5 sm:grid-cols-2">{customFields.map((field) => option(customFieldKey(field.id), field.name, c.customEntity[field.entityType === "contact" ? "contact" : "lead"]))}</ul>
            ) : (
              <p className="px-2 text-sm text-muted">{c.noCustom}</p>
            )}
          </fieldset>
        </div>
        <div className="flex flex-col gap-2 md:sticky md:top-0 md:self-start">
          <p className="text-xs font-semibold text-muted">{c.preview}</p>
          <div className="rounded-xl bg-canvas p-3">
            <LeadCard {...content} />
          </div>
          <p className="text-xs text-muted">{c.previewNote}</p>
        </div>
      </div>
      <div className="flex justify-end gap-2 border-t pt-4">
        <Button variant="ghost" onClick={onDone}>
          {t.common.cancel}
        </Button>
        <Button variant="primary" loading={update.isPending} onClick={save}>
          {c.save}
        </Button>
      </div>
    </div>
  );
}

/** Pano boşken önizlemede kullanılan örnek kart: her bilgi dolu, özel alanlarda örnek değer. */
function sampleLead(t: ReturnType<typeof useI18n>["t"], pipeline: Pipeline, fields: CustomField[]): LeadSummary {
  const c = t.cardFields;
  const values = (entity: "lead" | "contact") =>
    Object.fromEntries(
      fields
        .filter((field) => (field.entityType === "contact") === (entity === "contact"))
        .map((field) => [
          field.id,
          field.type === "numeric" ? 12 : field.type === "checkbox" ? true : field.type === "date" ? "2026-12-15" : field.type === "select" ? (field.options[0]?.id ?? null) : field.type === "multiselect" ? field.options.slice(0, 2).map((option) => option.id) : c.sampleValue,
        ]),
    );
  const stamp = new Date(Date.now() - 2 * 3600_000).toISOString();
  return {
    id: "ornek",
    name: c.sampleLead,
    priceMinor: 4_500_000,
    currency: "TRY",
    stageId: pipeline.stages.find((stage) => stage.kind === "open")?.id ?? "",
    contactName: c.sampleContact,
    companyName: c.sampleCompany,
    lastMessagePreview: c.sampleMessage,
    lastMessageAt: stamp,
    unread: 1,
    hasTask: true,
    tags: [{ id: "ornek-etiket", name: c.sampleSource, color: 2 }],
    responsible: { id: "ornek-kisi", name: c.sampleContact },
    updatedAt: stamp,
    createdAt: stamp,
    phone: c.samplePhone,
    email: c.sampleEmail,
    sourceName: c.sampleSource,
    sourceKind: "channel",
    custom: values("lead"),
    contactCustom: values("contact"),
  };
}
