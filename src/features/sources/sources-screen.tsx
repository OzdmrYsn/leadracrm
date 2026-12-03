"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowUpRight, ChevronRight, Clock3, Code, ExternalLink, Info, Pencil, Plus, RefreshCw, Trash2, TriangleAlert, UserRoundCheck } from "lucide-react";
import { ScreenHeader } from "@/components/app/shell";
import { Button, buttonClass } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import { EmptyState, Notice, Skeleton } from "@/components/ui/feedback";
import { Dialog, DialogClose } from "@/components/ui/overlay";
import { Badge, Tag as TagChip } from "@/components/ui/tag";
import { Switch } from "@/components/ui/toggle";
import { fill, useI18n } from "@/i18n";
import { errorText } from "@/lib/errors";
import { formatAgo } from "@/lib/format";
import { useChannels, useDeleteIntake, useGoogle, useIntakes, useInspectSheet, useNow, useRotateIntake, useSession, useSheetLinks, useSyncSheetLink, useTags, useUpdateIntake } from "@/lib/hooks";
import type { Channel, ChannelKind, Intake } from "@/lib/types";
import { PLANNED_SOURCES, READY_SOURCES, sourceOf, type SourceDef } from "./catalog";
import { ChannelConnectDialog, ChannelDisconnectDialog, ChannelRows, connectedActions, connectedMark, connectedMeta, connectedRow, connectedTitle } from "./channels-section";
import { LiveChatSettingsDialog } from "./livechat-section";
import { ConnectForm, SecretPanel, type Secret } from "./connect-dialog";
import { SourceMark } from "./source-glyph";
import { FormDialog } from "@/features/forms/form-dialog";
import { pickSpreadsheet, SheetConnect, type SheetDraft } from "./sheet-connect";

/** method: Google Sheets için bağlama yolu (Google hesabı ya da yapıştırılan kod); seçilmeden önce null. */
type Open = { type: "connect"; source: SourceDef; method: "google" | "script" | null } | { type: "secret"; secret: Secret } | { type: "rotate"; intake: Intake } | { type: "delete"; intake: Intake } | null;

/**
 * Katalog karosu: işaret, ad, ne işe yaradığı ve eylem (ya da "Sırada" rozeti). Geniş ekranda işaret ve eylem üstte, ad ve
 * açıklama altta; telefonda ad işaretin yanına çıkar, karo kısalır. Okuma sırası her zaman ad, açıklama, eylemdir.
 * Eylemi olan karonun tamamı tıklanır (düğmenin tıklama alanı karoya yayılır) ve üstüne gelince hafifçe kalkar.
 */
function SourceTile({ source, name, body, note, action }: { source: SourceDef; name: string; body: string; note?: string; action: ReactNode }) {
  const interactive = source.action.type !== "planned" && action !== null;
  return (
    <li className={cn("relative flex items-center gap-3 bg-bg px-4 py-3", interactive && "transition-colors hover:bg-surface")}>
      <SourceMark source={source} size="sm" />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5 sm:flex-row sm:items-baseline sm:gap-3">
        <h3 className="shrink-0 text-sm font-semibold text-fg sm:w-44">{name}</h3>
        <div className="flex min-w-0 flex-col gap-0.5">
          <p className="text-sm text-pretty text-muted">{body}</p>
          {note ? <p className="text-xs text-muted">{note}</p> : null}
        </div>
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </li>
  );
}

/** Bölüm başlığı: yarı kalın başlık, altında bir cümle; sağda isteğe bağlı sayı. */
function SectionHead({ id, title, body, count }: { id: string; title: string; body?: string; count?: number }) {
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-2">
        <h2 id={id} className="text-sm font-semibold text-fg">
          {title}
        </h2>
        {count ? (
          <span aria-hidden className="inline-flex h-5 min-w-5 items-center justify-center rounded-pill bg-surface-strong px-1.5 text-xs text-muted tabular-nums">
            {count}
          </span>
        ) : null}
      </div>
      {body ? <p className="max-w-2xl text-sm text-pretty text-muted">{body}</p> : null}
    </div>
  );
}

export function SourcesScreen({ ws }: { ws: string }) {
  const { t } = useI18n();
  const connectedId = useId();
  const readyId = useId();
  const channelsId = useId();
  const session = useSession(ws);
  const tags = useTags(ws);
  const intakes = useIntakes(ws);
  const channels = useChannels(ws);
  // Açık kanal bağlama penceresi (null: kapalı).
  const [channelKind, setChannelKind] = useState<ChannelKind | null>(null);
  // Bağlantısı kesilmek üzere olan kanal (null: onay penceresi kapalı).
  const [leaving, setLeaving] = useState<Channel | null>(null);
  // Ayarları açık olan site sohbeti penceresi (null: kapalı).
  const [configuring, setConfiguring] = useState<Channel | null>(null);
  // Web formu oluşturucusu: null kapalı, "new" yeni form, Intake düzenlenen form.
  const [formEditing, setFormEditing] = useState<Intake | "new" | null>(null);
  const update = useUpdateIntake(ws);
  const rotate = useRotateIntake(ws);
  const remove = useDeleteIntake(ws);
  const now = useNow();
  const google = useGoogle(ws);
  const links = useSheetLinks(ws);
  const syncLink = useSyncSheetLink(ws);
  const inspectPicked = useInspectSheet(ws);
  const router = useRouter();
  const params = useSearchParams();
  // Google izin ekranından dönüş: ?google=<hesap> bağlama penceresini kaldığı yerden açar, ?google_error nedeni söyler.
  const returnedAccount = params.get("google");
  const returnedError = params.get("google_error") as keyof typeof t.sheets.returned | null;
  const [open, setOpen] = useState<Open>(() => (returnedAccount ? { type: "connect", source: sourceOf("google_sheets"), method: "google" } : null));
  const [sheetDraft, setSheetDraft] = useState<SheetDraft>({ accountId: returnedAccount, inspection: null });
  const [picking, setPicking] = useState(false);
  const [problem, setProblem] = useState<string | null>(returnedError ? (t.sheets.returned[returnedError] ?? t.sheets.returned.failed) : null);
  const [flash, setFlash] = useState<string | null>(null);
  const trigger = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (returnedAccount || returnedError) router.replace(`/w/${ws}/sources`);
  }, [returnedAccount, returnedError, router, ws]);

  if (session.isPending) {
    return (
      <>
        <ScreenHeader title={t.sources.title} />
        <div aria-busy className="flex flex-col gap-3 p-4">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-56 w-full" />
        </div>
      </>
    );
  }
  if (!session.data) {
    return (
      <>
        <ScreenHeader title={t.sources.title} />
        <EmptyState
          icon={<TriangleAlert />}
          title={t.common.loadFailed}
          action={
            <Button variant="primary" onClick={() => void session.refetch()}>
              {t.common.retry}
            </Button>
          }
        />
      </>
    );
  }

  const canEdit = session.data.user.isAdmin;
  const pipelines = session.data.pipelines;
  const mainPipeline = pipelines.find((item) => item.isMain) ?? pipelines[0];
  const allStages = pipelines.flatMap((item) => item.stages);
  const leadTags = tags.data ?? [];
  const connected = intakes.data ?? [];
  const channelItems = channels.data?.items ?? [];

  const show = (next: Open, element?: HTMLElement) => {
    if (element) trigger.current = element;
    setProblem(null);
    setFlash(null);
    if (next?.type === "connect") setSheetDraft({ accountId: null, inspection: null });
    setOpen(next);
  };
  const sheetLinks = links.data ?? [];
  const problemText = (code: string) => (t.sheets.problems as Record<string, string>)[code] ?? code;

  // Google'ın dosya seçicisi sayfanın üstünde ayrı bir katmanda açılır; bizim penceremiz o sırada kapanır.
  async function pickWithGoogle(accountId: string) {
    if (!google.data) return;
    setPicking(true);
    try {
      const doc = await pickSpreadsheet(ws, accountId, google.data);
      if (doc) setSheetDraft({ accountId, inspection: await inspectPicked.mutateAsync({ accountId, spreadsheetId: doc.id }) });
    } catch (error) {
      setProblem(error instanceof Error && !("status" in error) ? t.sheets.pickerFailed : errorText(error, t));
    } finally {
      setPicking(false);
    }
  }
  const fail = (error: unknown) => setProblem(errorText(error, t));
  const nameOf = (source: SourceDef) => t.sources.items[source.id].name;

  const title =
    open?.type === "connect"
      ? fill(t.sources.dialogTitle, { name: nameOf(open.source) })
      : open?.type === "secret"
        ? t.intakes.secretTitle
        : open?.type === "rotate"
          ? t.intakes.rotateTitle
          : t.intakes.removeTitle;
  const description =
    open?.type === "secret" ? open.secret.intake.name : open?.type === "rotate" ? t.intakes.rotateBody : open?.type === "delete" ? t.intakes.removeBody : open?.type === "connect" ? t.sources.items[open.source.id].body : undefined;

  return (
    <>
      <ScreenHeader title={t.sources.title} />
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-10 px-4 py-8 md:px-10 md:py-10">
          <div className="flex max-w-2xl flex-col gap-2">
            <h2 className="text-xl text-balance text-fg">{t.sources.lead}</h2>
            <p className="text-base text-pretty text-muted">{t.sources.body}</p>
          </div>

          {canEdit && !problem && !flash ? null : (
            <div className="-mt-4 flex flex-col gap-2">
              {canEdit ? null : (
                <Notice tone="info" icon={<Info aria-hidden />}>
                  {t.sources.adminOnly}
                </Notice>
              )}
              {problem && !open ? (
                <Notice tone="danger" icon={<TriangleAlert aria-hidden />}>
                  {problem}
                </Notice>
              ) : null}
              {flash && !open ? (
                <div role="status">
                  <Notice tone="info" icon={<Info aria-hidden />}>
                    {flash}
                  </Notice>
                </div>
              ) : null}
            </div>
          )}

          <section aria-labelledby={connectedId} className="flex flex-col gap-3">
            <SectionHead id={connectedId} title={t.sources.connectedTitle} count={intakes.isPending ? undefined : connected.length + channelItems.length} />
            {intakes.isPending ? (
              <Skeleton className="h-16 w-full rounded-xl" />
            ) : connected.length === 0 && channelItems.length === 0 ? (
              <p className="rounded-xl border border-dashed border-border-strong px-4 py-6 text-sm text-muted">{t.intakes.none}</p>
            ) : (
              <ul className="flex flex-col divide-y overflow-clip rounded-xl border">
                <ChannelRows
                  ws={ws}
                  channels={channelItems}
                  canEdit={canEdit}
                  now={now}
                  onDisconnect={(channel, element) => {
                    trigger.current = element;
                    setProblem(null);
                    setFlash(null);
                    setLeaving(channel);
                  }}
                  onConfigure={(channel, element) => {
                    trigger.current = element;
                    setProblem(null);
                    setFlash(null);
                    setConfiguring(channel);
                  }}
                  onError={fail}
                />
                {connected.map((intake) => {
                  const stage = allStages.find((item) => item.id === intake.stageId);
                  const tag = leadTags.find((item) => item.id === intake.tagId);
                  const source = sourceOf(intake.provider);
                  const link = sheetLinks.find((item) => item.intakeId === intake.id);
                  return (
                    <li key={intake.id} className={connectedRow}>
                      <span className={connectedMark}>
                        <SourceMark source={source} />
                      </span>
                      <div className="flex min-w-0 flex-col gap-1">
                        <p className={connectedTitle}>
                          <span className="break-words">{intake.name}</span>
                          <Badge>{nameOf(source)}</Badge>
                          {tag ? <TagChip color={tag.color}>{tag.name}</TagChip> : null}
                        </p>
                        <p className={connectedMeta}>
                          {stage ? (
                            <span className="inline-flex items-center gap-1.5">
                              <span aria-hidden className="size-2 shrink-0 rounded-pill" style={{ background: `var(--stage-strong-${stage.color})` }} />
                              {fill(t.intakes.target, { stage: stage.name })}
                            </span>
                          ) : null}
                          <span className="inline-flex items-center gap-1">
                            <Clock3 aria-hidden />
                            {intake.lastReceivedAt ? fill(t.intakes.lastReceived, { time: formatAgo(intake.lastReceivedAt, now, t.time) }) : t.intakes.never}
                          </span>
                        </p>
                        {link ? (
                          <p className="flex flex-wrap items-center gap-2 text-xs text-muted">
                            <span className="break-words">{fill(t.sheets.linkLine, { email: link.email, spreadsheet: link.spreadsheetName, tab: link.sheetTitle })}</span>
                            <span title={link.watching ? t.sheets.liveHint : t.sheets.pollingHint}>
                              <Badge tone={link.watching ? "success" : "neutral"}>{link.watching ? t.sheets.live : t.sheets.polling}</Badge>
                            </span>
                          </p>
                        ) : null}
                        {link?.lastError ? <p className="text-xs break-words text-danger">{problemText(link.lastError)}</p> : null}
                        {intake.lastError ? <p className="text-xs break-words text-danger">{fill(t.intakes.lastError, { error: intake.lastError })}</p> : null}
                      </div>
                      {canEdit ? (
                        <div className={connectedActions}>
                          <Switch
                            checked={intake.isActive}
                            disabled={update.isPending}
                            aria-label={fill(t.intakes.activeLabel, { name: intake.name })}
                            onCheckedChange={(checked) => update.mutate({ id: intake.id, isActive: checked }, { onError: fail })}
                            className="mr-2"
                          />
                          {intake.kind === "form" && intake.publicId ? (
                            // Web formunun gizli adresi yoktur; sayfası açılır ve düzenlenir.
                            <>
                              <a
                                href={`/f/${intake.publicId}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label={fill(t.webForm.openLabel, { name: intake.name })}
                                title={t.webForm.open}
                                className={buttonClass({ variant: "ghost", size: "sm", className: "size-8 px-0" })}
                              >
                                <ExternalLink aria-hidden />
                              </a>
                              <Button
                                variant="ghost"
                                size="sm"
                                icon={<Pencil aria-hidden />}
                                aria-label={fill(t.webForm.editLabel, { name: intake.name })}
                                onClick={(event) => {
                                  trigger.current = event.currentTarget;
                                  setProblem(null);
                                  setFlash(null);
                                  setFormEditing(intake);
                                }}
                              >
                                <span className="sr-only sm:not-sr-only">{t.webForm.edit}</span>
                              </Button>
                            </>
                          ) : link ? (
                            // Google hesabıyla bağlı tabloda gizli adres yoktur; yerine elle eşitleme vardır.
                            <Button
                              variant="ghost"
                              size="sm"
                              icon={<RefreshCw aria-hidden />}
                              loading={syncLink.isPending && syncLink.variables === link.id}
                              aria-label={fill(t.sheets.syncLabel, { name: intake.name })}
                              onClick={() => {
                                setProblem(null);
                                setFlash(null);
                                syncLink.mutate(link.id, {
                                  onSuccess: (result) => (result.error ? setProblem(problemText(result.error)) : setFlash(result.created > 0 ? fill(t.sheets.synced, { count: result.created }) : t.sheets.syncedNone)),
                                  onError: fail,
                                });
                              }}
                            >
                              <span className="sr-only sm:not-sr-only">{t.sheets.syncNow}</span>
                            </Button>
                          ) : (
                            <Button
                              variant="ghost"
                              size="sm"
                              icon={<RefreshCw aria-hidden />}
                              aria-label={fill(t.intakes.rotateLabel, { name: intake.name })}
                              onClick={(event) => show({ type: "rotate", intake }, event.currentTarget)}
                            >
                              <span className="sr-only sm:not-sr-only">{t.intakes.rotate}</span>
                            </Button>
                          )}
                          <Button variant="ghost" size="sm" iconOnly aria-label={fill(t.intakes.remove, { name: intake.name })} onClick={(event) => show({ type: "delete", intake }, event.currentTarget)}>
                            <Trash2 aria-hidden />
                          </Button>
                        </div>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section aria-labelledby={readyId} className="flex flex-col gap-4">
            <SectionHead id={readyId} title={t.sources.readyTitle} body={t.sources.readyBody} />
            <ul className="flex flex-col divide-y overflow-hidden rounded-md border">
              {READY_SOURCES.map((source) => {
                const name = nameOf(source);
                // after: düğmenin tıklama alanını karonun tamamına yayar.
                const stretch = "after:absolute after:inset-0 after:rounded-lg";
                const action =
                  source.action.type === "import" ? (
                    canEdit ? (
                      <Link href={`/w/${ws}/leads?import=1`} aria-label={fill(t.sources.openImportLabel, { name })} className={buttonClass({ size: "sm", className: stretch })}>
                        {t.sources.openImport}
                        <ArrowUpRight aria-hidden />
                      </Link>
                    ) : null
                  ) : canEdit ? (
                    <Button
                      size="sm"
                      className={stretch}
                      icon={<Plus aria-hidden />}
                      aria-label={fill(t.sources.connectLabel, { name })}
                      onClick={(event) => {
                        if (source.action.type === "form") {
                          trigger.current = event.currentTarget;
                          setProblem(null);
                          setFlash(null);
                          return setFormEditing("new");
                        }
                        if (source.action.type !== "channel") return show({ type: "connect", source, method: null }, event.currentTarget);
                        trigger.current = event.currentTarget;
                        setProblem(null);
                        setFlash(null);
                        setChannelKind(source.action.kind);
                      }}
                    >
                      {t.sources.connect}
                    </Button>
                  ) : null;
                return <SourceTile key={source.id} source={source} name={name} body={t.sources.items[source.id].body} action={action} />;
              })}
            </ul>
          </section>

          <section aria-labelledby={channelsId} className="flex flex-col gap-4">
            <SectionHead id={channelsId} title={t.sources.channelsTitle} body={t.sources.channelsBody} />
            <ul className="flex flex-col divide-y overflow-hidden rounded-md border">
              {PLANNED_SOURCES.map((source) => {
                const item = t.sources.items[source.id];
                return (
                  <SourceTile
                    key={source.id}
                    source={source}
                    name={item.name}
                    body={item.body}
                    note={"need" in item ? item.need : undefined}
                    action={<Badge icon={<Clock3 aria-hidden />}>{t.sources.planned}</Badge>}
                  />
                );
              })}
            </ul>
          </section>
        </div>
      </div>

      {mainPipeline ? (
        <FormDialog
          ws={ws}
          open={formEditing !== null}
          onOpenChange={(next) => {
            if (!next) setFormEditing(null);
          }}
          pipelines={pipelines}
          defaultPipelineId={mainPipeline.id}
          tags={leadTags}
          intake={formEditing === "new" ? null : formEditing}
          returnFocusTo={trigger}
        />
      ) : null}

      <ChannelConnectDialog
        ws={ws}
        kind={channelKind}
        sandbox={channelKind ? (channels.data?.sandbox[channelKind] ?? false) : false}
        workspaceName={session.data.workspace.name}
        pipelines={pipelines}
        onClose={() => setChannelKind(null)}
        returnFocusTo={trigger}
      />
      <ChannelDisconnectDialog ws={ws} target={leaving} onClose={() => setLeaving(null)} onDone={setFlash} returnFocusTo={trigger} />
      <LiveChatSettingsDialog ws={ws} target={configuring} onClose={() => setConfiguring(null)} onDone={setFlash} returnFocusTo={trigger} />
      <Dialog
        title={title}
        description={description}
        closeLabel={t.common.close}
        open={open !== null && !picking}
        onOpenChange={(next) => (next ? undefined : setOpen(null))}
        returnFocusTo={trigger}
        footer={
          open?.type === "rotate" || open?.type === "delete" ? (
            <>
              <DialogClose asChild>
                <Button variant="ghost">{t.common.cancel}</Button>
              </DialogClose>
              {open.type === "rotate" ? (
                <Button variant="primary" loading={rotate.isPending} onClick={() => rotate.mutate(open.intake.id, { onSuccess: (secret) => setOpen({ type: "secret", secret }), onError: fail })}>
                  {t.intakes.rotateConfirm}
                </Button>
              ) : (
                <Button variant="danger" loading={remove.isPending} onClick={() => remove.mutate(open.intake.id, { onSuccess: () => setOpen(null), onError: fail })}>
                  {t.intakes.removeConfirm}
                </Button>
              )}
            </>
          ) : undefined
        }
      >
        {open?.type === "connect" && open.source.id === "google_sheets" && google.isPending ? (
          <Skeleton className="h-32 w-full" />
        ) : open?.type === "connect" && open.source.id === "google_sheets" && google.data?.configured && open.method === null ? (
          <div className="flex flex-col gap-3">
            <h3 className="text-sm font-semibold text-fg">{t.sheets.methodTitle}</h3>
            {(
              [
                { method: "google", icon: <UserRoundCheck aria-hidden />, title: t.sheets.methodGoogle, body: t.sheets.methodGoogleBody, recommended: true },
                { method: "script", icon: <Code aria-hidden />, title: t.sheets.methodScript, body: t.sheets.methodScriptBody, recommended: false },
              ] as const
            ).map((option) => (
              <button
                key={option.method}
                type="button"
                onClick={() => setOpen({ ...open, method: option.method })}
                className="group flex items-start gap-3 rounded-2xl bg-bg p-4 text-left shadow-card transition-shadow hover:shadow-lift"
              >
                <span aria-hidden className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent [&_svg]:size-4">
                  {option.icon}
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="flex flex-wrap items-center gap-2 text-sm font-semibold text-fg">
                    {option.title}
                    {option.recommended ? <Badge tone="success">{t.sheets.recommended}</Badge> : null}
                  </span>
                  <span className="text-sm text-muted">{option.body}</span>
                </span>
                <ChevronRight aria-hidden className="mt-2 size-4 shrink-0 text-muted transition-[translate,color] group-hover:translate-x-0.5 group-hover:text-fg" />
              </button>
            ))}
          </div>
        ) : open?.type === "connect" && open.source.id === "google_sheets" && google.data?.configured && open.method === "google" && mainPipeline ? (
          <SheetConnect
            ws={ws}
            google={google.data}
            draft={sheetDraft}
            onDraft={setSheetDraft}
            onPickWithGoogle={(accountId) => void pickWithGoogle(accountId)}
            pipelines={pipelines}
            defaultPipelineId={mainPipeline.id}
            tags={leadTags}
            defaultName={fill(t.sources.defaultName, { name: nameOf(open.source) })}
            onDone={() => setOpen(null)}
            onCancel={() => setOpen(null)}
          />
        ) : open?.type === "connect" && open.source.action.type === "intake" && mainPipeline ? (
          <ConnectForm
            ws={ws}
            action={open.source.action}
            sourceName={nameOf(open.source)}
            pipelines={pipelines}
            defaultPipelineId={mainPipeline.id}
            tags={leadTags}
            onCreated={(secret) => setOpen({ type: "secret", secret })}
            onCancel={() => setOpen(null)}
          />
        ) : open?.type === "secret" ? (
          <SecretPanel secret={open.secret} onDone={() => setOpen(null)} />
        ) : open?.type === "rotate" || open?.type === "delete" ? (
          <>
            <p className="rounded-lg bg-surface px-3 py-2 text-sm font-medium break-words text-fg">{open.intake.name}</p>
            {problem ? (
              <p role="alert" className="pt-2 text-xs text-danger">
                {problem}
              </p>
            ) : null}
          </>
        ) : null}
      </Dialog>
    </>
  );
}
