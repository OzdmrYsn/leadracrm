import { z } from "zod";
import { usesFakeTelegram } from "@/server/channels/telegram";
import { usesFakeMeta } from "@/server/channels/meta-messaging";
import { usesFakeViber } from "@/server/channels/viber";
import { usesFakeWhatsApp } from "@/server/channels/whatsapp";
import { connectChannel, enableLiveChat, listChannels } from "@/server/data";
import { handle, readBody } from "@/server/http";
import { appOrigin } from "@/server/origin";
import { allowRequest } from "@/server/rate-limit";
import { DataError } from "@/server/errors";

// Kanal türüne göre bağlantı bilgisi. Anahtarlar yalnız bu istekte taşınır; yanıtta ve listede hiç dönmez.
const connectSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("telegram"),
    token: z.string().trim().min(1).max(200),
    pipelineId: z.string().min(1).optional(),
  }),
  // WhatsApp Business (Cloud API): yöneticinin kendi Meta uygulamasının numara kimliği, erişim anahtarı ve gizli anahtarı.
  z.object({
    kind: z.literal("whatsapp"),
    phoneNumberId: z.string().trim().min(1).max(30),
    accessToken: z.string().trim().min(1).max(1024),
    appSecret: z.string().trim().min(1).max(64),
    pipelineId: z.string().min(1).optional(),
  }),
  // Messenger ve Instagram: Facebook sayfasının erişim anahtarı ve uygulamanın gizli anahtarı.
  z.object({
    kind: z.enum(["facebook", "instagram"]),
    pageAccessToken: z.string().trim().min(1).max(1024),
    appSecret: z.string().trim().min(1).max(64),
    pipelineId: z.string().min(1).optional(),
  }),
  // Viber: Viber Partners'ta açılan botun anahtarı.
  z.object({
    kind: z.literal("viber"),
    token: z.string().trim().min(1).max(200),
    pipelineId: z.string().min(1).optional(),
  }),
  // Site sohbeti: anahtar yoktur; pencerenin başlığı ve karşılama metni girilir.
  z.object({
    kind: z.literal("livechat"),
    title: z.string().trim().min(1).max(60),
    greeting: z.string().trim().max(300).default(""),
    pipelineId: z.string().min(1).optional(),
  }),
]);

export async function GET(_request: Request, ctx: RouteContext<"/api/w/[ws]/channels">) {
  return handle(async () => {
    const { ws } = await ctx.params;
    // sandbox: kanal türü yerel taklitle çalışıyorsa bağlama penceresi bunu söyler (yalnız geliştirme).
    return Response.json({ items: await listChannels(ws), sandbox: { telegram: usesFakeTelegram(), whatsapp: usesFakeWhatsApp(), facebook: usesFakeMeta(), instagram: usesFakeMeta(), viber: usesFakeViber() } });
  });
}

export async function POST(request: Request, ctx: RouteContext<"/api/w/[ws]/channels">) {
  return handle(async () => {
    const { ws } = await ctx.params;
    // Her deneme dış hizmete istek atar: çalışma alanı başına dakikada 10 deneme.
    if (!allowRequest(`channel-connect:${ws}`, 10, 60_000)) throw new DataError(429, "rate_limited");
    const input = await readBody(request, connectSchema);
    if (input.kind === "livechat") return Response.json(await enableLiveChat(ws, input), { status: 201 });
    const { kind, pipelineId, ...credentials } = input;
    return Response.json(await connectChannel(ws, { kind, credentials, pipelineId }, appOrigin(request)), { status: 201 });
  });
}
