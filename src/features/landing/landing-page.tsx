import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowDown, Check, ChevronDown } from "lucide-react";
import { LogoMark } from "@/components/brand/logo";
import { cn } from "@/components/ui/cn";
import { PLANNED_SOURCES, READY_SOURCES, type SourceDef } from "@/features/sources/catalog";
import { SourceMark } from "@/features/sources/source-glyph";
import { fill } from "@/i18n/fill";
import { tr } from "@/i18n/tr";
import { LocalProof } from "./local-proof";
import { Pricing } from "./pricing";
import { SetupFlow } from "./setup-flow";
import { BoardShot, ChannelDot, InboxShot, ReportShot, TodayShot } from "./shots";
import { ProductTour } from "./tour";

const t = tr.landing;
const name = tr.app.name;

const container = "mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8";
const sectionTitle = "text-center text-mkt-display-sm text-balance text-mkt-ink md:text-mkt-display";

/** Hap düğmeler: koyu (asıl), degrade (çağrı) ve çizgili (ikincil). En az 44 piksel yüksek. */
const pill = "inline-flex h-12 items-center justify-center gap-2 rounded-pill px-6 text-[15px] font-semibold whitespace-nowrap transition-[background-color,border-color,box-shadow,filter] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mkt-ink";
const pillDark = cn(pill, "bg-mkt-ink text-mkt-on-ink hover:bg-mkt-ink-hover");
const pillGlow = cn(pill, "bg-linear-to-r from-mkt-mint-strong to-mkt-ice-strong text-mkt-ink shadow-mkt-sm hover:brightness-95");
const pillLine = cn(pill, "border-2 border-mkt-ink bg-transparent text-mkt-ink hover:bg-mkt-mint-card");

const textLink = "rounded-sm font-semibold text-mkt-ink underline decoration-mkt-mint-strong decoration-2 underline-offset-4 transition-colors hover:decoration-mkt-ink";

/** Başlığın üstündeki kanal sırası: bağlanan mesajlaşma kanalları, ortadaki biraz büyük. */
const HERO_CHANNELS = ["instagram", "telegram", "whatsapp", "messenger", "viber"] as const;

function Logo({ inverse = false }: { inverse?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2 text-lg font-bold tracking-tight", inverse ? "text-mkt-on-ink" : "text-mkt-ink")}>
      <LogoMark className={cn("size-8", inverse ? "text-mkt-mint-strong" : "text-mkt-ink")} inverse={inverse} />
      {name}
    </span>
  );
}

/* ---------- Özellik satırları: metin kartı ve ürün görseli sırayla yer değiştirir ---------- */

function Row({ index, title, body, visual }: { index: number; title: string; body: string; visual: ReactNode }) {
  const flip = index % 2 === 1;
  const tint = index % 2 === 0 ? "bg-mkt-mint-card" : "bg-mkt-ice";
  return (
    <li className="grid gap-4 lg:grid-cols-12 lg:gap-5">
      <div className={cn("flex flex-col justify-between gap-8 rounded-3xl p-8 lg:col-span-5 lg:p-10", tint, flip && "lg:order-2")}>
        <div className="flex flex-col gap-4">
          <h3 className="text-mkt-title text-balance text-mkt-ink">{title}</h3>
          <p className="text-base leading-relaxed text-pretty text-mkt-ink-soft">{body}</p>
        </div>
        <Link href="/signup" className={cn(textLink, "w-fit text-[15px]")}>
          {t.rows.cta}
        </Link>
      </div>
      <div
        className={cn(
          "relative h-[300px] overflow-hidden rounded-3xl pt-8 pl-8 sm:h-[380px] lg:col-span-7 lg:h-[420px] lg:pt-10 lg:pl-10",
          index % 2 === 0 ? "bg-linear-to-br from-mkt-ice-strong to-mkt-ice" : "bg-linear-to-br from-mkt-mint-strong to-mkt-mint-card",
        )}
      >
        {/* Görsel kartın sağına ve altına taşar: ekranın devamı sezilir. */}
        <div className="h-[340px] w-[760px] max-w-none sm:h-[420px] lg:h-[460px]">{visual}</div>
      </div>
    </li>
  );
}

function SourceItem({ source, planned = false }: { source: SourceDef; planned?: boolean }) {
  return (
    <li className={cn("flex min-w-0 items-center gap-3 rounded-2xl px-4 py-3.5", planned ? "bg-mkt-mint" : "bg-bg shadow-mkt-sm")}>
      <span className={cn(planned && "opacity-60 grayscale")}>
        <SourceMark source={source} size="sm" />
      </span>
      <span className={cn("min-w-0 text-sm leading-tight font-semibold", planned ? "text-mkt-ink-soft" : "text-mkt-ink")}>{tr.sources.items[source.id].name}</span>
    </li>
  );
}

/* ---------- Sayfa ---------- */

export function LandingPage() {
  const anchors = [
    { href: "#nasil", label: t.nav.how },
    { href: "#kurulum", label: t.nav.setup },
    { href: "#kaynaklar", label: t.nav.sources },
    { href: "#fiyatlar", label: t.nav.pricing },
    { href: "#sorular", label: t.nav.faq },
  ];
  // WhatsApp sorusunun hemen ardından bugün bağlanan kanalların sorusu gelir.
  const faq = [...t.faq.items.slice(0, 3), t.faq.extra, ...t.faq.items.slice(3)];
  const rows = [
    { ...t.rows.items[0], visual: <InboxShot alt={t.flow.channels.alt} className="h-full" /> },
    { ...t.rows.items[1], visual: <BoardShot alt={t.features.rows[0].alt} className="h-full" /> },
    { ...t.rows.items[2], visual: <TodayShot alt={t.flow.followUp.alt} className="h-full" /> },
    { ...t.rows.items[3], visual: <ReportShot alt={t.features.rows[2].alt} className="h-full" /> },
  ];

  return (
    <div className="bg-bg font-marketing text-mkt-ink">
      <a href="#icerik" className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-pill focus:bg-bg focus:px-4 focus:py-2 focus:text-sm focus:text-mkt-ink focus:shadow-pop">
        {tr.common.skipToContent}
      </a>
      <header className="border-b border-mkt-line bg-bg">
        <div className={cn(container, "flex h-16 items-center justify-between gap-4 sm:h-[72px]")}>
          <Link href="/" aria-label={fill(tr.auth.home, { name })} className="rounded-sm">
            <Logo />
          </Link>
          <nav aria-label={t.nav.label} className="hidden items-center gap-1 lg:flex">
            {anchors.map((item) => (
              <a key={item.href} href={item.href} className="rounded-pill px-4 py-2 text-[15px] font-medium text-mkt-ink transition-colors hover:bg-mkt-mint">
                {item.label}
              </a>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            <Link href="/login" className={cn(pillLine, "h-11 px-5 max-sm:hidden")}>
              {t.login}
            </Link>
            <Link href="/signup" className={cn(pillDark, "h-11 px-5")}>
              {t.signup}
            </Link>
          </div>
        </div>
      </header>

      <main id="icerik">
        {/* Giriş: ortada tek mesaj, altında ürünün kendisi. Zemin yumuşak bir nane-buz degradesi. */}
        <section aria-labelledby="giris-baslik" className="relative overflow-hidden bg-linear-to-b from-mkt-mint via-bg to-bg">
          <div aria-hidden className="pointer-events-none absolute -top-40 left-1/2 h-[520px] w-[1100px] -translate-x-1/2 rounded-pill bg-radial from-mkt-mint-strong/45 to-transparent to-70% blur-2xl" />
          <div className={cn(container, "relative flex flex-col items-center gap-7 pt-12 pb-16 text-center sm:pt-16 lg:pt-20 lg:pb-24")}>
            <ul aria-label={t.hero.channels} className="flex items-center gap-2.5">
              {HERO_CHANNELS.map((channel, index) => (
                <li key={channel} className={cn("flex items-center justify-center rounded-2xl bg-bg shadow-mkt-sm", index === 2 ? "size-14" : "size-11")}>
                  <ChannelDot channel={channel} className={cn("bg-transparent shadow-none", index === 2 ? "size-8 [&_svg]:size-7" : "size-6 [&_svg]:size-5")} />
                  <span className="sr-only">{tr.sources.items[channel].name}</span>
                </li>
              ))}
            </ul>
            <h1 id="giris-baslik" className="max-w-4xl text-mkt-hero-sm tracking-tight text-balance text-mkt-ink sm:text-mkt-display lg:text-mkt-hero">
              {t.hero.title}
            </h1>
            <p className="max-w-2xl text-base text-pretty text-mkt-ink-soft sm:text-mkt-lead">{t.hero.lead}</p>
            <div className="flex w-full flex-col items-center justify-center gap-3 sm:w-auto sm:flex-row">
              <Link href="/signup" data-primary-action className={cn(pillGlow, "w-full sm:w-auto")}>
                {t.hero.cta}
              </Link>
              <a href="#nasil" className={cn(pillLine, "w-full sm:w-auto")}>
                {t.hero.secondary}
                <ArrowDown aria-hidden className="size-4" />
              </a>
            </div>
            <p className="text-sm text-mkt-ink-soft">{t.hero.note}</p>
            <div className="mt-6 w-full">
              <ProductTour />
            </div>
            <p className="text-xs text-mkt-ink-soft">{t.local.sample}</p>
          </div>
        </section>

        <section id="nasil" aria-labelledby="nasil-baslik" className={cn(container, "scroll-mt-6 py-20 lg:py-28")}>
          <h2 id="nasil-baslik" className={sectionTitle}>
            {t.rows.title}
          </h2>
          <ul className="mt-12 flex flex-col gap-5 lg:mt-16">
            {rows.map((row, index) => (
              <Row key={row.title} index={index} title={row.title} body={row.body} visual={row.visual} />
            ))}
          </ul>
        </section>

        {/* Kurulum: ziyaretçi ürünü burada kendi eliyle kurar; hesap açınca pano bu aşamalarla gelir. */}
        <section id="kurulum" aria-label={t.play.label} className="scroll-mt-6 px-4 sm:px-6 lg:px-8">
          <div className="mx-auto flex w-full max-w-7xl flex-col gap-10 rounded-3xl bg-mkt-mint px-4 py-14 sm:px-8 lg:px-14 lg:py-20">
            <div className="flex flex-col items-center gap-4 text-center">
              <h2 className={sectionTitle}>{t.setup.title}</h2>
              <p className="max-w-2xl text-base text-pretty text-mkt-ink-soft sm:text-mkt-lead">{t.setup.body}</p>
            </div>
            <SetupFlow />
          </div>
        </section>

        <section id="kaynaklar" aria-labelledby="kaynaklar-baslik" className={cn(container, "scroll-mt-6 py-20 lg:py-28")}>
          <div className="flex flex-col items-center gap-4 text-center">
            <h2 id="kaynaklar-baslik" className={sectionTitle}>
              {t.sources.title}
            </h2>
            <p className="max-w-2xl text-base text-pretty text-mkt-ink-soft sm:text-mkt-lead">{t.sources.intro}</p>
          </div>
          <div className="mt-12 flex flex-col gap-8">
            <div className="flex flex-col gap-4">
              <h3 className="text-sm font-semibold text-mkt-ink">{t.sources.ready}</h3>
              <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {READY_SOURCES.map((source) => (
                  <SourceItem key={source.id} source={source} />
                ))}
              </ul>
            </div>
            <div className="flex flex-col gap-4">
              <h3 className="text-sm font-semibold text-mkt-ink-soft">{t.sources.planned}</h3>
              <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {PLANNED_SOURCES.map((source) => (
                  <SourceItem key={source.id} source={source} planned />
                ))}
              </ul>
            </div>
          </div>
        </section>

        <section aria-labelledby="yerel-baslik" className="px-4 sm:px-6 lg:px-8">
          <div className="mx-auto grid w-full max-w-7xl gap-10 rounded-3xl bg-mkt-ice px-6 py-14 sm:px-10 lg:grid-cols-12 lg:gap-14 lg:px-14 lg:py-20">
            <div className="flex flex-col gap-5 lg:col-span-5">
              <h2 id="yerel-baslik" className="text-mkt-display-sm text-balance text-mkt-ink">
                {t.local.title}
              </h2>
              <p className="text-base text-pretty text-mkt-ink-soft">{t.local.body}</p>
              <ul className="flex flex-col gap-4">
                {t.local.items.slice(0, 3).map((item) => (
                  <li key={item.title} className="flex gap-3">
                    <span aria-hidden className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-pill bg-mkt-green text-mkt-on-ink">
                      <Check className="size-3.5" strokeWidth={3} />
                    </span>
                    <span className="flex flex-col gap-0.5">
                      <span className="text-base font-semibold text-mkt-ink">{item.title}</span>
                      <span className="text-sm text-pretty text-mkt-ink-soft">{item.body}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="lg:col-span-7 lg:self-center">
              <LocalProof />
            </div>
          </div>
        </section>

        <section id="fiyatlar" aria-labelledby="fiyatlar-baslik" className={cn(container, "scroll-mt-6 pt-20 lg:pt-28")}>
          <div className="flex flex-col items-center gap-4 text-center">
            <h2 id="fiyatlar-baslik" className={sectionTitle}>
              {t.pricing.title}
            </h2>
            <p className="max-w-2xl text-base text-pretty text-mkt-ink-soft sm:text-mkt-lead">{t.pricing.body}</p>
          </div>
          <Pricing cta={t.pricing.cta} />
        </section>

        <section id="sorular" aria-labelledby="sorular-baslik" className={cn(container, "scroll-mt-6 py-20 lg:py-28")}>
          <h2 id="sorular-baslik" className={sectionTitle}>
            {t.faq.title}
          </h2>
          <div className="mx-auto mt-12 flex max-w-3xl flex-col gap-3">
            {faq.map((item) => (
              <details key={item.q} className="group rounded-2xl bg-mkt-mint transition-colors open:bg-mkt-mint-card">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-2xl px-6 py-5 text-base font-semibold text-mkt-ink focus-visible:outline-2 focus-visible:outline-mkt-ink [&::-webkit-details-marker]:hidden">
                  {item.q}
                  <span aria-hidden className="flex size-8 shrink-0 items-center justify-center rounded-pill bg-bg transition-transform duration-(--motion-base) group-open:rotate-180">
                    <ChevronDown className="size-4" />
                  </span>
                </summary>
                <p className="max-w-[65ch] px-6 pb-6 text-[15px] leading-relaxed text-pretty text-mkt-ink-soft">{item.a}</p>
              </details>
            ))}
          </div>
        </section>

        <section aria-labelledby="son-baslik" className="px-4 pb-6 sm:px-6 lg:px-8">
          <div className="relative mx-auto flex w-full max-w-7xl flex-col items-center gap-6 overflow-hidden rounded-3xl bg-mkt-ink px-6 py-16 text-center lg:py-24">
            <div aria-hidden className="pointer-events-none absolute -bottom-48 left-1/2 h-96 w-[900px] -translate-x-1/2 rounded-pill bg-radial from-mkt-mint-strong/25 to-transparent to-70% blur-2xl" />
            <h2 id="son-baslik" className="relative max-w-3xl text-mkt-display-sm text-balance text-mkt-on-ink md:text-mkt-display">
              {t.final.title}
            </h2>
            <p className="relative max-w-xl text-base text-pretty text-mkt-on-ink/80 sm:text-mkt-lead">{t.final.body}</p>
            <div className="relative flex w-full flex-col items-center justify-center gap-3 sm:w-auto sm:flex-row">
              <Link href="/signup" className={cn(pillGlow, "w-full sm:w-auto")}>
                {t.hero.cta}
              </Link>
              <Link href="/login" className={cn(pill, "w-full border-2 border-mkt-on-ink/70 text-mkt-on-ink hover:bg-mkt-on-ink/10 sm:w-auto")}>
                {t.login}
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className={cn(container, "flex flex-col gap-10 py-14 md:flex-row md:justify-between")}>
        <div className="flex max-w-xs flex-col gap-3">
          <Logo />
          <p className="text-sm text-mkt-ink-soft">{tr.app.tagline}</p>
          <p className="text-sm text-mkt-ink-soft">{fill(t.footer.rights, { year: 2026, name })}</p>
        </div>
        <div className="grid grid-cols-2 gap-10 sm:grid-cols-3">
          <div className="flex flex-col gap-3">
            <p className="text-sm font-semibold text-mkt-ink">{t.footerGroups.product}</p>
            {anchors.map((item) => (
              <a key={item.href} href={item.href} className="text-sm text-mkt-ink-soft hover:text-mkt-ink">
                {item.label}
              </a>
            ))}
          </div>
          <div className="flex flex-col gap-3">
            <p className="text-sm font-semibold text-mkt-ink">{t.footerGroups.account}</p>
            <Link href="/login" className="text-sm text-mkt-ink-soft hover:text-mkt-ink">
              {t.login}
            </Link>
            <Link href="/signup" className="text-sm text-mkt-ink-soft hover:text-mkt-ink">
              {t.signup}
            </Link>
          </div>
          <div className="flex flex-col gap-3">
            <p className="text-sm font-semibold text-mkt-ink">{t.footerGroups.legal}</p>
            <Link href="/yasal/kullanim-kosullari" className="text-sm text-mkt-ink-soft hover:text-mkt-ink">
              {tr.legal.footerTerms}
            </Link>
            <Link href="/yasal/gizlilik" className="text-sm text-mkt-ink-soft hover:text-mkt-ink">
              {tr.legal.footerPrivacy}
            </Link>
            <Link href="/yasal/cerezler" className="text-sm text-mkt-ink-soft hover:text-mkt-ink">
              {tr.legal.footerCookies}
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
