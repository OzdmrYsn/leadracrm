import { card, column, expect, expectNoA11yViolations, fill, gotoBoard, id, STAGE, t, test, u, WS } from "./support";
import type { APIRequestContext, Page } from "@playwright/test";
import { whatsappWindowClosed } from "../src/lib/whatsapp-window";

// WhatsApp Business (Cloud API), yerel Meta taklidine (api/dev/whatsapp) karşı sınanır; gerçek Meta'ya istek gitmez.
const c = t.channels;
const w = c.whatsapp;
const s = t.sources;
const CREDS = { phoneNumberId: "105550001234", accessToken: "EAAG-deneme-yerel-taklit-anahtari-0001", appSecret: "0123456789abcdef0123456789abcdef" };
const NAME = "Örnek Atölye (+90 850 000 12 34)";

type Channel = { id: string; kind: string; name: string; status: string; setup?: { webhookUrl: string; verifyToken: string } };
type Message = { id: string; body: string; direction: string; status: string; errorCode: string | null; externalMessageId?: string | null; file?: { kind: string } | null };
type Conversation = { id: string; contactName: string; channel: { kind: string; name: string }; leadId: string | null; lastInboundAt: string | null };
type Sent = { to: string; text: string; id: string };

const control = async (request: APIRequestContext, data: Record<string, unknown>) =>
  (await (await request.post("/api/dev/whatsapp/control", { data: { phoneNumberId: CREDS.phoneNumberId, ...data } })).json()) as {
    status?: number;
    verified?: boolean;
    messageId?: string;
    sent?: Sent[];
  };
const connect = async (page: Page, creds: Record<string, string> = CREDS) => page.request.post(`/api/w/${WS}/channels`, { data: { kind: "whatsapp", ...creds } });
/** Bağlar ve adresi Meta panelinde doğrulanmış gibi kurar; kanalı döndürür. */
async function connectAndVerify(page: Page): Promise<Channel> {
  const response = await connect(page);
  expect(response.status()).toBe(201);
  const channel = (await response.json()) as Channel;
  expect((await control(page.request, { action: "configure", url: channel.setup!.webhookUrl, verifyToken: channel.setup!.verifyToken, appSecret: CREDS.appSecret })).verified).toBe(true);
  return channel;
}
const conversations = async (page: Page) => (await (await page.request.get(`/api/w/${WS}/conversations?status=all`)).json()) as Conversation[];
const conversationOf = async (page: Page, name: string) => (await conversations(page)).find((item) => item.contactName === name)!;
const messagesOf = async (page: Page, conversationId: string) => (await (await page.request.get(`/api/w/${WS}/conversations/${conversationId}/messages`)).json()) as Message[];
const composer = (page: Page) => page.getByRole("textbox", { name: t.chat.composerLabel });

test.describe("F30 WhatsApp Business (yerel Meta taklidiyle)", () => {
  test("F30-H1 yönetici numarayı bağlar, adresi doğrular; yazan kişi lead olur, yanıt WhatsApp'a gider ve okundu olur", async ({ page }) => {
    await page.goto(`/w/${WS}/sources`);
    await page.getByRole("button", { name: fill(s.connectLabel, { name: s.items.whatsapp.name }) }).click();
    const dialog = page.getByRole("dialog", { name: fill(c.dialogTitle, { name: t.chat.channel.whatsapp }) });
    await expect(dialog.getByText(w.devNotice)).toBeVisible();
    // Boş gönderilirse her alan kendi hatasını söyler.
    await dialog.getByRole("button", { name: w.submit }).click();
    await expect(dialog.getByText(w.required)).toHaveCount(3);
    await expectNoA11yViolations(page);
    await dialog.getByRole("button", { name: w.devFill }).click();
    await dialog.getByRole("button", { name: w.submit }).click();
    await expect(dialog.getByText(fill(c.done, { name: NAME }))).toBeVisible();

    // Son adım: Meta paneline girilecek adres ve doğrulama belirteci bir kez gösterilir.
    await expect(dialog.getByRole("heading", { name: w.lastStepTitle })).toBeVisible();
    const [channel] = ((await (await page.request.get(`/api/w/${WS}/channels`)).json()) as { items: Channel[] }).items.filter((item) => item.kind === "whatsapp" && item.name === NAME);
    await expect(dialog.getByRole("textbox", { name: w.webhookUrl })).toHaveValue(new RegExp(`/api/hooks/whatsapp/${channel.id}$`));
    await expect(dialog.getByRole("textbox", { name: w.verifyToken })).toHaveValue(/^[A-Za-z0-9_-]{40,}$/);
    await expectNoA11yViolations(page);
    await dialog.getByRole("button", { name: w.devVerify }).click();
    await expect(dialog.getByText(w.devVerified)).toBeVisible();
    await dialog.getByRole("button", { name: t.intakes.done }).click();
    // Anahtarlar hiçbir yanıtta dönmez.
    const list = await (await page.request.get(`/api/w/${WS}/channels`)).text();
    for (const secret of Object.values(CREDS).slice(1)) expect(list).not.toContain(secret);

    // Bir kişi WhatsApp'tan yazar: imzalı bildirim gelir, kişi ve talep açılır.
    expect((await control(page.request, { action: "message", from: "905321234567", name: "Ayşe Yılmaz", text: "Merhaba, katalog alabilir miyim?" })).status).toBe(200);
    await gotoBoard(page);
    await expect(card(column(page, STAGE.incoming), "WhatsApp talebi").filter({ hasText: "Ayşe Yılmaz" })).toContainText("Merhaba, katalog alabilir miyim?");
    const conversation = await conversationOf(page, "Ayşe Yılmaz");
    expect(conversation.channel).toMatchObject({ kind: "whatsapp", name: NAME });

    // Gelen kutusundan yanıt: WhatsApp'a gider; 24 saat uyarısı çıkmaz (kişi az önce yazdı).
    await page.goto(`/w/${WS}/inbox`);
    await page.getByRole("button", { name: /Ayşe Yılmaz/ }).click();
    await expect(page.getByText(w.window)).toHaveCount(0);
    await composer(page).fill("Merhaba Ayşe Hanım, kataloğu hemen gönderiyorum.");
    await composer(page).press("Control+Enter");
    await expect.poll(async () => (await control(page.request, { action: "sent" })).sent?.map((item) => ({ to: item.to, text: item.text }))).toEqual([
      { to: "905321234567", text: "Merhaba Ayşe Hanım, kataloğu hemen gönderiyorum." },
    ]);
    await expect.poll(async () => (await messagesOf(page, conversation.id)).at(-1)).toMatchObject({ direction: "out", status: "sent", errorCode: null });

    // Meta önce "iletildi", sonra "okundu" bildirir.
    const sentId = (await control(page.request, { action: "sent" })).sent![0].id;
    expect((await control(page.request, { action: "status", messageId: sentId, status: "delivered" })).status).toBe(200);
    expect((await control(page.request, { action: "status", messageId: sentId, status: "read" })).status).toBe(200);
    await expect.poll(async () => (await messagesOf(page, conversation.id)).at(-1)?.status).toBe("read");

    // Kişi kartında numara "+" ile yazılır.
    const lead = await (await page.request.get(`/api/w/${WS}/leads/${conversation.leadId}`)).json();
    expect(JSON.stringify(lead)).toContain("+905321234567");
  });

  test("F30-E1 aynı bildirim iki kez gelirse tek mesaj yazılır; fotoğraf indirilip açıklamasıyla mesaja bağlanır", async ({ page }) => {
    await connectAndVerify(page);
    const first = await control(page.request, { action: "message", from: "905339998877", name: "Emre Tan", text: "İlk mesaj" });
    // Meta yanıt alamazsa aynı bildirimi yeniden gönderir.
    expect((await control(page.request, { action: "message", from: "905339998877", name: "Emre Tan", text: "İlk mesaj", messageId: first.messageId })).status).toBe(200);
    await control(page.request, { action: "message", from: "905339998877", name: "Emre Tan", image: true, text: "Dolabın ölçüleri" });
    const conversation = await conversationOf(page, "Emre Tan");
    // Fotoğraf Meta'dan indirilip mesaja bağlanır; metin açıklamasıdır.
    await expect.poll(async () => (await messagesOf(page, conversation.id)).map((message) => [message.body, message.file?.kind ?? null])).toEqual([
      ["İlk mesaj", null],
      ["Dolabın ölçüleri", "picture"],
    ]);
  });

  test("F30-E2 24 saat geçtiyse yazma kutusu uyarır; Meta reddederse mesaj nedeniyle başarısız olur, kişi yazınca yeniden deneme gider", async ({ page }) => {
    await connectAndVerify(page);
    await control(page.request, { action: "message", from: "905441112233", name: "Lale Demir", text: "Fiyat?" });

    // Uyarı: müşterinin son mesajı 24 saatten eskiyse (konuşma listesi iki gün önceki bir zamanla döndürülür).
    // Sayfa konuşma listesini aralıklarla yeniden sorar; sayfa kapanırken yarıda kalan yanıt yok sayılır.
    await page.route(/\/api\/w\/demo\/conversations(\?|$)/, async (route) => {
      const response = await route.fetch().catch(() => null);
      if (!response) return;
      const list = (await response.json().catch(() => null)) as Conversation[] | null;
      if (!list) return;
      const items = list.map((item) =>
        item.contactName === "Lale Demir" ? { ...item, lastInboundAt: new Date(Date.now() - 2 * 24 * 3600_000).toISOString() } : item,
      );
      await route.fulfill({ response, json: items }).catch(() => undefined);
    });
    await page.goto(`/w/${WS}/inbox`);
    await page.getByRole("button", { name: /Lale Demir/ }).click();
    await expect(page.getByText(w.window)).toBeVisible();
    await expectNoA11yViolations(page);

    // Meta pencerenin kapandığını söylerse mesaj başarısız olur ve nedeni yazar.
    await control(page.request, { action: "close", to: "905441112233" });
    await composer(page).fill("Fiyat listemiz ektedir");
    await composer(page).press("Control+Enter");
    const failed = page.getByRole("listitem").filter({ hasText: "Fiyat listemiz ektedir" });
    await expect(failed.getByText(`${t.chat.status.failed}: ${t.chat.failReasons.window_closed}`)).toBeVisible();
    const conversation = await conversationOf(page, "Lale Demir");
    expect((await messagesOf(page, conversation.id)).at(-1)).toMatchObject({ status: "failed", errorCode: "window_closed" });
    // Kanal kopmuş sayılmaz.
    const channels = ((await (await page.request.get(`/api/w/${WS}/channels`)).json()) as { items: Channel[] }).items;
    expect(channels.find((item) => item.kind === "whatsapp" && item.name === NAME)?.status).toBe("connected");

    // Kişi yeniden yazınca pencere açılır; yeniden deneme gider.
    await control(page.request, { action: "message", from: "905441112233", name: "Lale Demir", text: "Gönderebilirsiniz" });
    await failed.getByRole("button", { name: new RegExp(`^${t.chat.retry}`) }).click();
    await expect.poll(async () => (await messagesOf(page, conversation.id)).find((message) => message.body === "Fiyat listemiz ektedir")?.status).toBe("sent");
  });

  test.describe("güvenlik", () => {
    test.use({ allow4xx: [401, 403, 404, 422] });

    test("F30-N1 imzasız ya da yanlış imzalı bildirim, yanlış doğrulama belirteci ve geçersiz anahtar reddedilir", async ({ page }) => {
      const bad = await connect(page, { ...CREDS, accessToken: "GECERSIZ-anahtar-0000000000000" });
      expect(bad.status()).toBe(422);
      expect((await bad.json()).error.code).toBe("channel_invalid_token");
      expect((await connect(page, { ...CREDS, appSecret: "kisa" })).status()).toBe(422);

      const channel = await connectAndVerify(page);
      const hook = `/api/hooks/whatsapp/${channel.id}`;
      // Meta'nın adres doğrulaması: yalnız doğru belirteçle challenge döner.
      const verify = (token: string) => page.request.get(u(`${hook}?hub.mode=subscribe&hub.verify_token=${encodeURIComponent(token)}&hub.challenge=12345`));
      expect((await verify("yanlis")).status()).toBe(403);
      const ok = await verify(channel.setup!.verifyToken);
      expect(ok.status()).toBe(200);
      expect(await ok.text()).toBe("12345");
      expect((await page.request.get(`/api/hooks/whatsapp/${id("ch-yok")}?hub.mode=subscribe&hub.verify_token=x&hub.challenge=1`)).status()).toBe(403);

      // Yanlış imza ve imzasız bildirim 401; hiçbir şey yazılmaz.
      expect((await control(page.request, { action: "message", from: "905550000001", name: "Sahte", text: "x", signature: "sha256=00" })).status).toBe(401);
      const unsigned = await page.request.post(hook, { data: { object: "whatsapp_business_account", entry: [] } });
      expect(unsigned.status()).toBe(401);
      expect((await conversations(page)).some((item) => item.contactName === "Sahte")).toBe(false);
      // Örnek verinin kanalı bildirim kabul etmez: anahtarı yoktur.
      expect((await page.request.post(`/api/hooks/whatsapp/${id("ch-wa")}`, { data: {} })).status()).toBe(404);
    });
  });

  test("F30-U1 24 saat kuralı yalnız WhatsApp konuşmalarında ve son gelen mesaja göre uygulanır", () => {
    const now = Date.parse("2026-12-02T12:00:00Z");
    const whatsapp = { channel: { id: "c", kind: "whatsapp" as const, name: "W" } };
    expect(whatsappWindowClosed({ ...whatsapp, lastInboundAt: "2026-12-02T01:00:00Z" }, now)).toBe(false);
    expect(whatsappWindowClosed({ ...whatsapp, lastInboundAt: "2026-12-01T11:59:00Z" }, now)).toBe(true);
    expect(whatsappWindowClosed({ ...whatsapp, lastInboundAt: null }, now)).toBe(true);
    expect(whatsappWindowClosed({ channel: { id: "c", kind: "telegram", name: "T" }, lastInboundAt: null }, now)).toBe(false);
    expect(whatsappWindowClosed(null, now)).toBe(false);
  });
});
