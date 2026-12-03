import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LEGAL_DOCUMENTS } from "@/features/legal/documents";
import { LegalPage } from "@/features/legal/legal-page";
import { tr } from "@/i18n/tr";

// Yasal belge taslakları (kullanım koşulları, gizlilik/KVKK, çerezler). Herkese açıktır; içerik derleme anında üretilir.
// Sayfa beklemeli çizilir (instant = false): listede olmayan bir adres akış başlamadan 404 döner.
export const instant = false;

export function generateStaticParams() {
  return LEGAL_DOCUMENTS.map((document) => ({ slug: document.slug }));
}

export async function generateMetadata({ params }: PageProps<"/yasal/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const document = LEGAL_DOCUMENTS.find((item) => item.slug === slug);
  return { title: document ? `${document.title} · ${tr.app.name}` : tr.app.name };
}

export default async function Page({ params }: PageProps<"/yasal/[slug]">) {
  const { slug } = await params;
  const document = LEGAL_DOCUMENTS.find((item) => item.slug === slug);
  if (!document) notFound();
  return <LegalPage document={document} />;
}
