import { confirmHook, receiveHook } from "@/server/channel-hooks";
import { handle } from "@/server/http";

// Herkese açık uç: Meta, Instagram işletme hesabı bildirimlerini buraya gönderir. GET adres doğrulaması,
// POST uygulama gizli anahtarıyla imzalı bildirim (X-Hub-Signature-256).
export async function GET(request: Request, ctx: RouteContext<"/api/hooks/instagram/[channelId]">) {
  return handle(async () => confirmHook("instagram", (await ctx.params).channelId, request));
}

export async function POST(request: Request, ctx: RouteContext<"/api/hooks/instagram/[channelId]">) {
  return handle(async () => receiveHook("instagram", (await ctx.params).channelId, request));
}
