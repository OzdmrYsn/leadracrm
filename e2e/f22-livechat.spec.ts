import { actAs, card, column, expect, expectNoA11yViolations, fill, gotoBoard, STAGE, t, test, WS } from "./support";
import type { Page } from "@playwright/test";

// Site sohbet penceresi. Dış hizmet yoktur: pencere, önizleme sayfasına yerleştirme kodundaki betikle (public/widget.js)
// eklenir ve gerçek bir sitede çalışacağı gibi sınanır.
const c = t.channels;
const l = c.livechat;
const s = t.sources;
const w = t.widget;

const TITLE = "Aksoy Mobilya";
const GREETING = "Merhaba! Size nasıl yardımcı olabiliriz?";
const REQUEST = "Site sohbeti talebi";
/** Ziyaretçi kimliği tarayıcıda üretilir; API testleri sabit kimlik kullanır. */
const visitor = (n: number) => `ziyaretci-deneme-kimligi-${String(n).padStart(6, "0")}`;

type Channel = { id: string; kind: string; name: string; status: string; lastEventAt: string | null; widget?: { id: string; greeting: string; enabled: boolean } };
type Message = { id: string; body: string; direction: string; status: string; errorCode: string | null };
type Conversation = { id: string; contactName: string; channel: { kind: string; name: string }; leadId: string | null };
type WidgetMessage = { id: string; direction: string; body: string; author: string | null };

const enable = (page: Page, data: Record<string, unknown> = {}, ws = WS) => page.request.post(`/api/w/${ws}/channels`, { data: { kind: "livechat", title: TITLE, greeting: GREETING, ...data } });
const channels = async (page: Page) => ((await (await page.request.get(`/api/w/${WS}/channels`)).json()) as { items: Channel[] }).items;
const conversations = async (page: Page) => ((await (await page.request.get(`/api/w/${WS}/conversations?status=all`)).json()) as Conversation[]).filter((item) => item.channel.kind === "livechat");
const messagesOf = async (page: Page, conversationId: string) => (await (await page.request.get(`/api/w/${WS}/conversations/${conversationId}/messages`)).json()) as Message[];
const reply = (page: Page, conversationId: string, body: string) => page.request.post(`/api/w/${WS}/conversations/${conversationId}/messages`, { data: { clientToken: crypto.randomUUID(), body } });
const config = (page: Page, widgetId: string) => page.request.get(`/api/widget/${widgetId}/config`);
const say = (page: Page, widgetId: string, visitorId: string, text: string, extra: Record<string, unknown> = {}) => page.request.post(`/api/widget/${widgetId}/messages`, { data: { visitorId, text, ...extra } });
const poll = (page: Page, widgetId: string, visitorId: string, seen = false) => page.request.get(`/api/widget/${widgetId}/messages${seen ? "?seen=1" : ""}`, { headers: { "x-visitor-id": visitorId } });
const composer = (page: Page) => page.getByRole("textbox", { name: t.chat.composerLabel });
/** Sitedeki çerçeve: düğme de pencere de bunun içindedir. */
const frame = (page: Page) => page.frameLocator("iframe[data-chat-widget]");

async function created(page: Page, data: Record<string, unknown> = {}): Promise<Channel & { widget: NonNullable<Channel["widget"]> }> {
  const response = await enable(page, data);
  expect(response.status()).toBe(201);
  return (await response.json()) as Channel & { widget: NonNullable<Channel["widget"]> };
}

async function gotoSources(page: Page) {
  await page.goto(`/w/${WS}/sources`);
  await expect(page.getByRole("heading", { name: s.connectedTitle })).toBeVisible();
  await expect(page.locator("#main [aria-busy]")).toHaveCount(0);
}

async function gotoPreview(page: Page, widgetId: string) {
  await page.goto(`/widget/${widgetId}/preview`);
  await expect(page.getByRole("heading", { name: w.previewLead })).toBeVisible();
}

test.describe("F22 site sohbet penceresi", () => {
  test("F22-H1 yönetici pencereyi açar ve kodu alır; sitedeki ziyaretçi yazar, lead olur; yanıt pencerede görünür ve okundu olur", async ({ page }) => {
    await gotoSources(page);
    await page.getByRole("button", { name: fill(s.connectLabel, { name: s.items.site_chat.name }) }).click();
    const dialog = page.getByRole("dialog", { name: fill(c.dialogTitle, { name: t.chat.channel.livechat }) });
    // Başlık çalışma alanının adıyla, karşılama metni hazır bir cümleyle dolu gelir.
    await expect(dialog.getByLabel(new RegExp(`^${l.title}`))).toHaveValue("Örnek Atölye");
    await expect(dialog.getByLabel(l.greeting)).toHaveValue(l.greetingDefault);
    await expectNoA11yViolations(page);
    await dialog.getByLabel(new RegExp(`^${l.title}`)).fill(TITLE);
    await dialog.getByRole("button", { name: l.submit }).click();
    await expect(dialog.getByText(l.created)).toBeVisible();

    const [channel] = await channels(page);
    expect(channel).toMatchObject({ kind: "livechat", name: TITLE, status: "connected", widget: { greeting: l.greetingDefault, enabled: true } });
    const widgetId = channel.widget!.id;
    // Yerleştirme kodu uygulamanın adresini ve pencerenin kimliğini taşır; bağlantı ve önizleme de aynı kimliğe gider.
    await expect(dialog.getByLabel(l.code)).toHaveValue(`<script async src="http://localhost:${new URL(page.url()).port}/widget.js" data-chat-widget="${widgetId}"></script>`);
    await expect(dialog.getByLabel(l.link)).toHaveValue(new RegExp(`/widget/${widgetId}$`));
    await expect(dialog.getByRole("link", { name: l.preview })).toHaveAttribute("href", `/widget/${widgetId}/preview`);
    await expectNoA11yViolations(page);
    await dialog.getByRole("button", { name: t.intakes.done }).click();

    const row = page.getByRole("listitem").filter({ hasText: TITLE });
    await expect(row.getByText(c.statusConnected, { exact: true })).toBeVisible();
    await expect(row.getByText(c.never)).toBeVisible();
    await expectNoA11yViolations(page);

    // Ziyaretçi: sitede düğme görünür, tıklayınca pencere açılır.
    await gotoPreview(page, widgetId);
    await expect(page.locator("iframe[data-chat-widget]")).toHaveAttribute("title", w.frameTitle);
    await expect(frame(page).getByRole("button", { name: w.launcher })).toBeVisible();
    await expectNoA11yViolations(page);
    await frame(page).getByRole("button", { name: w.launcher }).click();
    await expect(frame(page).getByRole("heading", { name: TITLE })).toBeVisible();
    await expect(frame(page).getByText(l.greetingDefault)).toBeVisible();
    await expect(frame(page).getByLabel(w.message)).toBeFocused();
    await expectNoA11yViolations(page);
    await frame(page).getByLabel(w.name).fill("Sena Akın");
    await frame(page).getByLabel(w.message).fill("Merhaba, mutfak dolabı için fiyat alabilir miyim?");
    await frame(page).getByLabel(w.message).press("Enter");
    await expect(frame(page).getByRole("log").getByText("Merhaba, mutfak dolabı için fiyat alabilir miyim?")).toBeVisible();
    await expect(frame(page).getByText(w.waiting)).toBeVisible();
    // İlk mesajdan sonra ad yeniden sorulmaz.
    await expect(frame(page).getByLabel(w.name)).toHaveCount(0);
    // Esc pencereyi kapatır; odak düğmeye döner.
    await frame(page).getByLabel(w.message).press("Escape");
    await expect(frame(page).getByRole("button", { name: w.launcher })).toBeFocused();

    // Ekip: talep panoya, konuşma gelen kutusuna düşer.
    await gotoBoard(page);
    await expect(card(column(page, STAGE.incoming), REQUEST).filter({ hasText: "Sena Akın" })).toContainText("Merhaba, mutfak dolabı için fiyat alabilir miyim?");
    await page.goto(`/w/${WS}/inbox`);
    await page.getByRole("button", { name: /Sena Akın/ }).click();
    await composer(page).fill("Merhaba Sena Hanım, ölçüleri paylaşır mısınız?");
    await composer(page).press("Control+Enter");
    const [conversation] = await conversations(page);
    expect(conversation).toMatchObject({ contactName: "Sena Akın", channel: { kind: "livechat", name: TITLE } });
    await expect.poll(async () => (await messagesOf(page, conversation.id)).at(-1)).toMatchObject({ direction: "out", status: "sent", errorCode: null });

    // Ziyaretçi siteye döner: pencere kapalıyken düğme yeni mesajı haber verir ve yanıt "iletildi" olur.
    await gotoPreview(page, widgetId);
    await expect(frame(page).getByRole("button", { name: fill(w.unread, { count: 1 }) })).toBeVisible();
    await expect.poll(async () => (await messagesOf(page, conversation.id)).at(-1)?.status).toBe("delivered");
    // Pencereyi açınca yanıtı yazanın ilk adıyla görür; mesaj "okundu" olur.
    await frame(page).getByRole("button", { name: fill(w.unread, { count: 1 }) }).click();
    const answer = frame(page).getByRole("listitem").filter({ hasText: "Merhaba Sena Hanım, ölçüleri paylaşır mısınız?" });
    await expect(answer.getByText("Ada", { exact: true })).toBeVisible();
    await expect.poll(async () => (await messagesOf(page, conversation.id)).at(-1)?.status).toBe("read");
    await expectNoA11yViolations(page);

    // Kanal sağlığı: son mesajın zamanı yazar.
    expect((await channels(page))[0].lastEventAt).not.toBeNull();
  });

  test("F22-H2 sohbet bağlantısı çerçevesiz açılır: pencere tam sayfadır, kapatma düğmesi yoktur; sayfa yenilenince konuşma sürer", async ({ page }) => {
    const channel = await created(page);
    await page.goto(`/widget/${channel.widget.id}`);
    await expect(page.getByRole("heading", { name: TITLE })).toBeVisible();
    await expect(page.getByText(GREETING)).toBeVisible();
    await expect(page.getByRole("button", { name: w.close })).toHaveCount(0);
    await expectNoA11yViolations(page);
    await page.getByLabel(w.message).fill("Bağlantıdan yazıyorum");
    await page.getByRole("button", { name: w.send }).click();
    await expect(page.getByRole("log").getByText("Bağlantıdan yazıyorum")).toBeVisible();
    // Mesaj ekranda hemen görünür; "ulaştı" satırı sunucunun kaydettiğini gösterir.
    await expect(page.getByText(w.waiting)).toBeVisible();
    // Adını yazmayan ziyaretçi numaralı bir adla kaydedilir.
    const [conversation] = await conversations(page);
    expect(conversation.contactName).toMatch(/^Ziyaretçi [A-Z0-9]{1,4}$/);

    // Kimlik tarayıcıda saklanır: yenilenince aynı konuşma gelir, ikinci mesaj yeni lead açmaz.
    await page.reload();
    await expect(page.getByRole("log").getByText("Bağlantıdan yazıyorum")).toBeVisible();
    await page.getByLabel(w.message).fill("İkinci mesaj");
    await page.getByLabel(w.message).press("Enter");
    await expect(page.getByRole("log").getByText("İkinci mesaj")).toBeVisible();
    await expect.poll(async () => (await messagesOf(page, conversation.id)).map((message) => message.body)).toEqual(["Bağlantıdan yazıyorum", "İkinci mesaj"]);
    expect(await conversations(page)).toHaveLength(1);
    await gotoBoard(page);
    await expect(card(column(page, STAGE.incoming), REQUEST)).toHaveCount(1);
  });

  test.describe("kurallar ve hatalar", () => {
    test.use({ allow4xx: [400, 403, 404, 413, 422, 429] });

    test("F22-E1 ziyaretçi yalnız kendi konuşmasını görür; aynı mesaj iki kez yazılmaz; geçersiz girdi reddedilir", async ({ page }) => {
      const { widget } = await created(page);
      const messageId = crypto.randomUUID();
      expect((await say(page, widget.id, visitor(1), "İlk mesaj", { name: "Emre", messageId })).status()).toBe(201);
      // Ağ yeniden denemesi: aynı kimlikli mesaj ikinci kez yazılmaz.
      expect((await say(page, widget.id, visitor(1), "İlk mesaj", { name: "Emre", messageId })).status()).toBe(201);
      expect((await say(page, widget.id, visitor(1), "Bir şey daha")).status()).toBe(201);
      expect(((await (await poll(page, widget.id, visitor(1))).json()) as WidgetMessage[]).map((message) => message.body)).toEqual(["İlk mesaj", "Bir şey daha"]);
      const [conversation] = await conversations(page);
      expect(conversation.contactName).toBe("Emre");
      expect(await conversations(page)).toHaveLength(1);

      // Başka bir ziyaretçi bu konuşmayı göremez; kimliği kısa ya da bozuk olan hiçbir şey göremez.
      expect(await (await poll(page, widget.id, visitor(2))).json()).toEqual([]);
      expect((await poll(page, widget.id, "kisa")).status()).toBe(422);
      expect((await page.request.get(`/api/widget/${widget.id}/messages`)).status()).toBe(422);
      expect((await say(page, widget.id, "kisa", "Merhaba")).status()).toBe(422);

      // Boş, çok uzun ya da bozuk gövde; bilinmeyen pencere.
      expect((await say(page, widget.id, visitor(1), "   ")).status()).toBe(422);
      expect((await say(page, widget.id, visitor(1), "a".repeat(2001))).status()).toBe(422);
      expect((await say(page, widget.id, visitor(1), "Merhaba", { name: "x".repeat(17_000) })).status()).toBe(413);
      expect((await page.request.post(`/api/widget/${widget.id}/messages`, { data: "json değil", headers: { "content-type": "text/plain" } })).status()).toBe(400);
      for (const unknown of ["olmayan", "AAAAAAAAAAAAAAAAAAAAAA"]) {
        expect((await config(page, unknown)).status()).toBe(404);
        expect((await poll(page, unknown, visitor(1))).status()).toBe(404);
        expect((await say(page, unknown, visitor(1), "Merhaba")).status()).toBe(404);
      }
      expect((await messagesOf(page, conversation.id)).map((message) => message.body)).toEqual(["İlk mesaj", "Bir şey daha"]);
    });

    test("F22-E2 pencere kapatılınca sitede görünmez ve yanıt gönderilemez; açılınca aynı kod çalışır. Ayarlar kaydedilir", async ({ page }) => {
      const { widget } = await created(page);
      expect((await say(page, widget.id, visitor(1), "Orada mısınız?", { name: "Lale" })).status()).toBe(201);
      const [conversation] = await conversations(page);

      await gotoSources(page);
      const row = page.getByRole("listitem").filter({ hasText: TITLE });
      await row.getByRole("switch", { name: fill(l.enabledLabel, { name: TITLE }) }).click();
      await expect(row.getByText(l.off, { exact: true })).toBeVisible();
      await expectNoA11yViolations(page);
      expect((await config(page, widget.id)).status()).toBe(404);
      expect((await poll(page, widget.id, visitor(1))).status()).toBe(404);

      // Kapalı pencereye yazılan yanıt ziyaretçiye ulaşmaz: gönderilmiş gibi görünmez, nedeni söylenir.
      const failed = (await (await reply(page, conversation.id, "Buradayız")).json()) as Message;
      expect(failed).toMatchObject({ status: "failed", errorCode: "channel_disconnected" });

      // Sitede düğme yoktur; önizleme ve sohbet bağlantısı pencerenin kapalı olduğunu söyler.
      await gotoPreview(page, widget.id);
      await expect(page.getByText(w.previewOff)).toBeVisible();
      await expect(page.locator("iframe[data-chat-widget]")).toBeHidden();
      await page.goto(`/widget/${widget.id}`);
      await expect(page.getByText(w.unavailable)).toBeVisible();

      // Yeniden açınca aynı kimlik çalışır; gönderilemeyen yanıt ziyaretçiye görünmez, yeniden denenince ulaşır.
      await gotoSources(page);
      await row.getByRole("switch", { name: fill(l.enabledLabel, { name: TITLE }) }).click();
      await expect(row.getByText(c.statusConnected, { exact: true })).toBeVisible();
      expect((await config(page, widget.id)).status()).toBe(200);
      expect(((await (await poll(page, widget.id, visitor(1))).json()) as WidgetMessage[]).map((message) => message.body)).toEqual(["Orada mısınız?"]);
      expect((await page.request.post(`/api/w/${WS}/conversations/${conversation.id}/messages/${failed.id}/retry`)).status()).toBe(200);
      expect(((await (await poll(page, widget.id, visitor(1))).json()) as WidgetMessage[]).map((message) => [message.body, message.author])).toEqual([
        ["Orada mısınız?", null],
        ["Buradayız", "Ada"],
      ]);

      // Ayarlar: başlık boş olamaz; kaydedilen başlık ve karşılama metni ziyaretçiye gider. Kod aynı kalır.
      await row.getByRole("button", { name: fill(l.settingsLabel, { name: TITLE }) }).click();
      const dialog = page.getByRole("dialog", { name: l.settingsTitle });
      await expect(dialog.getByLabel(l.code)).toHaveValue(new RegExp(`data-chat-widget="${widget.id}"`));
      await expectNoA11yViolations(page);
      await dialog.getByLabel(new RegExp(`^${l.title}`)).fill("");
      await dialog.getByRole("button", { name: t.common.save }).click();
      await expect(dialog.getByText(l.titleRequired)).toBeVisible();
      await dialog.getByLabel(new RegExp(`^${l.title}`)).fill("Aksoy Destek");
      await dialog.getByLabel(l.greeting).fill("Hoş geldiniz.");
      await dialog.getByRole("button", { name: t.common.save }).click();
      await expect(page.getByText(l.saved)).toBeVisible();
      await expect(page.getByRole("listitem").filter({ hasText: "Aksoy Destek" })).toBeVisible();
      expect(await (await config(page, widget.id)).json()).toEqual({ title: "Aksoy Destek", greeting: "Hoş geldiniz." });
    });

    test("F22-E3 aynı adresten art arda açılan yeni konuşmalar sınırlanır; süren konuşma etkilenmez", async ({ page }) => {
      const { widget } = await created(page);
      for (let n = 1; n <= 5; n++) expect((await say(page, widget.id, visitor(n), `Merhaba ${n}`)).status()).toBe(201);
      const blocked = await say(page, widget.id, visitor(6), "Merhaba 6");
      expect([blocked.status(), ((await blocked.json()) as { error: { code: string } }).error.code]).toEqual([429, "rate_limited"]);
      expect(await conversations(page)).toHaveLength(5);
      // Konuşması olan ziyaretçi yazmaya devam eder.
      expect((await say(page, widget.id, visitor(1), "Hâlâ buradayım")).status()).toBe(201);
    });

    test("F22-N1 üye pencere açamaz, değiştiremez, kaldıramaz; yönetici kaldırınca kod çalışmaz ve konuşma geçmişi kalır", async ({ page }) => {
      const channel = await created(page);
      expect((await say(page, channel.widget.id, visitor(1), "Merhaba", { name: "Pelin" })).status()).toBe(201);
      const [conversation] = await conversations(page);

      await actAs(page, "u-bora");
      expect((await enable(page)).status()).toBe(403);
      expect((await page.request.patch(`/api/w/${WS}/channels/${channel.id}`, { data: { enabled: false } })).status()).toBe(403);
      expect((await page.request.delete(`/api/w/${WS}/channels/${channel.id}`)).status()).toBe(403);
      await gotoSources(page);
      const row = page.getByRole("listitem").filter({ hasText: TITLE });
      await expect(row).toBeVisible();
      await expect(row.getByRole("switch")).toHaveCount(0);
      await expect(row.getByRole("button")).toHaveCount(0);
      await expect(page.getByRole("button", { name: fill(s.connectLabel, { name: s.items.site_chat.name }) })).toHaveCount(0);

      // Başka çalışma alanının yöneticisi bu pencereyi değiştiremez ve kaldıramaz.
      await actAs(page, "u-can");
      expect((await page.request.patch(`/api/w/diger/channels/${channel.id}`, { data: { title: "Ele geçirildi" } })).status()).toBe(404);
      expect((await page.request.delete(`/api/w/diger/channels/${channel.id}`)).status()).toBe(404);
      // Ayar ucu yalnız site sohbeti içindir; bilinmeyen alan kabul edilmez.
      await actAs(page, null);
      expect((await page.request.patch(`/api/w/${WS}/channels/${channel.id}`, { data: { status: "disconnected" } })).status()).toBe(422);
      expect((await config(page, channel.widget.id)).status()).toBe(200);

      await gotoSources(page);
      await row.getByRole("button", { name: fill(l.removeLabel, { name: TITLE }) }).click();
      const dialog = page.getByRole("dialog", { name: l.removeTitle });
      await expect(dialog.getByText(fill(l.removeBody, { name: TITLE }))).toBeVisible();
      await expectNoA11yViolations(page);
      await dialog.getByRole("button", { name: l.remove, exact: true }).click();
      await expect(page.getByText(fill(l.removed, { name: TITLE }))).toBeVisible();
      await expect(row).toHaveCount(0);
      expect(await channels(page)).toEqual([]);

      // Kod artık çalışmaz; konuşma geçmişi durur ama yanıt gönderilemez.
      expect((await config(page, channel.widget.id)).status()).toBe(404);
      expect((await say(page, channel.widget.id, visitor(1), "Orada mısınız?")).status()).toBe(404);
      expect((await messagesOf(page, conversation.id)).map((message) => message.body)).toEqual(["Merhaba"]);
      expect((await (await reply(page, conversation.id, "Merhaba Pelin Hanım")).json()) as Message).toMatchObject({ status: "failed", errorCode: "channel_disconnected" });
    });
  });
});
