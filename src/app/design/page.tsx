import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { CircleCheck, Inbox, Info, Plus, SendHorizontal, TriangleAlert } from "lucide-react";
import tokens from "../../../replica/design/tokens.json";
import { Logo } from "@/components/brand/logo";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { ConversationItem, LeadCard, MessageBubble, StageHeader } from "@/components/ui/crm";
import { EmptyState, Notice, Skeleton, Spinner } from "@/components/ui/feedback";
import { Badge, CountBadge, Tag, type StageColor } from "@/components/ui/tag";
import { ChannelIcon } from "@/features/chat/channel-icon";
import { tr } from "@/i18n/tr";
import { AccessDemo, FormDemo, LoadingButtonDemo, OverlayDemo, RecordDemo, TagDemo, ToolbarDemo } from "./demos";

export const metadata: Metadata = { title: `Tasarım sistemi · ${tr.app.name}` };

// Yalnız geliştirme içindir; üretim derlemesinde 404 döner. Kurallar: replica/design/lagun.md.

const colorRoles = Object.entries(tokens.color).flatMap(([name, value]) =>
  typeof value === "string" ? [{ name, value }] : Object.entries(value).map(([step, hex]) => ({ name: `${name}-${step}`, value: hex })),
);

// Renkler rollerine göre öbeklenir; aşama paleti ayrı gösterildiği için burada yoktur.
const colorGroups: Array<{ title: string; names: string[] }> = [
  { title: "Zemin ve çizgi", names: ["bg", "canvas", "surface", "surface-strong", "border", "border-strong", "border-input"] },
  { title: "Metin ve vurgu", names: ["text", "text-muted", "accent", "accent-hover", "accent-soft", "accent-bright", "on-accent", "focus", "focus-inverse"] },
  { title: "Durum", names: ["success", "success-soft", "warning", "warning-soft", "danger", "danger-soft", "on-danger", "info", "info-soft"] },
];
const grouped = new Set(colorGroups.flatMap((group) => group.names));
const otherColors = colorRoles.filter((role) => !grouped.has(role.name) && !role.name.startsWith("stage"));
const stages = [1, 2, 3, 4, 5, 6, 7, 8] as const;

const sections = [
  { id: "renk", title: "Renk" },
  { id: "yazi", title: "Yazı" },
  { id: "kose", title: "Köşe ve gölge" },
  { id: "dugme", title: "Düğme ve araç çubuğu" },
  { id: "form", title: "Form alanları" },
  { id: "kayit", title: "Kayıt paneli" },
  { id: "etiket", title: "Etiket, rozet, avatar" },
  { id: "geri-bildirim", title: "Geri bildirim" },
  { id: "katman", title: "Pencere, menü, sekme" },
  { id: "pano", title: "Pano" },
  { id: "gelen-kutusu", title: "Gelen kutusu" },
  { id: "yetki", title: "Yetki hücresi" },
] as const;

type SectionId = (typeof sections)[number]["id"];

function Section({ id, note, children }: { id: SectionId; note?: string; children: ReactNode }) {
  const title = sections.find((section) => section.id === id)!.title;
  return (
    <section id={id} aria-labelledby={`${id}-baslik`} className="flex scroll-mt-6 flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h2 id={`${id}-baslik`} className="text-base font-semibold text-fg">
          {title}
        </h2>
        {note ? <p className="max-w-2xl text-sm text-muted">{note}</p> : null}
      </div>
      {children}
    </section>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2.5">
      <p className="text-sm text-muted">{label}</p>
      <div className="flex flex-wrap items-center gap-3">{children}</div>
    </div>
  );
}

function Swatch({ name, value }: { name: string; value: string }) {
  return (
    <li className="flex min-w-0 flex-col gap-1.5">
      <span className="h-12 rounded-lg border" style={{ background: `var(--${name})` }} />
      <span className="truncate text-xs text-fg">{name}</span>
      <span className="text-xs font-normal text-muted tabular-nums">{value}</span>
    </li>
  );
}

export default function DesignPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    // Sayfa uygulamanın kabuğu gibi kurulur: gri çerçeve, solda içindekiler, sağda beyaz sayfa.
    <div className="flex min-h-dvh bg-canvas">
      <aside className="sticky top-0 hidden h-dvh w-(--layout-sidebar) shrink-0 flex-col gap-6 px-3 py-4 lg:flex">
        <div className="px-2.5">
          <Logo />
        </div>
        <nav aria-label="Bölümler">
          <ul className="flex flex-col gap-px">
            {sections.map((section) => (
              <li key={section.id}>
                <a href={`#${section.id}`} className="flex h-8 items-center rounded-md px-2.5 text-sm font-medium text-fg/80 transition-colors hover:bg-surface-strong hover:text-fg">
                  {section.title}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </aside>

      <div className="m-1.5 min-w-0 flex-1 rounded-xl bg-bg shadow-panel md:m-2 lg:ml-0">
        <main className="mx-auto flex max-w-5xl flex-col gap-14 px-4 py-8 md:px-10 md:py-10">
          <header className="flex flex-col gap-2">
            <h1 className="font-display text-2xl text-fg">Tasarım sistemi</h1>
            <p className="max-w-2xl text-base text-pretty text-muted">
              Lagün dili: sakin, aydınlık, ayrıntısı özenli bir çalışma aracı. Değerler replica/design/tokens.json dosyasından gelir;
              kurallar replica/design/lagun.md içinde.
            </p>
          </header>

          <Section id="renk" note="Bileşenler rengin adını değil rolünü kullanır. Vurgu rengi yalnız birincil düğmede, odakta ve küçük göstergelerde durur.">
            <div className="flex flex-col gap-8">
              {colorGroups.map((group) => (
                <div key={group.title} className="flex flex-col gap-3">
                  <h3 className="text-sm font-medium text-fg">{group.title}</h3>
                  <ul className="grid grid-cols-2 gap-x-3 gap-y-4 sm:grid-cols-4 lg:grid-cols-6">
                    {group.names.map((name) => (
                      <Swatch key={name} name={name} value={colorRoles.find((role) => role.name === name)?.value ?? ""} />
                    ))}
                  </ul>
                </div>
              ))}
              <div className="flex flex-col gap-3">
                <h3 className="text-sm font-medium text-fg">Aşama paleti</h3>
                <p className="max-w-2xl text-sm text-muted">Ürünün imzası: pano sütunu açık tonla boyanır, başlıktaki nokta ve şerit koyu tondadır. Avatarlar da bu paletten renk alır.</p>
                <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {stages.map((step) => (
                    <li key={step} className="flex flex-col gap-2 rounded-xl p-3" style={{ background: `var(--stage-${step})` }}>
                      <span className="flex items-center gap-2 text-sm font-semibold text-fg">
                        <span aria-hidden className="size-2 rounded-pill" style={{ background: `var(--stage-strong-${step})` }} />
                        Aşama {step}
                      </span>
                      <span aria-hidden className="h-0.5 rounded-pill" style={{ background: `var(--stage-strong-${step})` }} />
                      <span className="text-xs text-fg/80 tabular-nums">{tokens.color.stage[String(step) as keyof typeof tokens.color.stage]}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="flex flex-col gap-3">
                <h3 className="text-sm font-medium text-fg">Diğer</h3>
                <ul className="grid grid-cols-2 gap-x-3 gap-y-4 sm:grid-cols-4 lg:grid-cols-6">
                  {otherColors.map((role) => (
                    <Swatch key={role.name} name={role.name} value={role.value} />
                  ))}
                </ul>
              </div>
            </div>
          </Section>

          <Section id="yazi" note="Tek aile: Instrument Sans. Arayüzün varsayılanı sm (14 piksel). Başlıklar cümle düzeninde; büyük harf etiket yok.">
            <div className="flex flex-col divide-y rounded-xl border">
              {Object.entries(tokens.type).map(([name, spec]) => (
                <div key={name} className="flex items-baseline gap-4 px-4 py-3">
                  <span className="flex w-24 shrink-0 flex-col">
                    <span className="text-xs text-fg">{name}</span>
                    <span className="text-xs font-normal text-muted tabular-nums">
                      {spec.size}/{spec.line}
                    </span>
                  </span>
                  <span
                    className="min-w-0 truncate text-fg"
                    style={{ fontSize: `var(--text-${name})`, lineHeight: `var(--text-${name}--line-height)`, fontWeight: `var(--text-${name}--font-weight)` }}
                  >
                    Işıl&apos;ın siparişi yarın öğleden sonra teslim edilecek
                  </span>
                </div>
              ))}
            </div>
          </Section>

          <Section id="kose" note="Düğme ve girdi md, kart lg, büyük kutu ve sayfa xl. Gölge azdır: kartta card, üstüne gelince lift.">
            <div className="flex flex-wrap items-end gap-6">
              {Object.entries(tokens.radius).map(([name, value]) => (
                <div key={name} className="flex flex-col items-center gap-1.5">
                  <span className="size-14 border border-border-strong bg-surface" style={{ borderRadius: `var(--radius-${name})` }} />
                  <span className="text-xs text-fg">{name}</span>
                  <span className="text-xs font-normal text-muted tabular-nums">{value}</span>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap items-end gap-6 rounded-xl bg-surface p-6">
              {Object.keys(tokens.shadow).map((name) => (
                <div key={name} className="flex flex-col items-center gap-2">
                  <span className="size-16 rounded-lg bg-bg" style={{ boxShadow: `var(--shadow-${name})` }} />
                  <span className="text-xs text-fg">{name}</span>
                </div>
              ))}
            </div>
          </Section>

          <Section id="dugme" note="Varsayılan ikincildir. Bir ekranda tek birincil düğme olur. Düğme yazısının sonuna ok eklenmez.">
            <Row label="Çeşitler">
              <Button variant="primary">Lead ekle</Button>
              <Button variant="secondary">Dışa aktar</Button>
              <Button variant="ghost">Vazgeç</Button>
              <Button variant="danger">Sil</Button>
            </Row>
            <Row label="Boyutlar: sm 32, md 36, lg 44">
              <Button size="sm">Küçük</Button>
              <Button size="md">Orta</Button>
              <Button size="lg">Büyük</Button>
              <Button variant="primary" icon={<Plus aria-hidden />}>
                Simgeli
              </Button>
              <Button iconOnly aria-label="Lead ekle">
                <Plus aria-hidden />
              </Button>
            </Row>
            <Row label="Durumlar">
              <Button variant="primary" disabled>
                Devre dışı
              </Button>
              <Button variant="primary" loading>
                Kaydediliyor
              </Button>
              <LoadingButtonDemo />
            </Row>
            <div className="flex flex-col gap-2.5">
              <p className="text-sm text-muted">Araç çubuğu: arama, hızlı süzgeç (ToggleButton) ve bölümlü seçim</p>
              <ToolbarDemo />
            </div>
          </Section>

          <Section id="form" note="Etiket her zaman görünür. Girdi çerçevesi border-input (3:1); odakta vurgu çerçeve ve yumuşak hale. Hata alanın altında metinle söylenir.">
            <FormDemo />
          </Section>

          <Section id="kayit" note="Solda soluk etiket (7rem), sağda çerçevesiz denetim. Üstüne gelince hafif gri, odakta normal kutu.">
            <RecordDemo />
          </Section>

          <Section id="etiket">
            <Row label="Etiketler (kaldırılabilir)">
              <TagDemo />
            </Row>
            <Row label="Aşama paletinden etiketler">
              {stages.map((color) => (
                <Tag key={color} color={color}>
                  Renk {color}
                </Tag>
              ))}
            </Row>
            <Row label="Durum rozetleri ve sayaç">
              <Badge>Taslak</Badge>
              <Badge tone="success" icon={<CircleCheck aria-hidden />}>
                Bağlı
              </Badge>
              <Badge tone="warning">Onay bekliyor</Badge>
              <Badge tone="danger">Bağlantı koptu</Badge>
              <Badge tone="info">Deneme sürümü</Badge>
              <CountBadge count={3} label="3 okunmamış mesaj" />
              <CountBadge count={128} label="128 okunmamış mesaj" />
            </Row>
            <Row label="Avatar: xs 16, sm 24, md 32, lg 40">
              <Avatar name="ışıl ince" size="xs" locale="tr" />
              <Avatar name="Ece Kara" size="sm" locale="tr" />
              <Avatar name="Deniz Arslan" size="md" locale="tr" />
              <Avatar name="Kuzey Mobilya" size="lg" locale="tr" />
            </Row>
          </Section>

          <Section id="geri-bildirim" note="Boş, yükleniyor ve hata durumları her ekranda aynı kalıbı kullanır.">
            <div className="grid gap-6 md:grid-cols-2">
              <div className="rounded-xl border">
                <EmptyState
                  icon={<Inbox />}
                  title="Planlı görev yok"
                  body="Bu lead için bir sonraki adımı belirleyin; unutulmasın."
                  action={
                    <Button variant="primary" size="sm" icon={<Plus aria-hidden />}>
                      Görev ekle
                    </Button>
                  }
                />
              </div>
              <div className="flex flex-col gap-3">
                <Spinner label="Mesajlar yükleniyor" />
                <div aria-busy className="flex flex-col gap-2 rounded-xl border p-3">
                  <Skeleton className="h-4 w-2/3" />
                  <Skeleton className="h-4 w-1/2" />
                  <Skeleton className="h-8 w-full" />
                </div>
                <Notice tone="info" icon={<Info aria-hidden />}>
                  Bu müşteriyle son yazışmanın üzerinden 24 saat geçti. Yalnız onaylı şablon gönderebilirsiniz.
                </Notice>
                <Notice tone="warning" icon={<TriangleAlert aria-hidden />}>
                  Lead limitinin yüzde 90&apos;ına ulaştınız.
                </Notice>
                <Notice tone="danger" icon={<TriangleAlert aria-hidden />}>
                  Mesaj gönderilemedi. Kanal bağlantısını denetleyin.
                </Notice>
                <Notice tone="success" icon={<CircleCheck aria-hidden />}>
                  Telegram botu bağlandı.
                </Notice>
              </div>
            </div>
          </Section>

          <Section id="katman" note="Klavyeyle deneyin: Tab, Enter, ok tuşları, Esc.">
            <OverlayDemo />
          </Section>

          <Section id="pano" note="Sütun 276 piksel, aşamanın açık tonuyla boyanmış rounded-xl şerit. Kart beyaz, rounded-lg; üstüne gelince lift gölgesi.">
            <div className="flex items-start gap-3 overflow-x-auto rounded-xl border p-3">
              {(
                [
                  { name: "Gelen talepler", color: 8, count: "1 lead", total: undefined },
                  { name: "Görüşme", color: 2, count: "2 lead", total: "₺96.000" },
                  { name: "Teklif", color: 3, count: "1 lead", total: "₺18.500" },
                ] as Array<{ name: string; color: StageColor; count: string; total?: string }>
              ).map((column, index) => (
                <div
                  key={column.name}
                  className="flex w-(--layout-board-column) shrink-0 flex-col gap-2 rounded-xl p-2"
                  style={{ background: `color-mix(in oklab, var(--stage-${column.color}) 24%, var(--surface))` }}
                >
                  <StageHeader name={column.name} color={column.color} countLabel={column.count} total={column.total} />
                  {index === 0 ? (
                    <LeadCard name="Telegram talebi" contact="Elif Kaya" lastMessage="Merhaba, mutfak dolabı için fiyat alabilir miyim?" time="2 dk" unread={2} unreadLabel="2 okunmamış mesaj" locale="tr" />
                  ) : null}
                  {index === 1 ? (
                    <>
                      <LeadCard
                        name="Mutfak yenileme"
                        contact="Deniz Arslan"
                        company="Kuzey Mobilya"
                        price="₺64.000"
                        lastMessage="Ölçüleri yarın gönderiyorum."
                        time="1 sa"
                        tags={[{ label: "VIP", color: 5 }, { label: "Bayi" }]}
                        owner="Ada Er"
                        locale="tr"
                      />
                      <LeadCard name="Ofis masaları" contact="Mert Demir" price="₺32.000" time="3 g" noTaskLabel="Görev yok" owner="Bora Şahin" locale="tr" />
                    </>
                  ) : null}
                  {index === 2 ? <LeadCard name="Çok uzun bir lead adı, altmış karakteri geçince kart taşmadan alt satıra geçer" price="₺18.500" time="5 g" owner="Ada Er" locale="tr" dragging /> : null}
                </div>
              ))}
            </div>
          </Section>

          <Section id="gelen-kutusu" note="Liste 344 piksel; avatarın köşesinde kanal işareti. Giden mesajda teslim durumu simge ve okunur metinle verilir.">
            <div className="grid grid-cols-1 overflow-hidden rounded-xl border md:grid-cols-[var(--layout-inbox-list)_minmax(0,1fr)]">
              <div className="flex min-w-0 flex-col gap-0.5 border-b p-2 md:border-r md:border-b-0">
                <ConversationItem name="Elif Kaya" channel="Telegram" channelIcon={<ChannelIcon kind="telegram" />} preview="Merhaba, mutfak dolabı için fiyat alabilir miyim?" time="14:02" unread={2} unreadLabel="2 okunmamış mesaj" locale="tr" />
                <ConversationItem name="Deniz Arslan" channel="Site sohbeti" channelIcon={<ChannelIcon kind="livechat" />} preview="Ölçüleri yarın gönderiyorum." time="13:10" selected locale="tr" />
                <ConversationItem name="Mert Demir" channel="Telegram" channelIcon={<ChannelIcon kind="telegram" />} preview="Teşekkürler, haber bekliyorum." time="Salı" locale="tr" />
              </div>
              <div className="flex min-w-0 flex-col bg-surface">
                <div className="flex flex-col gap-3 p-4">
                  <MessageBubble direction="in" time="13:02">
                    Merhaba, geçen hafta konuştuğumuz mutfak için ölçü almaya ne zaman gelebilirsiniz?
                  </MessageBubble>
                  <MessageBubble direction="out" time="13:05" status="read" statusLabel="Okundu" author="Ada Er">
                    Merhaba Deniz Hanım, perşembe 10:00 uygun mu?
                  </MessageBubble>
                  <MessageBubble direction="in" time="13:10">
                    Ölçüleri yarın gönderiyorum.
                  </MessageBubble>
                  <MessageBubble direction="out" time="13:11" status="delivered" statusLabel="İletildi" author="Ada Er">
                    Harika, bekliyorum.
                  </MessageBubble>
                  <MessageBubble direction="out" time="13:12" status="failed" statusLabel="Gönderilemedi" failure="kanal şu an çok yoğun" author="Ada Er">
                    Teklif dosyası ekte.
                  </MessageBubble>
                </div>
                <div className="flex items-end gap-2 border-t bg-bg p-3">
                  <label htmlFor="design-composer" className="sr-only">
                    Mesaj yazın
                  </label>
                  <textarea
                    id="design-composer"
                    rows={1}
                    placeholder="Mesaj yazın"
                    className="min-h-9 flex-1 resize-none rounded-md border border-border-input bg-bg px-3 py-2 text-sm text-fg placeholder:text-muted"
                  />
                  <Button variant="primary" iconOnly aria-label="Gönder">
                    <SendHorizontal aria-hidden />
                  </Button>
                </div>
              </div>
            </div>
          </Section>

          <Section id="yetki" note="Dört düzey: yok, yalnız sorumlu olduğu, grubunun, tümü. Renk düzeyi destekler; düzey her zaman yazıyla okunur.">
            <div className="max-w-md rounded-xl border p-4">
              <AccessDemo />
            </div>
          </Section>
        </main>
      </div>
    </div>
  );
}
