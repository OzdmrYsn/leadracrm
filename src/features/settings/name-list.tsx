"use client";

import { useId, useState, type FormEvent } from "react";
import { Plus, Trash2, TriangleAlert } from "lucide-react";
import { SettingsSection, settingsCard } from "@/components/app/settings-frame";
import { Button } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import { Notice } from "@/components/ui/feedback";
import { Field, Input } from "@/components/ui/field";
import { NameInput } from "@/components/ui/name-input";
import { fill, useI18n } from "@/i18n";
import { errorText } from "@/lib/errors";

/**
 * Listedeki ad alanları düz yazı gibi durur: çerçeve yalnız üstüne gelince ve odakta görünür. (NameInput'un kendi
 * çerçevesi ezilir; seçici özgüllüğü yüksek olduğundan sınıf sırasına bağlı değildir.)
 */
const ghostNames = "[&_input]:border-transparent [&_input]:bg-transparent [&_input]:shadow-none [&_input:disabled]:border-transparent [&_input:disabled]:bg-transparent";

type Labels = { title: string; body: string; none: string; newName: string; newPlaceholder: string; add: string; nameOf: string; remove: string; removeBody: string; removeConfirm: string; removed: string };

/** Adlardan oluşan kısa bir liste için ayar bölümü: ekle, yerinde adlandır, onaylayarak sil. */
export function NameList({
  labels,
  items,
  canEdit,
  maxLength,
  onCreate,
  onRename,
  onDelete,
}: {
  labels: Labels;
  items: Array<{ id: string; name: string }>;
  canEdit: boolean;
  maxLength: number;
  onCreate: (name: string) => Promise<unknown>;
  onRename: (id: string, name: string) => Promise<unknown>;
  onDelete: (id: string) => Promise<unknown>;
}) {
  const { t } = useI18n();
  const headingId = useId();
  const [name, setName] = useState("");
  const [busy, setBusy] = useState<"add" | "delete" | null>(null);
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const fail = (error: unknown) => setProblem(errorText(error, t));

  function add(event: FormEvent) {
    event.preventDefault();
    if (name.trim() === "") return;
    setBusy("add");
    onCreate(name)
      .then(() => {
        setProblem(null);
        setName("");
      }, fail)
      .finally(() => setBusy(null));
  }

  return (
    <SettingsSection id={headingId} title={labels.title} description={labels.body}>
      <p role="status" aria-live="polite" className="sr-only">
        {announcement}
      </p>
      {problem ? (
        <Notice tone="danger" icon={<TriangleAlert aria-hidden />}>
          {problem}
        </Notice>
      ) : null}
      <div className={settingsCard}>
        {items.length === 0 ? (
          <p className="px-4 py-4 text-sm text-muted">{labels.none}</p>
        ) : (
          <ul className={cn("flex flex-col divide-y", ghostNames)}>
            {items.map((item) => (
              <li key={item.id} className="flex flex-col">
                <div className="flex min-h-11 items-center gap-2 py-1.5 pr-2 pl-1">
                  {canEdit ? (
                    <NameInput
                      key={item.name}
                      value={item.name}
                      label={fill(labels.nameOf, { name: item.name })}
                      onSave={(next) =>
                        onRename(item.id, next).then(
                          () => setProblem(null),
                          (error: unknown) => {
                            fail(error);
                            throw error;
                          },
                        )
                      }
                    />
                  ) : (
                    <span className="min-w-0 flex-1 px-3 py-1.5 text-sm break-words text-fg">{item.name}</span>
                  )}
                  {canEdit ? (
                    <Button variant="ghost" tone="danger" size="sm" iconOnly aria-label={fill(labels.remove, { name: item.name })} onClick={() => setPendingDelete(item.id)}>
                      <Trash2 aria-hidden />
                    </Button>
                  ) : null}
                </div>
                {pendingDelete === item.id ? (
                  <div className="mx-3 mb-3 flex flex-col gap-3 rounded-lg bg-warning-soft p-3">
                    <p className="text-sm text-fg">{fill(labels.removeBody, { name: item.name })}</p>
                    <div className="flex justify-end gap-2">
                      <Button variant="ghost" size="sm" onClick={() => setPendingDelete(null)}>
                        {t.common.cancel}
                      </Button>
                      <Button
                        variant="danger"
                        size="sm"
                        loading={busy === "delete"}
                        onClick={() => {
                          setBusy("delete");
                          onDelete(item.id)
                            .then(() => {
                              setProblem(null);
                              setPendingDelete(null);
                              setAnnouncement(fill(labels.removed, { name: item.name }));
                            }, fail)
                            .finally(() => setBusy(null));
                        }}
                      >
                        {labels.removeConfirm}
                      </Button>
                    </div>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        )}
        {canEdit ? (
          <form onSubmit={add} className="flex flex-wrap items-end gap-2 border-t bg-surface px-4 py-3">
            <div className="min-w-48 flex-1">
              <Field id={`${headingId}-new`} label={labels.newName}>
                <Input id={`${headingId}-new`} value={name} onChange={(event) => setName(event.target.value)} placeholder={labels.newPlaceholder} maxLength={maxLength} />
              </Field>
            </div>
            <Button type="submit" icon={<Plus aria-hidden />} loading={busy === "add"} disabled={name.trim() === ""}>
              {labels.add}
            </Button>
          </form>
        ) : null}
      </div>
    </SettingsSection>
  );
}
