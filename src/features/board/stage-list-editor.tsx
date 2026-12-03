"use client";

import { useId, useRef, type KeyboardEvent } from "react";
import { ArrowDown, ArrowUp, Lock, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { fill, useI18n } from "@/i18n";

export const MAX_SETUP_STAGES = 20;

/** Kaydedilecek adlar: listedekiler ve ekleme kutusunda yazılı kalan ad. Boş satırlar atılır. */
export function withDraft(names: string[], draft: string): string[] {
  return [...names, draft].map((name) => name.trim()).filter(Boolean);
}

/** Aynı ad iki kez yazılmış mı (Türkçe küçük harfle karşılaştırılır)? */
export function duplicateStage(names: string[]): string | null {
  const seen = new Set<string>();
  for (const name of names) {
    const key = name.trim().toLocaleLowerCase("tr-TR");
    if (!key) continue;
    if (seen.has(key)) return name.trim();
    seen.add(key);
  }
  return null;
}

/**
 * Panonun ara aşamalarını sırasıyla yazdırır. Gelen talepler, kazanıldı ve kaybedildi her panoda hazır gelir;
 * kullanıcı yalnız aradaki adımları yazar. Liste sıralıdır: her satır panoda soldan sağa bir sütundur.
 */
export function StageListEditor({
  value,
  onChange,
  draft,
  onDraftChange,
  error,
  autoFocus,
}: {
  value: string[];
  onChange: (names: string[]) => void;
  /** Ekleme kutusunda yazılı duran ad. Form gönderilirken eklenmemiş olsa da sayılır (bkz. withDraft). */
  draft: string;
  onDraftChange: (draft: string) => void;
  error?: string;
  autoFocus?: boolean;
}) {
  const { t } = useI18n();
  const s = t.pipeline.setup;
  const id = useId();
  const setDraft = onDraftChange;
  const addRef = useRef<HTMLInputElement>(null);
  const full = value.length >= MAX_SETUP_STAGES;

  function add() {
    const name = draft.trim();
    if (!name || full) return;
    onChange([...value, name]);
    setDraft("");
    addRef.current?.focus();
  }

  function onAddKey(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter") {
      event.preventDefault();
      add();
    }
  }

  function move(index: number, step: -1 | 1) {
    const target = index + step;
    if (target < 0 || target >= value.length) return;
    const next = [...value];
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  }

  const fixed = (name: string) => (
    <li className="flex h-10 items-center gap-3 rounded-xl border border-dashed border-border-strong px-3 text-sm text-muted">
      <Lock aria-hidden className="size-3.5 shrink-0" />
      <span className="min-w-0 flex-1 truncate">{name}</span>
      <span className="text-xs">{s.fixedTag}</span>
    </li>
  );

  return (
    <div className="flex flex-col gap-2">
      <ol aria-label={s.listLabel} className="flex flex-col gap-1.5">
        {fixed(t.pipeline.defaultStages.incoming)}
        {value.map((name, index) => {
          const label = name.trim() || fill(s.stageN, { n: index + 1 });
          return (
            <li key={index} className="flex items-center gap-2">
              <span aria-hidden className="flex size-7 shrink-0 items-center justify-center rounded-pill bg-accent text-xs font-semibold text-on-accent tabular-nums">
                {index + 1}
              </span>
              <Input
                aria-label={fill(s.stageNameN, { n: index + 1 })}
                value={name}
                maxLength={40}
                onChange={(event) => onChange(value.map((item, at) => (at === index ? event.target.value : item)))}
                className="h-10 min-w-0 flex-1"
              />
              <Button variant="ghost" size="sm" iconOnly aria-label={fill(t.pipeline.moveUp, { name: label })} disabled={index === 0} onClick={() => move(index, -1)}>
                <ArrowUp aria-hidden />
              </Button>
              <Button variant="ghost" size="sm" iconOnly aria-label={fill(t.pipeline.moveDown, { name: label })} disabled={index === value.length - 1} onClick={() => move(index, 1)}>
                <ArrowDown aria-hidden />
              </Button>
              <Button variant="ghost" size="sm" tone="muted" iconOnly aria-label={fill(s.remove, { name: label })} onClick={() => onChange(value.filter((_, at) => at !== index))}>
                <X aria-hidden />
              </Button>
            </li>
          );
        })}
        {fixed(t.pipeline.defaultStages.won)}
        {fixed(t.pipeline.defaultStages.lost)}
      </ol>
      <div className="flex items-center gap-2 pt-1">
        <label htmlFor={`${id}-add`} className="sr-only">
          {s.newLabel}
        </label>
        <Input
          ref={addRef}
          id={`${id}-add`}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={onAddKey}
          placeholder={value.length === 0 ? s.firstPlaceholder : s.nextPlaceholder}
          maxLength={40}
          disabled={full}
          autoFocus={autoFocus}
          aria-invalid={error ? true : undefined}
          aria-describedby={`${id}-note`}
          className="h-10 min-w-0 flex-1"
        />
        <Button variant="secondary" icon={<Plus aria-hidden />} onClick={add} disabled={full || draft.trim() === ""}>
          {s.add}
        </Button>
      </div>
      {error ? (
        <p id={`${id}-note`} role="alert" className="text-xs text-danger">
          {error}
        </p>
      ) : (
        <p id={`${id}-note`} className="text-xs text-muted">
          {full ? fill(s.full, { max: MAX_SETUP_STAGES }) : s.hint}
        </p>
      )}
    </div>
  );
}
