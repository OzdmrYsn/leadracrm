import { isProduction } from "@/server/auth";
import { fakeViber } from "@/server/channels/fake-viber";
import { usesFakeViber } from "@/server/channels/viber";
import { handle } from "@/server/http";

// Yalnız geliştirme: Viber REST Bot API taklidi. Üretimde ve VIBER_API_URL tanımlıyken kapalıdır.
async function serve(request: Request, ctx: RouteContext<"/api/dev/viber/[...path]">) {
  return handle(async () => {
    if (isProduction() || !usesFakeViber()) return new Response(null, { status: 404 });
    const { path } = await ctx.params;
    return fakeViber(request, path);
  });
}

export const GET = serve;
export const POST = serve;
