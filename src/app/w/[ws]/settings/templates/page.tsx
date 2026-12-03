import { Suspense } from "react";
import { TemplatesScreen } from "@/features/settings/templates-screen";

export default function Page({ params }: PageProps<"/w/[ws]/settings/templates">) {
  return <Suspense fallback={null}>{params.then(({ ws }) => <TemplatesScreen ws={ws} />)}</Suspense>;
}
