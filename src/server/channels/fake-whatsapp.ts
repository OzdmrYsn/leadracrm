// Yalnız geliştirme: WhatsApp Cloud API'nin (Graph API) küçük bir taklidi. Gerçek bir Meta hesabı olmadan "bilgileri gir,
// adresi Meta paneline yapıştır, mesaj al, yanıtla" akışının tamamı bununla denenir. Durum bu sürecin belleğindedir.
// Üretimde bu dosyaya giden yol kapalıdır.
import { randomBytes } from "node:crypto";
import { PHONE_NUMBER_ID, signPayload } from "./whatsapp";

type FakeNumber = {
  id: string;
  token: string;
  sent: Array<{ to: string; text: string; id: string; media?: { kind: "image" | "document"; name: string; size: number; type: string } }>;
  /** Yüklenen medya: kimliğiyle gönderilecek. */
  media: Map<string, { name: string; size: number; type: string }>;
  /** 24 saat penceresi kapalı sayılan alıcılar (Meta bunlara serbest metin göndermez). */
  closed: Set<string>;
  /** Meta panelinde girilmiş bildirim adresi; doğrulama isteğinden geçince kaydedilir. */
  webhook: { url: string; appSecret: string } | null;
  next: number;
};
type FakeState = { numbers: Map<string, FakeNumber>; down: boolean; incoming: Map<string, { bytes: Uint8Array; type: string }> };

const globalFake = globalThis as typeof globalThis & { __yscFakeWhatsApp?: FakeState };
const state = () => (globalFake.__yscFakeWhatsApp ??= { numbers: new Map(), down: false, incoming: new Map() });

export function resetFakeWhatsApp(): void {
  globalFake.__yscFakeWhatsApp = { numbers: new Map(), down: false, incoming: new Map() };
}

const graphError = (status: number, code: number, message: string) => Response.json({ error: { code, message, type: "OAuthException" } }, { status });

/** Numara kimliği biçime uyuyorsa numara vardır; "000" ile başlayan kimlikler ve "GECERSIZ" ile başlayan anahtarlar reddedilir. */
function numberOf(id: string, authorization: string | null): FakeNumber | Response {
  const token = authorization?.replace(/^Bearer\s+/i, "") ?? "";
  if (!token || token.startsWith("GECERSIZ")) return graphError(401, 190, "Invalid OAuth access token.");
  if (!PHONE_NUMBER_ID.test(id) || id.startsWith("000")) return graphError(400, 100, "Unsupported get request.");
  const numbers = state().numbers;
  let number = numbers.get(id);
  if (!number) {
    number = { id, token, sent: [], media: new Map(), closed: new Set(), webhook: null, next: 1 };
    numbers.set(id, number);
  }
  return number;
}

type Control = {
  action: "configure" | "message" | "status" | "sent" | "close" | "open" | "down" | "up";
  phoneNumberId?: string;
  /** configure: Meta paneline girilen adres, doğrulama değeri ve uygulamanın gizli anahtarı. */
  url?: string;
  verifyToken?: string;
  appSecret?: string;
  /** message: yazan kişinin numarası (wa_id), adı ve metni. */
  from?: string;
  name?: string;
  text?: string;
  /** message: metin yerine fotoğraf gönderir. */
  image?: boolean;
  /** message: metin yerine belge gönderir (ad, tür, içerik). */
  document?: { name: string; type: string; base64: string };
  /** message ve status: aynı bildirimi ikinci kez göndermek için mesaj kimliği. */
  messageId?: string;
  /** status: sent, delivered, read ya da failed. */
  status?: string;
  errorCode?: number;
  /** Yanlış imzayı denemek için. */
  signature?: string;
  /** close ve open: alıcı. */
  to?: string;
};

async function deliver(number: FakeNumber, payload: unknown, signature?: string): Promise<number> {
  if (!number.webhook) return 409;
  const raw = JSON.stringify(payload);
  const response = await fetch(number.webhook.url, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Hub-Signature-256": signature ?? signPayload(number.webhook.appSecret, raw) },
    body: raw,
  });
  return response.status;
}

const envelope = (number: FakeNumber, value: Record<string, unknown>) => ({
  object: "whatsapp_business_account",
  entry: [
    {
      id: "WABA_DEV",
      changes: [{ field: "messages", value: { messaging_product: "whatsapp", metadata: { display_phone_number: "908500000000", phone_number_id: number.id }, ...value } }],
    },
  ],
});

/** Testlerin kullandığı uç: Meta panelinde adresi doğrular, müşteri yazmış gibi yapar, teslim durumu gönderir, gidenleri okur. */
async function control(input: Control): Promise<Response> {
  if (input.action === "down" || input.action === "up") {
    state().down = input.action === "down";
    return Response.json({ down: state().down });
  }
  const number = input.phoneNumberId ? state().numbers.get(input.phoneNumberId) : undefined;
  if (!number) return Response.json({ error: "unknown number" }, { status: 404 });

  switch (input.action) {
    case "configure": {
      // Meta'nın yaptığı gibi: adrese doğrulama isteği gider, yanıt challenge'ı aynen döndürürse adres kaydedilir.
      if (!input.url || !input.appSecret) return Response.json({ error: "url and appSecret are required" }, { status: 422 });
      const challenge = randomBytes(8).toString("hex");
      const url = new URL(input.url);
      url.searchParams.set("hub.mode", "subscribe");
      url.searchParams.set("hub.verify_token", input.verifyToken ?? "");
      url.searchParams.set("hub.challenge", challenge);
      const response = await fetch(url);
      const verified = response.status === 200 && (await response.text()) === challenge;
      if (verified) number.webhook = { url: input.url, appSecret: input.appSecret };
      return Response.json({ verified, status: response.status });
    }
    case "message": {
      const from = input.from ?? "905551112233";
      const id = input.messageId ?? `wamid.IN${Date.now()}${number.next++}`;
      const keep = (bytes: Uint8Array, type: string) => {
        const mediaId = `inmedia-${Date.now()}${number.next++}`;
        state().incoming.set(mediaId, { bytes, type });
        return mediaId;
      };
      const timestamp = String(Math.floor(Date.now() / 1000));
      const message = input.image
        ? { from, id, timestamp, type: "image", image: { id: keep(TINY_PNG, "image/png"), mime_type: "image/png", caption: input.text } }
        : input.document
          ? { from, id, timestamp, type: "document", document: { id: keep(Buffer.from(input.document.base64, "base64"), input.document.type), mime_type: input.document.type, filename: input.document.name, caption: input.text } }
          : { from, id, timestamp, type: "text", text: { body: input.text ?? "Merhaba" } };
      number.closed.delete(from);
      const status = await deliver(number, envelope(number, { contacts: [{ profile: { name: input.name ?? "Deniz Arslan" }, wa_id: from }], messages: [message] }), input.signature);
      return Response.json({ status, messageId: id });
    }
    case "status": {
      if (!input.messageId || !input.status) return Response.json({ error: "messageId and status are required" }, { status: 422 });
      const statuses = [
        {
          id: input.messageId,
          status: input.status,
          timestamp: String(Math.floor(Date.now() / 1000)),
          recipient_id: input.to ?? "905551112233",
          ...(input.errorCode ? { errors: [{ code: input.errorCode, title: "Error" }] } : {}),
        },
      ];
      return Response.json({ status: await deliver(number, envelope(number, { statuses }), input.signature) });
    }
    case "sent":
      return Response.json({ sent: number.sent, webhook: number.webhook ? { url: number.webhook.url } : null });
    case "close":
    case "open":
      if (input.to) {
        if (input.action === "close") number.closed.add(input.to);
        else number.closed.delete(input.to);
      }
      return Response.json({ closed: [...number.closed] });
    default:
      return Response.json({ error: "unknown action" }, { status: 422 });
  }
}

/** 1x1 piksel PNG: müşterinin gönderdiği görsel. */
const TINY_PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64");

const bearer = (request: Request) => request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";

export async function fakeWhatsApp(request: Request, path: string[]): Promise<Response> {
  if (path[0] === "control") return control((await request.json().catch(() => ({}))) as Control);
  if (state().down) return graphError(503, 2, "Service temporarily unavailable");
  const [id, edge] = path;
  if (!id) return graphError(404, 803, "Unknown path");
  // Gelen medya: önce indirme adresi (Graph API'deki gibi), sonra anahtarla indirme.
  if (id.startsWith("inmedia-") || id === "download") {
    const token = bearer(request);
    if (!token || token.startsWith("GECERSIZ")) return graphError(401, 190, "Invalid OAuth access token.");
    const mediaId = id === "download" ? (edge ?? "") : id;
    const media = state().incoming.get(mediaId);
    if (!media) return graphError(404, 100, "Unsupported get request.");
    if (id === "download") return new Response(new Uint8Array(media.bytes), { headers: { "Content-Type": media.type } });
    const origin = new URL(request.url).origin;
    return Response.json({ url: `${origin}/api/dev/whatsapp/download/${mediaId}`, mime_type: media.type, file_size: media.bytes.byteLength, id: mediaId });
  }
  const number = numberOf(decodeURIComponent(id), request.headers.get("authorization"));
  if (number instanceof Response) return number;

  if (request.method === "GET" && !edge) {
    return Response.json({ id: number.id, display_phone_number: `+90 850 000 ${number.id.slice(-4, -2)} ${number.id.slice(-2)}`, verified_name: "Örnek Atölye" });
  }
  if (request.method === "POST" && edge === "media") {
    const form = await request.formData().catch(() => null);
    const file = form?.get("file");
    if (form?.get("messaging_product") !== "whatsapp" || !(file instanceof File) || file.size === 0) return graphError(400, 100, "Invalid parameter");
    const mediaId = `media-${Date.now()}${number.next++}`;
    number.media.set(mediaId, { name: file.name, size: file.size, type: file.type });
    return Response.json({ id: mediaId });
  }
  if (request.method === "POST" && edge === "messages") {
    type Media = { id?: string; caption?: string; filename?: string };
    const body = (await request.json().catch(() => ({}))) as { messaging_product?: string; to?: string; type?: string; text?: { body?: string }; image?: Media; document?: Media };
    if (body.messaging_product !== "whatsapp" || !body.to) return graphError(400, 100, "Invalid parameter");
    if (number.closed.has(body.to)) return graphError(400, 131047, "Re-engagement message: more than 24 hours have passed since the recipient last replied.");
    const id = `wamid.OUT${Date.now()}${number.next++}`;
    if (body.type === "image" || body.type === "document") {
      const media = body.type === "image" ? body.image : body.document;
      const uploaded = media?.id ? number.media.get(media.id) : undefined;
      if (!uploaded) return graphError(400, 131053, "Media upload error");
      number.sent.push({ to: body.to, text: media?.caption ?? "", id, media: { kind: body.type, ...uploaded } });
    } else {
      if (body.type !== "text" || !body.text?.body) return graphError(400, 100, "Invalid parameter");
      number.sent.push({ to: body.to, text: body.text.body, id });
    }
    return Response.json({ messaging_product: "whatsapp", contacts: [{ input: body.to, wa_id: body.to }], messages: [{ id }] });
  }
  return graphError(404, 803, "Unknown path");
}
