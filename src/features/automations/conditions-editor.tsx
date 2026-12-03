"use client";

import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { Menu } from "@/components/ui/overlay";
import { Select } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/toggle";
import { fill, useI18n } from "@/i18n";
import type { Messages } from "@/i18n/tr";
import { formatMoney, parseMoney } from "@/lib/format";
import type { AutomationCondition, CustomField, Id, Tag, User } from "@/lib/types";

/** Düzenlenen koşul: tutar alanları yazıldığı gibi tutulur, kaydederken sayıya çevrilir. */
export type DraftCondition =
  | { kind: "tags"; tagIds: Id[] }
  | { kind: "no_tags" }
  | { kind: "responsible"; userIds: string[] }
  | { kind: "price"; min: string; max: string }
  | { kind: "source"; sources: string[] }
  | { kind: "field"; fieldId: Id; op: "filled" | "empty" | "is"; value: string };

export type ConditionKind = DraftCondition["kind"];
const KINDS: ConditionKind[] = ["tags", "no_tags", "responsible", "price", "source", "field"];

export type SourceOption = { key: string; label: string };

export type ConditionLookup = {
  tags: Tag[];
  users: User[];
  fields: CustomField[];
  sources: SourceOption[];
  currency: string;
  locale: string;
};

const NONE = "none";

export function toDraft(condition: AutomationCondition): DraftCondition {
  switch (condition.kind) {
    case "price": {
      const text = (minor: number | null) => (minor === null ? "" : String(minor / 100).replace(".", ","));
      return { kind: "price", min: text(condition.minMinor), max: text(condition.maxMinor) };
    }
    case "field":
      return { kind: "field", fieldId: condition.fieldId, op: condition.op, value: condition.value ?? "" };
    default:
      return condition;
  }
}

function blank(kind: ConditionKind, lookup: ConditionLookup): DraftCondition {
  switch (kind) {
    case "tags":
      return { kind, tagIds: [] };
    case "no_tags":
      return { kind };
    case "responsible":
      return { kind, userIds: [] };
    case "price":
      return { kind, min: "", max: "" };
    case "source":
      return { kind, sources: [] };
    case "field":
      return { kind, fieldId: lookup.fields[0]?.id ?? "", op: "filled", value: "" };
  }
}

/** Koşulları kaydedilecek biçime çevirir; eksik bir koşul varsa ekranda gösterilecek iletiyi döndürür. */
export function buildConditions(drafts: DraftCondition[], t: Messages): AutomationCondition[] | string {
  const c = t.automations.conditions;
  const built: AutomationCondition[] = [];
  for (const draft of drafts) {
    switch (draft.kind) {
      case "tags":
        if (draft.tagIds.length === 0) return c.needTags;
        built.push(draft);
        break;
      case "responsible":
        if (draft.userIds.length === 0) return c.needUsers;
        built.push(draft);
        break;
      case "source":
        if (draft.sources.length === 0) return c.needSources;
        built.push(draft);
        break;
      case "price": {
        const min = draft.min.trim() === "" ? null : parseMoney(draft.min);
        const max = draft.max.trim() === "" ? null : parseMoney(draft.max);
        if ((draft.min.trim() !== "" && min === null) || (draft.max.trim() !== "" && max === null)) return c.priceInvalid;
        if (min === null && max === null) return c.needPrice;
        if (min !== null && max !== null && min > max) return c.priceOrder;
        built.push({ kind: "price", minMinor: min, maxMinor: max });
        break;
      }
      case "field":
        if (!draft.fieldId) return c.needField;
        if (draft.op === "is" && draft.value.trim() === "") return c.needValue;
        built.push({ kind: "field", fieldId: draft.fieldId, op: draft.op, ...(draft.op === "is" ? { value: draft.value.trim() } : {}) });
        break;
      case "no_tags":
        built.push(draft);
        break;
    }
  }
  return built;
}

/** Koşulun tek satırlık özeti: tetikleyici listesinde gösterilir. */
export function describeCondition(condition: AutomationCondition, lookup: ConditionLookup, t: Messages): string {
  const s = t.automations.conditions.summary;
  const missing = t.automations.summary.missing;
  const names = <T extends { id: string; name: string }>(ids: string[], items: T[]) => ids.map((id) => items.find((item) => item.id === id)?.name ?? missing).join(", ");
  switch (condition.kind) {
    case "tags":
      return fill(s.tags, { names: names(condition.tagIds, lookup.tags) });
    case "no_tags":
      return s.noTags;
    case "responsible":
      return fill(s.responsible, {
        names: condition.userIds.map((id) => (id === NONE ? t.automations.conditions.nobody : (lookup.users.find((user) => user.id === id)?.name ?? missing))).join(", "),
      });
    case "price": {
      const money = (minor: number) => formatMoney(minor, lookup.currency, lookup.locale);
      if (condition.minMinor !== null && condition.maxMinor !== null) return fill(s.priceBetween, { min: money(condition.minMinor), max: money(condition.maxMinor) });
      if (condition.minMinor !== null) return fill(s.priceMin, { min: money(condition.minMinor) });
      return fill(s.priceMax, { max: money(condition.maxMinor ?? 0) });
    }
    case "source":
      return fill(s.source, { names: condition.sources.map((key) => lookup.sources.find((item) => item.key === key)?.label ?? missing).join(", ") });
    case "field": {
      const field = lookup.fields.find((item) => item.id === condition.fieldId);
      const name = field?.name ?? missing;
      if (condition.op === "filled") return fill(s.fieldFilled, { name });
      if (condition.op === "empty") return fill(s.fieldEmpty, { name });
      return fill(s.fieldIs, { name, value: valueLabel(field, condition.value ?? "", t) });
    }
  }
}

function valueLabel(field: CustomField | undefined, value: string, t: Messages): string {
  if (field?.type === "checkbox") return value === "true" ? t.automations.conditions.checked : t.automations.conditions.unchecked;
  if (field?.type === "select" || field?.type === "multiselect") return field.options.find((option) => option.id === value)?.label ?? t.automations.summary.missing;
  return value;
}

/** Seçenekleri işaret kutularıyla seçtirir: ince çerçeveli bir kutuda, satırlar arası çizgiyle. */
export function CheckList({ legend, items, selected, onChange }: { legend: string; items: Array<{ id: string; name: string }>; selected: string[]; onChange: (next: string[]) => void }) {
  return (
    <fieldset className="flex min-w-0 flex-col gap-1.5">
      <legend className="pb-1.5 text-sm font-medium text-fg">{legend}</legend>
      <ul className="flex max-h-44 flex-col divide-y overflow-y-auto rounded-md border bg-bg">
        {items.map((item) => (
          <li key={item.id}>
            <label className="flex min-h-9 cursor-pointer items-center gap-2.5 px-3 py-1.5 text-sm text-fg transition-colors hover:bg-surface">
              <Checkbox
                checked={selected.includes(item.id)}
                onCheckedChange={(checked) => onChange(checked === true ? [...selected, item.id] : selected.filter((id) => id !== item.id))}
              />
              <span className="min-w-0 truncate">{item.name}</span>
            </label>
          </li>
        ))}
      </ul>
    </fieldset>
  );
}

function ConditionBody({ draft, index, lookup, onChange }: { draft: DraftCondition; index: number; lookup: ConditionLookup; onChange: (next: DraftCondition) => void }) {
  const { t } = useI18n();
  const c = t.automations.conditions;
  const id = `condition-${index}`;
  switch (draft.kind) {
    case "tags":
      return lookup.tags.length === 0 ? (
        <p className="text-sm text-muted">{t.automations.noTags}</p>
      ) : (
        <CheckList legend={c.tagsLegend} items={lookup.tags} selected={draft.tagIds} onChange={(tagIds) => onChange({ ...draft, tagIds })} />
      );
    case "no_tags":
      return <p className="text-sm text-muted">{c.noTagsBody}</p>;
    case "responsible":
      return (
        <CheckList
          legend={c.usersLegend}
          items={[...lookup.users.map((user) => ({ id: user.id, name: user.name })), { id: NONE, name: c.nobody }]}
          selected={draft.userIds}
          onChange={(userIds) => onChange({ ...draft, userIds })}
        />
      );
    case "price":
      return (
        <div className="grid gap-3 sm:grid-cols-2">
          <Field id={`${id}-min`} label={fill(c.priceMin, { currency: lookup.currency })}>
            <Input id={`${id}-min`} inputMode="decimal" value={draft.min} onChange={(event) => onChange({ ...draft, min: event.target.value })} className="tabular-nums" />
          </Field>
          <Field id={`${id}-max`} label={fill(c.priceMax, { currency: lookup.currency })}>
            <Input id={`${id}-max`} inputMode="decimal" value={draft.max} onChange={(event) => onChange({ ...draft, max: event.target.value })} className="tabular-nums" />
          </Field>
        </div>
      );
    case "source":
      return (
        <CheckList
          legend={c.sourcesLegend}
          items={lookup.sources.map((source) => ({ id: source.key, name: source.label }))}
          selected={draft.sources}
          onChange={(sources) => onChange({ ...draft, sources })}
        />
      );
    case "field": {
      if (lookup.fields.length === 0) return <p className="text-sm text-muted">{c.noFields}</p>;
      const field = lookup.fields.find((item) => item.id === draft.fieldId);
      return (
        <div className="flex flex-col gap-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field id={`${id}-field`} label={c.fieldLabel}>
              <Select
                id={`${id}-field`}
                value={draft.fieldId}
                onValueChange={(fieldId) => onChange({ ...draft, fieldId, value: "" })}
                options={lookup.fields.map((item) => ({ value: item.id, label: item.name }))}
              />
            </Field>
            <Field id={`${id}-op`} label={c.opLabel}>
              <Select
                id={`${id}-op`}
                value={draft.op}
                onValueChange={(op) => onChange({ ...draft, op: op as typeof draft.op })}
                options={(["filled", "empty", "is"] as const).map((op) => ({ value: op, label: c.ops[op] }))}
              />
            </Field>
          </div>
          {draft.op === "is" ? (
            field?.type === "select" || field?.type === "multiselect" || field?.type === "checkbox" ? (
              <Field id={`${id}-value`} label={c.valueLabel}>
                <Select
                  id={`${id}-value`}
                  value={draft.value}
                  placeholder={c.valuePlaceholder}
                  onValueChange={(value) => onChange({ ...draft, value })}
                  options={
                    field.type === "checkbox"
                      ? [
                          { value: "true", label: c.checked },
                          { value: "false", label: c.unchecked },
                        ]
                      : field.options.map((option) => ({ value: option.id, label: option.label }))
                  }
                />
              </Field>
            ) : (
              <Field id={`${id}-value`} label={c.valueLabel}>
                <Input id={`${id}-value`} value={draft.value} onChange={(event) => onChange({ ...draft, value: event.target.value })} maxLength={500} />
              </Field>
            )
          ) : null}
        </div>
      );
    }
  }
}

/** Tetikleyicinin koşulları: hepsi birden tutmalıdır. Liste boşsa tetikleyici aşamadaki her lead için çalışır. */
export function ConditionsEditor({ drafts, lookup, onChange }: { drafts: DraftCondition[]; lookup: ConditionLookup; onChange: (next: DraftCondition[]) => void }) {
  const { t } = useI18n();
  const c = t.automations.conditions;
  const update = (index: number, next: DraftCondition) => onChange(drafts.map((item, at) => (at === index ? next : item)));
  return (
    <section aria-labelledby="automation-conditions" className="flex flex-col gap-3">
      <div className="flex flex-col gap-0.5">
        <h3 id="automation-conditions" className="text-sm font-medium text-fg">
          {c.title}
        </h3>
        <p className="text-xs text-muted">{drafts.length === 0 ? c.emptyHint : c.allHint}</p>
      </div>
      {drafts.length > 0 ? (
        <ol className="flex flex-col gap-3">
          {drafts.map((draft, index) => (
            <li key={index} className="flex flex-col gap-3 rounded-lg border bg-bg p-3">
              <div className="flex items-end gap-2">
                <div className="min-w-0 flex-1">
                  <Field id={`condition-${index}-kind`} label={fill(c.kindLabel, { n: index + 1 })}>
                    <Select
                      id={`condition-${index}-kind`}
                      value={draft.kind}
                      onValueChange={(kind) => update(index, blank(kind as ConditionKind, lookup))}
                      options={KINDS.map((kind) => ({ value: kind, label: c.kinds[kind] }))}
                    />
                  </Field>
                </div>
                <Button
                  variant="ghost"
                  iconOnly
                  aria-label={fill(c.remove, { n: index + 1 })}
                  onClick={() => onChange(drafts.filter((_, at) => at !== index))}
                >
                  <Trash2 aria-hidden />
                </Button>
              </div>
              <ConditionBody draft={draft} index={index} lookup={lookup} onChange={(next) => update(index, next)} />
            </li>
          ))}
        </ol>
      ) : null}
      {drafts.length < 10 ? (
        <Menu
          align="start"
          trigger={
            <Button variant="secondary" size="sm" icon={<Plus aria-hidden />} className="self-start">
              {c.add}
            </Button>
          }
          items={KINDS.map((kind) => ({ label: c.kinds[kind], onSelect: () => onChange([...drafts, blank(kind, lookup)]) }))}
        />
      ) : null}
    </section>
  );
}
