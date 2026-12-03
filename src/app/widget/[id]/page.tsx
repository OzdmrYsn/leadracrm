import { Suspense } from "react";
import type { Metadata } from "next";
import { WidgetFrame } from "@/features/widget/widget-frame";
import { tr } from "@/i18n/tr";

// Herkese açık sayfa: müşteri sitelerindeki çerçevenin içinde açılır, oturum gerektirmez. Arama motorlarına kapalıdır.
export const metadata: Metadata = { title: tr.widget.frameTitle, robots: { index: false, follow: false } };

export default function Page({ params }: PageProps<"/widget/[id]">) {
  return <Suspense fallback={null}>{params.then(({ id }) => <WidgetFrame widgetId={id} />)}</Suspense>;
}
