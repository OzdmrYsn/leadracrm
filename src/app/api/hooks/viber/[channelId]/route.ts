import { receiveHook } from "@/server/channel-hooks";
import { handle } from "@/server/http";

// Herkese açık uç: Viber, botun bildirimlerini buraya gönderir. Her bildirim bot anahtarıyla imzalıdır
// (X-Viber-Content-Signature). Viber adresi kurarken bir deneme bildirimi ("webhook") gönderir; ona veri yazılmadan 200 döner.
const isPing = (body: unknown) => (body as { event?: unknown } | null)?.event === "webhook";

export async function POST(request: Request, ctx: RouteContext<"/api/hooks/viber/[channelId]">) {
  return handle(async () => receiveHook("viber", (await ctx.params).channelId, request, isPing));
}
