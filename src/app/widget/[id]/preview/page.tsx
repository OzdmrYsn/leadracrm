import { Suspense } from "react";
import type { Metadata } from "next";
import { WidgetPreview } from "@/features/widget/widget-preview";
import { tr } from "@/i18n/tr";

export const metadata: Metadata = { title: `${tr.widget.previewTitle} · ${tr.app.name}`, robots: { index: false, follow: false } };

export default function Page({ params }: PageProps<"/widget/[id]/preview">) {
  return <Suspense fallback={null}>{params.then(({ id }) => <WidgetPreview widgetId={id} />)}</Suspense>;
}
