"use client";

import { useState, type FormEvent } from "react";
import { Kanban, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState, Notice } from "@/components/ui/feedback";
import { Field, Input } from "@/components/ui/field";
import { fill, useI18n } from "@/i18n";
import { errorText } from "@/lib/errors";
import { useSetupPipeline } from "@/lib/hooks";
import type { Pipeline } from "@/lib/types";
import { duplicateStage, StageListEditor, withDraft } from "./stage-list-editor";

/**
 * Ara aşaması olmayan pano: yönetici panonun adını ve satışının adımlarını burada yazar. Hazır aşama önerilmez;
 * yalnız her panoda bulunan gelen talepler, kazanıldı ve kaybedildi gösterilir. Üye yalnız bekleme notunu görür.
 */
export function PipelineSetup({ ws, pipeline, isAdmin, onDone }: { ws: string; pipeline: Pipeline; isAdmin: boolean; onDone: (message: string) => void }) {
  const { t } = useI18n();
  const s = t.pipeline.setup;
  const setup = useSetupPipeline(ws, pipeline.id);
  const [name, setName] = useState(pipeline.name);
  const [stages, setStages] = useState<string[]>([]);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<{ name?: string; stages?: string; form?: string }>({});

  if (!isAdmin) {
    return (
      <div className="flex flex-1 items-center justify-center p-6">
        <EmptyState icon={<Kanban />} title={s.memberTitle} body={s.memberBody} />
      </div>
    );
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const names = withDraft(stages, draft);
    const twice = duplicateStage(names);
    const next: typeof error = {};
    if (name.trim() === "") next.name = t.pipeline.nameRequired;
    if (names.length === 0) next.stages = s.needStage;
    else if (twice) next.stages = fill(s.duplicate, { name: twice });
    setError(next);
    if (Object.keys(next).length > 0) return;
    // Pano yenilenince bu bölüm kalkar; duyuru, bölüm kalktıktan sonra da yapılsın diye sözün sonucuna bağlanır.
    setup.mutateAsync({ name, stages: names }).then(
      () => onDone(fill(s.done, { count: names.length })),
      (problem: unknown) => setError({ form: errorText(problem, t) }),
    );
  }

  return (
    <div className="flex flex-1 justify-center overflow-y-auto p-4 md:p-8">
      <section aria-labelledby="pipeline-setup-title" className="flex h-fit w-full max-w-xl flex-col gap-6 rounded-2xl bg-bg p-6 shadow-card md:p-8">
        <div className="flex flex-col gap-2">
          <span aria-hidden className="flex size-11 items-center justify-center rounded-xl bg-accent-soft text-accent">
            <Kanban className="size-5" />
          </span>
          <h2 id="pipeline-setup-title" className="text-xl text-fg">
            {s.title}
          </h2>
          <p className="text-sm text-pretty text-muted">{s.body}</p>
        </div>
        <form onSubmit={submit} noValidate className="flex flex-col gap-5">
          {error.form ? (
            <Notice tone="danger" icon={<TriangleAlert aria-hidden />}>
              {error.form}
            </Notice>
          ) : null}
          <Field id="pipeline-setup-name" label={t.pipeline.name} required error={error.name}>
            <Input
              id="pipeline-setup-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={100}
              aria-invalid={error.name ? true : undefined}
              aria-describedby={error.name ? "pipeline-setup-name-note" : undefined}
              className="h-10"
              required
            />
          </Field>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1.5 text-sm font-medium text-fg">{s.stagesLabel}</legend>
            <StageListEditor value={stages} onChange={setStages} draft={draft} onDraftChange={setDraft} error={error.stages} autoFocus />
          </fieldset>
          <Button type="submit" variant="primary" size="lg" loading={setup.isPending} className="w-full sm:w-fit sm:self-end">
            {s.submit}
          </Button>
        </form>
      </section>
    </div>
  );
}
