import { confirmHook, receiveHook } from "@/server/channel-hooks";
import { handle } from "@/server/http";

// Herkese açık uç: Meta, WhatsApp Business hesabının bildirimlerini buraya gönderir. GET adres doğrulaması,
// POST uygulama gizli anahtarıyla imzalı bildirim (X-Hub-Signature-256).
export async function GET(request: Request, ctx: RouteContext<"/api/hooks/whatsapp/[channelId]">) {
  return handle(async () => confirmHook("whatsapp", (await ctx.params).channelId, request));
}

export async function POST(request: Request, ctx: RouteContext<"/api/hooks/whatsapp/[channelId]">) {
  return handle(async () => receiveHook("whatsapp", (await ctx.params).channelId, request));
}
