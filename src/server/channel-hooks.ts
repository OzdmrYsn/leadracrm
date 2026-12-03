// Kanal bildirim uçlarının ortak gövdesi: Meta'nın adres doğrulama isteği (GET) ve imzalı bildirim (POST).
// Uçlar herkese açıktır; oturum yoktur. Koruma imzadır (adaptörün verify işlevi); boyut ve hız sınırlıdır.
import type { ChannelKind } from "@/lib/types";
import { DataError } from "./errors";
import { appOrigin } from "./origin";
import { confirmChannelWebhook, receiveChannelWebhook } from "./pg/channels";
import { allowRequest } from "./rate-limit";

const MAX_BODY_BYTES = 512 * 1024;
const PER_MINUTE = 1200;

/** Meta adres doğrulaması: hub.verify_token bağlanırken verilen değerle tutarsa hub.challenge aynen döner, yoksa 403. */
export async function confirmHook(kind: ChannelKind, channelId: string, request: Request): Promise<Response> {
  if (!allowRequest(`hook:${kind}:verify:${channelId}`, 30, 60_000)) throw new DataError(429, "rate_limited", "too many requests");
  const params = new URL(request.url).searchParams;
  const challenge = params.get("hub.challenge") ?? "";
  const ok = params.get("hub.mode") === "subscribe" && challenge.length > 0 && challenge.length <= 200;
  if (!ok || !(await confirmChannelWebhook(kind, channelId, params.get("hub.verify_token")))) return new Response("Forbidden", { status: 403 });
  return new Response(challenge, { status: 200, headers: { "Content-Type": "text/plain; charset=utf-8" } });
}

/**
 * İmzalı bildirimi okur ve işler. ping verilirse ve gövde ona uyuyorsa (ör. Viber'in adres denemesi) hiçbir şey
 * yazılmadan 200 döner: hizmet adresi kurarken kanal kaydı henüz yazılmamıştır.
 */
export async function receiveHook(kind: ChannelKind, channelId: string, request: Request, ping?: (body: unknown) => boolean): Promise<Response> {
  if (!allowRequest(`hook:${kind}:${channelId}`, PER_MINUTE, 60_000)) {
    return Response.json({ error: { code: "rate_limited", message: "too many requests" } }, { status: 429, headers: { "Retry-After": "60" } });
  }
  const rawBody = await request.text();
  if (Buffer.byteLength(rawBody) > MAX_BODY_BYTES) throw new DataError(413, "too_large", "body is larger than 512 KB");
  let body: unknown;
  try {
    body = JSON.parse(rawBody);
  } catch {
    throw new DataError(400, "bad_json", "request body is not valid JSON");
  }
  if (ping?.(body)) return Response.json({ ok: true });
  await receiveChannelWebhook(kind, channelId, { rawBody, headers: request.headers }, body, appOrigin(request));
  return Response.json({ ok: true });
}
