import { card, column, expect, expectNoA11yViolations, fill, gotoBoard, STAGE, t, test, u, WS } from "./support";
import type { APIRequestContext, Page } from "@playwright/test";
import { replyWindowClosed } from "../src/lib/whatsapp-window";
import { allowedMediaUrl } from "../src/server/channels/media-url";

// Messenger ve Instagram (Messenger Platform), yerel Meta taklidine (api/dev/meta) karşı sınanır; gerçek Meta'ya istek gitmez.
const c = t.channels;
const s = t.sources;
const PAGE = "EAAB-deneme-yerel-sayfa-anahtari-0001";
const SECRET = "0123456789abcdef0123456789abcdef";

type Kind = "facebook" | "instagram";
type Channel = { id: string; kind: string; name: string; status: string; setup?: { webhookUrl: string; verifyToken: string } };
type Message = { body: string; direction: string; status: string; errorCode: string | null; file?: { kind: string; mime: string } | null };
type Conversation = { id: string; contactName: string; channel: { kind: string; name: string }; leadId: string | null; lastInboundAt: string | null };

const object = (kind: Kind) => (kind === "facebook" ? "page" : "instagram");
const control = async (request: APIRequestContext, kind: Kind, data: Record<string, unknown>) =>
  (await (await request.post("/api/dev/meta/control", { data: { pageAccessToken: PAGE, object: object(kind), ...data } })).json()) as {
    status?: number;
    verified?: boolean;
    subscribed?: boolean;
    messageId?: string;
    sent?: Array<{ to: string; text: string; id: string }>;
  };
const connect = (page: Page, kind: Kind, token = PAGE) => page.request.post(`/api/w/${WS}/channels`, { data: { kind, pageAccessToken: token, appSecret: SECRET } });
async function connectAndVerify(page: Page, kind: Kind): Promise<Channel> {
  const response = await connect(page, kind);
  expect(response.status()).toBe(201);
  const channel = (await response.json()) as Channel;
  expect((await control(page.request, kind, { action: "configure", url: channel.setup!.webhookUrl, verifyToken: channel.setup!.verifyToken, appSecret: SECRET })).verified).toBe(true);
  return channel;
}
const conversations = async (page: Page) => (await (await page.request.get(`/api/w/${WS}/conversations?status=all`)).json()) as Conversation[];
const conversationOf = async (page: Page, name: string) => (await conversations(page)).find((item) => item.contactName === name)!;
const messagesOf = async (page: Page, id: string) => (await (await page.request.get(`/api/w/${WS}/conversations/${id}/messages`)).json()) as Message[];
const composer = (page: Page) => page.getByRole("textbox", { name: t.chat.composerLabel });

test.describe("F31 Messenger ve Instagram (yerel Meta taklidiyle)", () => {
  test("F31-H1 Messenger: sayfa bağlanır ve uygulamaya abone edilir; yazan kişi talep olur, yanıt gider, okundu olur", async ({ page }) => {
    await page.goto(`/w/${WS}/sources`);
    await page.getByRole("button", { name: fill(s.connectLabel, { name: s.items.messenger.name }) }).click();
    const dialog = page.getByRole("dialog", { name: fill(c.dialogTitle, { name: t.chat.channel.facebook }) });
    await expect(dialog.getByText(c.meta.devNotice)).toBeVisible();
    await expectNoA11yViolations(page);
    await dialog.getByRole("button", { name: c.whatsapp.devFill }).click();
    await dialog.getByRole("button", { name: c.messenger.submit }).click();
    await expect(dialog.getByText(fill(c.done, { name: "Örnek Atölye" }))).toBeVisible();
    await expect(dialog.getByRole("textbox", { name: c.whatsapp.webhookUrl })).toHaveValue(/\/api\/hooks\/facebook\/[0-9a-f-]{36}$/);
    await dialog.getByRole("button", { name: c.whatsapp.devVerify }).click();
    await expect(dialog.getByText(c.whatsapp.devVerified)).toBeVisible();
    await dialog.getByRole("button", { name: t.intakes.done }).click();
    // Sayfa uygulamaya API ile abone edildi; anahtar hiçbir yanıtta dönmez.
    expect((await control(page.request, "facebook", { action: "sent" })).subscribed).toBe(true);
    expect(await (await page.request.get(`/api/w/${WS}/channels`)).text()).not.toContain(PAGE);

    expect((await control(page.request, "facebook", { action: "message", from: "2400000000004321", text: "Mağazanız kaçta açılıyor?" })).status).toBe(200);
    await gotoBoard(page);
    await expect(card(column(page, STAGE.incoming), "Messenger talebi")).toContainText("Mağazanız kaçta açılıyor?");
    const conversation = await conversationOf(page, "Messenger kişisi 4321");
    expect(conversation.channel.kind).toBe("facebook");

    await page.goto(`/w/${WS}/inbox`);
    await page.getByRole("button", { name: /Messenger kişisi 4321/ }).click();
    await composer(page).fill("Hafta içi 09.00'da açılıyoruz.");
    await composer(page).press("Control+Enter");
    await expect.poll(async () => (await control(page.request, "facebook", { action: "sent" })).sent?.map((item) => item.text)).toEqual(["Hafta içi 09.00'da açılıyoruz."]);
    const sentId = (await control(page.request, "facebook", { action: "sent" })).sent![0].id;
    await control(page.request, "facebook", { action: "delivery", to: "2400000000004321", messageId: sentId });
    await control(page.request, "facebook", { action: "read", to: "2400000000004321", messageId: sentId });
    await expect.poll(async () => (await messagesOf(page, conversation.id)).at(-1)?.status).toBe("read");
  });

  test("F31-H2 Instagram: işletme hesabıyla bağlanır; doğrudan mesaj talep olur; görsel indirilip mesaja bağlanır", async ({ page }) => {
    const channel = await connectAndVerify(page, "instagram");
    expect(channel.name).toBe("@ornekatolye");
    await control(page.request, "instagram", { action: "message", from: "1780000000008765", text: "Bu ürünün fiyatı nedir?" });
    await control(page.request, "instagram", { action: "message", from: "1780000000008765", image: true });
    const conversation = await conversationOf(page, "Instagram kişisi 8765");
    expect(conversation.channel).toMatchObject({ kind: "instagram", name: "@ornekatolye" });
    // Görsel, bildirimdeki adresinden indirilip mesaja bağlanır.
    await expect.poll(async () => (await messagesOf(page, conversation.id)).map((message) => [message.body, message.file?.kind ?? null])).toEqual([
      ["Bu ürünün fiyatı nedir?", null],
      ["", "picture"],
    ]);
  });

  test("F31-E1 24 saatlik pencere kapanınca Messenger uyarısı çıkar ve mesaj nedeniyle başarısız olur", async ({ page }) => {
    await connectAndVerify(page, "facebook");
    await control(page.request, "facebook", { action: "message", from: "2400000000009999", text: "Selam" });
    // Sayfa konuşma listesini aralıklarla yeniden sorar; sayfa kapanırken yarıda kalan yanıt yok sayılır.
    await page.route(/\/api\/w\/demo\/conversations(\?|$)/, async (route) => {
      const response = await route.fetch().catch(() => null);
      if (!response) return;
      const list = (await response.json().catch(() => null)) as Conversation[] | null;
      if (!list) return;
      const items = list.map((item) =>
        item.contactName === "Messenger kişisi 9999" ? { ...item, lastInboundAt: new Date(Date.now() - 3 * 24 * 3600_000).toISOString() } : item,
      );
      await route.fulfill({ response, json: items }).catch(() => undefined);
    });
    await page.goto(`/w/${WS}/inbox`);
    await page.getByRole("button", { name: /Messenger kişisi 9999/ }).click();
    await expect(page.getByText(fill(c.window, { channel: t.chat.channel.facebook }))).toBeVisible();
    await control(page.request, "facebook", { action: "close", to: "2400000000009999" });
    await composer(page).fill("Kampanyamız başladı");
    await composer(page).press("Control+Enter");
    await expect(page.getByRole("listitem").filter({ hasText: "Kampanyamız başladı" }).getByText(`${t.chat.status.failed}: ${t.chat.failReasons.window_closed}`)).toBeVisible();
  });

  test.describe("güvenlik", () => {
    test.use({ allow4xx: [401, 403, 422] });

    test("F31-N1 geçersiz anahtar, Instagram hesabı olmayan sayfa, yanlış belirteç ve yanlış imza reddedilir", async ({ page }) => {
      expect((await connect(page, "facebook", "GECERSIZ-sayfa-anahtari-000000")).status()).toBe(422);
      const noInstagram = await connect(page, "instagram", "INSTAYOK-sayfa-anahtari-0000000");
      expect(noInstagram.status()).toBe(422);
      expect((await noInstagram.json()).error.code).toBe("channel_invalid_token");

      const channel = await connectAndVerify(page, "facebook");
      const hook = `/api/hooks/facebook/${channel.id}`;
      expect((await page.request.get(u(`${hook}?hub.mode=subscribe&hub.verify_token=yanlis&hub.challenge=1`))).status()).toBe(403);
      expect((await control(page.request, "facebook", { action: "message", from: "2400000000000001", text: "x", signature: "sha256=00" })).status).toBe(401);
      expect((await page.request.post(hook, { data: { object: "page", entry: [] } })).status()).toBe(401);
      // Reddedilen bildirimden hiçbir kişi ya da konuşma yazılmadı.
      expect((await conversations(page)).some((item) => item.contactName === "Messenger kişisi 0001")).toBe(false);
    });
  });

  test("F31-U1 24 saat kuralı WhatsApp, Messenger ve Instagram'da uygulanır; Telegram ve Viber'de uygulanmaz", () => {
    const now = Date.parse("2026-12-02T12:00:00Z");
    const old = "2026-11-30T12:00:00Z";
    for (const kind of ["whatsapp", "facebook", "instagram"] as const) expect(replyWindowClosed({ channel: { id: "c", kind, name: "" }, lastInboundAt: old }, now)).toBe(true);
    for (const kind of ["telegram", "viber", "livechat"] as const) expect(replyWindowClosed({ channel: { id: "c", kind, name: "" }, lastInboundAt: old }, now)).toBe(false);
  });

  test("F31-U2 gelen ek yalnız sağlayıcının HTTPS alan adından indirilir", () => {
    const hosts = ["fbcdn.net", "cdninstagram.com"];
    expect(allowedMediaUrl("https://scontent.xx.fbcdn.net/v/t1/a.jpg", hosts, null)).toBe(true);
    expect(allowedMediaUrl("https://fbcdn.net/a.jpg", hosts, null)).toBe(true);
    expect(allowedMediaUrl("http://scontent.xx.fbcdn.net/a.jpg", hosts, null)).toBe(false);
    expect(allowedMediaUrl("https://fbcdn.net.saldirgan.test/a.jpg", hosts, null)).toBe(false);
    expect(allowedMediaUrl("https://169.254.169.254/latest/meta-data", hosts, null)).toBe(false);
    expect(allowedMediaUrl("http://localhost:3000/api/dev/meta/media/1", hosts, "http://localhost:3000")).toBe(true);
    expect(allowedMediaUrl("http://localhost:3000/api/dev/meta/media/1", hosts, null)).toBe(false);
    expect(allowedMediaUrl("adres-degil", hosts, null)).toBe(false);
  });
});
