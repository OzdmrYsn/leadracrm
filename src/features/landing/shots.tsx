import type { ReactNode } from "react";
import { BarChart3, CalendarDays, Check, Home, Inbox, Kanban, Paperclip, Plus, Search, SendHorizontal, Settings, Users, Zap } from "lucide-react";
import { LogoMark } from "@/components/brand/logo";
import { Avatar } from "@/components/ui/avatar";
import { cn } from "@/components/ui/cn";
import type { StageColor } from "@/components/ui/tag";
import { BRAND_MARKS } from "@/features/sources/brand-marks";

// Tanıtım sayfasının ürün görselleri: uygulamanın ekranlarından sadeleştirilmiş kesitler. İçlerindeki kişiler, işler ve
// tutarlar örnektir (sayfa bunu yazar). Her görsel ekran okuyucuya tek bir resim olarak, alt metniyle okunur.

type Channel = "whatsapp" | "instagram" | "telegram" | "messenger" | "viber";

/** Kanalın küçük işareti: beyaz yuvarlak içinde markanın kendi renginde tek renk işareti. */
export function ChannelDot({ channel, className }: { channel: Channel; className?: string }) {
  const mark = BRAND_MARKS[channel];
  return (
    <span aria-hidden className={cn("flex size-5 shrink-0 items-center justify-center rounded-pill bg-bg shadow-[0_0_0_1.5px_var(--bg)]", className)}>
      <svg viewBox="0 0 24 24" className="size-3.5" fill={mark.hex}>
        <path d={mark.path} />
      </svg>
    </span>
  );
}

const RAIL = [Home, Inbox, Kanban, CalendarDays, Users, Zap, BarChart3] as const;

/** Uygulama penceresi: solda dar menü şeridi, sağda ekranın kendisi. */
function Window({ alt, active, children, className }: { alt: string; active: number; children: ReactNode; className?: string }) {
  return (
    <div role="img" aria-label={alt} className={cn("overflow-hidden rounded-2xl bg-bg text-left text-mkt-ink shadow-mkt select-none", className)}>
      <div inert className="flex h-full">
        <div className="hidden w-14 shrink-0 flex-col items-center gap-1.5 border-r border-mkt-line py-3 sm:flex">
          <LogoMark className="mb-2 size-7 text-mkt-ink" />
          {RAIL.map((Icon, index) => (
            <span key={index} className={cn("flex size-9 items-center justify-center rounded-xl", index === active ? "bg-mkt-mint-card text-mkt-green" : "text-mkt-ink-soft")}>
              <Icon className="size-[18px]" strokeWidth={1.8} />
            </span>
          ))}
          <span className="mt-auto flex size-9 items-center justify-center rounded-xl text-mkt-ink-soft">
            <Settings className="size-[18px]" strokeWidth={1.8} />
          </span>
        </div>
        <div className="flex min-w-0 flex-1 flex-col">{children}</div>
      </div>
    </div>
  );
}

function Toolbar({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-mkt-line px-5">
      <p className="text-[15px] font-semibold">{title}</p>
      <div className="flex items-center gap-2">{children}</div>
    </div>
  );
}

const pillButton = "inline-flex h-8 items-center gap-1.5 rounded-pill bg-mkt-ink px-3.5 text-xs font-semibold text-mkt-on-ink";

/* ---------- Gelen kutusu ---------- */

const CHATS: Array<{ name: string; channel: Channel; preview: string; time: string; unread: number }> = [
  { name: "Elif Kaya", channel: "whatsapp", preview: "Ölçü çizimini gönderiyorum", time: "14:02", unread: 2 },
  { name: "Burak Şen", channel: "instagram", preview: "Bu modelin fiyatı nedir?", time: "13:40", unread: 1 },
  { name: "Zeynep Ak", channel: "telegram", preview: "Teslimat ne kadar sürüyor?", time: "12:15", unread: 0 },
  { name: "Mert Demir", channel: "messenger", preview: "Teşekkürler, haber bekliyorum", time: "Dün", unread: 0 },
  { name: "Selin Aksoy", channel: "viber", preview: "Yarın uğrayabilir miyim?", time: "Salı", unread: 0 },
];

export function InboxShot({ alt, className }: { alt: string; className?: string }) {
  return (
    <Window alt={alt} active={1} className={className}>
      <div className="flex min-h-0 flex-1">
        <div className="flex w-full shrink-0 flex-col border-r border-mkt-line md:w-72">
          <Toolbar title="Gelen kutusu">
            <span className="rounded-pill bg-mkt-green-soft px-2 py-0.5 text-xs font-semibold text-mkt-green">3 yeni</span>
          </Toolbar>
          <div className="px-3 pt-3">
            <div className="flex h-9 items-center gap-2 rounded-pill bg-mkt-mint px-3.5 text-xs text-mkt-ink-soft">
              <Search className="size-3.5" />
              Kişi ya da mesaj ara
            </div>
          </div>
          <ul className="flex flex-col gap-0.5 p-2">
            {CHATS.map((chat, index) => (
              <li key={chat.name} className={cn("flex items-center gap-3 rounded-xl px-2.5 py-2.5", index === 0 && "bg-mkt-mint")}>
                <span className="relative shrink-0">
                  <Avatar name={chat.name} size="lg" locale="tr-TR" decorative />
                  <ChannelDot channel={chat.channel} className="absolute -right-1.5 -bottom-1 size-[18px] [&_svg]:size-3" />
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-sm font-semibold">{chat.name}</span>
                    <span className="shrink-0 text-[11px] text-mkt-ink-soft tabular-nums">{chat.time}</span>
                  </span>
                  <span className="flex items-center justify-between gap-2">
                    <span className={cn("truncate text-xs", chat.unread ? "font-medium text-mkt-ink" : "text-mkt-ink-soft")}>{chat.preview}</span>
                    {chat.unread ? (
                      <span className="flex h-[18px] min-w-[18px] shrink-0 items-center justify-center rounded-pill bg-mkt-green px-1 text-[11px] font-semibold text-mkt-on-ink">{chat.unread}</span>
                    ) : null}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </div>
        <div className="hidden min-w-0 flex-1 flex-col bg-mkt-mint/60 md:flex">
          <div className="flex h-14 shrink-0 items-center gap-3 border-b border-mkt-line bg-bg px-5">
            <Avatar name="Elif Kaya" size="md" locale="tr-TR" decorative />
            <span className="flex flex-col">
              <span className="text-sm font-semibold">Elif Kaya</span>
              <span className="flex items-center gap-1 text-[11px] text-mkt-ink-soft">
                <ChannelDot channel="whatsapp" className="size-3.5 [&_svg]:size-3" />
                WhatsApp · Mutfak yenileme
              </span>
            </span>
            <span className="ml-auto rounded-pill border border-mkt-line bg-bg px-3 py-1 text-xs font-medium">Lead&apos;i aç</span>
          </div>
          <div className="flex flex-1 flex-col gap-2.5 px-5 py-4 text-sm">
            <p className="max-w-[70%] self-start rounded-2xl rounded-bl-md bg-bg px-3.5 py-2 shadow-mkt-sm">Merhaba, mutfak dolabı için fiyat alabilir miyim?</p>
            <p className="max-w-[70%] self-end rounded-2xl rounded-br-md bg-mkt-mint-card px-3.5 py-2">Tabii! Ölçüleri paylaşırsanız aynı gün teklif hazırlarız.</p>
            <div className="flex max-w-[70%] flex-col gap-1.5 self-start rounded-2xl rounded-bl-md bg-bg p-1.5 shadow-mkt-sm">
              <span className="flex h-24 w-52 items-end rounded-xl bg-linear-to-br from-mkt-ice-strong to-mkt-mint-strong p-2">
                <span className="rounded-pill bg-bg/90 px-2 py-0.5 text-[11px] font-medium">olcu-cizimi.jpg</span>
              </span>
              <span className="px-2 pb-1">Ölçü çizimini gönderiyorum</span>
            </div>
          </div>
          <div className="flex items-center gap-2 border-t border-mkt-line bg-bg px-4 py-3">
            <span className="flex h-10 flex-1 items-center rounded-pill bg-mkt-mint px-4 text-xs text-mkt-ink-soft">Mesaj yazın</span>
            <span className="flex size-9 items-center justify-center rounded-pill text-mkt-ink-soft">
              <Paperclip className="size-4" />
            </span>
            <span className="flex size-10 items-center justify-center rounded-pill bg-mkt-ink text-mkt-on-ink">
              <SendHorizontal className="size-4" />
            </span>
          </div>
        </div>
      </div>
    </Window>
  );
}

/* ---------- Pano ---------- */

type BoardCard = { name: string; contact: string; price: string; channel?: Channel; tag?: { label: string; color: StageColor }; late?: boolean };
const COLUMNS: Array<{ name: string; color: StageColor; total: string; cards: BoardCard[] }> = [
  {
    name: "İlk temas",
    color: 1,
    total: "₺59.500",
    cards: [
      { name: "Gömme dolap, üç oda", contact: "Okan Tunç", price: "₺41.500", channel: "instagram", tag: { label: "Yeniden arama", color: 2 } },
      { name: "Vestiyer", contact: "Ece Kara", price: "₺18.000", channel: "whatsapp" },
    ],
  },
  {
    name: "Görüşme",
    color: 2,
    total: "₺96.000",
    cards: [
      { name: "Mutfak yenileme", contact: "Elif Kaya", price: "₺64.000", channel: "whatsapp", tag: { label: "VIP", color: 5 } },
      { name: "Ofis masaları", contact: "Mert Demir", price: "₺32.000", channel: "messenger", late: true },
    ],
  },
  {
    name: "Teklif",
    color: 3,
    total: "₺185.000",
    cards: [{ name: "Toplantı odası takımı", contact: "Selin Aksoy", price: "₺185.000", channel: "telegram", tag: { label: "Acil", color: 6 } }],
  },
  {
    name: "Kazanıldı",
    color: 4,
    total: "₺212.000",
    cards: [{ name: "Mağaza raf sistemi", contact: "Kerem Uslu", price: "₺212.000", channel: "viber" }],
  },
];

export function BoardShot({ alt, className }: { alt: string; className?: string }) {
  return (
    <Window alt={alt} active={2} className={className}>
      <Toolbar title="Satış">
        <span className="hidden rounded-pill bg-mkt-mint px-3 py-1 text-xs font-medium text-mkt-ink-soft sm:inline">6 açık lead · ₺340.500</span>
        <span className={pillButton}>
          <Plus className="size-3.5" />
          Lead ekle
        </span>
      </Toolbar>
      <div className="grid flex-1 grid-cols-2 gap-3 bg-mkt-mint/60 p-4 lg:grid-cols-4">
        {COLUMNS.map((column, index) => (
          <div key={column.name} className={cn("flex min-w-0 flex-col gap-2.5", index > 1 && "hidden lg:flex")}>
            <div className="flex flex-col gap-2 px-1">
              <div className="flex items-baseline justify-between gap-2">
                <span className="truncate text-[13px] font-semibold">{column.name}</span>
                <span className="shrink-0 text-xs font-semibold tabular-nums">{column.total}</span>
              </div>
              <span aria-hidden className="h-1 rounded-pill" style={{ background: `var(--stage-strong-${column.color})` }} />
            </div>
            {column.cards.map((card) => (
              <div key={card.name} className="flex flex-col gap-2 rounded-xl bg-bg p-3 shadow-mkt-sm">
                <span className="text-[13px] leading-snug font-semibold">{card.name}</span>
                <span className="flex items-center gap-1.5 text-xs text-mkt-ink-soft">
                  <Avatar name={card.contact} size="xs" locale="tr-TR" decorative />
                  <span className="truncate">{card.contact}</span>
                  {card.channel ? <ChannelDot channel={card.channel} className="ml-auto size-4 [&_svg]:size-3" /> : null}
                </span>
                {card.tag ? (
                  <span className="w-fit rounded-pill px-2 py-0.5 text-[11px] font-medium" style={{ background: `var(--stage-${card.tag.color})`, color: `color-mix(in oklab, var(--stage-strong-${card.tag.color}) 60%, var(--mkt-ink))` }}>
                    {card.tag.label}
                  </span>
                ) : null}
                <span className="flex items-center justify-between">
                  <span className="text-[13px] font-semibold tabular-nums">{card.price}</span>
                  {card.late ? <span className="rounded-pill bg-danger-soft px-2 py-0.5 text-[11px] font-medium text-danger">Görev yok</span> : null}
                </span>
              </div>
            ))}
          </div>
        ))}
      </div>
    </Window>
  );
}

/* ---------- Bugün ---------- */

const TASKS = [
  { text: "Teklif onayını hatırlat", lead: "Toplantı odası takımı", time: "Gecikti", late: true },
  { text: "Ölçü almak için ziyaret", lead: "Mutfak yenileme", time: "10:00" },
  { text: "Yeni kataloğu gönder", lead: "Gömme dolap, üç oda", time: "15:30" },
  { text: "Ödeme planını konuş", lead: "Mağaza raf sistemi", time: "17:00", done: true },
];

export function TodayShot({ alt, className }: { alt: string; className?: string }) {
  return (
    <Window alt={alt} active={0} className={className}>
      <div className="flex flex-1 flex-col gap-4 bg-mkt-mint/60 p-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <span className="flex flex-col">
            <span className="text-lg font-semibold">Günaydın, Ada</span>
            <span className="text-xs text-mkt-ink-soft">Bugün 3 göreviniz ve yanıt bekleyen 2 mesaj var.</span>
          </span>
          <span className="flex gap-2">
            <span className="rounded-xl bg-bg px-3 py-2 shadow-mkt-sm">
              <span className="block text-[11px] text-mkt-ink-soft">Yeni lead</span>
              <span className="text-base font-semibold tabular-nums">12</span>
            </span>
            <span className="rounded-xl bg-bg px-3 py-2 shadow-mkt-sm">
              <span className="block text-[11px] text-mkt-ink-soft">Kazanılan</span>
              <span className="text-base font-semibold tabular-nums">₺212.000</span>
            </span>
          </span>
        </div>
        <div className="grid gap-3 md:grid-cols-5">
          <div className="flex flex-col rounded-2xl bg-bg p-2 shadow-mkt-sm md:col-span-3">
            <span className="px-2.5 pt-1.5 pb-2 text-[13px] font-semibold">Bugün yapılacaklar</span>
            {TASKS.map((task) => (
              <span key={task.text} className="flex items-center gap-3 rounded-xl px-2.5 py-2">
                <span className={cn("flex size-5 shrink-0 items-center justify-center rounded-pill border-[1.5px]", task.done ? "border-mkt-green bg-mkt-green text-mkt-on-ink" : task.late ? "border-danger" : "border-mkt-line")}>
                  {task.done ? <Check className="size-3" strokeWidth={3} /> : null}
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className={cn("truncate text-[13px] font-medium", task.done && "text-mkt-ink-soft line-through")}>{task.text}</span>
                  <span className="truncate text-[11px] text-mkt-ink-soft">{task.lead}</span>
                </span>
                <span className={cn("shrink-0 rounded-pill px-2 py-0.5 text-[11px] font-medium tabular-nums", task.late ? "bg-danger-soft text-danger" : "text-mkt-ink-soft")}>{task.time}</span>
              </span>
            ))}
          </div>
          <div className="hidden flex-col gap-2 rounded-2xl bg-bg p-2 shadow-mkt-sm md:col-span-2 md:flex">
            <span className="px-2.5 pt-1.5 pb-1 text-[13px] font-semibold">Yanıt bekleyenler</span>
            {CHATS.slice(0, 3).map((chat) => (
              <span key={chat.name} className="flex items-center gap-2.5 rounded-xl px-2.5 py-2">
                <span className="relative shrink-0">
                  <Avatar name={chat.name} size="md" locale="tr-TR" decorative />
                  <ChannelDot channel={chat.channel} className="absolute -right-1.5 -bottom-1 size-4 [&_svg]:size-2.5" />
                </span>
                <span className="flex min-w-0 flex-col">
                  <span className="truncate text-xs font-semibold">{chat.name}</span>
                  <span className="truncate text-[11px] text-mkt-ink-soft">{chat.preview}</span>
                </span>
              </span>
            ))}
          </div>
        </div>
      </div>
    </Window>
  );
}

/* ---------- Raporlar ---------- */

const BARS = [3, 5, 4, 6, 4, 7, 9, 6, 8, 7, 10, 8, 11, 12];
const SHARE: Array<{ name: string; color: StageColor; value: number; total: string }> = [
  { name: "İlk temas", color: 1, value: 40, total: "₺59.500" },
  { name: "Görüşme", color: 2, value: 62, total: "₺96.000" },
  { name: "Teklif", color: 3, value: 100, total: "₺185.000" },
];

export function ReportShot({ alt, className }: { alt: string; className?: string }) {
  const max = Math.max(...BARS);
  return (
    <Window alt={alt} active={6} className={className}>
      <Toolbar title="Raporlar">
        <span className="rounded-pill border border-mkt-line px-3 py-1 text-xs font-medium">Son 30 gün</span>
      </Toolbar>
      <div className="flex flex-1 flex-col gap-3 bg-mkt-mint/60 p-4">
        <div className="grid grid-cols-3 gap-3">
          {[
            ["Yeni lead", "48"],
            ["Kazanılan", "₺412.500"],
            ["Kazanma oranı", "%38"],
          ].map(([label, value]) => (
            <span key={label} className="rounded-xl bg-bg px-3.5 py-3 shadow-mkt-sm">
              <span className="block truncate text-[11px] text-mkt-ink-soft">{label}</span>
              <span className="text-lg font-semibold tabular-nums">{value}</span>
            </span>
          ))}
        </div>
        <div className="grid flex-1 gap-3 md:grid-cols-5">
          <div className="flex flex-col gap-3 rounded-2xl bg-bg p-4 shadow-mkt-sm md:col-span-3">
            <span className="text-[13px] font-semibold">Günlük yeni lead</span>
            <span className="flex h-28 items-end gap-1.5">
              {BARS.map((value, index) => (
                <span key={index} className={cn("flex-1 rounded-t-md", index === BARS.length - 1 ? "bg-mkt-green" : "bg-mkt-mint-strong")} style={{ height: `${(value / max) * 100}%` }} />
              ))}
            </span>
          </div>
          <div className="hidden flex-col gap-3 rounded-2xl bg-bg p-4 shadow-mkt-sm md:col-span-2 md:flex">
            <span className="text-[13px] font-semibold">Aşamalara göre</span>
            {SHARE.map((item) => (
              <span key={item.name} className="flex flex-col gap-1">
                <span className="flex justify-between text-[11px]">
                  <span className="text-mkt-ink-soft">{item.name}</span>
                  <span className="font-semibold tabular-nums">{item.total}</span>
                </span>
                <span className="h-2 rounded-pill bg-mkt-mint">
                  <span className="block h-2 rounded-pill" style={{ width: `${item.value}%`, background: `var(--stage-strong-${item.color})` }} />
                </span>
              </span>
            ))}
          </div>
        </div>
      </div>
    </Window>
  );
}
