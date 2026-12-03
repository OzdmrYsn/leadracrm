import { confirmHook, receiveHook } from "@/server/channel-hooks";
import { handle } from "@/server/http";

// Herkese açık uç: Meta, Messenger (Facebook sayfası) bildirimlerini buraya gönderir. GET adres doğrulaması,
// POST uygulama gizli anahtarıyla imzalı bildirim (X-Hub-Signature-256).
export async function GET(request: Request, ctx: RouteContext<"/api/hooks/facebook/[channelId]">) {
  return handle(async () => confirmHook("facebook", (await ctx.params).channelId, request));
}

export async function POST(request: Request, ctx: RouteContext<"/api/hooks/facebook/[channelId]">) {
  return handle(async () => receiveHook("facebook", (await ctx.params).channelId, request));
}
