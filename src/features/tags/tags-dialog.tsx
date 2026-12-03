"use client";

import { useId, useState, type FormEvent, type RefObject } from "react";
import { Plus, Trash2, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ColorSwatches } from "@/components/ui/color-swatches";
import { Notice } from "@/components/ui/feedback";
import { Field, Input } from "@/components/ui/field";
import { Dialog } from "@/components/ui/overlay";
import { Tag as TagChip, type StageColor } from "@/components/ui/tag";
import { fill, useI18n } from "@/i18n";
import { errorText } from "@/lib/errors";
import { useCreateTag, useDeleteTag, useTags, useUpdateTag } from "@/lib/hooks";

/**
 * Renk seçicinin görünümünü bu pencereye göre sıkılaştırır: daireler arası boşluk daralır, çerçeve incelir ki dokuz renk
 * tek satıra sığsın. (Seçici özgüllüğü yüksek olduğundan bileşenin kendi sınıflarıyla sıraya bağlı çakışmaz.)
 */
const swatches = "contents [&_[role=radiogroup]]:gap-1 [&_[role=radio]]:border-fg/10";

function TagsBody({ ws, canEdit }: { ws: string; canEdit: boolean }) {
  const { t } = useI18n();
  const id = useId();
  const tags = useTags(ws);
  const create = useCreateTag(ws);
  const update = useUpdateTag(ws);
  const remove = useDeleteTag(ws);
  const [name, setName] = useState("");
  const [color, setColor] = useState<StageColor | null>(null);
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const fail = (error: unknown) => setProblem(errorText(error, t));
  const list = tags.data ?? [];

  function add(event: FormEvent) {
    event.preventDefault();
    if (name.trim() === "") return;
    create.mutate(
      { name, color: color ?? undefined },
      {
        onError: fail,
        onSuccess: () => {
          setProblem(null);
          setName("");
          setColor(null);
        },
      },
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <p role="status" aria-live="polite" className="sr-only">
        {announcement}
      </p>
      {!canEdit ? <Notice tone="info">{t.tags.adminOnly}</Notice> : null}
      {problem ? (
        <Notice tone="danger" icon={<TriangleAlert aria-hidden />}>
          {problem}
        </Notice>
      ) : null}
      <div className="overflow-hidden rounded-xl border">
        {list.length === 0 ? (
          <p className="px-4 py-4 text-sm text-muted">{tags.isPending ? t.common.loading : t.tags.manageNone}</p>
        ) : (
          <ul className="flex flex-col divide-y">
            {list.map((tag) => (
              <li key={tag.id} className="flex flex-col">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2.5 pr-2 pl-3">
                  <span className="flex min-w-24 flex-1 flex-col items-start gap-1">
                    <TagChip color={tag.color}>{tag.name}</TagChip>
                    <span className="text-xs text-muted tabular-nums">{fill(t.tags.usage, { count: tag.count ?? 0 })}</span>
                  </span>
                  {canEdit ? (
                    <span className="flex items-center gap-1">
                      <span className={swatches}>
                        <ColorSwatches
                          value={tag.color ?? null}
                          onValueChange={(next) => update.mutate({ id: tag.id, color: next }, { onError: fail, onSuccess: () => setProblem(null) })}
                          label={fill(t.tags.colorOf, { name: tag.name })}
                          names={t.colors}
                          noneLabel={t.colors.none}
                        />
                      </span>
                      <Button variant="ghost" size="sm" iconOnly aria-label={fill(t.tags.delete, { name: tag.name })} onClick={() => setPendingDelete(tag.id)}>
                        <Trash2 aria-hidden />
                      </Button>
                    </span>
                  ) : null}
                </div>
                {pendingDelete === tag.id ? (
                  <div className="mx-3 mb-3 flex flex-col gap-3 rounded-lg bg-warning-soft p-3">
                    <p className="text-sm text-fg">{fill(t.tags.deleteBody, { name: tag.name, count: tag.count ?? 0 })}</p>
                    <div className="flex justify-end gap-2">
                      <Button variant="ghost" size="sm" onClick={() => setPendingDelete(null)}>
                        {t.common.cancel}
                      </Button>
                      <Button
                        variant="danger"
                        size="sm"
                        loading={remove.isPending}
                        onClick={() =>
                          remove.mutate(tag.id, {
                            onError: fail,
                            onSuccess: () => {
                              setProblem(null);
                              setPendingDelete(null);
                              setAnnouncement(fill(t.tags.deleted, { name: tag.name }));
                            },
                          })
                        }
                      >
                        {t.tags.deleteConfirm}
                      </Button>
                    </div>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        )}
        <form onSubmit={add} className="flex flex-col gap-3 border-t bg-surface px-3 py-3 sm:px-4">
          <Field id={`${id}-name`} label={t.tags.newName}>
            <Input id={`${id}-name`} value={name} onChange={(event) => setName(event.target.value)} placeholder={t.tags.newPlaceholder} maxLength={60} />
          </Field>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className={swatches}>
              <ColorSwatches value={color} onValueChange={setColor} label={t.tags.color} names={t.colors} noneLabel={t.colors.none} />
            </span>
            <Button type="submit" size="sm" icon={<Plus aria-hidden />} loading={create.isPending} disabled={name.trim() === ""}>
              {t.tags.add}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

/** Etiket yönetimi: kullanım sayısı, renk, silme ve yeni etiket. Renk ve silme yalnız yöneticide. */
export function TagsDialog({
  ws,
  canEdit,
  open,
  onOpenChange,
  returnFocusTo,
}: {
  ws: string;
  canEdit: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  returnFocusTo?: RefObject<HTMLElement | null>;
}) {
  const { t } = useI18n();
  return (
    <Dialog title={t.tags.manageTitle} description={t.tags.manageBody} closeLabel={t.common.close} open={open} onOpenChange={onOpenChange} returnFocusTo={returnFocusTo}>
      <TagsBody ws={ws} canEdit={canEdit} />
    </Dialog>
  );
}
