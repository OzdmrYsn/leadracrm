import Link from "next/link";
import { TriangleAlert } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { cn } from "@/components/ui/cn";
import { Notice } from "@/components/ui/feedback";
import { tr } from "@/i18n/tr";
import { LEGAL_DOCUMENTS, LEGAL_DRAFT_NOTICE, type LegalDocument } from "./documents";

/** Yasal belge sayfası: üstte taslak uyarısı, solda belgeler arası geçiş, ortada okunur genişlikte metin. */
export function LegalPage({ document }: { document: LegalDocument }) {
  return (
    <div className="min-h-dvh bg-canvas">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between px-4 py-5 md:px-6">
        <Link href="/" className="rounded-md text-fg">
          <Logo />
        </Link>
        <Link href="/login" className="rounded-sm text-sm font-medium text-muted underline-offset-4 hover:text-fg hover:underline">
          {tr.legal.login}
        </Link>
      </header>
      <div className="mx-auto grid w-full max-w-5xl gap-6 px-4 pb-16 md:grid-cols-[13rem_minmax(0,1fr)] md:px-6">
        <nav aria-label={tr.legal.nav} className="md:pt-2">
          <ul className="flex flex-wrap gap-1 md:flex-col">
            {LEGAL_DOCUMENTS.map((item) => {
              const current = item.slug === document.slug;
              return (
                <li key={item.slug}>
                  <Link
                    href={`/yasal/${item.slug}`}
                    aria-current={current ? "page" : undefined}
                    className={cn(
                      "flex min-h-8 items-center rounded-md px-2.5 py-1.5 text-sm leading-snug font-medium transition-colors",
                      current ? "bg-bg text-fg shadow-seg" : "text-muted hover:bg-surface-strong hover:text-fg",
                    )}
                  >
                    {item.title}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        <main className="flex flex-col gap-8 rounded-xl bg-bg px-5 py-8 shadow-panel md:px-10 md:py-10">
          <Notice tone="warning" icon={<TriangleAlert aria-hidden />}>
            {LEGAL_DRAFT_NOTICE}
          </Notice>
          <header className="flex flex-col gap-2">
            <h1 className="text-2xl text-balance text-fg">{document.title}</h1>
            <p className="max-w-2xl text-base text-pretty text-muted">{document.summary}</p>
            <p className="text-xs text-muted">{tr.legal.updated}</p>
          </header>
          {document.sections.map((section) => (
            <section key={section.heading} className="flex max-w-2xl flex-col gap-3">
              <h2 className="text-lg text-fg">{section.heading}</h2>
              {section.paragraphs.map((paragraph) => (
                <p key={paragraph} className="text-sm leading-relaxed text-pretty text-fg/90">
                  {paragraph}
                </p>
              ))}
              {section.list ? (
                <ul className="flex list-disc flex-col gap-1.5 pl-5 text-sm leading-relaxed text-fg/90 marker:text-muted">
                  {section.list.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              ) : null}
            </section>
          ))}
        </main>
      </div>
    </div>
  );
}
