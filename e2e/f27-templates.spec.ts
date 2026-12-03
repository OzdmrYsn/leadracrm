import { actAs, expect, expectNoA11yViolations, fill, t, test, u, WS } from "./support";

// Sohbet şablonları: yönetici Ayarlar'da hazır yanıt yazar; temsilci yazma kutusundaki "Şablon" düğmesiyle ekler.
// Yer tutucular eklenirken doldurulur.
const m = t.templates;
const c = t.chat;

test.describe("F27 sohbet şablonları", () => {
  test("F27-H1 şablon Ayarlar'da oluşturulur; gelen kutusunda yer tutucuları doldurularak eklenir ve gönderilir", async ({ page }) => {
    await page.goto(`/w/${WS}/settings/templates`);
    await expect(page.getByText(m.empty)).toBeVisible();
    await page.getByRole("button", { name: m.add }).click();
    const dialog = page.getByRole("dialog", { name: m.newTitle });
    await dialog.getByLabel(m.name).fill("Ölçü randevusu");
    await dialog.getByLabel(m.text).fill("Merhaba {ad}, ben {temsilci}. {işletme} olarak yarın ölçüye gelebiliriz.");
    // Önizleme örnek bir kişiyle doldurulur.
    await expect(dialog.getByText(`Merhaba ${m.previewContact.split(" ")[0]}, ben Ada Yıldız. Örnek Atölye olarak yarın ölçüye gelebiliriz.`)).toBeVisible();
    await expectNoA11yViolations(page);
    await dialog.getByRole("button", { name: m.create }).click();
    await expect(dialog).toHaveCount(0);
    await expect(page.getByText("Ölçü randevusu")).toBeVisible();

    await page.goto(u(`/w/${WS}/inbox?c=cv-deniz`));
    const composer = page.getByRole("textbox", { name: c.composerLabel });
    await expect(composer).toBeVisible();
    await page.getByRole("button", { name: c.templatesLabel }).click();
    const picker = page.getByRole("dialog", { name: c.templates });
    await expectNoA11yViolations(page);
    await picker.getByRole("button", { name: /Ölçü randevusu/ }).click();
    const filled = "Merhaba Deniz, ben Ada Yıldız. Örnek Atölye olarak yarın ölçüye gelebiliriz.";
    await expect(composer).toHaveValue(filled);
    await expect(composer).toBeFocused();
    await page.getByRole("button", { name: c.send }).click();
    await expect(page.getByRole("list", { name: c.messages }).getByText(filled)).toBeVisible();
    await expect(composer).toHaveValue("");
  });

  test("F27-H2 şablon düzenlenir ve silinir; yazılı metnin sonuna eklenir", async ({ page, api }) => {
    const created = await api.post("/templates", { name: "Teşekkür", body: "Teşekkürler {kişi}!" });
    expect(created.status).toBe(201);
    await page.goto(`/w/${WS}/settings/templates`);
    await page.getByRole("button", { name: fill(m.edit, { name: "Teşekkür" }) }).click();
    const dialog = page.getByRole("dialog", { name: m.editTitle });
    await dialog.getByLabel(m.text).fill("Teşekkürler {kişi}, iyi günler!");
    await dialog.getByRole("button", { name: m.save }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByText("Teşekkürler {kişi}, iyi günler!")).toBeVisible();
    // Gelen kutusuna geçmeden önce değişikliğin kaydedildiği sunucudan doğrulanır.
    await expect.poll(async () => ((await api.get("/templates")) as Array<{ name: string; body: string }>).find((item) => item.name === "Teşekkür")?.body).toBe("Teşekkürler {kişi}, iyi günler!");

    await page.goto(u(`/w/${WS}/inbox?c=cv-deniz`));
    const composer = page.getByRole("textbox", { name: c.composerLabel });
    await composer.fill("Bilgi için");
    await page.getByRole("button", { name: c.templatesLabel }).click();
    await page.getByRole("dialog", { name: c.templates }).getByRole("button", { name: /Teşekkür/ }).click();
    await expect(composer).toHaveValue("Bilgi için\nTeşekkürler Deniz Arslan, iyi günler!");

    await page.goto(`/w/${WS}/settings/templates`);
    await page.getByRole("button", { name: fill(m.remove, { name: "Teşekkür" }) }).click();
    await page.getByRole("dialog", { name: m.removeTitle }).getByRole("button", { name: m.removeConfirm }).click();
    await expect(page.getByText(m.empty)).toBeVisible();
  });

  test.describe("yetki", () => {
    test.use({ allow4xx: [403] });

    test("F27-E1 üye şablonları kullanır ama değiştiremez", async ({ page, api }) => {
      expect((await api.post("/templates", { name: "Fiyat", body: "Fiyat listemiz ektedir." })).status).toBe(201);
      await actAs(page, "u-cem");
      expect((await api.post("/templates", { name: "Üye şablonu", body: "x" })).status).toBe(403);
      await page.goto(`/w/${WS}/settings/templates`);
      await expect(page.getByText(m.readOnly)).toBeVisible();
      await expect(page.getByRole("button", { name: m.add })).toHaveCount(0);
      await expect(page.getByRole("button", { name: fill(m.edit, { name: "Fiyat" }) })).toHaveCount(0);
    });
  });
});
