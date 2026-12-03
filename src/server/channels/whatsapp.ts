// WhatsApp Business Platform (Cloud API) adaptörü: https://developers.facebook.com/docs/whatsapp/cloud-api
// Yönetici kendi Meta uygulamasının bilgilerini girer: telefon numarası kimliği, kalıcı erişim anahtarı (sistem kullanıcısı)
// ve uygulamanın gizli anahtarı. Numara Graph API'ye sorularak doğrulanır. Bildirim adresi Meta'nın panelinde elle
// girilir (bağlanınca adres ve doğrulama değeri bir kez gösterilir); gelen her bildirim uygulama gizli anahtarıyla
// imzalıdır (X-Hub-Signature-256) ve imzası tutmayan bildirim reddedilir.
import { createHmac, timingSafeEqual } from "node:crypto";
import { isProduction } from "../auth";
import { callService, ChannelError, type ChannelAdapter, type InboundEvent, type InboundMedia } from "./types";

const GRAPH_VERSION = "v21.0";

/**
 * API'nin adresi. WHATSAPP_API_URL verilmişse o kullanılır. Verilmemişse üretimde Graph API, geliştirmede aynı sunucudaki
 * taklit (api/dev/whatsapp): geliştirme ortamı kendiliğinden gerçek hizmete istek atmaz.
 */
export function whatsappApiBase(origin: string): string {
  const custom = process.env.WHATSAPP_API_URL?.replace(/\/+$/, "");
  if (custom) return custom;
  return isProduction() ? `https://graph.facebook.com/${GRAPH_VERSION}` : `${origin}/api/dev/whatsapp`;
}

export const usesFakeWhatsApp = () => !isProduction() && !process.env.WHATSAPP_API_URL;

export const PHONE_NUMBER_ID = /^\d{6,30}$/;
const ACCESS_TOKEN = /^[A-Za-z0-9_\-.|]{20,1024}$/;
/** Meta uygulama gizli anahtarı 32 onaltılık karakterdir. */
const APP_SECRET = /^[a-f0-9]{32}$/i;

type GraphError = { error?: { code?: number; error_subcode?: number; message?: string } };

/** Graph API hata kodlarını gönderim nedenine çevirir. */
function failure(status: number, data: GraphError | null): ChannelError {
  const code = data?.error?.code ?? 0;
  const detail = data?.error?.message;
  // 190: anahtar geçersiz ya da süresi dolmuş. 10 ve 200: izin yok.
  if (status === 401 || code === 190 || code === 10 || code === 200) return new ChannelError("unauthorized", detail);
  // 131047: müşterinin son mesajının üstünden 24 saat geçti; yalnız onaylı şablon gönderilebilir.
  if (code === 131047) return new ChannelError("window_closed", detail);
  // 131026: alıcıya iletilemiyor (WhatsApp kullanmıyor, engellemiş ya da eski sürüm).
  if (code === 131026) return new ChannelError("recipient_blocked", detail);
  // 4, 80007, 130429, 131048, 131056: hız ya da sıklık sınırı.
  if ([4, 80007, 130429, 131048, 131056].includes(code) || status === 429) return new ChannelError("rate_limited", detail);
  if (status >= 500) return new ChannelError("unreachable", detail);
  return new ChannelError("rejected", detail);
}

async function graph<T>(origin: string, token: string, path: string, init: { method: "GET" | "POST"; body?: unknown }): Promise<T> {
  // Medya yüklemesinde gövde çok parçalı formdur (fetch başlığı kendisi koyar); diğerlerinde JSON.
  const multipart = init.body instanceof FormData;
  const response = await callService(`${whatsappApiBase(origin)}/${path}`, {
    method: init.method,
    headers: { Authorization: `Bearer ${token}`, ...(init.body && !multipart ? { "Content-Type": "application/json" } : {}) },
    body: multipart ? (init.body as FormData) : init.body ? JSON.stringify(init.body) : undefined,
  });
  let data: (T & GraphError) | null = null;
  try {
    data = (await response.json()) as T & GraphError;
  } catch {
    data = null;
  }
  if (response.ok && data && !data.error) return data;
  throw failure(response.status, data);
}

/** İmza başlığı "sha256=<onaltılık HMAC>" biçimindedir; ham gövde uygulama gizli anahtarıyla imzalanır. */
export function signPayload(appSecret: string, rawBody: string): string {
  return `sha256=${createHmac("sha256", appSecret).update(rawBody, "utf8").digest("hex")}`;
}

export function verifySignature(appSecret: string, rawBody: string, header: string | null): boolean {
  if (!header?.startsWith("sha256=")) return false;
  const expected = Buffer.from(signPayload(appSecret, rawBody));
  const given = Buffer.from(header);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

type WaContact = { wa_id?: string; profile?: { name?: string } };
type WaMessage = {
  id: string;
  from: string;
  type?: string;
  text?: { body?: string };
  button?: { text?: string };
  interactive?: { button_reply?: { title?: string }; list_reply?: { title?: string } };
  image?: { id?: string; mime_type?: string; caption?: string };
  video?: { caption?: string };
  document?: { id?: string; mime_type?: string; caption?: string; filename?: string };
};
type WaStatus = { id: string; status: string; errors?: Array<{ code?: number }> };
type WaChange = { field?: string; value?: { contacts?: WaContact[]; messages?: WaMessage[]; statuses?: WaStatus[] } };
type WaPayload = { object?: string; entry?: Array<{ changes?: WaChange[] }> };

/** Metni olmayan mesajlar için kısa bir yer tutucu: dosyalar henüz gösterilmiyor. Açıklaması varsa o da yazılır. */
function textOf(message: WaMessage): string | null {
  if (message.text?.body) return message.text.body;
  if (message.button?.text) return message.button.text;
  const reply = message.interactive?.button_reply?.title ?? message.interactive?.list_reply?.title;
  if (reply) return reply;
  const withCaption = (label: string, caption?: string) => (caption ? `${label} ${caption}` : label);
  switch (message.type) {
    case "image":
      return withCaption("[Fotoğraf]", message.image?.caption);
    case "video":
      return withCaption("[Video]", message.video?.caption);
    case "audio":
      return "[Sesli mesaj]";
    case "document":
      return withCaption("[Dosya]", message.document?.caption ?? message.document?.filename);
    case "sticker":
      return "[Çıkartma]";
    case "location":
      return "[Konum]";
    case "contacts":
      return "[Kişi kartı]";
    default:
      return null;
  }
}

const STATUSES = new Set(["sent", "delivered", "read", "failed"]);

export const whatsapp: ChannelAdapter<{ phoneNumberId: string; accessToken: string; appSecret: string }> = {
  kind: "whatsapp",
  manualWebhook: true,

  async identify({ phoneNumberId, accessToken, appSecret }, origin) {
    if (!PHONE_NUMBER_ID.test(phoneNumberId) || !ACCESS_TOKEN.test(accessToken) || !APP_SECRET.test(appSecret)) {
      throw new ChannelError("invalid_credentials");
    }
    let number: { id?: string; display_phone_number?: string; verified_name?: string };
    try {
      number = await graph(origin, accessToken, `${encodeURIComponent(phoneNumberId)}?fields=display_phone_number,verified_name`, { method: "GET" });
    } catch (error) {
      if (error instanceof ChannelError && (error.code === "unauthorized" || error.code === "rejected")) throw new ChannelError("invalid_credentials", error.message);
      throw error;
    }
    const display = number.display_phone_number ?? phoneNumberId;
    return {
      externalAccountId: phoneNumberId,
      name: number.verified_name ? `${number.verified_name} (${display})` : display,
      credentials: { phoneNumberId, accessToken, appSecret },
    };
  },

  // Bildirim adresi Meta panelinde elle girilir; burada kurulacak bir şey yoktur.
  async subscribe() {},
  async disconnect() {},

  verify(credentials, rawBody, headers) {
    return Boolean(credentials.appSecret) && verifySignature(credentials.appSecret, rawBody, headers.get("x-hub-signature-256"));
  },

  parse(body) {
    const payload = body as WaPayload;
    if (payload?.object !== "whatsapp_business_account" || !Array.isArray(payload.entry)) return [];
    const events: InboundEvent[] = [];
    for (const entry of payload.entry) {
      for (const change of entry.changes ?? []) {
        if (change.field !== "messages" || !change.value) continue;
        const names = new Map((change.value.contacts ?? []).map((contact) => [contact.wa_id ?? "", contact.profile?.name ?? ""]));
        for (const message of change.value.messages ?? []) {
          const text = textOf(message);
          if (!message.id || !message.from || text === null) continue;
          // Görsel ve belge sonradan indirilir (medya kimliğiyle).
          const media: InboundMedia | undefined = message.image?.id
            ? { kind: "picture", ref: message.image.id, mime: message.image.mime_type, name: `foto-${message.id.slice(-8)}.${(message.image.mime_type ?? "image/jpeg").split("/")[1] ?? "jpg"}`, caption: message.image.caption }
            : message.document?.id
              ? { kind: "file", ref: message.document.id, mime: message.document.mime_type, name: message.document.filename, caption: message.document.caption }
              : undefined;
          events.push({
            type: "message",
            eventId: message.id,
            chatId: message.from,
            handle: `+${message.from}`,
            contactName: names.get(message.from)?.trim() || `+${message.from}`,
            text,
            externalMessageId: message.id,
            media,
          });
        }
        for (const status of change.value.statuses ?? []) {
          if (!status.id || !STATUSES.has(status.status)) continue;
          const code = status.errors?.[0]?.code;
          events.push({
            type: "status",
            eventId: `${status.id}:${status.status}`,
            externalMessageId: status.id,
            status: status.status as "sent" | "delivered" | "read" | "failed",
            errorCode: status.status === "failed" ? (code === 131047 ? "window_closed" : code === 131026 ? "recipient_blocked" : "rejected") : undefined,
          });
        }
      }
    }
    return events;
  },

  async send(credentials, chatId, text, origin) {
    const result = await graph<{ messages?: Array<{ id?: string }> }>(origin, credentials.accessToken, `${encodeURIComponent(credentials.phoneNumberId)}/messages`, {
      method: "POST",
      body: { messaging_product: "whatsapp", recipient_type: "individual", to: chatId, type: "text", text: { preview_url: false, body: text } },
    });
    return { externalMessageId: result.messages?.[0]?.id ?? null };
  },

  // Gelen medya: önce /{medya-kimliği} geçici indirme adresini verir; dosya o adresten aynı anahtarla indirilir.
  async fetchMedia(credentials, media, origin) {
    const info = await graph<{ url?: string; mime_type?: string }>(origin, credentials.accessToken, encodeURIComponent(media.ref), { method: "GET" });
    if (!info.url) throw new ChannelError("rejected", "media has no url");
    const response = await callService(info.url, { method: "GET", headers: { Authorization: `Bearer ${credentials.accessToken}` } });
    if (!response.ok) throw new ChannelError(response.status >= 500 ? "unreachable" : "rejected");
    const mime = media.mime ?? info.mime_type ?? response.headers.get("content-type") ?? "application/octet-stream";
    return { bytes: new Uint8Array(await response.arrayBuffer()), mime, name: media.name ?? `dosya-${media.ref.slice(-8)}` };
  },

  // Önce medya yüklenir (/{numara}/media), dönen kimlikle görsel ya da belge mesajı gönderilir.
  async sendFile(credentials, chatId, file, caption, origin) {
    const number = encodeURIComponent(credentials.phoneNumberId);
    const form = new FormData();
    form.set("messaging_product", "whatsapp");
    form.set("type", file.mime);
    form.set("file", new Blob([new Uint8Array(file.bytes)], { type: file.mime }), file.name);
    const media = await graph<{ id?: string }>(origin, credentials.accessToken, `${number}/media`, { method: "POST", body: form });
    if (!media.id) throw new ChannelError("rejected", "media upload returned no id");
    const content = file.kind === "picture" ? { image: { id: media.id, ...(caption ? { caption } : {}) } } : { document: { id: media.id, filename: file.name, ...(caption ? { caption } : {}) } };
    const result = await graph<{ messages?: Array<{ id?: string }> }>(origin, credentials.accessToken, `${number}/messages`, {
      method: "POST",
      body: { messaging_product: "whatsapp", recipient_type: "individual", to: chatId, type: file.kind === "picture" ? "image" : "document", ...content },
    });
    return { externalMessageId: result.messages?.[0]?.id ?? null };
  },
};
