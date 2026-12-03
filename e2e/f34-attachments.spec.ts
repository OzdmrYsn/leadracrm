import { expect, expectNoA11yViolations, fill, gotoLead, t, test, WS } from "./support";
import type { Page } from "@playwright/test";

// Sohbet ekleri: görsel ve dosya, Telegram ve WhatsApp taklitlerine karşı. Dosyalar yerel depoya (.data/uploads) yazılır.
const c = t.chat;
const TG_TOKEN = "100200300:DENEME-yerel-taklit-belirteci-0001";
const WA = { phoneNumberId: "105550001234", accessToken: "EAAG-deneme-yerel-taklit-anahtari-0001", appSecret: "0123456789abcdef0123456789abcdef" };

/** 1x1 piksel PNG. */
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64");
const PDF = Buffer.from("%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n");

type Message = { id: string; body: string; status: string; errorCode: string | null; file: { id: string; name: string; mime: string; size: number; kind: string } | null };
type Conversation = { id: string; contactName: string; lastMessagePreview: string | null; channel: { kind: string } };

const composer = (page: Page) => page.getByRole("textbox", { name: c.composerLabel });
const conversationOf = async (page: Page, name: string) => ((await (await page.request.get(`/api/w/${WS}/conversations?status=all`)).json()) as Conversation[]).find((item) => item.contactName === name)!;
const messagesOf = async (page: Page, id: string) => (await (await page.request.get(`/api/w/${WS}/conversations/${id}/messages`)).json()) as Message[];
/** Dosya bağlantısı: okunur adı dosyanın adıyla başlar. */
const fileLink = (page: Page, name: string) => page.getByRole("link", { name: new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`) });
const attach = (page: Page, file: { name: string; mimeType: string; buffer: Buffer }) => page.locator('input[type="file"]').setInputFiles(file);

test.describe("F34 sohbet ekleri", () => {
  test("F34-H1 Telegram'a açıklamalı görsel gider; akışta görünür, dosya oturumla indirilir; önizleme türünü söyler", async ({ page }) => {
    expect((await page.request.post(`/api/w/${WS}/channels`, { data: { kind: "telegram", token: TG_TOKEN } })).status()).toBe(201);
    await page.request.post("/api/dev/telegram/control", { data: { token: TG_TOKEN, action: "message", chatId: 700300, firstName: "Sena", text: "Çizimi gönderir misiniz?" } });

    await page.goto(`/w/${WS}/inbox`);
    await page.getByRole("button", { name: /Sena/ }).click();
    await attach(page, { name: "olcu.png", mimeType: "image/png", buffer: PNG });
    // Seçilen ek, kaldırma düğmesiyle kutunun üstünde görünür.
    await expect(page.getByRole("button", { name: fill(c.attachRemove, { name: "olcu.png" }) })).toBeVisible();
    await expectNoA11yViolations(page);
    await composer(page).fill("Ölçü çizimi ekte");
    await composer(page).press("Control+Enter");

    const sent = async () =>
      ((await (await page.request.post("/api/dev/telegram/control", { data: { token: TG_TOKEN, action: "sent" } })).json()) as { sent: Array<{ chatId: string; text: string; file?: { kind: string; name: string; type: string } }> }).sent;
    await expect.poll(async () => (await sent()).at(-1)).toMatchObject({ chatId: "700300", text: "Ölçü çizimi ekte", file: { kind: "photo", name: "olcu.png", type: "image/png" } });
    const image = page.getByRole("img", { name: "olcu.png" });
    await expect(image).toBeVisible();
    await expect(page.getByRole("link", { name: fill(c.fileOpen, { name: "olcu.png" }) })).toBeVisible();

    const conversation = await conversationOf(page, "Sena");
    const message = (await messagesOf(page, conversation.id)).at(-1)!;
    expect(message).toMatchObject({ status: "sent", body: "Ölçü çizimi ekte", file: { name: "olcu.png", mime: "image/png", size: PNG.length, kind: "picture" } });
    const download = await page.request.get(`/api/w/${WS}/files/${message.file!.id}`);
    expect(download.status()).toBe(200);
    expect(download.headers()["content-type"]).toBe("image/png");
    expect(download.headers()["x-content-type-options"]).toBe("nosniff");
    expect(Buffer.compare(await download.body(), PNG)).toBe(0);
    expect(conversation.lastMessagePreview).toBe("[Fotoğraf] Ölçü çizimi ekte");
  });

  test("F34-H2 WhatsApp'a PDF belge olarak gider (önce medya yüklenir); akışta indirilebilir dosya olarak durur", async ({ page }) => {
    const made = await page.request.post(`/api/w/${WS}/channels`, { data: { kind: "whatsapp", ...WA } });
    const channel = (await made.json()) as { setup: { webhookUrl: string; verifyToken: string } };
    const control = (data: Record<string, unknown>) => page.request.post("/api/dev/whatsapp/control", { data: { phoneNumberId: WA.phoneNumberId, ...data } }).then((response) => response.json());
    await control({ action: "configure", url: channel.setup.webhookUrl, verifyToken: channel.setup.verifyToken, appSecret: WA.appSecret });
    await control({ action: "message", from: "905321234567", name: "Ayşe Yılmaz", text: "Teklifi alabilir miyim?" });

    await page.goto(`/w/${WS}/inbox`);
    await page.getByRole("button", { name: /Ayşe Yılmaz/ }).click();
    await attach(page, { name: "teklif.pdf", mimeType: "application/pdf", buffer: PDF });
    await page.getByRole("button", { name: c.send }).click();
    await expect.poll(async () => ((await control({ action: "sent" })) as { sent: Array<{ media?: { kind: string; name: string } }> }).sent.at(-1)?.media).toMatchObject({ kind: "document", name: "teklif.pdf" });
    await expect(fileLink(page, "teklif.pdf")).toBeVisible();
  });

  test("F34-E1 yazma kutusu desteklenmeyen türü ve 5 MB'tan büyük dosyayı göndermeden söyler; ek kaldırılabilir; örnek kanalda ek lead kartından gider", async ({ page }) => {
    await gotoLead(page, "l-kitchen");
    await attach(page, { name: "kurulum.zip", mimeType: "application/zip", buffer: Buffer.from("PK") });
    await expect(page.getByText(c.attachType)).toBeVisible();
    await attach(page, { name: "buyuk.png", mimeType: "image/png", buffer: Buffer.alloc(5 * 1024 * 1024 + 1) });
    await expect(page.getByText(c.attachTooLarge)).toBeVisible();

    await attach(page, { name: "kroki.png", mimeType: "image/png", buffer: PNG });
    await page.getByRole("button", { name: fill(c.attachRemove, { name: "kroki.png" }) }).click();
    await expect(page.getByRole("button", { name: fill(c.attachRemove, { name: "kroki.png" }) })).toHaveCount(0);

    await attach(page, { name: "kroki.png", mimeType: "image/png", buffer: PNG });
    await page.getByRole("button", { name: c.send }).click();
    await expect(page.getByRole("list", { name: t.lead.feed }).getByRole("img", { name: "kroki.png" })).toBeVisible();
  });

  test("F34-H3 müşterinin gönderdiği belge ve görsel kanaldan indirilir; akışta gösterilir ve oturumla iner", async ({ page }) => {
    // Telegram: belge (PDF).
    expect((await page.request.post(`/api/w/${WS}/channels`, { data: { kind: "telegram", token: TG_TOKEN } })).status()).toBe(201);
    await page.request.post("/api/dev/telegram/control", {
      data: { token: TG_TOKEN, action: "message", chatId: 700400, firstName: "Lale", text: "Teklif şartnamesi", document: { name: "sartname.pdf", type: "application/pdf", base64: PDF.toString("base64") } },
    });
    const lale = await conversationOf(page, "Lale");
    const fromTelegram = (await messagesOf(page, lale.id)).at(-1)!;
    expect(fromTelegram).toMatchObject({ body: "Teklif şartnamesi", file: { name: "sartname.pdf", mime: "application/pdf", kind: "file", size: PDF.length } });
    const pdf = await page.request.get(`/api/w/${WS}/files/${fromTelegram.file!.id}`);
    expect(pdf.status()).toBe(200);
    expect(pdf.headers()["content-disposition"]).toContain("attachment");
    expect(Buffer.compare(await pdf.body(), PDF)).toBe(0);

    // WhatsApp: görsel.
    const made = await page.request.post(`/api/w/${WS}/channels`, { data: { kind: "whatsapp", ...WA } });
    const channel = (await made.json()) as { setup: { webhookUrl: string; verifyToken: string } };
    const control = (data: Record<string, unknown>) => page.request.post("/api/dev/whatsapp/control", { data: { phoneNumberId: WA.phoneNumberId, ...data } });
    await control({ action: "configure", url: channel.setup.webhookUrl, verifyToken: channel.setup.verifyToken, appSecret: WA.appSecret });
    await control({ action: "message", from: "905449990011", name: "Kerem Uslu", image: true, text: "Mutfağın şu anki hâli" });
    const kerem = await conversationOf(page, "Kerem Uslu");
    const fromWhatsApp = (await messagesOf(page, kerem.id)).at(-1)!;
    expect(fromWhatsApp).toMatchObject({ body: "Mutfağın şu anki hâli", file: { mime: "image/png", kind: "picture" } });

    await page.goto(`/w/${WS}/inbox`);
    await page.getByRole("button", { name: /Kerem Uslu/ }).click();
    await expect(page.getByRole("img", { name: fromWhatsApp.file!.name })).toBeVisible();
    await page.getByRole("button", { name: /Lale/ }).click();
    await expect(fileLink(page, "sartname.pdf")).toBeVisible();
    await expectNoA11yViolations(page);
  });

  test.describe("reddedilen istekler", () => {
    test.use({ allow4xx: [404, 413, 415, 422] });

    test("F34-N1 ek gönderemeyen kanal, yasak tür, büyük dosya ve görülemeyen dosya reddedilir", async ({ page, api }) => {
      const upload = (conversationId: string, file: { name: string; mimeType: string; buffer: Buffer }) =>
        page.request.post(`/api/w/${WS}/conversations/${conversationId}/attachments`, { multipart: { file, caption: "", clientToken: crypto.randomUUID() } });
      // Site sohbeti ek gönderemez.
      const live = await page.request.post(`/api/w/${WS}/channels`, { data: { kind: "livechat", title: "Örnek Atölye" } });
      const widgetId = ((await (await page.request.get(`/api/w/${WS}/channels`)).json()) as { items: Array<{ kind: string; widget?: { id: string } }> }).items.find((item) => item.kind === "livechat")!.widget!.id;
      expect(live.status()).toBe(201);
      await page.request.post(`/api/widget/${widgetId}/messages`, { data: { visitorId: "ziyaretci-ek-denemesi-000000001", text: "Merhaba", name: "Ziyaretçi" } });
      const visitor = ((await (await page.request.get(`/api/w/${WS}/conversations?status=all`)).json()) as Conversation[]).find((item) => item.channel.kind === "livechat")!;
      const refused = await upload(visitor.id, { name: "a.png", mimeType: "image/png", buffer: PNG });
      expect(refused.status()).toBe(422);
      expect((await refused.json()).error.code).toBe("attachments_unsupported");

      const deniz = await conversationOf(page, "Deniz Arslan");
      expect((await upload(deniz.id, { name: "virus.exe", mimeType: "application/x-msdownload", buffer: Buffer.from("MZ") })).status()).toBe(422);
      expect((await upload(deniz.id, { name: "buyuk.pdf", mimeType: "application/pdf", buffer: Buffer.alloc(5 * 1024 * 1024 + 10) })).status()).toBe(413);
      // Olmayan ya da başka çalışma alanının dosyası 404.
      expect((await page.request.get(`/api/w/${WS}/files/${crypto.randomUUID()}`)).status()).toBe(404);
      expect((await api.get("/conversations/cv-deniz/messages")) as Message[]).not.toContainEqual(expect.objectContaining({ file: expect.objectContaining({ name: "virus.exe" }) }));
    });
  });
});
