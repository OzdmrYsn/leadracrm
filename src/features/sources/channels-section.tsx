"use client";

import { useId, useState, type FormEvent, type RefObject } from "react";
import { Check, Clock3, Code, FlaskConical, Trash2, TriangleAlert, Unplug } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/feedback";
import { Field, Input } from "@/components/ui/field";
import { Dialog, DialogClose } from "@/components/ui/overlay";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/tag";
import { Switch } from "@/components/ui/toggle";
import { fill, useI18n } from "@/i18n";
import { api } from "@/lib/api";
import { errorText } from "@/lib/errors";
import { formatAgo } from "@/lib/format";
import { useConnectChannel, useDisconnectChannel, useUpdateChannel } from "@/lib/hooks";
import type { Channel, ChannelKind, ChannelSetup, Pipeline } from "@/lib/types";
import { CHANNEL_SOURCES } from "./catalog";
import { CopyBox, FormFooter, stepList } from "./connect-dialog";
import { LiveChatForm } from "./livechat-section";
import { SourceMark } from "./source-glyph";

/** Yerel taklitle çalışırken doldurulan deneme belirteci: biçimi gerçek belirteçle aynıdır, gerçek bir bota ait değildir. */
const DEV_TELEGRAM_TOKEN = "100200300:DENEME-yerel-taklit-belirteci-0001";
const DEV_VIBER_TOKEN = "4453b6ac121a5b2b-deneme-viber-anahtari-01";
/** Yerel Messenger Platform taklidinin deneme bilgileri (Messenger ve Instagram). */
const DEV_META = { pageAccessToken: "EAAB-deneme-yerel-sayfa-anahtari-0001", appSecret: "0123456789abcdef0123456789abcdef" };
/** Yerel WhatsApp taklidinin deneme bilgileri: biçimleri gerçeğiyle aynıdır, gerçek bir Meta hesabına ait değildir. */
const DEV_WHATSAPP = { phoneNumberId: "105550001234", accessToken: "EAAG-deneme-yerel-taklit-anahtari-0001", appSecret: "0123456789abcdef0123456789abcdef" };

/**
 * Bağlı kaynak satırı (kanal ve lead kapısı aynı düzeni paylaşır): solda işaret, ortada ad ve durum, sağda eylemler.
 * Dar ekranda eylemler alt satıra, metnin hizasına iner.
 */
export const connectedRow = "grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-2 px-4 py-3 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:gap-x-4";
export const connectedMark = "self-start pt-0.5";
export const connectedActions = "col-start-2 flex flex-wrap items-center gap-1 sm:col-start-3 sm:justify-end";
/** Ad ve rozetler satırı; altında soluk bilgi satırı. */
export const connectedTitle = "flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-medium text-fg";
export const connectedMeta = "flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted [&_svg]:size-3 [&_svg]:shrink-0";

/**
 * Bağlı kanalların satırları: ad, tür, sağlık durumu ve bağlantıyı kesme düğmesi. Üst bileşenin listesinin içine konur.
 * Site sohbetinde ayrıca pencereyi sitede gizleyen anahtar ve kodu yeniden gösteren düğme vardır.
 */
export function ChannelRows({
  ws,
  channels,
  canEdit,
  now,
  onDisconnect,
  onConfigure,
  onError,
}: {
  ws: string;
  channels: Channel[];
  canEdit: boolean;
  now: number;
  onDisconnect: (channel: Channel, trigger: HTMLElement) => void;
  onConfigure: (channel: Channel, trigger: HTMLElement) => void;
  onError: (error: unknown) => void;
}) {
  const { t } = useI18n();
  const c = t.channels;
  const update = useUpdateChannel(ws);
  return (
    <>
      {channels.map((channel) => {
        const source = CHANNEL_SOURCES[channel.kind];
        const broken = channel.status === "error";
        const widget = channel.widget;
        const off = widget ? !widget.enabled : false;
        return (
          <li key={channel.id} className={connectedRow}>
            <span className={connectedMark}>{source ? <SourceMark source={source} /> : <span aria-hidden className="block size-9" />}</span>
            <div className="flex min-w-0 flex-col gap-1">
              <p className={connectedTitle}>
                <span className="break-words">{channel.name}</span>
                <Badge>{t.chat.channel[channel.kind]}</Badge>
                <Badge tone={broken ? "danger" : off ? "neutral" : "success"}>{broken ? c.statusError : off ? c.livechat.off : c.statusConnected}</Badge>
              </p>
              <p className={connectedMeta}>
                <span className="inline-flex items-center gap-1">
                  <Clock3 aria-hidden />
                  {channel.lastEventAt ? fill(c.lastEvent, { time: formatAgo(channel.lastEventAt, now, t.time) }) : c.never}
                </span>
              </p>
              {broken ? <p className="text-xs break-words text-danger">{(c.errorReasons as Record<string, string>)[channel.lastError ?? ""] ?? c.errorUnknown}</p> : null}
            </div>
            {canEdit && widget ? (
              <div className={connectedActions}>
                <Switch
                  checked={widget.enabled}
                  disabled={update.isPending}
                  aria-label={fill(c.livechat.enabledLabel, { name: channel.name })}
                  onCheckedChange={(checked) => update.mutate({ id: channel.id, enabled: checked }, { onError })}
                  className="mr-2"
                />
                <Button variant="ghost" size="sm" icon={<Code aria-hidden />} aria-label={fill(c.livechat.settingsLabel, { name: channel.name })} onClick={(event) => onConfigure(channel, event.currentTarget)}>
                  <span className="sr-only sm:not-sr-only">{c.livechat.settings}</span>
                </Button>
                <Button variant="ghost" size="sm" iconOnly aria-label={fill(c.livechat.removeLabel, { name: channel.name })} onClick={(event) => onDisconnect(channel, event.currentTarget)}>
                  <Trash2 aria-hidden />
                </Button>
              </div>
            ) : canEdit ? (
              <div className={connectedActions}>
                <Button variant="ghost" size="sm" icon={<Unplug aria-hidden />} aria-label={fill(c.disconnectLabel, { name: channel.name })} onClick={(event) => onDisconnect(channel, event.currentTarget)}>
                  {c.disconnect}
                </Button>
              </div>
            ) : null}
          </li>
        );
      })}
    </>
  );
}

/**
 * Bağlantıyı kesme onayı. Liste boşalınca satırlar ekrandan kalkar; bu pencere listenin dışında durur ki
 * işlem bitince sonucu söyleyebilsin.
 */
export function ChannelDisconnectDialog({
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
  const c = t.channels;
  const disconnect = useDisconnectChannel(ws);
  const [problem, setProblem] = useState<string | null>(null);
  // Site sohbetinde kesilen bir bağlantı değil kaldırılan bir penceredir: kod bir daha çalışmaz.
  const live = target?.kind === "livechat";
  return (
    <Dialog
      title={live ? c.livechat.removeTitle : c.disconnectTitle}
      description={target ? fill(live ? c.livechat.removeBody : c.disconnectBody, { name: target.name }) : ""}
      closeLabel={t.common.close}
      open={target !== null}
      onOpenChange={(next) => {
        if (next) return;
        setProblem(null);
        onClose();
      }}
      returnFocusTo={returnFocusTo}
      footer={
        <>
          <DialogClose asChild>
            <Button variant="ghost">{t.common.cancel}</Button>
          </DialogClose>
          <Button
            variant="danger"
            loading={disconnect.isPending}
            onClick={() => {
              if (!target) return;
              setProblem(null);
              disconnect.mutate(target.id, {
                onSuccess: () => {
                  onDone(fill(live ? c.livechat.removed : c.disconnected, { name: target.name }));
                  onClose();
                },
                onError: (error) => setProblem(errorText(error, t)),
              });
            }}
          >
            {live ? c.livechat.remove : c.disconnectConfirm}
          </Button>
        </>
      }
    >
      {problem ? (
        <p role="alert" className="text-xs text-danger">
          {problem}
        </p>
      ) : null}
    </Dialog>
  );
}

/** Tek anahtarla bağlanan kanallar (Telegram, Viber): adımlar, anahtar kutusu ve geliştirmede deneme anahtarı. */
function TokenForm({ ws, kind, sandbox, pipelines, onDone }: { ws: string; kind: "telegram" | "viber"; sandbox: boolean; pipelines: Pipeline[]; onDone: () => void }) {
  const { t } = useI18n();
  const c = t.channels;
  const k = c[kind];
  const id = useId();
  const connect = useConnectChannel(ws);
  const main = pipelines.find((item) => item.isMain) ?? pipelines[0];
  const [token, setToken] = useState("");
  const [pipelineId, setPipelineId] = useState(main?.id ?? "");
  const [submitted, setSubmitted] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [done, setDone] = useState<Channel | null>(null);

  const tokenError = submitted && token.trim() === "" ? k.tokenRequired : undefined;

  function submit(event: FormEvent) {
    event.preventDefault();
    setSubmitted(true);
    setProblem(null);
    if (token.trim() === "") return;
    connect.mutate(
      { kind, token: token.trim(), pipelineId: pipelines.length > 1 ? pipelineId : undefined },
      { onSuccess: setDone, onError: (error) => setProblem(errorText(error, t)) },
    );
  }

  if (done) {
    return (
      <div className="flex flex-col gap-4">
        <Notice tone="success" icon={<Check aria-hidden />}>
          {fill(c.done, { name: done.name })}
        </Notice>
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
      {sandbox ? (
        <Notice tone="warning" icon={<FlaskConical aria-hidden />}>
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            {k.devNotice}
            <button
              type="button"
              onClick={() => setToken(kind === "telegram" ? DEV_TELEGRAM_TOKEN : DEV_VIBER_TOKEN)}
              className="rounded-sm font-semibold text-fg underline decoration-border-strong underline-offset-4 transition-colors hover:decoration-fg"
            >
              {k.devFill}
            </button>
          </span>
        </Notice>
      ) : null}
      {problem ? (
        <Notice tone="danger" icon={<TriangleAlert aria-hidden />}>
          {problem}
        </Notice>
      ) : null}
      <ol className={stepList}>
        {k.steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
      <Field id={`${id}-token`} label={k.token} hint={k.tokenHint} error={tokenError} required>
        <Input
          id={`${id}-token`}
          type="password"
          value={token}
          onChange={(event) => setToken(event.target.value)}
          maxLength={200}
          autoComplete="off"
          spellCheck={false}
          aria-invalid={tokenError ? true : undefined}
          aria-describedby={`${id}-token-note`}
        />
      </Field>
      {pipelines.length > 1 ? (
        <Field id={`${id}-pipeline`} label={c.pipeline}>
          <Select id={`${id}-pipeline`} value={pipelineId} onValueChange={setPipelineId} options={pipelines.map((item) => ({ value: item.id, label: item.name }))} />
        </Field>
      ) : null}
      <FormFooter>
        <DialogClose asChild>
          <Button variant="ghost">{t.common.cancel}</Button>
        </DialogClose>
        <Button type="submit" variant="primary" loading={connect.isPending}>
          {k.submit}
        </Button>
      </FormFooter>
    </form>
  );
}

/**
 * Messenger ve Instagram bağlantısı: Facebook sayfasının erişim anahtarı ve uygulamanın gizli anahtarı. Bağlanınca
 * bildirim adresi ve doğrulama belirteci bir kez gösterilir; yönetici bunları Meta panelinde girer.
 */
function MetaPageForm({ ws, kind, sandbox, pipelines, onDone }: { ws: string; kind: "facebook" | "instagram"; sandbox: boolean; pipelines: Pipeline[]; onDone: () => void }) {
  const { t } = useI18n();
  const c = t.channels;
  const m = kind === "facebook" ? c.messenger : c.instagram;
  const id = useId();
  const connect = useConnectChannel(ws);
  const main = pipelines.find((item) => item.isMain) ?? pipelines[0];
  const [values, setValues] = useState({ pageAccessToken: "", appSecret: "" });
  const [pipelineId, setPipelineId] = useState(main?.id ?? "");
  const [submitted, setSubmitted] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [done, setDone] = useState<(Channel & { setup?: ChannelSetup }) | null>(null);
  const [devState, setDevState] = useState<"idle" | "busy" | "verified" | "failed">("idle");

  const fields = [
    { key: "pageAccessToken", label: c.meta.pageAccessToken, hint: c.meta.pageAccessTokenHint },
    { key: "appSecret", label: c.whatsapp.appSecret, hint: c.whatsapp.appSecretHint },
  ] as const;
  const missing = (key: keyof typeof values) => submitted && values[key].trim() === "";

  function submit(event: FormEvent) {
    event.preventDefault();
    setSubmitted(true);
    setProblem(null);
    if (fields.some((field) => values[field.key].trim() === "")) return;
    connect.mutate(
      { kind, pageAccessToken: values.pageAccessToken.trim(), appSecret: values.appSecret.trim(), pipelineId: pipelines.length > 1 ? pipelineId : undefined },
      { onSuccess: setDone, onError: (error) => setProblem(errorText(error, t)) },
    );
  }

  // Yalnız geliştirme: yöneticinin Meta panelinde yapacağı doğrulamayı taklit yapar.
  async function devVerify(setup: ChannelSetup) {
    setDevState("busy");
    try {
      const result = await api.post<{ verified: boolean }>("/api/dev/meta/control", {
        action: "configure",
        object: kind === "facebook" ? "page" : "instagram",
        pageAccessToken: values.pageAccessToken.trim(),
        url: setup.webhookUrl,
        verifyToken: setup.verifyToken,
        appSecret: values.appSecret.trim(),
      });
      setDevState(result.verified ? "verified" : "failed");
    } catch {
      setDevState("failed");
    }
  }

  if (done) {
    return (
      <div className="flex flex-col gap-4">
        <Notice tone="success" icon={<Check aria-hidden />}>
          {fill(c.done, { name: done.name })}
        </Notice>
        {done.setup ? (
          <section aria-labelledby={`${id}-last`} className="flex flex-col gap-3">
            <h3 id={`${id}-last`} className="text-sm font-semibold text-fg">
              {c.whatsapp.lastStepTitle}
            </h3>
            <ol className={stepList}>
              {m.lastStep.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
            <CopyBox label={c.whatsapp.webhookUrl} value={done.setup.webhookUrl} />
            <CopyBox label={c.whatsapp.verifyToken} value={done.setup.verifyToken} />
            <p className="text-xs text-muted">{c.whatsapp.verifyOnce}</p>
            {sandbox ? (
              <div className="flex flex-wrap items-center gap-3">
                <Button size="sm" icon={<FlaskConical aria-hidden />} loading={devState === "busy"} onClick={() => void devVerify(done.setup!)}>
                  {c.whatsapp.devVerify}
                </Button>
                <span role="status" className="text-sm text-muted">
                  {devState === "verified" ? c.whatsapp.devVerified : devState === "failed" ? c.whatsapp.devVerifyFailed : ""}
                </span>
              </div>
            ) : null}
          </section>
        ) : null}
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
      {sandbox ? (
        <Notice tone="warning" icon={<FlaskConical aria-hidden />}>
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            {c.meta.devNotice}
            <button
              type="button"
              onClick={() => setValues(DEV_META)}
              className="rounded-sm font-semibold text-fg underline decoration-border-strong underline-offset-4 transition-colors hover:decoration-fg"
            >
              {c.whatsapp.devFill}
            </button>
          </span>
        </Notice>
      ) : null}
      {problem ? (
        <Notice tone="danger" icon={<TriangleAlert aria-hidden />}>
          {problem}
        </Notice>
      ) : null}
      <ol className={stepList}>
        {m.steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
      {fields.map((field) => (
        <Field key={field.key} id={`${id}-${field.key}`} label={field.label} hint={field.hint} error={missing(field.key) ? c.whatsapp.required : undefined} required>
          <Input
            id={`${id}-${field.key}`}
            type="password"
            value={values[field.key]}
            onChange={(event) => setValues({ ...values, [field.key]: event.target.value })}
            maxLength={field.key === "pageAccessToken" ? 1024 : 64}
            autoComplete="off"
            spellCheck={false}
            aria-invalid={missing(field.key) ? true : undefined}
            aria-describedby={`${id}-${field.key}-note`}
          />
        </Field>
      ))}
      {pipelines.length > 1 ? (
        <Field id={`${id}-pipeline`} label={c.pipeline}>
          <Select id={`${id}-pipeline`} value={pipelineId} onValueChange={setPipelineId} options={pipelines.map((item) => ({ value: item.id, label: item.name }))} />
        </Field>
      ) : null}
      <FormFooter>
        <DialogClose asChild>
          <Button variant="ghost">{t.common.cancel}</Button>
        </DialogClose>
        <Button type="submit" variant="primary" loading={connect.isPending}>
          {m.submit}
        </Button>
      </FormFooter>
    </form>
  );
}

/**
 * WhatsApp Business bağlantısı: yöneticinin kendi Meta uygulamasının üç bilgisi. Bağlanınca bildirim adresi ve doğrulama
 * belirteci bir kez gösterilir; yönetici bunları Meta panelinde girer. Geliştirmede taklit adresi doğrulayabilir.
 */
function WhatsAppForm({ ws, sandbox, pipelines, onDone }: { ws: string; sandbox: boolean; pipelines: Pipeline[]; onDone: () => void }) {
  const { t } = useI18n();
  const c = t.channels;
  const w = c.whatsapp;
  const id = useId();
  const connect = useConnectChannel(ws);
  const main = pipelines.find((item) => item.isMain) ?? pipelines[0];
  const [values, setValues] = useState({ phoneNumberId: "", accessToken: "", appSecret: "" });
  const [pipelineId, setPipelineId] = useState(main?.id ?? "");
  const [submitted, setSubmitted] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [done, setDone] = useState<(Channel & { setup?: ChannelSetup }) | null>(null);
  const [devState, setDevState] = useState<"idle" | "busy" | "verified" | "failed">("idle");

  const fields = [
    { key: "phoneNumberId", label: w.phoneNumberId, hint: w.phoneNumberIdHint, secret: false },
    { key: "accessToken", label: w.accessToken, hint: w.accessTokenHint, secret: true },
    { key: "appSecret", label: w.appSecret, hint: w.appSecretHint, secret: true },
  ] as const;
  const missing = (key: keyof typeof values) => submitted && values[key].trim() === "";

  function submit(event: FormEvent) {
    event.preventDefault();
    setSubmitted(true);
    setProblem(null);
    if (fields.some((field) => values[field.key].trim() === "")) return;
    connect.mutate(
      {
        kind: "whatsapp",
        phoneNumberId: values.phoneNumberId.trim(),
        accessToken: values.accessToken.trim(),
        appSecret: values.appSecret.trim(),
        pipelineId: pipelines.length > 1 ? pipelineId : undefined,
      },
      { onSuccess: setDone, onError: (error) => setProblem(errorText(error, t)) },
    );
  }

  // Yalnız geliştirme: yöneticinin Meta panelinde yapacağı doğrulamayı taklit yapar.
  async function devVerify(setup: ChannelSetup) {
    setDevState("busy");
    try {
      const result = await api.post<{ verified: boolean }>("/api/dev/whatsapp/control", {
        action: "configure",
        phoneNumberId: values.phoneNumberId.trim(),
        url: setup.webhookUrl,
        verifyToken: setup.verifyToken,
        appSecret: values.appSecret.trim(),
      });
      setDevState(result.verified ? "verified" : "failed");
    } catch {
      setDevState("failed");
    }
  }

  if (done) {
    return (
      <div className="flex flex-col gap-4">
        <Notice tone="success" icon={<Check aria-hidden />}>
          {fill(c.done, { name: done.name })}
        </Notice>
        {done.setup ? (
          <section aria-labelledby={`${id}-last`} className="flex flex-col gap-3">
            <h3 id={`${id}-last`} className="text-sm font-semibold text-fg">
              {w.lastStepTitle}
            </h3>
            <ol className={stepList}>
              {w.lastStep.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
            <CopyBox label={w.webhookUrl} value={done.setup.webhookUrl} />
            <CopyBox label={w.verifyToken} value={done.setup.verifyToken} />
            <p className="text-xs text-muted">{w.verifyOnce}</p>
            {sandbox ? (
              <div className="flex flex-wrap items-center gap-3">
                <Button size="sm" icon={<FlaskConical aria-hidden />} loading={devState === "busy"} onClick={() => void devVerify(done.setup!)}>
                  {w.devVerify}
                </Button>
                <span role="status" className="text-sm text-muted">
                  {devState === "verified" ? w.devVerified : devState === "failed" ? w.devVerifyFailed : ""}
                </span>
              </div>
            ) : null}
          </section>
        ) : null}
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
      {sandbox ? (
        <Notice tone="warning" icon={<FlaskConical aria-hidden />}>
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            {w.devNotice}
            <button
              type="button"
              onClick={() => setValues(DEV_WHATSAPP)}
              className="rounded-sm font-semibold text-fg underline decoration-border-strong underline-offset-4 transition-colors hover:decoration-fg"
            >
              {w.devFill}
            </button>
          </span>
        </Notice>
      ) : null}
      {problem ? (
        <Notice tone="danger" icon={<TriangleAlert aria-hidden />}>
          {problem}
        </Notice>
      ) : null}
      <ol className={stepList}>
        {w.steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
      {fields.map((field) => (
        <Field key={field.key} id={`${id}-${field.key}`} label={field.label} hint={field.hint} error={missing(field.key) ? w.required : undefined} required>
          <Input
            id={`${id}-${field.key}`}
            type={field.secret ? "password" : "text"}
            inputMode={field.key === "phoneNumberId" ? "numeric" : undefined}
            value={values[field.key]}
            onChange={(event) => setValues({ ...values, [field.key]: event.target.value })}
            maxLength={field.key === "accessToken" ? 1024 : 64}
            autoComplete="off"
            spellCheck={false}
            aria-invalid={missing(field.key) ? true : undefined}
            aria-describedby={`${id}-${field.key}-note`}
          />
        </Field>
      ))}
      {pipelines.length > 1 ? (
        <Field id={`${id}-pipeline`} label={c.pipeline}>
          <Select id={`${id}-pipeline`} value={pipelineId} onValueChange={setPipelineId} options={pipelines.map((item) => ({ value: item.id, label: item.name }))} />
        </Field>
      ) : null}
      <FormFooter>
        <DialogClose asChild>
          <Button variant="ghost">{t.common.cancel}</Button>
        </DialogClose>
        <Button type="submit" variant="primary" loading={connect.isPending}>
          {w.submit}
        </Button>
      </FormFooter>
    </form>
  );
}

/** Kanal bağlama penceresi. Her kanal türünün kendi formu vardır; anahtar yalnız bu istekte gider. */
export function ChannelConnectDialog({
  ws,
  kind,
  sandbox,
  workspaceName,
  pipelines,
  onClose,
  returnFocusTo,
}: {
  ws: string;
  /** null: pencere kapalı. */
  kind: ChannelKind | null;
  sandbox: boolean;
  /** Site sohbetinde pencere başlığının varsayılanı. */
  workspaceName: string;
  pipelines: Pipeline[];
  onClose: () => void;
  returnFocusTo: RefObject<HTMLElement | null>;
}) {
  const { t } = useI18n();
  const name = kind ? t.chat.channel[kind] : "";
  return (
    <Dialog
      title={fill(t.channels.dialogTitle, { name })}
      description={
        kind === "telegram" || kind === "whatsapp" || kind === "viber" || kind === "instagram" || kind === "livechat"
          ? t.channels[kind].intro
          : kind === "facebook"
            ? t.channels.messenger.intro
            : ""
      }
      closeLabel={t.common.close}
      open={kind !== null}
      onOpenChange={(next) => (next ? undefined : onClose())}
      returnFocusTo={returnFocusTo}
    >
      {kind === "telegram" || kind === "viber" ? <TokenForm ws={ws} kind={kind} sandbox={sandbox} pipelines={pipelines} onDone={onClose} /> : null}
      {kind === "facebook" || kind === "instagram" ? <MetaPageForm ws={ws} kind={kind} sandbox={sandbox} pipelines={pipelines} onDone={onClose} /> : null}
      {kind === "whatsapp" ? <WhatsAppForm ws={ws} sandbox={sandbox} pipelines={pipelines} onDone={onClose} /> : null}
      {kind === "livechat" ? <LiveChatForm ws={ws} workspaceName={workspaceName} pipelines={pipelines} onDone={onClose} /> : null}
    </Dialog>
  );
}
