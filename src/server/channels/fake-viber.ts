// Yalnız geliştirme: Viber REST Bot API'nin küçük bir taklidi. Gerçek bir Viber botu olmadan "anahtarı gir, mesaj al,
// yanıtla" akışı bununla denenir. Durum bu sürecin belleğindedir. Üretimde bu dosyaya giden yol kapalıdır.
import { signViber, VIBER_TOKEN } from "./viber";

type FakeBot = {
  token: string;
  id: string;
  webhook: string | null;
  sent: Array<{ receiver: string; text: string; token: number; sender: string }>;
  unsubscribed: Set<string>;
  next: number;
};
type FakeState = { bots: Map<string, FakeBot>; down: boolean; media: Map<string, { bytes: Uint8Array; type: string }> };

const globalFake = globalThis as typeof globalThis & { __yscFakeViber?: FakeState };
const state = () => (globalFake.__yscFakeViber ??= { bots: new Map(), down: false, media: new Map() });

export function resetFakeViber(): void {
  globalFake.__yscFakeViber = { bots: new Map(), down: false, media: new Map() };
}

/** Anahtar biçime uyuyorsa bot vardır; "GECERSIZ" ile başlayanlar reddedilir (Viber'de durum 2). */
function botOf(token: string | null): FakeBot | null {
  if (!token || !VIBER_TOKEN.test(token) || token.startsWith("GECERSIZ")) return null;
  const bots = state().bots;
  let bot = bots.get(token);
  if (!bot) {
    bot = { token, id: `pa:${token.slice(0, 8)}`, webhook: null, sent: [], unsubscribed: new Set(), next: 5_000_000_000 };
    bots.set(token, bot);
  }
  return bot;
}

type Control = {
  action: "message" | "delivered" | "seen" | "failed" | "sent" | "webhook" | "unsubscribe" | "subscribe" | "down" | "up";
  token?: string;
  from?: string;
  name?: string;
  text?: string;
  picture?: boolean;
  messageToken?: number;
  signature?: string;
};

async function post(bot: FakeBot, payload: Record<string, unknown>, signature?: string): Promise<number> {
  if (!bot.webhook) return 409;
  const raw = JSON.stringify(payload);
  const response = await fetch(bot.webhook, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Viber-Content-Signature": signature ?? signViber(bot.token, raw) },
    body: raw,
  });
  return response.status;
}

async function control(input: Control): Promise<Response> {
  if (input.action === "down" || input.action === "up") {
    state().down = input.action === "down";
    return Response.json({ down: state().down });
  }
  const bot = input.token ? state().bots.get(input.token) : undefined;
  if (!bot) return Response.json({ error: "unknown bot" }, { status: 404 });
  const from = input.from ?? "01234567890A=";
  switch (input.action) {
    case "message": {
      const messageToken = input.messageToken ?? bot.next++;
      bot.unsubscribed.delete(from);
      // Görsel, taklidin kendi adresinden (Viber'in dağıtım ağı yerine) indirilir.
      let message: Record<string, unknown> = { type: "text", text: input.text ?? "Merhaba" };
      if (input.picture && bot.webhook) {
        const mediaId = `v${messageToken}`;
        state().media.set(mediaId, { bytes: TINY_PNG, type: "image/png" });
        message = { type: "picture", text: input.text ?? "", media: `${new URL(bot.webhook).origin}/api/dev/viber/media/${mediaId}` };
      }
      const status = await post(bot, { event: "message", timestamp: Date.now(), message_token: messageToken, sender: { id: from, name: input.name ?? "Deniz Arslan", language: "tr" }, message }, input.signature);
      return Response.json({ status, messageToken });
    }
    case "delivered":
    case "seen":
    case "failed":
      return Response.json({ status: await post(bot, { event: input.action, timestamp: Date.now(), message_token: input.messageToken, user_id: from }, input.signature) });
    case "sent":
      return Response.json({ sent: bot.sent });
    case "webhook":
      return Response.json({ webhook: bot.webhook });
    case "unsubscribe":
    case "subscribe":
      if (input.action === "unsubscribe") bot.unsubscribed.add(from);
      else bot.unsubscribed.delete(from);
      return Response.json({ unsubscribed: [...bot.unsubscribed] });
    default:
      return Response.json({ error: "unknown action" }, { status: 422 });
  }
}

const TINY_PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64");

export async function fakeViber(request: Request, path: string[]): Promise<Response> {
  // Dağıtım ağındaki ek: anahtarsız indirilir.
  if (path[0] === "media") {
    const media = state().media.get(path[1] ?? "");
    return media ? new Response(new Uint8Array(media.bytes), { headers: { "Content-Type": media.type } }) : new Response("Not Found", { status: 404 });
  }
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  if (path[0] === "control") return control(body as unknown as Control);
  if (state().down) return new Response("Bad Gateway", { status: 502 });
  const bot = botOf(request.headers.get("x-viber-auth-token"));
  if (!bot) return Response.json({ status: 2, status_message: "invalidAuthToken" });
  switch (path[0]) {
    case "get_account_info":
      return Response.json({ status: 0, status_message: "ok", id: bot.id, name: "Örnek Atölye", uri: "ornekatolye" });
    case "set_webhook": {
      const url = typeof body.url === "string" ? body.url : "";
      if (!url) {
        bot.webhook = null;
        return Response.json({ status: 0, status_message: "ok" });
      }
      // Viber adresi kurarken bir deneme bildirimi gönderir; 200 dönmezse adres kurulmaz.
      const ping = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ event: "webhook", timestamp: Date.now(), message_token: 1 }) });
      if (ping.status !== 200) return Response.json({ status: 1, status_message: "invalidUrl" });
      bot.webhook = url;
      return Response.json({ status: 0, status_message: "ok", event_types: body.event_types ?? [] });
    }
    case "send_message": {
      const receiver = typeof body.receiver === "string" ? body.receiver : "";
      const text = typeof body.text === "string" ? body.text : "";
      const sender = (body.sender as { name?: string } | undefined)?.name ?? "";
      if (!receiver || !text || !sender) return Response.json({ status: 3, status_message: "badData" });
      if (bot.unsubscribed.has(receiver)) return Response.json({ status: 6, status_message: "receiverNotSubscribed" });
      const token = bot.next++;
      bot.sent.push({ receiver, text, token, sender });
      return Response.json({ status: 0, status_message: "ok", message_token: token });
    }
    default:
      return Response.json({ status: 3, status_message: "badData" });
  }
}
