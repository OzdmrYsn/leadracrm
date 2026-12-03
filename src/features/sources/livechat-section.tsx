"use client";

import { useId, useState, type FormEvent, type RefObject } from "react";
import { ArrowUpRight, Check, TriangleAlert } from "lucide-react";
import { Button, buttonClass } from "@/components/ui/button";
import { Notice } from "@/components/ui/feedback";
import { Field, Input, Textarea } from "@/components/ui/field";
import { Dialog, DialogClose } from "@/components/ui/overlay";
import { Select } from "@/components/ui/select";
import { useI18n } from "@/i18n";
import { errorText } from "@/lib/errors";
import { useConnectChannel, useUpdateChannel } from "@/lib/hooks";
import type { Channel, Pipeline } from "@/lib/types";
import { CopyBox, FormFooter, Steps } from "./connect-dialog";

const TITLE_MAX = 60;
const GREETING_MAX = 300;

/** Siteye yapıştırılan tek satır. Kimlik gizli değildir: sitenin kaynak kodunda herkes görür. */
export const embedCode = (origin: string, widgetId: string) => `<script async src="${origin}/widget.js" data-chat-widget="${widgetId}"></script>`;

/** Yerleştirme kodu, paylaşılabilir sohbet bağlantısı ve önizleme. */
function LiveChatCode({ widgetId }: { widgetId: string }) {
  const { t } = useI18n();
  const c = t.channels.livechat;
  const origin = typeof window === "undefined" ? "" : window.location.origin;
  const local = /\/\/(localhost|127\.0\.0\.1|\[::1\])(:|\/|$)/.test(origin);
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3">
        <Steps title={c.codeTitle} steps={c.steps} />
      </div>
      {local ? <Notice tone="info">{c.localWarning}</Notice> : null}
      <CopyBox label={c.code} value={embedCode(origin, widgetId)} multiline rows={3} />
      <div className="flex flex-col gap-1.5">
        <CopyBox label={c.link} value={`${origin}/widget/${widgetId}`} />
        <p className="text-xs text-muted">{c.linkHint}</p>
      </div>
      <div>
        <a href={`/widget/${widgetId}/preview`} target="_blank" rel="noreferrer" className={buttonClass({ size: "sm" })}>
          {c.preview}
          <ArrowUpRight aria-hidden />
        </a>
      </div>
    </div>
  );
}

/** Başlık ve karşılama metni alanları: yeni pencerede ve ayarlarda aynıdır. */
function TextFields({
  id,
  title,
  greeting,
  titleError,
  onTitle,
  onGreeting,
}: {
  id: string;
  title: string;
  greeting: string;
  titleError?: string;
  onTitle: (value: string) => void;
  onGreeting: (value: string) => void;
}) {
  const { t } = useI18n();
  const c = t.channels.livechat;
  return (
    <>
      <Field id={`${id}-title`} label={c.title} hint={c.titleHint} error={titleError} required>
        <Input
          id={`${id}-title`}
          value={title}
          onChange={(event) => onTitle(event.target.value)}
          maxLength={TITLE_MAX}
          autoComplete="off"
          aria-invalid={titleError ? true : undefined}
          aria-describedby={`${id}-title-note`}
          required
        />
      </Field>
      <Field id={`${id}-greeting`} label={c.greeting} hint={c.greetingHint}>
        <Textarea id={`${id}-greeting`} value={greeting} onChange={(event) => onGreeting(event.target.value)} maxLength={GREETING_MAX} rows={3} aria-describedby={`${id}-greeting-note`} />
      </Field>
    </>
  );
}

/** Yeni sohbet penceresi: başlık ve karşılama metni girilir; oluşunca yerleştirme kodu gösterilir. */
export function LiveChatForm({ ws, workspaceName, pipelines, onDone }: { ws: string; workspaceName: string; pipelines: Pipeline[]; onDone: () => void }) {
  const { t } = useI18n();
  const c = t.channels.livechat;
  const id = useId();
  const connect = useConnectChannel(ws);
  const main = pipelines.find((item) => item.isMain) ?? pipelines[0];
  const [title, setTitle] = useState(workspaceName.slice(0, TITLE_MAX));
  const [greeting, setGreeting] = useState<string>(c.greetingDefault);
  const [pipelineId, setPipelineId] = useState(main?.id ?? "");
  const [submitted, setSubmitted] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [done, setDone] = useState<Channel | null>(null);

  const titleError = submitted && title.trim() === "" ? c.titleRequired : undefined;

  function submit(event: FormEvent) {
    event.preventDefault();
    setSubmitted(true);
    setProblem(null);
    if (title.trim() === "") return;
    connect.mutate(
      { kind: "livechat", title: title.trim(), greeting: greeting.trim(), pipelineId: pipelines.length > 1 ? pipelineId : undefined },
      { onSuccess: setDone, onError: (error) => setProblem(errorText(error, t)) },
    );
  }

  if (done?.widget) {
    return (
      <div className="flex flex-col gap-4">
        <Notice tone="success" icon={<Check aria-hidden />}>
          {c.created}
        </Notice>
        <LiveChatCode widgetId={done.widget.id} />
        <FormFooter>
          <Button variant="primary" onClick={onDone}>
            {t.intakes.done}
          </Button>
        </FormFooter>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      {problem ? (
        <Notice tone="danger" icon={<TriangleAlert aria-hidden />}>
          {problem}
        </Notice>
      ) : null}
      <TextFields id={id} title={title} greeting={greeting} titleError={titleError} onTitle={setTitle} onGreeting={setGreeting} />
      {pipelines.length > 1 ? (
        <Field id={`${id}-pipeline`} label={t.channels.pipeline}>
          <Select id={`${id}-pipeline`} value={pipelineId} onValueChange={setPipelineId} options={pipelines.map((item) => ({ value: item.id, label: item.name }))} />
        </Field>
      ) : null}
      <FormFooter>
        <DialogClose asChild>
          <Button variant="ghost">{t.common.cancel}</Button>
        </DialogClose>
        <Button type="submit" variant="primary" loading={connect.isPending}>
          {c.submit}
        </Button>
      </FormFooter>
    </form>
  );
}

function SettingsForm({ ws, channel, widgetId, initialGreeting, onSaved }: { ws: string; channel: Channel; widgetId: string; initialGreeting: string; onSaved: () => void }) {
  const { t } = useI18n();
  const c = t.channels.livechat;
  const id = useId();
  const update = useUpdateChannel(ws);
  const [title, setTitle] = useState(channel.name);
  const [greeting, setGreeting] = useState(initialGreeting);
  const [submitted, setSubmitted] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const titleError = submitted && title.trim() === "" ? c.titleRequired : undefined;

  function submit(event: FormEvent) {
    event.preventDefault();
    setSubmitted(true);
    setProblem(null);
    if (title.trim() === "") return;
    update.mutate({ id: channel.id, title: title.trim(), greeting: greeting.trim() }, { onSuccess: onSaved, onError: (error) => setProblem(errorText(error, t)) });
  }

  return (
    <div className="flex flex-col gap-6">
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        {problem ? (
          <Notice tone="danger" icon={<TriangleAlert aria-hidden />}>
            {problem}
          </Notice>
        ) : null}
        <TextFields id={id} title={title} greeting={greeting} titleError={titleError} onTitle={setTitle} onGreeting={setGreeting} />
        <div className="flex justify-end gap-2">
          <DialogClose asChild>
            <Button variant="ghost">{t.common.cancel}</Button>
          </DialogClose>
          <Button type="submit" variant="primary" loading={update.isPending}>
            {t.common.save}
          </Button>
        </div>
      </form>
      <div className="border-t pt-5">
        <LiveChatCode widgetId={widgetId} />
      </div>
    </div>
  );
}

/** Var olan pencerenin ayarları ve yerleştirme kodu. Kod her zaman buradan yeniden kopyalanabilir. */
export function LiveChatSettingsDialog({
  ws,
  target,
  onClose,
  onDone,
  returnFocusTo,
}: {
  ws: string;
  /** null: pencere kapalı. */
  target: Channel | null;
  onClose: () => void;
  onDone: (text: string) => void;
  returnFocusTo: RefObject<HTMLElement | null>;
}) {
  const { t } = useI18n();
  const c = t.channels.livechat;
  return (
    <Dialog title={c.settingsTitle} description={target?.name ?? ""} closeLabel={t.common.close} open={target !== null} onOpenChange={(next) => (next ? undefined : onClose())} returnFocusTo={returnFocusTo}>
      {target?.widget ? (
        <SettingsForm
          key={target.id}
          ws={ws}
          channel={target}
          widgetId={target.widget.id}
          initialGreeting={target.widget.greeting}
          onSaved={() => {
            onDone(c.saved);
            onClose();
          }}
        />
      ) : null}
    </Dialog>
  );
}
