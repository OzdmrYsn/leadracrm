import type { CSSProperties, ReactNode } from "react";
import Link from "next/link";
import { Check, FlaskConical } from "lucide-react";
import { LogoMark } from "@/components/brand/logo";
import type { StageColor } from "@/components/ui/tag";
import { fill } from "@/i18n/fill";
import { tr } from "@/i18n/tr";

// Süs amaçlı örnek satış hattı: gerçek veri içermez; ekran okuyucudan gizlidir.
const TILES: Array<{ name: string; color: StageColor; count: string; total: string; grow: number }> = [
  { name: "İlk temas", color: 1, count: "2 lead", total: "₺59.500", grow: 2.2 },
  { name: "Görüşme", color: 2, count: "2 lead", total: "₺96.000", grow: 2.3 },
  { name: "Teklif", color: 3, count: "1 lead", total: "₺185.000", grow: 1.8 },
  { name: "Kazanıldı", color: 4, count: "3 lead", total: "₺212.000", grow: 2.3 },
];

/**
 * Form alanında uygulamanın vurgusu ve köşeleri tanıtım sayfasının diline çevrilir: asıl düğme lacivert, odak halkası
 * lacivert, köşeler daha yumuşak. Yalnız bu çerçevenin içinde geçerlidir.
 */
const marketingScope = {
  "--accent": "var(--mkt-ink)",
  "--accent-hover": "var(--mkt-ink-hover)",
  "--focus": "var(--mkt-ink)",
  "--radius-md": "12px",
  "--radius-lg": "14px",
} as CSSProperties;

/** Tanıtım sayfasıyla aynı dil: lacivert yazı, nane ve buz mavisi zemin. */
function Logo() {
  return (
    <span className="inline-flex items-center gap-2 text-lg font-bold tracking-tight text-mkt-ink">
      <LogoMark className="size-8 text-mkt-ink" />
      {tr.app.name}
    </span>
  );
}

/**
 * Kayıt, giriş ve şifre sayfalarının çerçevesi: geniş ekranda solda tanıtım sayfasının nane degradesi (kısa tanıtım ve
 * örnek satış hattı), sağda beyaz form alanı. Dar ekranda yalnız form. devMode geliştirme sağlayıcısının sınırını söyleyen notu gösterir.
 */
export function AuthFrame({ title, body, devMode, children, footer }: { title: string; body: string; devMode: boolean; children: ReactNode; footer?: ReactNode }) {
  const t = tr.auth;
  const home = fill(t.home, { name: tr.app.name });
  return (
    <div className="flex min-h-dvh bg-bg font-marketing lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <aside className="relative m-3 hidden min-h-[calc(100dvh-1.5rem)] flex-col overflow-hidden rounded-3xl bg-linear-to-br from-mkt-mint-strong via-mkt-mint-card to-mkt-ice-strong p-10 text-mkt-ink lg:flex xl:p-14">
        <Link href="/" aria-label={home} className="w-fit rounded-sm">
          <Logo />
        </Link>
        {/* Tanıtım ve örnek satış hattı tek öbek olarak dikeyde ortalanır. */}
        <div className="my-auto flex flex-col gap-10 py-12">
          <div className="flex max-w-md flex-col gap-6">
            <p className="text-mkt-display-sm text-balance text-mkt-ink">{t.panelTitle}</p>
            <ul className="flex flex-col gap-3.5">
              {t.panelPoints.map((point) => (
                <li key={point} className="flex items-start gap-3 text-base text-mkt-ink">
                  <span aria-hidden className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-pill bg-mkt-ink text-mkt-on-ink">
                    <Check className="size-3.5" strokeWidth={3} />
                  </span>
                  {point}
                </li>
              ))}
            </ul>
          </div>
          {/* Satış hattı, panodaki gibi beyaz karolar ve aşama rengindeki noktalar; rakamlar örnektir. */}
          <figure aria-hidden className="flex flex-col gap-2 select-none">
            <figcaption className="text-xs text-mkt-ink-soft">{t.panelSample}</figcaption>
            <div className="flex gap-2">
              {TILES.map((tile) => (
                <div
                  key={tile.name}
                  className="flex min-h-16 min-w-0 flex-col justify-center gap-0.5 rounded-2xl bg-bg/85 px-3 py-2.5 text-mkt-ink shadow-mkt-sm"
                  style={{ flexGrow: tile.grow, flexBasis: 0 }}
                >
                  <span className="flex min-w-0 items-center gap-1.5">
                    <span className="size-2 shrink-0 rounded-pill" style={{ background: `var(--stage-strong-${tile.color})` }} />
                    <span className="truncate text-sm font-semibold">{tile.name}</span>
                  </span>
                  <span className="text-xs whitespace-nowrap text-mkt-ink-soft tabular-nums">{tile.count}</span>
                </div>
              ))}
            </div>
          </figure>
        </div>
      </aside>

      <main className="flex min-h-dvh min-w-0 flex-1 flex-col px-4 py-6 sm:px-8 sm:py-8" style={marketingScope}>
        <Link href="/" aria-label={home} className="w-fit rounded-sm lg:hidden">
          <Logo />
        </Link>
        <div className="flex flex-1 flex-col items-center pt-10 pb-6 sm:justify-center sm:py-10">
          <div className="flex w-full max-w-sm flex-col gap-6">
            <div className="flex flex-col gap-2">
              <h1 className="text-mkt-title text-balance text-mkt-ink">{title}</h1>
              <p className="text-base text-pretty text-muted">{body}</p>
            </div>
            {devMode ? (
              <p className="flex items-start gap-2.5 rounded-sm bg-warning-soft px-3 py-2.5 text-sm text-fg">
                <FlaskConical aria-hidden className="mt-0.5 size-4 shrink-0 text-warning" />
                {t.devNotice}
              </p>
            ) : null}
            {children}
            {footer ? <div className="border-t pt-5 text-sm text-muted">{footer}</div> : null}
          </div>
        </div>
      </main>
    </div>
  );
}

/** Formların altındaki "… mı? Bağlantı" satırı. */
export function AuthSwitch({ question, href, label }: { question?: string; href: string; label: string }) {
  return (
    <p>
      {question ? `${question} ` : null}
      <Link href={href} className="rounded-sm font-medium text-fg underline decoration-border-strong underline-offset-4 transition-colors hover:decoration-fg">
        {label}
      </Link>
    </p>
  );
}
