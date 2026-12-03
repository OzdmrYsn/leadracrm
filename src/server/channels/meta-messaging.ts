// Messenger ve Instagram adaptörü (Meta Messenger Platform): https://developers.facebook.com/docs/messenger-platform
// İkisi de aynı API'yi kullanır: Facebook sayfasının erişim anahtarıyla /me/messages. Yönetici kendi Meta uygulamasının
// sayfa erişim anahtarını ve uygulama gizli anahtarını girer. Sayfa uygulamaya API ile abone edilir; bildirim adresi Meta
// panelinde elle girilir (bağlanınca adres ve doğrulama belirteci bir kez gösterilir). Bildirimler imzalıdır.
import { isProduction } from "../auth";
import { allowedMediaUrl, downloadMedia } from "./media-url";
import { callService, ChannelError, type ChannelAdapter, type InboundEvent, type InboundMedia } from "./types";
import { verifySignature } from "./whatsapp";

const GRAPH_VERSION = "v21.0";

/** API'nin adresi: META_API_URL, yoksa üretimde Graph API, geliştirmede aynı sunucudaki taklit (api/dev/meta). */
export function metaApiBase(origin: string): string {
  const custom = process.env.META_API_URL?.replace(/\/+$/, "");
  if (custom) return custom;
  return isProduction() ? `https://graph.facebook.com/${GRAPH_VERSION}` : `${origin}/api/dev/meta`;
}

export const usesFakeMeta = () => !isProduction() && !process.env.META_API_URL;

const PAGE_TOKEN = /^[A-Za-z0-9_\-.|]{20,1024}$/;
const APP_SECRET = /^[a-f0-9]{32}$/i;

type GraphError = { error?: { code?: number; error_subcode?: number; message?: string } };

/** Messenger ve Instagram eklerinin indirilebileceği Meta alan adları. */
const META_MEDIA_HOSTS = ["fbcdn.net", "fbsbx.com", "facebook.com", "cdninstagram.com", "instagram.com"] as const;

function failure(status: number, data: GraphError | null): ChannelError {
  const code = data?.error?.code ?? 0;
  const sub = data?.error?.error_subcode ?? 0;
  const detail = data?.error?.message;
  // 10 + 2018278: 24 saatlik yanıt penceresi kapandı. 10 ve 200 tek başına: izin yok.
  if (code === 10 && sub === 2018278) return new ChannelError("window_closed", detail);
  if (status === 401 || code === 190 || code === 10 || code === 200) return new ChannelError("unauthorized", detail);
  // 551: kişi şu an mesaj alamıyor (engellemiş ya da hesabı kapalı).
  if (code === 551) return new ChannelError("recipient_blocked", detail);
  if ([4, 613, 32, 17].includes(code) || status === 429) return new ChannelError("rate_limited", detail);
  if (status >= 500) return new ChannelError("unreachable", detail);
  return new ChannelError("rejected", detail);
}

async function graph<T>(origin: string, token: string, path: string, init: { method: "GET" | "POST"; body?: unknown }): Promise<T> {
  const response = await callService(`${metaApiBase(origin)}/${path}`, {
    method: init.method,
    headers: { Authorization: `Bearer ${token}`, ...(init.body ? { "Content-Type": "application/json" } : {}) },
    body: init.body ? JSON.stringify(init.body) : undefined,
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

type Messaging = {
  sender?: { id?: string };
  recipient?: { id?: string };
  message?: { mid?: string; text?: string; is_echo?: boolean; attachments?: Array<{ type?: string; payload?: { url?: string } }> };
  postback?: { mid?: string; title?: string };
  delivery?: { mids?: string[] };
  read?: { mid?: string; watermark?: number };
};
type Payload = { object?: string; entry?: Array<{ id?: string; messaging?: Messaging[] }> };

const ATTACHMENTS: Record<string, string> = { image: "[Fotoğraf]", video: "[Video]", audio: "[Sesli mesaj]", file: "[Dosya]", location: "[Konum]", sticker: "[Çıkartma]" };

function textOf(messaging: Messaging): string | null {
  const message = messaging.message;
  if (message?.text) return message.text;
  const attachment = message?.attachments?.[0]?.type;
  if (attachment) return ATTACHMENTS[attachment] ?? "[Ek]";
  if (messaging.postback?.title) return messaging.postback.title;
  return null;
}

/**
 * Messenger ve Instagram için ortak adaptör. Kişinin adı bildirimde gelmez (profil izni ayrı onay ister); kişi, kimliğinin
 * son dört hanesiyle adlandırılır ve kart üstünden yeniden adlandırılabilir.
 */
function messagingAdapter(kind: "facebook" | "instagram"): ChannelAdapter<{ pageAccessToken: string; appSecret: string }> {
  const object = kind === "facebook" ? "page" : "instagram";
  const personLabel = kind === "facebook" ? "Messenger kişisi" : "Instagram kişisi";
  return {
    kind,
    manualWebhook: true,

    async identify({ pageAccessToken, appSecret }, origin) {
      if (!PAGE_TOKEN.test(pageAccessToken) || !APP_SECRET.test(appSecret)) throw new ChannelError("invalid_credentials");
      let page: { id?: string; name?: string; instagram_business_account?: { id?: string; username?: string } };
      try {
        page = await graph(origin, pageAccessToken, kind === "facebook" ? "me?fields=id,name" : "me?fields=id,name,instagram_business_account{id,username}", { method: "GET" });
      } catch (error) {
        if (error instanceof ChannelError && (error.code === "unauthorized" || error.code === "rejected")) throw new ChannelError("invalid_credentials", error.message);
        throw error;
      }
      if (!page.id) throw new ChannelError("invalid_credentials");
      if (kind === "instagram") {
        const account = page.instagram_business_account;
        // Sayfaya bağlı bir Instagram işletme hesabı yoksa Instagram mesajları alınamaz.
        if (!account?.id) throw new ChannelError("invalid_credentials", "the page has no Instagram business account");
        return { externalAccountId: account.id, name: account.username ? `@${account.username}` : (page.name ?? "Instagram"), credentials: { pageAccessToken, appSecret, pageId: page.id } };
      }
      return { externalAccountId: page.id, name: page.name ?? "Messenger", credentials: { pageAccessToken, appSecret, pageId: page.id } };
    },

    async subscribe(credentials, { origin }) {
      // Sayfa uygulamaya abone edilir: mesajlar, teslim ve okundu bildirimleri bu uygulamanın adresine gelir.
      await graph(origin, credentials.pageAccessToken, "me/subscribed_apps", {
        method: "POST",
        body: { subscribed_fields: kind === "facebook" ? "messages,messaging_postbacks,message_deliveries,message_reads" : "messages,messaging_postbacks,message_reads" },
      });
    },

    async disconnect() {},

    verify(credentials, rawBody, headers) {
      return Boolean(credentials.appSecret) && verifySignature(credentials.appSecret, rawBody, headers.get("x-hub-signature-256"));
    },

    parse(body) {
      const payload = body as Payload;
      if (payload?.object !== object || !Array.isArray(payload.entry)) return [];
      const events: InboundEvent[] = [];
      for (const entry of payload.entry) {
        for (const messaging of entry.messaging ?? []) {
          const sender = messaging.sender?.id;
          if (!sender) continue;
          // Sayfanın kendi gönderdiği mesajların yankısı atlanır.
          if (messaging.message?.is_echo) continue;
          const mid = messaging.message?.mid ?? messaging.postback?.mid;
          const text = textOf(messaging);
          if (mid && text !== null) {
            // Görsel ve dosya eki bildirimdeki adresinden sonradan indirilir.
            const attachment = messaging.message?.attachments?.[0];
            const media: InboundMedia | undefined =
              attachment?.payload?.url && (attachment.type === "image" || attachment.type === "file")
                ? { kind: attachment.type === "image" ? "picture" : "file", ref: attachment.payload.url, name: `${attachment.type === "image" ? "foto" : "dosya"}-${mid.slice(-8)}`, caption: messaging.message?.text }
                : undefined;
            events.push({ type: "message", eventId: mid, chatId: sender, contactName: `${personLabel} ${sender.slice(-4)}`, text: text.slice(0, 4096), externalMessageId: mid, media });
          }
          for (const delivered of messaging.delivery?.mids ?? []) {
            events.push({ type: "status", eventId: `${delivered}:delivered`, externalMessageId: delivered, status: "delivered" });
          }
          if (messaging.read?.mid) events.push({ type: "status", eventId: `${messaging.read.mid}:read`, externalMessageId: messaging.read.mid, status: "read" });
        }
      }
      return events;
    },

    // Ekin adresi Meta'nın dağıtım ağındadır; yalnız Meta alan adlarından (geliştirmede taklitten) indirilir.
    async fetchMedia(_credentials, media, origin) {
      if (!allowedMediaUrl(media.ref, META_MEDIA_HOSTS, usesFakeMeta() ? origin : null)) throw new ChannelError("rejected", "media url is not on a Meta host");
      const got = await downloadMedia(media.ref);
      const extension = got.mime.split("/")[1]?.replace("jpeg", "jpg") ?? "bin";
      return { bytes: got.bytes, mime: got.mime, name: media.name ? `${media.name}.${extension}` : `dosya.${extension}` };
    },

    async send(credentials, chatId, text, origin) {
      const result = await graph<{ message_id?: string }>(origin, credentials.pageAccessToken, "me/messages", {
        method: "POST",
        body: { recipient: { id: chatId }, messaging_type: "RESPONSE", message: { text } },
      });
      return { externalMessageId: result.message_id ?? null };
    },
  };
}

export const messenger = messagingAdapter("facebook");
export const instagram = messagingAdapter("instagram");
