"use client";

import { useState, type DragEvent, type ReactNode } from "react";
import Link from "next/link";
import { Check, Pencil, RotateCcw } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Button, buttonClass } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import { Confetti } from "@/components/ui/confetti";
import { Badge, Tag, type StageColor } from "@/components/ui/tag";
import { ChannelIcon } from "@/features/chat/channel-icon";
import { BRAND_MARKS } from "@/features/sources/brand-marks";
import { fill } from "@/i18n/fill";
import { tr } from "@/i18n/tr";
import { cleanDraft, saveDraft } from "@/lib/setup-draft";
import type { ChannelKind } from "@/lib/types";

type Channel = "telegram" | "livechat" | "web_form" | "google_sheets";
type Card = { id: number; name: string; who: string; price: number; stage: number; tag?: { label: string; color: StageColor }; from?: Channel };

// Örnek kartlar: gerçek kişi ya da işletme değildir.
const START: Card[] = [
  { id: 1, name: "Gömme dolap, üç oda", who: "Okan Tunç", price: 41500, stage: 0, tag: { label: "Yeniden arama", color: 2 } },
  { id: 2, name: "Vestiyer", who: "Ece Kara", price: 18000, stage: 0 },
  { id: 3, name: "Mutfak yenileme", who: "Deniz Arslan", price: 64000, stage: 1, tag: { label: "VIP", color: 5 } },
  { id: 4, name: "Ofis masaları", who: "Mert Demir", price: 32000, stage: 1 },
  { id: 5, name: "Toplantı odası", who: "Selin Aksoy", price: 185000, stage: 2, tag: { label: "Acil", color: 6 } },
];

// Kanal seçilince ilk aşamaya o kanaldan gelmiş bir örnek talep düşer. Yalnız bugün bağlanabilen kaynaklar.
const CHANNELS: Array<{ id: Channel; card: Omit<Card, "id" | "stage" | "from"> }> = [
  { id: "telegram", card: { name: "Kapı ölçüsü sorusu", who: "Zeynep Ak", price: 9500 } },
  { id: "livechat", card: { name: "Teslim süresi ne kadar?", who: "Emre Tan", price: 12000 } },
  { id: "web_form", card: { name: "İletişim formu: Seda Bulut", who: "Seda Bulut", price: 27000 } },
  { id: "google_sheets", card: { name: "Reklam formu: Kerem Uslu", who: "Kerem Uslu", price: 15500 } },
];
const CHANNEL_KIND: Partial<Record<Channel, ChannelKind>> = { telegram: "telegram", livechat: "livechat" };

// Aşama sırları gerçek panodaki sırayla: kobalt, safran, mercan; son karo kazanılan satışın zümrüdü.
const COLORS = [1, 2, 3, 4] as const;
const LAST = COLORS.length - 1;

const money = new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY", maximumFractionDigits: 0 });

function channelName(id: Channel): string {
  return id === "livechat" ? tr.sources.items.site_chat.name : tr.sources.items[id].name;
}

function ChannelMark({ id, className }: { id: Channel; className?: string }) {
  const kind = CHANNEL_KIND[id];
  if (kind) return <ChannelIcon kind={kind} className={className} />;
  const mark = id === "google_sheets" ? BRAND_MARKS.google_sheets : null;
  if (mark) {
    return (
      <svg viewBox="0 0 24 24" aria-hidden className={cn("size-3.5 shrink-0", className)} fill={mark.hex}>
        <path d={mark.path} />
      </svg>
    );
  }
  // Web formu: çerçeveli satırlar.
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={cn("size-3.5 shrink-0 text-accent", className)} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <rect x="4" y="3" width="16" height="18" rx="2" />
      <path d="M8 8h8M8 12h8M8 16h5" />
    </svg>
  );
}

function Step({ n, title, body, children, className }: { n: number; title: string; body: string; children: ReactNode; className?: string }) {
  const id = `kurulum-adim-${n}`;
  return (
    <div role="group" aria-labelledby={id} className={cn("flex min-w-0 flex-col gap-3", className)}>
      <div className="flex items-start gap-3">
        {/* Adımlar gerçek bir sıradır; numara karonun içinde durur. */}
        <span aria-hidden className="flex size-8 shrink-0 items-center justify-center rounded-pill bg-mkt-ink text-sm font-semibold text-mkt-on-ink tabular-nums">
          {n}
        </span>
        <div className="flex min-w-0 flex-col gap-0.5">
          <h3 id={id} className="text-lg font-semibold text-mkt-ink">
            {title}
          </h3>
          <p className="text-sm text-pretty text-mkt-ink-soft">{body}</p>
        </div>
      </div>
      {children}
    </div>
  );
}

/**
 * Tanıtım sayfasının kalbi: ürünün kurulumu, kayıt olmadan otuz saniyede. Ziyaretçi 1) aşamalarını çini karolarına
 * yazar, 2) kanallarını seçer (seçilen kanaldan örnek bir talep ilk aşamaya düşer), 3) panosunu çalışırken görür:
 * kartları ilerletir ya da sürükler. Tek bir denetim bütün örneği değiştirir: karonun adı sütunun da adıdır.
 * Veri yalnız tarayıcıda durur; hiçbir yere gönderilmez. Son aşamaya varan kart kutlanır.
 */
export function SetupFlow() {
  const t = tr.landing.play;
  const s = tr.landing.setup;
  const [names, setNames] = useState<string[]>([...t.stages]);
  const [cards, setCards] = useState<Card[]>(START);
  const [channels, setChannels] = useState<Channel[]>([]);
  const [burst, setBurst] = useState(0);
  const [over, setOver] = useState<number | null>(null);
  const [status, setStatus] = useState("");

  const stageLabel = (stage: number) => names[stage] || fill(t.stageName, { n: stage + 1 });

  function move(id: number, stage: number) {
    const card = cards.find((item) => item.id === id);
    if (!card || card.stage === stage) return;
    setCards(cards.map((item) => (item.id === id ? { ...item, stage } : item)));
    setStatus(fill(tr.board.moved, { name: card.name, stage: stageLabel(stage) }));
    if (stage === LAST) setBurst((current) => current + 1);
  }

  function toggleChannel(id: Channel) {
    const on = channels.includes(id);
    const sample = CHANNELS.find((item) => item.id === id)!;
    if (on) {
      setChannels(channels.filter((item) => item !== id));
      setCards(cards.filter((card) => card.from !== id));
      setStatus(fill(s.channelOff, { channel: channelName(id) }));
    } else {
      setChannels([...channels, id]);
      setCards([{ ...sample.card, id: 100 + CHANNELS.indexOf(sample), stage: 0, from: id }, ...cards]);
      setStatus(fill(s.channelOn, { channel: channelName(id), stage: stageLabel(0) }));
    }
  }

  /** Aşamanın adı değişir; varsayılandan farklıysa kayıt sayfası için saklanır (hesap bu aşamalarla açılır). */
  function rename(stage: number, value: string) {
    const next = names.map((name, index) => (index === stage ? value : name));
    setNames(next);
    const custom = next.some((name, index) => name !== t.stages[index]);
    saveDraft(custom ? cleanDraft({ open: next.slice(0, LAST), won: next[LAST] }) : null);
  }

  function reset() {
    setNames([...t.stages]);
    saveDraft(null);
    setCards(START);
    setChannels([]);
    setStatus("");
  }

  function drop(event: DragEvent, stage: number) {
    event.preventDefault();
    setOver(null);
    const id = Number(event.dataTransfer.getData("text/plain"));
    if (id) move(id, stage);
  }

  const changed = cards !== START || channels.length > 0 || names.some((name, index) => name !== t.stages[index]);
  const open = cards.filter((card) => card.stage < LAST);
  const openTotal = open.reduce((sum, card) => sum + card.price, 0);
  const totals = COLORS.map((_, stage) => cards.filter((card) => card.stage === stage).reduce((sum, card) => sum + card.price, 0));
  const counts = COLORS.map((_, stage) => cards.filter((card) => card.stage === stage).length);
  const sum = totals.reduce((all, value) => all + value, 0);
  // Boş aşama da yazılabilir kalır: taban pay, kalanı tutarla orantılı (uygulamadaki bordürle aynı kural).
  const grow = (stage: number) => (sum > 0 ? 1 + (totals[stage] / sum) * COLORS.length * 1.5 : 1);

  return (
    <div className="flex flex-col gap-8">
      <Confetti burst={burst} />
      <p role="status" aria-live="polite" className="sr-only">
        {status}
      </p>

      <div className="grid gap-8 lg:grid-cols-12 lg:gap-10">
        <Step n={1} title={s.step1} body={s.step1Body} className="lg:col-span-7">
          {/* Çini bordürü: her aşama bir karo; adı karonun üstüne yazılır, altında o aşamadaki iş. Karonun genişliği
              aşamadaki tutarla orantılıdır: kart ilerleyince bordür de değişir. */}
          <div className="flex flex-wrap gap-2">
            {COLORS.map((color, stage) => (
              <label
                key={color}
                className="group/tile relative flex min-h-20 min-w-[calc(50%-4px)] cursor-text flex-col justify-between gap-2 rounded-2xl px-3.5 py-3 transition-[flex-grow] duration-(--motion-base) focus-within:shadow-[0_0_0_3px_var(--mkt-ink)] sm:min-w-32"
                style={{ background: `var(--stage-strong-${color})`, color: `var(--stage-ink-${color})`, flexGrow: grow(stage), flexBasis: 0 }}
              >
                <span className="flex items-center gap-1.5">
                  <input
                    value={names[stage]}
                    onChange={(event) => rename(stage, event.target.value)}
                    maxLength={24}
                    aria-label={fill(t.stageName, { n: stage + 1 })}
                    className="w-full min-w-0 bg-transparent text-base font-semibold text-inherit placeholder:text-inherit placeholder:opacity-70 focus:outline-none"
                    placeholder={fill(t.stageName, { n: stage + 1 })}
                  />
                  <Pencil aria-hidden className="size-3.5 shrink-0 opacity-70 group-hover/tile:opacity-100" />
                </span>
                <span aria-hidden className="flex items-baseline justify-between gap-2 text-xs tabular-nums">
                  <span>{fill(tr.board.leadCount, { count: counts[stage] })}</span>
                  <span className="font-semibold">{totals[stage] > 0 ? money.format(totals[stage]) : "—"}</span>
                </span>
              </label>
            ))}
          </div>
          <p className="text-sm text-mkt-ink-soft">
            {s.keep}{" "}
            <Link href="/signup" className="rounded-sm font-semibold text-mkt-ink underline decoration-mkt-mint-strong decoration-2 underline-offset-4 hover:decoration-mkt-ink">
              {s.keepLink}
            </Link>
          </p>
        </Step>

        <Step n={2} title={s.step2} body={s.step2Body} className="lg:col-span-5">
          <div className="flex flex-wrap gap-2">
            {CHANNELS.map((channel) => {
              const on = channels.includes(channel.id);
              return (
                <button
                  key={channel.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggleChannel(channel.id)}
                  className={cn(
                    "inline-flex h-11 items-center gap-2 rounded-pill border px-4 text-sm font-medium transition-colors",
                    on ? "border-mkt-ink bg-mkt-ink text-mkt-on-ink" : "border-mkt-line bg-bg text-mkt-ink hover:border-mkt-ink",
                  )}
                >
                  <span className="flex size-6 items-center justify-center rounded-pill bg-bg">
                    <ChannelMark id={channel.id} />
                  </span>
                  {channelName(channel.id)}
                  {on ? <Check aria-hidden className="size-4" /> : null}
                </button>
              );
            })}
          </div>
        </Step>
      </div>

      <Step n={3} title={s.step3} body={s.step3Body}>
        <div className="motion-settle overflow-hidden rounded-3xl bg-bg text-fg shadow-mkt">
          {/* Ekran başlığı: gerçek panodaki gibi solda satış hattının adı, sağda açık lead özeti ve eylem. */}
          <div className="flex min-h-12 flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b px-4 py-2 md:px-5">
            <p className="text-base font-semibold text-fg">{t.pipeline}</p>
            <div className="flex items-center gap-3">
              <p className="hidden items-center gap-2 text-sm text-muted sm:flex">
                {fill(tr.board.summary, { count: open.length })}
                <span className="rounded-sm bg-surface-strong px-1.5 py-0.5 text-sm font-semibold text-fg tabular-nums">{money.format(openTotal)}</span>
              </p>
              <Button variant="ghost" size="sm" onClick={reset} disabled={!changed} icon={<RotateCcw aria-hidden />}>
                {t.reset}
              </Button>
            </div>
          </div>
          <div className="flex items-start gap-2 border-b px-4 py-2.5 md:items-center md:px-5">
            <span className="mt-px inline-flex h-6 shrink-0 items-center rounded-pill bg-mkt-green-soft px-2.5 text-xs font-semibold text-mkt-green md:mt-0">{t.badge}</span>
            <p className="text-sm text-muted">{t.hint}</p>
          </div>

          <div className="overflow-x-auto p-3 md:p-4">
            <ol className="grid grid-cols-[repeat(4,minmax(15rem,1fr))] items-start gap-3">
              {COLORS.map((color, stage) => {
                const list = cards.filter((card) => card.stage === stage);
                const isOver = over === stage;
                return (
                  <li
                    key={color}
                    onDragOver={(event) => {
                      event.preventDefault();
                      setOver(stage);
                    }}
                    onDragLeave={() => setOver((current) => (current === stage ? null : current))}
                    onDrop={(event) => drop(event, stage)}
                    style={{ background: `color-mix(in oklab, var(--stage-${color}) ${isOver ? 85 : 45}%, var(--bg))` }}
                    className={cn("flex min-h-64 min-w-0 flex-col gap-2 rounded-2xl px-2 pt-2 pb-2 transition-[background-color,box-shadow]", isOver && "ring-2 ring-mkt-ink")}
                  >
                    <div className="flex min-w-0 items-center gap-2 px-1 pt-0.5 pb-1">
                      <span aria-hidden className="size-2.5 shrink-0 rounded-pill" style={{ background: `var(--stage-strong-${color})` }} />
                      <h4 className="min-w-0 truncate text-sm font-semibold text-fg">{stageLabel(stage)}</h4>
                      <span className="shrink-0 text-xs text-muted tabular-nums">{fill(tr.board.leadCount, { count: list.length })}</span>
                      <span className="ml-auto shrink-0 text-xs font-semibold text-fg tabular-nums">{totals[stage] > 0 ? money.format(totals[stage]) : null}</span>
                    </div>

                    {list.map((card) => (
                      <article
                        key={card.id}
                        draggable
                        onDragStart={(event) => {
                          event.dataTransfer.setData("text/plain", String(card.id));
                          event.dataTransfer.effectAllowed = "move";
                        }}
                        className="motion-block flex cursor-grab flex-col gap-2 rounded-xl bg-bg p-3 text-fg shadow-mkt-sm transition-shadow hover:shadow-lift active:cursor-grabbing"
                      >
                        <div className="flex flex-col gap-1">
                          <p className="text-sm leading-snug font-semibold break-words text-fg">{card.name}</p>
                          <p className="flex min-w-0 items-center gap-1.5 text-xs text-muted">
                            <Avatar name={card.who} size="xs" locale="tr-TR" decorative />
                            <span className="truncate font-medium text-fg/80">{card.who}</span>
                          </p>
                        </div>
                        {card.tag || card.from ? (
                          <div className="flex flex-wrap gap-1">
                            {card.from ? (
                              <span className="inline-flex h-5 items-center gap-1 rounded-sm bg-surface-strong px-1.5 text-xs font-medium text-fg">
                                <ChannelMark id={card.from} className="size-3" />
                                {channelName(card.from)}
                              </span>
                            ) : null}
                            {card.tag ? <Tag color={card.tag.color}>{card.tag.label}</Tag> : null}
                          </div>
                        ) : null}
                        <div className="flex min-h-8 items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-fg tabular-nums">{money.format(card.price)}</span>
                          {stage < LAST ? (
                            <button
                              type="button"
                              onClick={() => move(card.id, stage + 1)}
                              aria-label={fill(t.advanceLabel, { name: card.name })}
                              className={buttonClass({ variant: "secondary", size: "sm" })}
                            >
                              {t.advance}
                            </button>
                          ) : (
                            <Badge tone="success" icon={<Check aria-hidden />}>
                              {t.won}
                            </Badge>
                          )}
                        </div>
                      </article>
                    ))}
                    {list.length === 0 ? <p className="rounded-xl border border-dashed border-mkt-line bg-bg/60 px-3 py-8 text-center text-sm text-mkt-ink-soft">{t.empty}</p> : null}
                  </li>
                );
              })}
            </ol>
          </div>
        </div>
      </Step>
    </div>
  );
}
