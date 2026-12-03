"use client";

import { useId, useRef, useState, type KeyboardEvent, type RefObject } from "react";
import Link from "next/link";
import { Clock3, FileText, ImageIcon, Paperclip, SendHorizontal, StickyNote, TriangleAlert, X } from "lucide-react";
import { Button, segmentClass, segmentRail } from "@/components/ui/button";
import { controlClass, SearchInput } from "@/components/ui/field";
import { cn } from "@/components/ui/cn";
import { Notice } from "@/components/ui/feedback";
import { Popover } from "@/components/ui/overlay";
import { fill, useI18n } from "@/i18n";
import { formatBytes } from "@/lib/format";
import { useSession, useTemplates } from "@/lib/hooks";
import { fillTemplate } from "@/lib/templates";

type Mode = "chat" | "note";

/** Sunucudaki sınırlarla aynı; kutu daha uzununu yazdırmaz. */
const MAX_LENGTH: Record<Mode, number> = { chat: 4096, note: 10_000 };

/** Ek: sunucudaki tür listesi ve boyut sınırıyla aynı (src/server/pg/chat.ts). */
const ATTACH_ACCEPT = "image/jpeg,image/png,image/webp,application/pdf,.doc,.docx,.xls,.xlsx,.txt,.csv";
const ATTACH_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "text/plain",
  "text/csv",
]);
const ATTACH_MAX_BYTES = 5 * 1024 * 1024;

/**
 * Yazma kutusu. Sohbet mesajı ya da ekip içi not gönderir.
 * onSend ya da onNote başarıyla dönerse kutu boşalır; hata olursa metin yerinde kalır.
 */
export function Composer({
  onSend,
  onNote,
  pending = false,
  ws,
  contactName,
  chatNotice,
  onAttach,
}: {
  /** Verilmezse sohbet kapalıdır (lead'e bağlı konuşma yok). */
  onSend?: (body: string) => Promise<unknown>;
  /** Verilmezse not kapalıdır (gelen kutusu). */
  onNote?: (body: string) => Promise<unknown>;
  pending?: boolean;
  /** Verilirse sohbet kipinde şablon düğmesi görünür. */
  ws?: string;
  /** Şablondaki {ad} ve {kişi} için. */
  contactName?: string | null;
  /** Sohbet kipinde yazma kutusunun üstünde duran uyarı (ör. WhatsApp'ın 24 saat kuralı). Göndermeyi engellemez. */
  chatNotice?: string;
  /** Verilirse sohbet kipinde ek düğmesi görünür; yazılan metin ekin açıklaması olarak gider. */
  onAttach?: (file: File, caption: string) => Promise<unknown>;
}) {
  const { t } = useI18n();
  const id = useId();
  const box = useRef<HTMLTextAreaElement>(null);
  const [mode, setMode] = useState<Mode>(onSend ? "chat" : "note");
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const picker = useRef<HTMLInputElement>(null);

  const active: Mode = mode === "chat" && !onSend ? "note" : mode === "note" && !onNote ? "chat" : mode;
  const attaching = active === "chat" && Boolean(onAttach) && file !== null;
  const canSubmit = (text.trim().length > 0 || attaching) && !busy && !pending;

  function choose(next: File | null) {
    setError(null);
    if (!next) return;
    if (!ATTACH_TYPES.has(next.type)) return setError(t.chat.attachType);
    if (next.size > ATTACH_MAX_BYTES) return setError(t.chat.attachTooLarge);
    setFile(next);
  }

  async function submit() {
    if (!canSubmit) return;
    const body = text.trim();
    const action = active === "chat" ? onSend : onNote;
    if (!attaching && !action) return;
    setBusy(true);
    setError(null);
    try {
      if (attaching && onAttach && file) {
        await onAttach(file, body);
        setFile(null);
      } else if (action) {
        await action(body);
      }
      setText("");
    } catch {
      setError(active === "chat" ? t.chat.sendFailed : t.chat.noteFailed);
    } finally {
      setBusy(false);
    }
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      void submit();
    }
  }

  return (
    <div className="flex flex-col gap-2 border-t bg-bg px-4 py-3">
      {error ? (
        <Notice tone="danger" icon={<TriangleAlert aria-hidden />}>
          {error}
        </Notice>
      ) : null}
      {onSend && onNote ? (
        <div role="group" aria-label={t.chat.modeLabel} className={cn(segmentRail, "self-start")}>
          {(["chat", "note"] as const).map((option) => (
            <button key={option} type="button" aria-pressed={active === option} onClick={() => setMode(option)} className={segmentClass(active === option)}>
              {option === "chat" ? t.chat.modeChat : t.chat.modeNote}
            </button>
          ))}
        </div>
      ) : null}
      {!onSend ? <p className="text-xs text-muted">{t.chat.noConversation}</p> : null}
      {chatNotice && onSend && active === "chat" ? (
        <Notice tone="warning" icon={<Clock3 aria-hidden />}>
          {chatNotice}
        </Notice>
      ) : null}
      {attaching && file ? (
        <div className="flex w-fit max-w-full items-center gap-2 rounded-md border bg-surface py-1 pr-1 pl-2.5 text-sm text-fg">
          {file.type.startsWith("image/") ? <ImageIcon aria-hidden className="size-4 shrink-0 text-muted" /> : <FileText aria-hidden className="size-4 shrink-0 text-muted" />}
          <span className="min-w-0 truncate font-medium">{file.name}</span>
          <span className="shrink-0 text-xs text-muted tabular-nums">{formatBytes(file.size)}</span>
          <button
            type="button"
            onClick={() => setFile(null)}
            aria-label={fill(t.chat.attachRemove, { name: file.name })}
            className="flex size-7 shrink-0 items-center justify-center rounded-sm text-muted transition-colors hover:bg-surface-strong hover:text-fg"
          >
            <X aria-hidden className="size-4" />
          </button>
        </div>
      ) : null}
      <div className="flex items-end gap-2">
        <label htmlFor={id} className="sr-only">
          {active === "chat" ? t.chat.composerLabel : t.chat.notePlaceholder}
        </label>
        <textarea
          id={id}
          rows={2}
          value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={onKeyDown}
          maxLength={MAX_LENGTH[active]}
          aria-describedby={`${id}-hint`}
          placeholder={active === "chat" ? t.chat.messagePlaceholder : t.chat.notePlaceholder}
          ref={box}
          className={cn(
            controlClass,
            "max-h-40 min-h-10 flex-1 resize-none py-2",
            active === "note" ? "bg-warning-soft" : "bg-bg",
          )}
        />
        {onAttach && active === "chat" ? (
          <>
            <input
              ref={picker}
              type="file"
              accept={ATTACH_ACCEPT}
              tabIndex={-1}
              aria-hidden
              hidden
              onChange={(event) => {
                choose(event.target.files?.[0] ?? null);
                event.target.value = "";
              }}
            />
            <Button variant="secondary" iconOnly aria-label={t.chat.attach} title={t.chat.attach} onClick={() => picker.current?.click()} disabled={busy || pending}>
              <Paperclip aria-hidden />
            </Button>
          </>
        ) : null}
        {ws && active === "chat" && onSend ? (
          <TemplatePicker
            ws={ws}
            contactName={contactName}
            returnFocusTo={box}
            onPick={(body) => setText((current) => (current.trim() === "" ? body : `${current.replace(/\s+$/, "")}\n${body}`))}
          />
        ) : null}
        <Button
          variant="primary"
          iconOnly
          loading={busy}
          disabled={!canSubmit}
          onClick={() => void submit()}
          aria-label={active === "chat" ? t.chat.send : t.chat.addNote}
        >
          {busy ? null : active === "chat" ? <SendHorizontal aria-hidden /> : <StickyNote aria-hidden />}
        </Button>
      </div>
      <p id={`${id}-hint`} className="text-xs text-muted">
        {t.chat.sendHint}
      </p>
    </div>
  );
}

/** Şablon seçici: arama, liste ve (yöneticiye) şablon ekranına bağlantı. Seçilen şablon yer tutucuları doldurularak eklenir. */
function TemplatePicker({
  ws,
  contactName,
  returnFocusTo,
  onPick,
}: {
  ws: string;
  contactName?: string | null;
  returnFocusTo: RefObject<HTMLTextAreaElement | null>;
  onPick: (body: string) => void;
}) {
  const { t } = useI18n();
  const session = useSession(ws);
  const templates = useTemplates(ws);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const list = templates.data ?? [];
  const needle = query.trim().toLocaleLowerCase("tr");
  const shown = needle ? list.filter((item) => `${item.name} ${item.body}`.toLocaleLowerCase("tr").includes(needle)) : list;
  const values = { contact: contactName, agent: session.data?.user.name, workspace: session.data?.workspace.name };

  return (
    <Popover
      label={t.chat.templates}
      align="end"
      returnFocusTo={returnFocusTo}
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setQuery("");
      }}
      className="w-80 gap-2 p-2"
      trigger={
        <Button variant="secondary" iconOnly aria-label={t.chat.templatesLabel} title={t.chat.templatesLabel}>
          <FileText aria-hidden />
        </Button>
      }
    >
      {list.length > 5 ? (
        <SearchInput aria-label={t.chat.templatesSearch} placeholder={t.chat.templatesSearch} value={query} onChange={(event) => setQuery(event.target.value)} autoFocus />
      ) : null}
      {templates.isPending ? (
        <p className="px-2 py-3 text-sm text-muted">{t.common.loading}</p>
      ) : shown.length === 0 ? (
        <p className="px-2 py-3 text-sm text-muted">{list.length === 0 ? t.chat.templatesEmpty : t.chat.templatesNoMatch}</p>
      ) : (
        <ul className="flex max-h-72 flex-col gap-0.5 overflow-y-auto">
          {shown.map((item) => {
            const filled = fillTemplate(item.body, values);
            return (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => {
                    onPick(filled);
                    setOpen(false);
                    setQuery("");
                  }}
                  className="flex w-full flex-col gap-0.5 rounded-md px-2 py-1.5 text-left transition-colors hover:bg-surface-strong"
                >
                  <span className="text-sm font-medium text-fg">{item.name}</span>
                  <span className="line-clamp-2 text-xs text-muted">{filled}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {session.data?.user.isAdmin ? (
        <Link href={`/w/${ws}/settings/templates`} className="border-t px-2 pt-2 text-xs font-medium text-muted underline-offset-4 hover:text-fg hover:underline">
          {t.chat.templatesManage}
        </Link>
      ) : null}
    </Popover>
  );
}
