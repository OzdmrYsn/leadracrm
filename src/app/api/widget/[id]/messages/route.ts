import { z } from "zod";
import { clientAddress } from "@/server/auth";
import { DataError, widgetMessages, widgetSend } from "@/server/data";
import { handle } from "@/server/http";
import { VISITOR_ID } from "@/server/pg/livechat";
import { allowRequest } from "@/server/rate-limit";

// Herkese açık uçlar: site sohbet penceresi ziyaretçinin mesajlarını buradan okur ve gönderir. Oturum yoktur.
// Ziyaretçiyi tanıtan tek şey kendi tarayıcısında üretilen rastgele kimliktir; onu bilmeyen konuşmayı göremez.
// Kimlik adres çubuğuna ve sunucu kayıtlarına düşmesin diye okurken başlıkta, yazarken gövdede taşınır.
const MAX_BODY_BYTES = 16 * 1024;
const MINUTE = 60_000;
const NO_STORE = { "Cache-Control": "no-store" };

const sendSchema = z.object({
  visitorId: z.string().regex(VISITOR_ID),
  name: z.string().max(200).default(""),
  text: z.string().trim().min(1).max(2000),
  // Pencerenin ürettiği kimlik: aynı mesaj yeniden denenirse ikinci kez yazılmaz.
  messageId: z.uuid().optional(),
});

const tooMany = () => new DataError(429, "rate_limited", "too many requests");

export async function GET(request: Request, ctx: RouteContext<"/api/widget/[id]/messages">) {
  return handle(async () => {
    const { id } = await ctx.params;
    const visitorId = request.headers.get("x-visitor-id") ?? "";
    // Açık pencere üç saniyede bir sorar (dakikada 20). Adres başına sınır, kimlik değiştirerek yoklamayı da keser.
    if (!allowRequest(`widget-poll:${id}:${visitorId.slice(0, 64)}`, 60, MINUTE) || !allowRequest(`widget-poll-ip:${id}:${clientAddress(request)}`, 600, MINUTE)) throw tooMany();
    const seen = new URL(request.url).searchParams.get("seen") === "1";
    return Response.json(await widgetMessages(id, visitorId, seen), { headers: NO_STORE });
  });
}

export async function POST(request: Request, ctx: RouteContext<"/api/widget/[id]/messages">) {
  return handle(async () => {
    const { id } = await ctx.params;
    const address = clientAddress(request);
    if (!allowRequest(`widget-send-ip:${id}:${address}`, 120, MINUTE)) throw tooMany();
    const text = await request.text();
    if (Buffer.byteLength(text) > MAX_BODY_BYTES) throw new DataError(413, "too_large", "body is larger than 16 KB");
    let body: unknown;
    try {
      body = JSON.parse(text);
    } catch {
      throw new DataError(400, "bad_json", "request body is not valid JSON");
    }
    const input = sendSchema.parse(body);
    if (!allowRequest(`widget-send:${id}:${input.visitorId}`, 20, MINUTE)) throw tooMany();
    // Her yeni ziyaretçi bir kişi ve bir talep açar: panoyu doldurmak isteyen biri kimlik değiştirerek bunu kötüye
    // kullanamasın diye yeni konuşma ayrıca sınırlanır (adres başına 10 dakikada 5, pencere başına saatte 300).
    const allowNew = () => allowRequest(`widget-new:${id}:${address}`, 5, 10 * MINUTE) && allowRequest(`widget-new-all:${id}`, 300, 60 * MINUTE);
    return Response.json(await widgetSend(id, input, allowNew), { status: 201, headers: NO_STORE });
  });
}
