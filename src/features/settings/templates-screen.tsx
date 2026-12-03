"use client";

import { useRef, useState, type FormEvent } from "react";
import { FileText, Pencil, Plus, Trash2, TriangleAlert } from "lucide-react";
import { SettingsSection, settingsEmpty, settingsList, settingsPage } from "@/components/app/settings-frame";
import { Button } from "@/components/ui/button";
import { Notice, Skeleton } from "@/components/ui/feedback";
import { Field, Input, Textarea } from "@/components/ui/field";
import { Dialog, DialogClose } from "@/components/ui/overlay";
import { fill, useI18n } from "@/i18n";
import { errorText } from "@/lib/errors";
import { useCreateTemplate, useDeleteTemplate, useSession, useTemplates, useUpdateTemplate } from "@/lib/hooks";
import { fillTemplate } from "@/lib/templates";
import type { ChatTemplate } from "@/lib/types";

/** Ayarlar > Sohbet şablonları: yönetici hazır yanıtları ekler, düzenler, siler; üyeler listeyi görür. */
export function TemplatesScreen({ ws }: { ws: string }) {
  const { t } = useI18n();
  const m = t.templates;
  const session = useSession(ws);
  const templates = useTemplates(ws);
  const remove = useDeleteTemplate(ws);
  const [editing, setEditing] = useState<ChatTemplate | "new" | null>(null);
  const [deleting, setDeleting] = useState<ChatTemplate | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const addRef = useRef<HTMLButtonElement>(null);
  const isAdmin = session.data?.user.isAdmin ?? false;
  const list = templates.data ?? [];

  return (
    <>
      <div className={settingsPage}>
        <SettingsSection
          title={m.title}
          description={m.body}
          action={
            isAdmin ? (
              <Button ref={addRef} variant="primary" size="sm" icon={<Plus aria-hidden />} onClick={() => setEditing("new")}>
                {m.add}
              </Button>
            ) : undefined
          }
        >
          {!isAdmin && session.data ? <Notice tone="info">{m.readOnly}</Notice> : null}
          {problem ? (
            <Notice tone="danger" icon={<TriangleAlert aria-hidden />}>
              {problem}
            </Notice>
          ) : null}
          {templates.isPending ? (
            <div aria-busy className="flex flex-col gap-2">
              <Skeleton className="h-14 w-full" />
              <Skeleton className="h-14 w-full" />
            </div>
          ) : list.length === 0 ? (
            <p className={settingsEmpty}>{m.empty}</p>
          ) : (
            <ul className={settingsList}>
              {list.map((item) => (
                <li key={item.id} className="flex items-start gap-3 px-4 py-3">
                  <span aria-hidden className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-md bg-accent-soft text-accent">
                    <FileText className="size-4" />
                  </span>
                  <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <p className="text-sm font-medium text-fg">{item.name}</p>
                    <p className="line-clamp-2 text-sm whitespace-pre-line text-muted">{item.body}</p>
                  </div>
                  {isAdmin ? (
                    <div className="flex shrink-0 gap-0.5">
                      <Button variant="ghost" size="sm" iconOnly aria-label={fill(m.edit, { name: item.name })} onClick={() => setEditing(item)}>
                        <Pencil aria-hidden />
                      </Button>
                      <Button variant="ghost" size="sm" iconOnly aria-label={fill(m.remove, { name: item.name })} onClick={() => setDeleting(item)}>
                        <Trash2 aria-hidden />
                      </Button>
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </SettingsSection>
      </div>

      <TemplateDialog
        ws={ws}
        template={editing === "new" ? null : editing}
        open={editing !== null}
        onOpenChange={(open) => {
          if (!open) setEditing(null);
        }}
        workspaceName={session.data?.workspace.name ?? ""}
        agentName={session.data?.user.name ?? ""}
      />

      <Dialog
        title={m.removeTitle}
        description={m.removeBody}
        closeLabel={t.common.close}
        open={deleting !== null}
        onOpenChange={(open) => {
          if (!open) setDeleting(null);
        }}
        returnFocusTo={addRef}
        footer={
          <>
            <DialogClose asChild>
              <Button variant="ghost">{t.common.cancel}</Button>
            </DialogClose>
            <Button
              variant="danger"
              loading={remove.isPending}
              onClick={() => {
                if (!deleting) return;
                remove.mutate(deleting.id, {
                  onSuccess: () => {
                    setProblem(null);
                    setDeleting(null);
                  },
                  onError: (error) => {
                    setProblem(errorText(error, t));
                    setDeleting(null);
                  },
                });
              }}
            >
              {m.removeConfirm}
            </Button>
          </>
        }
      >
        <p className="text-sm font-medium text-fg">{deleting?.name}</p>
      </Dialog>
    </>
  );
}

function TemplateDialog({
  ws,
  template,
  open,
  onOpenChange,
  workspaceName,
  agentName,
}: {
  ws: string;
  template: ChatTemplate | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  workspaceName: string;
  agentName: string;
}) {
  const { t } = useI18n();
  const m = t.templates;
  return (
    <Dialog title={template ? m.editTitle : m.newTitle} closeLabel={t.common.close} open={open} onOpenChange={onOpenChange}>
      {open ? <TemplateForm key={template?.id ?? "new"} ws={ws} template={template} onDone={() => onOpenChange(false)} workspaceName={workspaceName} agentName={agentName} /> : null}
    </Dialog>
  );
}

function TemplateForm({ ws, template, onDone, workspaceName, agentName }: { ws: string; template: ChatTemplate | null; onDone: () => void; workspaceName: string; agentName: string }) {
  const { t } = useI18n();
  const m = t.templates;
  const create = useCreateTemplate(ws);
  const update = useUpdateTemplate(ws);
  const [name, setName] = useState(template?.name ?? "");
  const [body, setBody] = useState(template?.body ?? "");
  const [errors, setErrors] = useState<{ name?: string; body?: string; form?: string }>({});
  const preview = fillTemplate(body, { contact: m.previewContact, agent: agentName, workspace: workspaceName });

  function submit(event: FormEvent) {
    event.preventDefault();
    const next = { name: name.trim() === "" ? m.nameRequired : undefined, body: body.trim() === "" ? m.textRequired : undefined };
    if (next.name || next.body) {
      setErrors(next);
      return;
    }
    const fail = (error: unknown) => setErrors({ form: errorText(error, t) });
    if (template) update.mutate({ id: template.id, name, body }, { onSuccess: onDone, onError: fail });
    else create.mutate({ name, body }, { onSuccess: onDone, onError: fail });
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      {errors.form ? (
        <Notice tone="danger" icon={<TriangleAlert aria-hidden />}>
          {errors.form}
        </Notice>
      ) : null}
      <Field id="template-name" label={m.name} hint={m.nameHint} error={errors.name} required>
        <Input
          id="template-name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          maxLength={120}
          autoComplete="off"
          aria-invalid={errors.name ? true : undefined}
          aria-describedby="template-name-note"
          required
          autoFocus
        />
      </Field>
      <Field id="template-body" label={m.text} hint={m.textHint} error={errors.body} required>
        <Textarea
          id="template-body"
          value={body}
          onChange={(event) => setBody(event.target.value)}
          maxLength={4000}
          rows={5}
          aria-invalid={errors.body ? true : undefined}
          aria-describedby="template-body-note"
          required
        />
      </Field>
      {preview ? (
        <div className="flex flex-col gap-1.5">
          <p className="text-xs font-medium text-muted">{m.preview}</p>
          <p className="rounded-xl rounded-br-sm bg-bubble-out px-3.5 py-2 text-sm leading-relaxed whitespace-pre-wrap text-fg">{preview}</p>
        </div>
      ) : null}
      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={onDone}>
          {t.common.cancel}
        </Button>
        <Button type="submit" variant="primary" loading={create.isPending || update.isPending}>
          {template ? m.save : m.create}
        </Button>
      </div>
    </form>
  );
}
