"use client";

// Site sohbet penceresi: çalışma alanının web sitesindeki çerçevenin (iframe) içinde çizilen sayfa.
// Kapalıyken yalnız düğme, açıkken pencere görünür; çerçevenin boyutunu sitedeki betik (public/widget.js) bu sayfanın
// gönderdiği mesaja göre ayarlar. Sayfa doğrudan açılırsa (çerçevesiz) pencere tam sayfa bir sohbet bağlantısı olur.
import { useEffect, useId, useRef, useState, useSyncExternalStore, type FormEvent, type KeyboardEvent, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { MessageCircle, SendHorizontal, TriangleAlert, X } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import { EmptyState, Notice } from "@/components/ui/feedback";
import { controlClass, Input } from "@/components/ui/field";
import { fill, useI18n } from "@/i18n";
import { api, ApiError } from "@/lib/api";
import type { WidgetConfig, WidgetMessage } from "@/lib/types";

/* ---------- ziyaretçinin tarayıcısında saklananlar ---------- */

/** started: ziyaretçi en az bir mesaj gönderdi. seenAt: pencere açıkken gördüğü son mesajın zamanı. */
type Stored = { visitorId: string; started: boolean; seenAt: string | null };

const VISITOR_ID = /^[A-Za-z0-9_-]{22,64}$/;
const storageKey = (widgetId: string) => `chat-widget:${widgetId}`;
const memory = new Map<string, Stored>();
const listeners = new Set<() => void>();

function newVisitorId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function save(widgetId: string, value: Stored): void {
  memory.set(widgetId, value);
  try {
    window.localStorage.setItem(storageKey(widgetId), JSON.stringify(value));
  } catch {
    // Tarayıcı saklamaya izin vermiyorsa konuşma bu sekme açık kaldıkça sürer.
  }
}

function readStored(widgetId: string): Stored {
  const cached = memory.get(widgetId);
  if (cached) return cached;
  let value: Stored | null = null;
  try {
    const raw = JSON.parse(window.localStorage.getItem(storageKey(widgetId)) ?? "null") as Partial<Stored> | null;
    if (raw && typeof raw.visitorId === "string" && VISITOR_ID.test(raw.visitorId)) {
      value = { visitorId: raw.visitorId, started: raw.started === true, seenAt: typeof raw.seenAt === "string" ? raw.seenAt : null };
    }
  } catch {
    value = null;
  }
  value ??= { visitorId: newVisitorId(), started: false, seenAt: null };
  save(widgetId, value);
  return value;
}

function patchStored(widgetId: string, patch: Partial<Stored>): void {
  save(widgetId, { ...readStored(widgetId), ...patch });
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/* ---------- parçalar ---------- */

const clock = new Intl.DateTimeFormat("tr-TR", { hour: "2-digit", minute: "2-digit" });

/**
 * Mesaj balonu, uygulamadaki MessageBubble ile aynı biçimde: ziyaretçininki sağda açık yeşil, ekibinki solda beyaz ve
 * çerçeveli. Aynı kişinin art arda yazdıkları tek öbektir: ekibin adı öbeğin üstünde (sonrakilerde yalnız ekran okuyucuya),
 * avatarı öbeğin son balonunun yanında durur.
 */
function Bubble({
  mine,
  author,
  note,
  first = true,
  last = true,
  children,
}: {
  mine: boolean;
  author: string;
  note?: string;
  first?: boolean;
  last?: boolean;
  children: ReactNode;
}) {
  return (
    <li className={cn("flex items-end gap-2", mine ? "justify-end" : "justify-start", first ? "mt-2 first:mt-0" : null)}>
      {mine ? null : last ? <Avatar name={author} size="sm" decorative className="mb-px" /> : <span aria-hidden className="w-6 shrink-0" />}
      <div className={cn("flex max-w-[80%] min-w-0 flex-col gap-1", mine ? "items-end" : "items-start")}>
        {/* Kimin yazdığı konumdan ve renkten anlaşılır; ekibin adı görünür, ziyaretçininki yalnız ekran okuyucuya söylenir. */}
        <p className={mine || !first ? "sr-only" : "px-1 text-xs text-muted"}>{author}</p>
        <div
          className={cn(
            "flex max-w-full flex-col gap-0.5 rounded-xl px-3.5 py-2 shadow-xs",
            mine ? "bg-bubble-out" : "border bg-bubble-in",
            mine && last ? "rounded-br-sm" : null,
            !mine && last ? "rounded-bl-sm" : null,
          )}
        >
          <p className="text-sm leading-relaxed break-words whitespace-pre-wrap text-fg">{children}</p>
          {note ? <p className="self-end text-2xs font-normal text-muted tabular-nums">{note}</p> : null}
        </div>
      </div>
    </li>
  );
}

const sendProblem = (error: unknown, t: ReturnType<typeof useI18n>["t"]) =>
  error instanceof ApiError && error.status === 429 ? t.widget.rateLimited : error instanceof ApiError && error.status === 404 ? t.widget.unavailable : t.widget.sendFailed;

function Chat({ widgetId, stored }: { widgetId: string; stored: Stored }) {
  const { t } = useI18n();
  const w = t.widget;
  const id = useId();
  const client = useQueryClient();
  // Çerçevesiz açıldıysa (paylaşılan sohbet bağlantısı) pencere hep açıktır ve kapatma düğmesi yoktur.
  const [standalone] = useState(() => window.parent === window);
  const [open, setOpen] = useState(standalone);
  const [text, setText] = useState("");
  const [name, setName] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const launcher = useRef<HTMLButtonElement>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const openNow = useRef(open);
  const wasOpen = useRef(open);
  // Gönderilemeyen mesaj yeniden denenirse aynı kimlikle gider: ilki aslında ulaştıysa ikinci kez yazılmaz.
  const attempt = useRef<{ text: string; messageId: string | undefined } | null>(null);

  const config = useQuery({
    queryKey: ["widget", widgetId, "config"],
    queryFn: () => api.get<WidgetConfig>(`/api/widget/${widgetId}/config`),
    staleTime: 60_000,
    retry: (count, error) => !(error instanceof ApiError && error.status === 404) && count < 2,
  });

  const messagesKey = ["widget", widgetId, "messages", stored.visitorId];
  const messages = useQuery({
    queryKey: messagesKey,
    // seen: pencere açıkken sorulursa ekibin yanıtları "okundu" olur.
    queryFn: () => api.get<WidgetMessage[]>(`/api/widget/${widgetId}/messages${openNow.current ? "?seen=1" : ""}`, { "x-visitor-id": stored.visitorId }),
    enabled: stored.started && config.isSuccess,
    refetchInterval: (query) => (query.state.error instanceof ApiError && query.state.error.status === 404 ? false : open ? 3000 : 15_000),
    retry: (count, error) => !(error instanceof ApiError && error.status === 404) && count < 1,
  });
  const refetch = messages.refetch;

  const send = useMutation({
    mutationFn: (input: { text: string; name: string; messageId: string | undefined }) => api.post<WidgetMessage[]>(`/api/widget/${widgetId}/messages`, { visitorId: stored.visitorId, ...input }),
    onSuccess: (data) => {
      attempt.current = null;
      client.setQueryData(messagesKey, data);
      if (!stored.started) patchStored(widgetId, { started: true });
    },
    onError: (error, input) => {
      // Metin kaybolmasın: kutuya geri konur.
      setText((current) => current || input.text);
      setProblem(sendProblem(error, t));
    },
  });

  const list = messages.data ?? [];
  const lastAt = list.at(-1)?.createdAt ?? null;
  const unread = open ? 0 : list.filter((message) => message.direction === "out" && (stored.seenAt === null || message.createdAt > stored.seenAt)).length;
  const gone = (config.error instanceof ApiError && config.error.status === 404) || (messages.error instanceof ApiError && messages.error.status === 404);
  const hidden = config.isError;
  const title = config.data?.title ?? "";

  // Pencere açılınca yanıtlar hemen yeniden sorulur (okundu sayılsın) ve yazma kutusuna geçilir; kapanınca odak düğmeye döner.
  useEffect(() => {
    openNow.current = open;
    if (open && stored.started) void refetch();
    if (open && !wasOpen.current) box.current?.focus();
    if (!open && wasOpen.current) launcher.current?.focus();
    wasOpen.current = open;
  }, [open, stored.started, refetch]);

  // Açıkken görülen son mesaj hatırlanır: kapalıyken gelen yanıtlar "yeni" sayılır.
  useEffect(() => {
    if (open && lastAt && lastAt !== stored.seenAt) patchStored(widgetId, { seenAt: lastAt });
  }, [open, lastAt, stored.seenAt, widgetId]);

  // Yeni mesaj gelince liste en alta kayar.
  useEffect(() => {
    if (open && log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [open, list.length, send.isPending]);

  // Sitedeki betiğe çerçevenin ne kadar yer tutacağını bildirir. Kapalıyken ölçü düğmenin ölçüsüdür.
  useEffect(() => {
    if (standalone || config.isPending) return;
    const state = hidden ? "hidden" : open ? "open" : "closed";
    const post = () => {
      const rect = launcher.current?.getBoundingClientRect();
      window.parent.postMessage({ source: "chat-widget", widget: widgetId, state, width: Math.ceil(rect?.width ?? 0), height: Math.ceil(rect?.height ?? 0), title: w.frameTitle }, "*");
    };
    post();
    if (state !== "closed" || !launcher.current) return;
    const observer = new ResizeObserver(post);
    observer.observe(launcher.current);
    return () => observer.disconnect();
  }, [standalone, config.isPending, hidden, open, widgetId, w.frameTitle]);

  function submit(event?: FormEvent) {
    event?.preventDefault();
    const body = text.trim();
    if (body === "" || send.isPending || gone) return;
    setProblem(null);
    if (attempt.current?.text !== body) attempt.current = { text: body, messageId: typeof crypto.randomUUID === "function" ? crypto.randomUUID() : undefined };
    setText("");
    send.mutate({ text: body, name: name.trim(), messageId: attempt.current.messageId });
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      submit();
    }
  }

  if (config.isPending || hidden) {
    // Çerçevede hiçbir şey çizilmez (betik onu gizler). Doğrudan açılan bağlantıda pencerenin kapalı olduğu söylenir.
    return standalone && hidden ? (
      <main className="flex min-h-dvh items-center justify-center bg-canvas p-6">
        <EmptyState icon={<MessageCircle />} title={gone ? w.unavailable : w.loadFailed} />
      </main>
    ) : null;
  }

  if (!open) {
    return (
      <div data-surface="dark">
        {/* Çerçeve düğme kadardır ve sitedeki betik onu hap biçiminde keser; gölgeyi de çerçeve verir. */}
        <button
          ref={launcher}
          type="button"
          aria-expanded={false}
          onClick={() => setOpen(true)}
          className="group fixed top-0 left-0 flex h-14 items-center gap-2.5 rounded-pill bg-accent pr-6 pl-2 text-base font-semibold whitespace-nowrap text-on-accent transition-colors hover:bg-accent-hover focus-visible:-outline-offset-4"
        >
          <span aria-hidden className="relative flex size-10 shrink-0 items-center justify-center rounded-pill bg-on-accent/15 transition-colors group-hover:bg-on-accent/20">
            <MessageCircle className="size-5" />
            {unread > 0 ? <span className="absolute top-1.5 right-1.5 size-2.5 rounded-pill bg-highlight ring-2 ring-accent group-hover:ring-accent-hover" /> : null}
          </span>
          {unread > 0 ? fill(w.unread, { count: unread }) : w.launcher}
        </button>
        <p role="status" className="sr-only">
          {unread > 0 ? fill(w.unread, { count: unread }) : ""}
        </p>
      </div>
    );
  }

  const waiting = stored.started && list.length > 0 && list.every((message) => message.direction === "in") && !send.isPending;
  // Ekibin art arda yazdığı mesajlar tek öbek sayılır: ad ve avatar yalnız ilkinde.
  const authorOf = (message: WidgetMessage) => (message.direction === "in" ? w.you : (message.author ?? w.team));
  const greetingAuthor = config.data?.greeting ? title : null;
  const pending = send.isPending && send.variables ? send.variables.text : null;

  const chat = (
    <main
      aria-label={title}
      className="flex h-full w-full flex-col overflow-hidden bg-bg"
      onKeyDown={(event) => {
        if (event.key === "Escape" && !standalone) setOpen(false);
      }}
    >
      <header className="flex shrink-0 items-center gap-3 border-b bg-bg py-3 pr-2.5 pl-4">
        <Avatar name={title} size="lg" decorative />
        <h1 className="min-w-0 flex-1 truncate text-base font-semibold text-fg">{title}</h1>
        {standalone ? null : (
          <Button variant="ghost" iconOnly onClick={() => setOpen(false)} aria-label={w.close} title={w.close}>
            <X aria-hidden />
          </Button>
        )}
      </header>

      <div ref={log} role="log" aria-label={w.log} tabIndex={0} className="min-h-0 flex-1 overflow-y-auto bg-surface px-4 py-4 focus-visible:-outline-offset-2">
        <ul className="flex flex-col gap-1.5">
          {config.data?.greeting ? (
            <Bubble mine={false} author={title} last={list.length === 0 || authorOf(list[0]) !== title}>
              {config.data.greeting}
            </Bubble>
          ) : null}
          {list.map((message, index) => {
            const author = authorOf(message);
            const previous = index > 0 ? authorOf(list[index - 1]) : greetingAuthor;
            const next = index < list.length - 1 ? authorOf(list[index + 1]) : pending ? w.you : null;
            return (
              <Bubble
                key={message.id}
                mine={message.direction === "in"}
                author={author}
                first={previous !== author}
                last={next !== author}
                note={clock.format(new Date(message.createdAt))}
              >
                {message.body}
              </Bubble>
            );
          })}
          {pending ? (
            <Bubble mine author={w.you} first={list.at(-1)?.direction !== "in"} note={t.chat.status.queued}>
              {pending}
            </Bubble>
          ) : null}
        </ul>
        {waiting ? (
          <p className="mx-auto mt-4 w-fit max-w-full rounded-pill border bg-bg px-3 py-1 text-center text-xs text-muted shadow-xs">{w.waiting}</p>
        ) : null}
      </div>

      <form onSubmit={submit} noValidate className="flex shrink-0 flex-col gap-2.5 border-t bg-bg px-4 pt-3 pb-3">
        {gone ? (
          <Notice tone="warning" icon={<TriangleAlert aria-hidden />}>
            {w.unavailable}
          </Notice>
        ) : problem ? (
          <div role="alert">
            <Notice tone="danger" icon={<TriangleAlert aria-hidden />}>
              {problem}
            </Notice>
          </div>
        ) : null}
        {stored.started ? null : (
          <div className="flex flex-col gap-1.5">
            <label htmlFor={`${id}-name`} className="text-xs font-medium text-fg">
              {w.name}
            </label>
            <Input
              id={`${id}-name`}
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={80}
              autoComplete="name"
              placeholder={w.namePlaceholder}
              disabled={gone}
            />
          </div>
        )}
        <div className="flex items-end gap-2">
          <label htmlFor={`${id}-text`} className="sr-only">
            {w.message}
          </label>
          <textarea
            ref={box}
            id={`${id}-text`}
            rows={2}
            value={text}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={onKeyDown}
            maxLength={2000}
            placeholder={w.messagePlaceholder}
            aria-describedby={`${id}-hint`}
            disabled={gone}
            className={cn(controlClass, "max-h-32 min-h-10 flex-1 resize-none py-2 leading-relaxed")}
          />
          <Button type="submit" variant="primary" iconOnly loading={send.isPending} disabled={text.trim() === "" || gone} aria-label={w.send}>
            {send.isPending ? null : <SendHorizontal aria-hidden />}
          </Button>
        </div>
        <p id={`${id}-hint`} className="text-xs text-muted">
          {w.hint}
        </p>
      </form>
    </main>
  );

  // Çerçevede pencere çerçevenin tamamıdır (köşeyi betik yuvarlar). Doğrudan açılan bağlantıda geniş ekranda ortada bir
  // kart olarak durur; telefonda ekranı kaplar.
  return standalone ? (
    <div className="flex min-h-dvh justify-center bg-canvas sm:items-center sm:p-6">
      <div className="h-dvh w-full overflow-hidden bg-bg sm:h-[min(46rem,calc(100dvh-3rem))] sm:max-w-md sm:rounded-xl sm:shadow-modal">{chat}</div>
    </div>
  ) : (
    <div className="h-dvh">{chat}</div>
  );
}

/**
 * Ziyaretçi kimliği tarayıcıda durduğu için sunucuda hiçbir şey çizilmez; pencere tarayıcıda, kimlik okunduktan
 * sonra kurulur.
 */
export function WidgetFrame({ widgetId }: { widgetId: string }) {
  const stored = useSyncExternalStore(
    subscribe,
    () => readStored(widgetId),
    () => null,
  );
  // data-chat-frame: globals.css bu sayfada Next.js'in geliştirme göstergesini gizler (küçük çerçevede düğmenin üstüne biner).
  return <div data-chat-frame>{stored ? <Chat widgetId={widgetId} stored={stored} /> : null}</div>;
}
