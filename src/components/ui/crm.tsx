import type { CSSProperties, ReactNode } from "react";
import Link from "next/link";
import { ArrowRight, Check, CheckCheck, CircleAlert, Clock, FileText, MessageSquareText, TriangleAlert } from "lucide-react";
import { Avatar } from "./avatar";
import { cn } from "./cn";
import { CountBadge, Tag, type StageColor } from "./tag";

/* ---------- Satış hattı şeridi ---------- */

export type FriezeTile = {
  id: string;
  name: string;
  color: StageColor;
  /** Örn. "3 lead". Verilmezse karoda yalnız ad yazar. */
  countLabel?: string;
  /** Örn. "₺41.500". */
  total?: string;
  /** Karonun genişlik payı (ör. aşamadaki tutar). Hepsi sıfırsa karolar eşit olur. */
  weight?: number;
  /**
   * Lead kartında aşamanın lead'e göre yeri: geçilmiş (soluk pastel, onay işareti), şimdiki (tam renk, hafif gölge),
   * sıradaki (beyaz karo, lacivert çerçeve, "buraya taşı" yazısı), ileride (gri). Verilmezse pastel karo ve renk noktası.
   */
  state?: "past" | "current" | "next" | "future";
};

/**
 * Satış hattı yumuşak karolardan bir şerittir: her aşama kendi renginin pastel tonunda bir karo, genişliği aşamanın
 * taşıdığı işle orantılı. onSelect verilirse karolar düğmedir (ör. lead'i o
 * aşamaya taşı, panoda o sütuna git); düğmenin okunur adı görünen yazıyla başlar, actionHint ardına eklenir.
 * scroll: dar ekranda karolar alt satıra geçmez, tek sırada yana kayar (pano); telefonda da genişlikler tutarla
 * orantılı kalır ve aşama adı kısaltılmaz. fit: her zaman tek sıra, karolar daralır ve yazılar kısaltılır (küçük
 * resimler). İkisi de verilmezse karolar alt satıra geçer.
 */
export function StageFrieze({
  tiles,
  label,
  onSelect,
  actionHint,
  nextLabel,
  disabled,
  size = "md",
  scroll = false,
  fit = false,
}: {
  tiles: FriezeTile[];
  label: string;
  onSelect?: (id: string) => void;
  /** Düğmenin ne yaptığını ekran okuyucuya söyleyen ek (görünen yazının ardından okunur), örn. "sütuna git". */
  actionHint?: (tile: FriezeTile) => string;
  /** Sıradaki aşamanın karosunda görünen eylem yazısı, örn. "Buraya taşı". */
  nextLabel?: string;
  disabled?: (tile: FriezeTile) => boolean;
  size?: "sm" | "md";
  scroll?: boolean;
  fit?: boolean;
}) {
  const total = tiles.reduce((sum, tile) => sum + Math.max(0, tile.weight ?? 0), 0);
  // Boş aşama da görünür kalır: her karoya küçük bir taban pay, kalanı işle orantılı.
  const share = (tile: FriezeTile) => (total > 0 ? Math.max(0, tile.weight ?? 0) / total : 0);
  const grow = (tile: FriezeTile) => (total > 0 ? 1 + share(tile) * tiles.length * 1.5 : 1);
  return (
    <ol aria-label={label} data-frieze className={cn("flex min-w-0 gap-1.5", scroll ? "relative max-sm:overflow-x-auto" : fit ? "" : "flex-wrap")}>
      {tiles.map((tile) => {
        const soft = tile.state === "past" || tile.state === "future";
        const next = tile.state === "next";
        // Aşamalar yumuşak pastel karolardır; adın önündeki nokta aşamanın rengidir. Bulunulan aşama tam renkli,
        // sıradaki beyaz ve lacivert çerçevelidir, geçilen ve ileride olanlar soluk durur.
        const glaze = next
          ? { background: "var(--bg)", color: "var(--accent)", boxShadow: "inset 0 0 0 1.5px var(--accent)" }
          : tile.state === "current"
            ? { background: `var(--stage-strong-${tile.color})`, color: `var(--stage-ink-${tile.color})` }
            : soft
              ? { background: tile.state === "future" ? "var(--surface)" : `color-mix(in oklab, var(--stage-${tile.color}) 70%, var(--bg))`, color: tile.state === "future" ? "var(--text-muted)" : "var(--text)" }
              : { background: `color-mix(in oklab, var(--stage-${tile.color}) 80%, var(--bg))`, color: "var(--text)" };
        const body = (
          <>
            <span className="flex min-w-0 items-center gap-1.5">
              {tile.state === "past" ? (
                <Check aria-hidden className="size-3.5 shrink-0" strokeWidth={2.5} />
              ) : tile.state === undefined ? (
                <span aria-hidden className="size-2 shrink-0 rounded-pill" style={{ background: `var(--stage-strong-${tile.color})` }} />
              ) : null}
              <span className={cn("font-semibold", scroll ? "max-sm:whitespace-nowrap sm:truncate" : "truncate")}>{tile.name}</span>
            </span>
            {next && nextLabel ? (
              <span className="flex items-center gap-1 text-xs font-medium">
                {nextLabel}
                <ArrowRight aria-hidden className="size-3.5" />
              </span>
            ) : null}
            {tile.countLabel || tile.total ? (
              <span className="flex min-w-0 items-baseline gap-2 text-xs tabular-nums">
                {tile.countLabel ? <span className="shrink-0">{tile.countLabel}</span> : null}
                {tile.total ? <span className="truncate font-semibold">{tile.total}</span> : null}
              </span>
            ) : null}
            {onSelect && actionHint && !(next && nextLabel) ? <span className="sr-only">{`, ${actionHint(tile)}`}</span> : null}
          </>
        );
        const box = cn(
          "flex h-full w-full min-w-0 flex-col justify-center overflow-hidden rounded-xl px-3 text-left",
          size === "sm" ? "min-h-9 py-1 text-xs" : cn("gap-0.5 text-sm", scroll ? "min-h-10 py-1.5 sm:min-h-14 sm:py-2" : "min-h-14 py-2"),
          // Bulunulan aşama tam renkli karodur; ayrıca hafif bir gölgeyle öne çıkar.
          tile.state === "current" && "shadow-card",
        );
        return (
          <li
            key={tile.id}
            className={cn(
              "flex",
              scroll
                ? // Telefonda sıra yana kayar: her karo tutarıyla orantılı bir taban genişlikle başlar, içeriği kadar açılır.
                  "shrink-0 grow-(--grow) max-sm:min-w-(--tile-w) sm:min-w-36 sm:shrink sm:basis-0"
                : cn("basis-0 grow-(--grow)", fit ? "min-w-0" : size === "sm" ? "min-w-28" : "min-w-36"),
            )}
            style={{ "--grow": grow(tile), "--tile-w": `${Math.round(124 + share(tile) * 150)}px` } as CSSProperties}
          >
            {onSelect ? (
              <button
                type="button"
                aria-current={tile.state === "current" ? "step" : undefined}
                disabled={disabled?.(tile)}
                onClick={() => onSelect(tile.id)}
                className={cn(box, "transition-[filter,box-shadow,background-color] enabled:hover:brightness-95 disabled:cursor-default", next && "enabled:hover:bg-accent-soft!")}
                style={glaze}
              >
                {body}
              </button>
            ) : (
              <div className={box} style={glaze}>
                {body}
              </div>
            )}
          </li>
        );
      })}
    </ol>
  );
}

/* ---------- Pano: aşama sütunu başlığı ---------- */

export function StageHeader({
  name,
  color,
  countLabel,
  total,
}: {
  name: string;
  color: StageColor;
  /** Örn. "12 lead". */
  countLabel: string;
  /** Örn. "₺184.500". */
  total?: string;
}) {
  // Üstte ad ve toplam, altında aşamanın renginde ince bir şerit (tanıtım sayfasındaki pano ekranıyla aynı).
  return (
    <header className="flex min-w-0 flex-col gap-2 px-1 pt-1 pb-1.5">
      <div className="flex min-w-0 items-baseline gap-2">
        <h2 className="min-w-0 truncate text-sm font-semibold text-fg">{name}</h2>
        <span className="shrink-0 text-xs text-muted tabular-nums">{countLabel}</span>
        {total ? <span className="ml-auto shrink-0 text-xs font-semibold text-fg tabular-nums">{total}</span> : null}
      </div>
      <span aria-hidden className="h-1 rounded-pill" style={{ background: `var(--stage-strong-${color})` }} />
    </header>
  );
}

/* ---------- Pano: lead kartı ---------- */

/** Kartta seçilen ek bilgi: telefon, e-posta, kaynak ya da özel alan. Simgeli satırlarda ad yalnız ekran okuyucuya söylenir. */
export type LeadCardDetail = { key: string; label: string; value: string; icon?: ReactNode; showLabel?: boolean };

export type LeadCardProps = {
  name: string;
  /** Kişinin adı. */
  contact?: string;
  /** Kişinin şirketi; kişinin yanında soluk yazılır. */
  company?: string;
  /** Karttaki küçük avatarın baş harfleri bu addan gelir (kişi adı). Verilmezse lead adı kullanılır. */
  avatarName?: string;
  price?: string;
  lastMessage?: string;
  time?: string;
  tags?: Array<{ label: string; color?: StageColor }>;
  unread?: number;
  /** Örn. "2 okunmamış mesaj". unread varsa zorunlu. */
  unreadLabel?: string;
  /** Planlı görev yoksa gösterilecek uyarı, örn. "Görev yok". */
  noTaskLabel?: string;
  owner?: string;
  /** Kullanıcının kartta görmek istediği ek bilgiler (pano ayarı). */
  details?: LeadCardDetail[];
  locale?: string;
  dragging?: boolean;
  /** Verilirse ad bağlantı olur ve kartın tamamı tıklanabilir. */
  href?: string;
  /** Sağ üst köşe: kart menüsü gibi eylemler. */
  actions?: ReactNode;
};

export function LeadCard({
  name,
  contact,
  company,
  avatarName,
  price,
  lastMessage,
  time,
  tags,
  unread = 0,
  unreadLabel = "",
  noTaskLabel,
  owner,
  details,
  locale,
  dragging = false,
  href,
  actions,
}: LeadCardProps) {
  // Üstte lead'in adı, altında kimle; ortada son mesaj ve etiketler; en altta tutar, süre ve sorumlu.
  return (
    <article
      className={cn(
        "group relative flex flex-col gap-2 rounded-xl bg-bg p-3 shadow-card transition-shadow hover:shadow-lift",
        dragging && "rotate-[1.5deg] shadow-lift",
      )}
    >
      <div className={cn("flex flex-col gap-1", actions ? "pr-6" : null)}>
        <h3 className="text-sm leading-snug font-semibold break-words text-fg">
          {href ? (
            // after: bağlantının tıklama alanını kartın tamamına yayar.
            <Link href={href} draggable={false} className="rounded-sm decoration-border-input underline-offset-2 after:absolute after:inset-0 after:rounded-xl hover:underline">
              {name}
            </Link>
          ) : (
            name
          )}
        </h3>
        {contact || company ? (
          <p className="flex min-w-0 items-center gap-1.5 text-xs text-muted">
            {contact ? <Avatar name={avatarName || contact} size="xs" locale={locale} decorative /> : null}
            <span className="min-w-0 truncate">
              {contact ? <span className="font-medium text-fg/80">{contact}</span> : null}
              {contact && company ? <span aria-hidden>, </span> : null}
              {company}
            </span>
          </p>
        ) : null}
      </div>
      {details?.length ? (
        <dl className="flex flex-col gap-1 text-xs">
          {details.map((detail) => (
            <div key={detail.key} className="flex min-w-0 items-center gap-1.5 text-muted [&_svg]:size-3.5 [&_svg]:shrink-0">
              {detail.icon ? (
                <span aria-hidden className="flex">
                  {detail.icon}
                </span>
              ) : null}
              <dt className={detail.showLabel ? "shrink-0" : "sr-only"}>
                {detail.label}
                {detail.showLabel ? ":" : null}
              </dt>
              <dd className="min-w-0 truncate text-fg/85">{detail.value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      {lastMessage || unread > 0 ? (
        <div className="flex items-start gap-2 rounded-lg bg-surface px-2 py-1.5">
          <MessageSquareText aria-hidden className={cn("mt-px size-3.5 shrink-0", unread > 0 ? "text-fg" : "text-muted")} />
          <p className={cn("line-clamp-2 min-w-0 flex-1 text-xs leading-snug", unread > 0 ? "font-medium text-fg" : "text-muted")}>{lastMessage}</p>
          <CountBadge count={unread} label={unreadLabel} />
        </div>
      ) : null}
      {tags?.length ? (
        <div className="flex flex-wrap gap-1">
          {tags.map((tag) => (
            <Tag key={tag.label} color={tag.color}>
              {tag.label}
            </Tag>
          ))}
        </div>
      ) : null}
      {price || noTaskLabel || time || owner ? (
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-semibold text-fg tabular-nums">{price}</span>
          <span className="flex items-center gap-2 text-xs text-muted">
            {noTaskLabel ? (
              <span className="inline-flex items-center gap-1 font-medium text-warning">
                <TriangleAlert aria-hidden className="size-3" />
                {noTaskLabel}
              </span>
            ) : null}
            {time ? <span className="tabular-nums">{time}</span> : null}
            {owner ? <Avatar name={owner} size="sm" locale={locale} /> : null}
          </span>
        </div>
      ) : null}
      {actions ? <div className="absolute top-1.5 right-1.5 z-10">{actions}</div> : null}
    </article>
  );
}

/* ---------- Gelen kutusu: konuşma satırı ---------- */

export function ConversationItem({
  name,
  channel,
  channelIcon,
  preview,
  time,
  unread = 0,
  unreadLabel = "",
  selected = false,
  locale,
  onClick,
}: {
  name: string;
  channel: string;
  /** Kanalın küçük işareti (süs). */
  channelIcon?: ReactNode;
  preview: string;
  time: string;
  unread?: number;
  unreadLabel?: string;
  selected?: boolean;
  locale?: string;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={selected ? "true" : undefined}
      className={cn(
        "relative flex w-full items-start gap-3 rounded-lg px-3 py-2.5 text-left transition-colors",
        selected ? "bg-accent-soft" : "hover:bg-surface",
      )}
    >
      <span className="relative shrink-0">
        <Avatar name={name} locale={locale} decorative />
        {channelIcon ? <span className="absolute -right-1.5 -bottom-1 flex size-4 items-center justify-center rounded-pill bg-bg [&_svg]:size-3">{channelIcon}</span> : null}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex items-baseline justify-between gap-2">
          <span className={cn("truncate text-sm text-fg", unread > 0 ? "font-semibold" : "font-medium")}>{name}</span>
          <span className={cn("shrink-0 text-xs tabular-nums", unread > 0 ? "font-semibold text-fg" : "text-muted")}>{time}</span>
        </span>
        <span className="flex items-center justify-between gap-2">
          <span className={cn("truncate text-sm", unread > 0 ? "text-fg" : "text-muted")}>{preview}</span>
          <CountBadge count={unread} label={unreadLabel} />
        </span>
        <span className="text-xs text-muted">{channel}</span>
      </span>
    </button>
  );
}

/* ---------- Yazışma: mesaj balonu ---------- */

export type MessageStatus = "queued" | "sent" | "delivered" | "read" | "failed";

function StatusIcon({ status, label }: { status: MessageStatus; label: string }) {
  const icon: Record<MessageStatus, ReactNode> = {
    queued: <Clock aria-hidden className="size-3" />,
    sent: <Check aria-hidden className="size-3" />,
    delivered: <CheckCheck aria-hidden className="size-3" />,
    read: <CheckCheck aria-hidden className="size-3 text-info" />,
    failed: <CircleAlert aria-hidden className="size-3 text-danger" />,
  };
  return (
    <span className="inline-flex items-center">
      {icon[status]}
      <span className="sr-only">{label}</span>
    </span>
  );
}

export function MessageBubble({
  direction,
  time,
  status,
  statusLabel = "",
  author,
  failure,
  action,
  attachment,
  children,
}: {
  direction: "in" | "out";
  time: string;
  /** Yalnız giden mesajlarda. */
  status?: MessageStatus;
  /** Durumun okunur adı, örn. "Okundu". status varsa zorunlu. */
  statusLabel?: string;
  /** Mesajı yazan: giden mesajda kullanıcı ya da bot (görünür), gelen mesajda müşteri (yalnız ekran okuyucuya). */
  author?: string;
  /** Gönderilemediyse neden, örn. "kişi botu engellemiş". */
  failure?: string;
  /** Gönderilemeyen mesajın altındaki eylem, örn. "Yeniden dene" düğmesi. */
  action?: ReactNode;
  /** Ek: görsel önizlemeyle, dosya adı ve boyutuyla gösterilir. label görselde bağlantının okunur adı, dosyada adın ardından okunan eylemdir. */
  attachment?: { url: string; name: string; size: string; picture: boolean; label: string };
  children: ReactNode;
}) {
  const out = direction === "out";
  return (
    <div className={cn("flex", out ? "justify-end" : "justify-start")}>
      <div
        className={cn(
          "flex max-w-[75%] flex-col gap-0.5 rounded-xl px-3.5 py-2 shadow-xs",
          out ? "rounded-br-sm bg-bubble-out" : "rounded-bl-sm border bg-bubble-in",
        )}
      >
        {/* Gelen mesajın kimden olduğu konumdan ve renkten anlaşılır; ekran okuyucu için adı ayrıca söylenir. */}
        {author ? <p className={out ? "text-xs font-semibold text-muted" : "sr-only"}>{author}</p> : null}
        {attachment ? (
          attachment.picture ? (
            <a href={attachment.url} target="_blank" rel="noopener" aria-label={attachment.label} className="mt-0.5 block w-fit rounded-sm">
              {/* Oturumla korunan adres: Next görsel iyileştirmesi kullanılmaz. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={attachment.url} alt={attachment.name} loading="lazy" className="max-h-60 max-w-full rounded-sm border bg-bg object-contain" />
            </a>
          ) : (
            <a
              href={attachment.url}
              download={attachment.name}
              className="mt-0.5 flex min-w-0 items-center gap-2.5 rounded-md border bg-bg px-2.5 py-2 text-sm text-fg transition-colors hover:bg-surface"
            >
              <FileText aria-hidden className="size-5 shrink-0 text-muted" />
              <span className="flex min-w-0 flex-col">
                <span className="truncate font-medium">{attachment.name}</span>
                <span className="text-xs text-muted tabular-nums">{attachment.size}</span>
              </span>
              {/* Okunur ad görünen yazıyla başlar; ne yaptığı ardından söylenir. */}
              <span className="sr-only">{`, ${attachment.label}`}</span>
            </a>
          )
        ) : null}
        {children ? <p className="text-sm leading-relaxed break-words whitespace-pre-wrap text-fg">{children}</p> : null}
        <p className="flex items-center justify-end gap-1 text-2xs font-normal text-muted tabular-nums">
          <time>{time}</time>
          {out && status ? <StatusIcon status={status} label={statusLabel} /> : null}
        </p>
        {status === "failed" ? (
          <p className="text-xs text-danger">
            {statusLabel}
            {failure ? `: ${failure}` : null}
          </p>
        ) : null}
        {status === "failed" && action ? <div className="flex justify-end">{action}</div> : null}
      </div>
    </div>
  );
}
