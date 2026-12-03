// Yalnız geliştirme: Messenger Platform'un (Graph API) küçük bir taklidi; Messenger ve Instagram aynı uçları kullanır.
// Gerçek bir Meta hesabı olmadan "anahtarı gir, adresi doğrula, mesaj al, yanıtla" akışı bununla denenir. Durum bu
// sürecin belleğindedir. Üretimde bu dosyaya giden yol kapalıdır.
import { randomBytes } from "node:crypto";
import { signPayload } from "./whatsapp";

type FakePage = {
  token: string;
  id: string;
  sent: Array<{ to: string; text: string; id: string }>;
  closed: Set<string>;
  subscribed: boolean;
  /** Meta panelinde girilen adresler: Messenger (page) ve Instagram için ayrı. */
  webhooks: Partial<Record<"page" | "instagram", { url: string; appSecret: string }>>;
  next: number;
};
type FakeState = { pages: Map<string, FakePage>; down: boolean; media: Map<string, { bytes: Uint8Array; type: string }> };

const globalFake = globalThis as typeof globalThis & { __yscFakeMeta?: FakeState };
const state = () => (globalFake.__yscFakeMeta ??= { pages: new Map(), down: false, media: new Map() });

export function resetFakeMeta(): void {
  globalFake.__yscFakeMeta = { pages: new Map(), down: false, media: new Map() };
}

const graphError = (status: number, code: number, message: string, subcode?: number) =>
  Response.json({ error: { code, message, type: "OAuthException", ...(subcode ? { error_subcode: subcode } : {}) } }, { status });

/** Anahtar biçime uyuyorsa sayfa vardır; "GECERSIZ" ile başlayanlar reddedilir, "INSTAYOK" ile başlayanların Instagram hesabı yoktur. */
function pageOf(authorization: string | null): FakePage | Response {
  const token = authorization?.replace(/^Bearer\s+/i, "") ?? "";
  if (!token || token.startsWith("GECERSIZ")) return graphError(401, 190, "Invalid OAuth access token.");
  const pages = state().pages;
  let page = pages.get(token);
  if (!page) {
    const digits = [...token].reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) % 1_000_000, 7);
    page = { token, id: `10${String(digits).padStart(6, "0")}`, sent: [], closed: new Set(), subscribed: false, webhooks: {}, next: 1 };
    pages.set(token, page);
  }
  return page;
}

type Control = {
  action: "configure" | "message" | "delivery" | "read" | "sent" | "close" | "open" | "down" | "up";
  pageAccessToken?: string;
  /** "page" (Messenger) ya da "instagram". */
  object?: "page" | "instagram";
  url?: string;
  verifyToken?: string;
  appSecret?: string;
  from?: string;
  text?: string;
  image?: boolean;
  messageId?: string;
  signature?: string;
  to?: string;
};

async function deliver(page: FakePage, object: "page" | "instagram", messaging: Record<string, unknown>, signature?: string): Promise<number> {
  const webhook = page.webhooks[object];
  if (!webhook) return 409;
  const raw = JSON.stringify({ object, entry: [{ id: page.id, time: Date.now(), messaging: [{ recipient: { id: page.id }, timestamp: Date.now(), ...messaging }] }] });
  const response = await fetch(webhook.url, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Hub-Signature-256": signature ?? signPayload(webhook.appSecret, raw) },
    body: raw,
  });
  return response.status;
}

async function control(input: Control): Promise<Response> {
  if (input.action === "down" || input.action === "up") {
    state().down = input.action === "down";
    return Response.json({ down: state().down });
  }
  const page = input.pageAccessToken ? state().pages.get(input.pageAccessToken) : undefined;
  if (!page) return Response.json({ error: "unknown page" }, { status: 404 });
  const object = input.object ?? "page";
  switch (input.action) {
    case "configure": {
      if (!input.url || !input.appSecret) return Response.json({ error: "url and appSecret are required" }, { status: 422 });
      const challenge = randomBytes(8).toString("hex");
      const url = new URL(input.url);
      url.searchParams.set("hub.mode", "subscribe");
      url.searchParams.set("hub.verify_token", input.verifyToken ?? "");
      url.searchParams.set("hub.challenge", challenge);
      const response = await fetch(url);
      const verified = response.status === 200 && (await response.text()) === challenge;
      if (verified) page.webhooks[object] = { url: input.url, appSecret: input.appSecret };
      return Response.json({ verified, status: response.status, subscribed: page.subscribed });
    }
    case "message": {
      const from = input.from ?? "2400000000001234";
      const mid = input.messageId ?? `m_IN${Date.now()}${page.next++}`;
      page.closed.delete(from);
      // Görsel, taklidin kendi adresinden (Meta'nın dağıtım ağı yerine) indirilir.
      let message: Record<string, unknown> = { mid, text: input.text ?? "Merhaba" };
      const webhook = page.webhooks[object];
      if (input.image && webhook) {
        const mediaId = `m${Date.now()}${page.next++}`;
        state().media.set(mediaId, { bytes: TINY_PNG, type: "image/png" });
        message = { mid, attachments: [{ type: "image", payload: { url: `${new URL(webhook.url).origin}/api/dev/meta/media/${mediaId}` } }] };
      }
      return Response.json({ status: await deliver(page, object, { sender: { id: from }, message }, input.signature), messageId: mid });
    }
    case "delivery":
      return Response.json({ status: await deliver(page, object, { sender: { id: input.to ?? "2400000000001234" }, delivery: { mids: [input.messageId], watermark: Date.now() } }, input.signature) });
    case "read":
      return Response.json({ status: await deliver(page, object, { sender: { id: input.to ?? "2400000000001234" }, read: { mid: input.messageId, watermark: Date.now() } }, input.signature) });
    case "sent":
      return Response.json({ sent: page.sent, subscribed: page.subscribed });
    case "close":
    case "open":
      if (input.to) {
        if (input.action === "close") page.closed.add(input.to);
        else page.closed.delete(input.to);
      }
      return Response.json({ closed: [...page.closed] });
    default:
      return Response.json({ error: "unknown action" }, { status: 422 });
  }
}

const TINY_PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64");

export async function fakeMeta(request: Request, path: string[]): Promise<Response> {
  if (path[0] === "control") return control((await request.json().catch(() => ({}))) as Control);
  // Dağıtım ağındaki ek: anahtarsız indirilir.
  if (path[0] === "media") {
    const media = state().media.get(path[1] ?? "");
    return media ? new Response(new Uint8Array(media.bytes), { headers: { "Content-Type": media.type } }) : new Response("Not Found", { status: 404 });
  }
  if (state().down) return graphError(503, 2, "Service temporarily unavailable");
  const page = pageOf(request.headers.get("authorization"));
  if (page instanceof Response) return page;
  const [node, edge] = path;
  if (node !== "me") return graphError(404, 803, "Unknown path");

  if (request.method === "GET" && !edge) {
    const fields = new URL(request.url).searchParams.get("fields") ?? "";
    const base = { id: page.id, name: "Örnek Atölye" };
    if (!fields.includes("instagram_business_account")) return Response.json(base);
    return Response.json(page.token.startsWith("INSTAYOK") ? base : { ...base, instagram_business_account: { id: `17${page.id}`, username: "ornekatolye" } });
  }
  if (request.method === "POST" && edge === "subscribed_apps") {
    page.subscribed = true;
    return Response.json({ success: true });
  }
  if (request.method === "POST" && edge === "messages") {
    const body = (await request.json().catch(() => ({}))) as { recipient?: { id?: string }; message?: { text?: string } };
    const to = body.recipient?.id;
    if (!to || !body.message?.text) return graphError(400, 100, "Invalid parameter");
    if (page.closed.has(to)) return graphError(400, 10, "This message is sent outside of allowed window.", 2018278);
    const id = `m_OUT${Date.now()}${page.next++}`;
    page.sent.push({ to, text: body.message.text, id });
    return Response.json({ recipient_id: to, message_id: id });
  }
  return graphError(404, 803, "Unknown path");
}
