"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Briefcase, CreditCard, UserRound, UsersRound } from "lucide-react";
import { cn } from "@/components/ui/cn";
import { useI18n } from "@/i18n";
import { ScreenHeader } from "./shell";

/**
 * Ayarlar çerçevesi: başlık, solda alt menü, sağda seçili bölüm. Alt menü ana menünün öğe düzenini izler; beyaz sayfanın
 * içinde durduğu için seçili öğe gri dolgudur. Geniş olmayan ekranda (lg altı) menü içeriğin üstünde yatay bir şerit olur.
 */
export function SettingsFrame({ ws, children }: { ws: string; children: ReactNode }) {
  const { t } = useI18n();
  const pathname = usePathname();
  const activeRef = useRef<HTMLAnchorElement | null>(null);
  const root = `/w/${ws}/settings`;
  const items = [
    { href: `${root}/workspace`, label: t.settingsNav.workspace, icon: Briefcase },
    { href: `${root}/users`, label: t.settingsNav.users, icon: UsersRound },
    { href: `${root}/profile`, label: t.settingsNav.profile, icon: UserRound },
    { href: `${root}/billing`, label: t.settingsNav.billing, icon: CreditCard },
  ];
  // Dar ekranda menü yatay kayar: seçili bölüm görünür kalsın.
  useEffect(() => {
    activeRef.current?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [pathname]);

  return (
    <>
      <ScreenHeader title={t.nav.settings} />
      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <nav aria-label={t.settingsNav.label} className="shrink-0 overflow-x-auto border-b px-3 py-2 lg:w-52 lg:overflow-y-auto lg:border-r lg:border-b-0 lg:pt-9 lg:pb-5">
          <ul className="flex gap-1 lg:flex-col lg:gap-px">
            {items.map((item) => {
              const active = pathname === item.href;
              const Icon = item.icon;
              return (
                <li key={item.href} className="shrink-0">
                  <Link
                    ref={active ? activeRef : undefined}
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex h-8 items-center gap-2.5 rounded-md px-2.5 text-sm transition-colors",
                      active ? "bg-surface-strong font-medium text-fg" : "text-fg/80 hover:bg-surface hover:text-fg",
                    )}
                  >
                    <Icon aria-hidden strokeWidth={active ? 2.1 : 1.8} className={cn("hidden size-4 shrink-0 lg:block", active ? "text-fg" : "text-muted")} />
                    <span className="truncate">{item.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        {/* Kaydırılan alan klavyeyle de kaydırılabilsin diye odaklanabilir (salt okunur görünümde içinde odaklanacak öğe kalmayabilir). */}
        <div tabIndex={0} className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus">
          <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-4 pt-6 pb-12 md:px-8 md:pt-8 lg:px-10 lg:pt-10">{children}</div>
        </div>
      </div>
    </>
  );
}

/** Ayar sayfasının gövdesi: bölümler alt alta, aralarında geniş boşluk. */
export const settingsPage = "flex flex-col gap-10";

/** Liste kutusu: tek ince çerçeve, satırlar arasında çizgi. */
export const settingsList = "flex flex-col divide-y rounded-xl border";

/** Liste boşken: kesik çizgili küçük kutu. */
export const settingsEmpty = "rounded-xl border border-dashed border-border-strong px-4 py-5 text-sm text-muted";

/** Form kutusu: alanlar üstte, kaydet düğmesi altta gri şeritte; neyin kaydedileceği kutunun sınırından okunur. */
export const settingsCard = "overflow-hidden rounded-xl border bg-bg";
export const settingsCardBody = "flex flex-col gap-4 p-4 sm:p-5";
export const settingsCardFooter = "flex flex-wrap items-center justify-end gap-2 border-t bg-surface px-4 py-3 sm:px-5";

/** Salt okunur bilgi satırları (dl içinde): solda soluk etiket, sağda değer ve ipucu. */
export const factList = "flex flex-col divide-y border-t";
export const factRow = "flex flex-col gap-0.5 px-4 py-3 sm:flex-row sm:items-baseline sm:gap-4 sm:px-5";
export const factLabel = "shrink-0 text-sm text-muted sm:w-40";

/**
 * Ayar bölümü: başlık, tek cümle açıklama ve içerik. Başlığa bağlı bir bölgedir (region).
 * action başlığın sağında durur; id verilirse başlık o kimliği alır (alan kimliklerini türetmek için).
 */
export function SettingsSection({
  id,
  title,
  description,
  action,
  children,
}: {
  id?: string;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  children?: ReactNode;
}) {
  const ownId = useId();
  const headingId = id ?? ownId;
  return (
    <section aria-labelledby={headingId} className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
        <div className="flex min-w-0 flex-col gap-1">
          <h2 id={headingId} className="text-sm font-semibold text-fg">
            {title}
          </h2>
          {typeof description === "string" ? (
            <p className="text-sm text-pretty text-muted">{description}</p>
          ) : description ? (
            <div className="flex flex-col gap-1 text-sm text-pretty text-muted">{description}</div>
          ) : null}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}
