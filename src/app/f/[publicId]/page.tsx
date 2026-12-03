import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { PublicFormView } from "@/features/forms/public-form";
import { tr } from "@/i18n/tr";
import { publicForm } from "@/server/data";

// Herkese açık sayfa: işletmenin web formu. Bağlantısı paylaşılır ya da sitenin çerçevesinde (?embed=1) açılır.
// Oturum gerektirmez; arama motorlarına kapalıdır. Sayfa beklemeli çizilir (instant = false): olmayan form akış
// başlamadan 404 döner.
export const metadata: Metadata = { title: tr.webForm.pageTitle, robots: { index: false, follow: false } };
export const instant = false;

export default async function Page({ params, searchParams }: PageProps<"/f/[publicId]">) {
  const [{ publicId }, query] = await Promise.all([params, searchParams]);
  const [form, renderedAt] = await Promise.all([publicForm(publicId), requestTime()]);
  if (!form) notFound();
  return <PublicFormView publicId={publicId} form={form} renderedAt={renderedAt} embedded={query.embed === "1"} />;
}

/** Sayfanın sunucuda çizildiği an: "çok hızlı doldurulmuş" denetimi ziyaretçinin saatine değil sunucunun saatine bakar. */
async function requestTime(): Promise<number> {
  await connection();
  return Date.now();
}
