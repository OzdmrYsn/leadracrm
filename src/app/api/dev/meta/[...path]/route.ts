import { isProduction } from "@/server/auth";
import { fakeMeta } from "@/server/channels/fake-meta";
import { usesFakeMeta } from "@/server/channels/meta-messaging";
import { handle } from "@/server/http";

// Yalnız geliştirme: Messenger ve Instagram (Messenger Platform) taklidi. Üretimde ve META_API_URL tanımlıyken kapalıdır.
async function serve(request: Request, ctx: RouteContext<"/api/dev/meta/[...path]">) {
  return handle(async () => {
    if (isProduction() || !usesFakeMeta()) return new Response(null, { status: 404 });
    const { path } = await ctx.params;
    return fakeMeta(request, path);
  });
}

export const GET = serve;
export const POST = serve;
