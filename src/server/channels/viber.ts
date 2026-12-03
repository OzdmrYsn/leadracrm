// Viber bot adaptörü (Viber REST Bot API): https://developers.viber.com/docs/api/rest-bot-api/
// Yönetici Viber Partners'ta açtığı botun anahtarını girer; anahtar get_account_info ile doğrulanır, set_webhook ile
// bildirim adresi kurulur. Gelen her bildirim bot anahtarıyla imzalıdır (X-Viber-Content-Signature).
import { createHmac, timingSafeEqual } from "node:crypto";
import { isProduction } from "../auth";
import { allowedMediaUrl, downloadMedia } from "./media-url";
import { callService, ChannelError, type ChannelAdapter, type InboundEvent, type InboundMedia } from "./types";

/** API'nin adresi: VIBER_API_URL, yoksa üretimde chatapi.viber.com, geliştirmede aynı sunucudaki taklit (api/dev/viber). */
export function viberApiBase(origin: string): string {
  const custom = process.env.VIBER_API_URL?.replace(/\/+$/, "");
  if (custom) return custom;
  return isProduction() ? "https://chatapi.viber.com/pa" : `${origin}/api/dev/viber`;
}

export const usesFakeViber = () => !isProduction() && !process.env.VIBER_API_URL;

/** Viber bot anahtarı: onaltılık parçalar ve tirelerden oluşur. */
export const VIBER_TOKEN = /^[A-Za-z0-9-]{30,100}$/;

type Envelope = { status?: number; status_message?: string };

async function call<T>(origin: string, token: string, method: string, body: unknown): Promise<T & Envelope> {
  const response = await callService(`${viberApiBase(origin)}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Viber-Auth-Token": token },
    body: JSON.stringify(body),
  });
  let data: (T & Envelope) | null = null;
  try {
    data = (await response.json()) as T & Envelope;
  } catch {
    data = null;
  }
  if (response.status >= 500) throw new ChannelError("unreachable");
  if (!data) throw new ChannelError("rejected");
  // Viber hatayı HTTP 200 içinde status koduyla bildirir: 0 başarı.
  switch (data.status) {
    case 0:
      return data;
    case 2:
      throw new ChannelError("unauthorized", data.status_message);
    case 6:
      throw new ChannelError("recipient_blocked", data.status_message);
    case 12:
      throw new ChannelError("rate_limited", data.status_message);
    default:
      throw new ChannelError("rejected", data.status_message);
  }
}

export function signViber(token: string, rawBody: string): string {
  return createHmac("sha256", token).update(rawBody, "utf8").digest("hex");
}

type ViberCallback = {
  event?: string;
  message_token?: number | string;
  sender?: { id?: string; name?: string };
  message?: { type?: string; text?: string; media?: string; file_name?: string };
  user_id?: string;
};

const PLACEHOLDERS: Record<string, string> = { picture: "[Fotoğraf]", video: "[Video]", file: "[Dosya]", sticker: "[Çıkartma]", location: "[Konum]", contact: "[Kişi kartı]", url: "[Bağlantı]" };

export const viber: ChannelAdapter<{ token: string }> = {
  kind: "viber",

  async identify({ token }, origin) {
    if (!VIBER_TOKEN.test(token)) throw new ChannelError("invalid_credentials");
    let account: { id?: string; name?: string; uri?: string };
    try {
      account = await call<{ id?: string; name?: string; uri?: string }>(origin, token, "get_account_info", {});
    } catch (error) {
      if (error instanceof ChannelError && (error.code === "unauthorized" || error.code === "rejected")) throw new ChannelError("invalid_credentials", error.message);
      throw error;
    }
    if (!account.id) throw new ChannelError("invalid_credentials");
    // Gönderilen mesajda botun adı zorunludur; adı burada saklanır.
    return { externalAccountId: account.id, name: account.name ?? account.uri ?? "Viber", credentials: { token, senderName: (account.name ?? "Viber").slice(0, 28) } };
  },

  async subscribe(credentials, { webhookUrl, origin }) {
    // Viber bildirimi yalnız herkese açık HTTPS adrese gönderir.
    if (!usesFakeViber() && !webhookUrl.startsWith("https://")) throw new ChannelError("needs_public_url");
    await call(origin, credentials.token, "set_webhook", { url: webhookUrl, event_types: ["delivered", "seen", "failed"], send_name: true, send_photo: false });
  },

  async disconnect(credentials, origin) {
    await call(origin, credentials.token, "set_webhook", { url: "" });
  },

  verify(credentials, rawBody, headers) {
    const given = headers.get("x-viber-content-signature");
    if (!credentials.token || !given) return false;
    const expected = Buffer.from(signViber(credentials.token, rawBody));
    const actual = Buffer.from(given);
    return expected.length === actual.length && timingSafeEqual(expected, actual);
  },

  parse(body) {
    const callback = body as ViberCallback;
    const token = callback?.message_token !== undefined ? String(callback.message_token) : null;
    if (!callback?.event || !token) return [];
    if (callback.event === "message" && callback.sender?.id) {
      const type = callback.message?.type ?? "text";
      const text = type === "text" ? (callback.message?.text ?? "") : [PLACEHOLDERS[type] ?? "[Ek]", callback.message?.text].filter(Boolean).join(" ");
      if (!text.trim()) return [];
      // Görsel ve dosya bildirimdeki adresinden sonradan indirilir.
      const media: InboundMedia | undefined =
        callback.message?.media && (type === "picture" || type === "file")
          ? { kind: type === "picture" ? "picture" : "file", ref: callback.message.media, name: callback.message.file_name, caption: callback.message.text || undefined }
          : undefined;
      const event: InboundEvent = {
        type: "message",
        eventId: token,
        chatId: callback.sender.id,
        contactName: (callback.sender.name?.trim() || "Viber kişisi").slice(0, 200),
        text: text.slice(0, 4096),
        externalMessageId: token,
        media,
      };
      return [event];
    }
    const statuses: Record<string, "delivered" | "read" | "failed"> = { delivered: "delivered", seen: "read", failed: "failed" };
    const status = statuses[callback.event];
    return status ? [{ type: "status", eventId: `${token}:${status}`, externalMessageId: token, status, errorCode: status === "failed" ? "rejected" : undefined }] : [];
  },

  // Ekin adresi Viber'in dağıtım ağındadır; yalnız Viber alan adlarından (geliştirmede taklitten) indirilir.
  async fetchMedia(_credentials, media, origin) {
    if (!allowedMediaUrl(media.ref, ["viber.com"], usesFakeViber() ? origin : null)) throw new ChannelError("rejected", "media url is not on a Viber host");
    const got = await downloadMedia(media.ref);
    const extension = got.mime.split("/")[1]?.replace("jpeg", "jpg") ?? "bin";
    return { bytes: got.bytes, mime: got.mime, name: media.name ?? `foto.${extension}` };
  },

  async send(credentials, chatId, text, origin) {
    const sent = await call<{ message_token?: number | string }>(origin, credentials.token, "send_message", {
      receiver: chatId,
      min_api_version: 1,
      sender: { name: credentials.senderName ?? "Viber" },
      type: "text",
      text,
    });
    return { externalMessageId: sent.message_token !== undefined ? String(sent.message_token) : null };
  },
};
