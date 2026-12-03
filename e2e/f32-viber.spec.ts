import { card, column, expect, expectNoA11yViolations, fill, gotoBoard, STAGE, t, test, WS } from "./support";
import type { APIRequestContext, Page } from "@playwright/test";

// Viber botu, yerel Viber taklidine (api/dev/viber) karşı sınanır; gerçek Viber'e istek gitmez.
const c = t.channels;
const s = t.sources;
const TOKEN = "4453b6ac121a5b2b-deneme-viber-anahtari-01";

type Channel = { id: string; kind: string; name: string; status: string };
type Message = { body: string; direction: string; status: string; errorCode: string | null; file?: { kind: string } | null };
type Conversation = { id: string; contactName: string; channel: { kind: string; name: string } };

const control = async (request: APIRequestContext, data: Record<string, unknown>) =>
  (await (await request.post("/api/dev/viber/control", { data: { token: TOKEN, ...data } })).json()) as {
    status?: number;
    messageToken?: number;
    webhook?: string | null;
    sent?: Array<{ receiver: string; text: string; token: number; sender: string }>;
  };
const connect = (page: Page, token = TOKEN) => page.request.post(`/api/w/${WS}/channels`, { data: { kind: "viber", token } });
const conversationOf = async (page: Page, name: string) => ((await (await page.request.get(`/api/w/${WS}/conversations?status=all`)).json()) as Conversation[]).find((item) => item.contactName === name)!;
const messagesOf = async (page: Page, id: string) => (await (await page.request.get(`/api/w/${WS}/conversations/${id}/messages`)).json()) as Message[];
const composer = (page: Page) => page.getByRole("textbox", { name: t.chat.composerLabel });

test.describe("F32 Viber botu (yerel Viber taklidiyle)", () => {
  test("F32-H1 yönetici botu bağlar; adres kendiliğinden kurulur; yazan kişi talep olur, yanıt botun adıyla gider, görüldü olur", async ({ page }) => {
    await page.goto(`/w/${WS}/sources`);
    await page.getByRole("button", { name: fill(s.connectLabel, { name: s.items.viber.name }) }).click();
    const dialog = page.getByRole("dialog", { name: fill(c.dialogTitle, { name: t.chat.channel.viber }) });
    await expect(dialog.getByText(c.viber.devNotice)).toBeVisible();
    await expectNoA11yViolations(page);
    await dialog.getByRole("button", { name: c.viber.devFill }).click();
    await dialog.getByRole("button", { name: c.viber.submit }).click();
    await expect(dialog.getByText(fill(c.done, { name: "Örnek Atölye" }))).toBeVisible();
    await dialog.getByRole("button", { name: t.intakes.done }).click();

    const channel = (((await (await page.request.get(`/api/w/${WS}/channels`)).json()) as { items: Channel[] }).items).find((item) => item.kind === "viber")!;
    expect((await control(page.request, { action: "webhook" })).webhook).toContain(`/api/hooks/viber/${channel.id}`);

    expect((await control(page.request, { action: "message", from: "Viber7788==", name: "Murat Kaya", text: "Teslimat ne zaman?" })).status).toBe(200);
    await gotoBoard(page);
    await expect(card(column(page, STAGE.incoming), "Viber talebi").filter({ hasText: "Murat Kaya" })).toContainText("Teslimat ne zaman?");

    await page.goto(`/w/${WS}/inbox`);
    await page.getByRole("button", { name: /Murat Kaya/ }).click();
    // Viber'de 24 saat kuralı yoktur.
    await expect(page.getByText(fill(c.window, { channel: t.chat.channel.viber }))).toHaveCount(0);
    await composer(page).fill("Yarın öğleden sonra teslim ediyoruz.");
    await composer(page).press("Control+Enter");
    await expect.poll(async () => (await control(page.request, { action: "sent" })).sent?.map((item) => ({ to: item.receiver, text: item.text, sender: item.sender }))).toEqual([
      { to: "Viber7788==", text: "Yarın öğleden sonra teslim ediyoruz.", sender: "Örnek Atölye" },
    ]);
    const token = (await control(page.request, { action: "sent" })).sent![0].token;
    await control(page.request, { action: "delivered", from: "Viber7788==", messageToken: token });
    await control(page.request, { action: "seen", from: "Viber7788==", messageToken: token });
    const conversation = await conversationOf(page, "Murat Kaya");
    await expect.poll(async () => (await messagesOf(page, conversation.id)).at(-1)?.status).toBe("read");
  });

  test("F32-E1 abonelikten çıkan kişiye mesaj gitmez, nedeni yazar; aynı bildirim iki kez gelirse tek mesaj yazılır", async ({ page }) => {
    expect((await connect(page)).status()).toBe(201);
    const first = await control(page.request, { action: "message", from: "Viber1100==", name: "Selin Ak", text: "Merhaba" });
    expect((await control(page.request, { action: "message", from: "Viber1100==", name: "Selin Ak", text: "Merhaba", messageToken: first.messageToken })).status).toBe(200);
    const conversation = await conversationOf(page, "Selin Ak");
    expect((await messagesOf(page, conversation.id)).map((message) => message.body)).toEqual(["Merhaba"]);

    await control(page.request, { action: "unsubscribe", from: "Viber1100==" });
    await page.goto(`/w/${WS}/inbox`);
    await page.getByRole("button", { name: /Selin Ak/ }).click();
    await composer(page).fill("Kampanya başladı");
    await composer(page).press("Control+Enter");
    await expect(page.getByRole("listitem").filter({ hasText: "Kampanya başladı" }).getByText(`${t.chat.status.failed}: ${t.chat.failReasons.recipient_blocked}`)).toBeVisible();
  });

  test("F32-E2 gönderilen fotoğraf Viber'in adresinden indirilip açıklamasıyla mesaja bağlanır", async ({ page }) => {
    expect((await connect(page)).status()).toBe(201);
    await control(page.request, { action: "message", from: "Viber2200==", name: "Okan Tunç", picture: true, text: "Kapının ölçüsü" });
    const conversation = await conversationOf(page, "Okan Tunç");
    await expect.poll(async () => (await messagesOf(page, conversation.id)).map((message) => [message.body, message.file?.kind ?? null])).toEqual([["Kapının ölçüsü", "picture"]]);
  });

  test.describe("güvenlik", () => {
    test.use({ allow4xx: [401, 422] });

    test("F32-N1 geçersiz anahtar reddedilir; yanlış imzalı ya da imzasız bildirim 401 alır", async ({ page }) => {
      expect((await connect(page, "GECERSIZ-viber-anahtari-0000000000")).status()).toBe(422);
      const made = await connect(page);
      expect(made.status()).toBe(201);
      const channel = (await made.json()) as Channel;
      expect((await control(page.request, { action: "message", from: "Viber0001==", name: "Sahte", text: "x", signature: "00" })).status).toBe(401);
      expect((await page.request.post(`/api/hooks/viber/${channel.id}`, { data: { event: "message", message_token: 9, sender: { id: "x" }, message: { type: "text", text: "x" } } })).status()).toBe(401);
      // Viber'in adres denemesi veri yazmadan kabul edilir.
      expect((await page.request.post(`/api/hooks/viber/${channel.id}`, { data: { event: "webhook", message_token: 1 } })).status()).toBe(200);
    });
  });
});
