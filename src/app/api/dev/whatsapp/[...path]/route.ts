import { isProduction } from "@/server/auth";
import { fakeWhatsApp } from "@/server/channels/fake-whatsapp";
import { usesFakeWhatsApp } from "@/server/channels/whatsapp";
import { handle } from "@/server/http";

// Yalnız geliştirme: WhatsApp Cloud API taklidi. Üretimde ve WHATSAPP_API_URL tanımlıyken kapalıdır.
async function serve(request: Request, ctx: RouteContext<"/api/dev/whatsapp/[...path]">) {
  return handle(async () => {
    if (isProduction() || !usesFakeWhatsApp()) return new Response(null, { status: 404 });
    const { path } = await ctx.params;
    return fakeWhatsApp(request, path);
  });
}

export const GET = serve;
export const POST = serve;
