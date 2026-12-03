import { actAs, card, column, expect, expectNoA11yViolations, fill, gotoBoard, skipOnboarding, STAGE, t, test, u, WS } from "./support";
import type { Page } from "@playwright/test";

// Pano kurulumu ve kart görünümü: yeni pano hazır ara aşama olmadan açılır, aşamaları kullanıcı yazar; panodaki
// kartta hangi bilgilerin görüneceği pano başına seçilir.
const p = t.pipeline.setup;
const c = t.cardFields;
const a = t.auth;

const columnNames = (page: Page) => page.getByRole("region").getByRole("heading", { level: 2 }).allTextContents();

async function openCardFields(page: Page) {
  await page.getByRole("button", { name: t.pipeline.menu }).click();
  await page.getByRole("menuitem", { name: c.menu }).click();
  const dialog = page.getByRole("dialog", { name: c.title });
  await expect(dialog).toBeVisible();
  return dialog;
}

test.describe("F35 pano kurulumu ve kart görünümü", () => {
  test("F35-H1 yeni hesapta pano aşamasız açılır; yönetici aşamaları yazar, sıralar ve panoyu kurar", async ({ page }) => {
    await page.goto("/signup");
    await page.getByLabel(a.name).fill("Selin Kurucu");
    await page.getByRole("textbox", { name: a.email }).fill(`pano-${Date.now()}@ornek.test`);
    await page.getByLabel(new RegExp(`^${a.password}(\\s*\\*)?$`)).fill("uzun-bir-sifre");
    await page.getByLabel(a.workspace).fill("Kurulum Ahşap");
    await page.getByRole("button", { name: a.signupSubmit }).click();
    await expect(page).toHaveURL(/\/w\/[^/]+\/pipelines$/);
    await skipOnboarding(page);

    const setup = page.getByRole("region", { name: p.title });
    await expect(setup).toBeVisible();
    // Hazır gelen yalnız sistem aşamalarıdır; lead eklemek için önce aşama yazılır.
    await expect(setup.getByRole("list", { name: p.listLabel }).getByRole("listitem")).toHaveText([
      new RegExp(`^${t.pipeline.defaultStages.incoming}`),
      new RegExp(`^${t.pipeline.defaultStages.won}`),
      new RegExp(`^${t.pipeline.defaultStages.lost}`),
    ]);
    await expect(page.getByRole("banner").getByRole("button", { name: t.board.addLead })).toBeDisabled();
    await expectNoA11yViolations(page);

    await setup.getByRole("button", { name: p.submit }).click();
    await expect(setup.getByText(p.needStage)).toBeVisible();

    await setup.getByLabel(t.pipeline.name).fill("Mutfak satışları");
    const add = setup.getByRole("textbox", { name: p.newLabel });
    for (const name of ["Keşif", "Teklif", "Ölçü"]) {
      await add.fill(name);
      await add.press("Enter");
    }
    // "Ölçü" iki sıra yukarı alınır; ikinci kez yazılan ad reddedilir.
    await setup.getByRole("button", { name: fill(t.pipeline.moveUp, { name: "Ölçü" }) }).click();
    await setup.getByRole("button", { name: fill(t.pipeline.moveUp, { name: "Ölçü" }) }).click();
    await add.fill("keşif");
    await setup.getByRole("button", { name: p.submit }).click();
    await expect(setup.getByText(fill(p.duplicate, { name: "keşif" }))).toBeVisible();
    await add.fill("");
    await expectNoA11yViolations(page);
    await setup.getByRole("button", { name: p.submit }).click();

    await expect(page.getByRole("heading", { level: 1, name: "Mutfak satışları" })).toBeVisible();
    await expect.poll(() => columnNames(page)).toEqual(["Ölçü", "Keşif", "Teklif"]);
    await expect(page.getByText(fill(p.done, { count: 3 }))).toBeAttached();
    await expect(page.getByRole("banner").getByRole("button", { name: t.board.addLead })).toBeEnabled();
  });

  test("F35-H2 yönetici kartta görünecekleri seçer: telefon açılır, kişi kapanır, özel alan eklenir; önizleme anında değişir", async ({ page, api }) => {
    await gotoBoard(page);
    const lead = card(column(page, STAGE.talk), "Mutfak yenileme");
    await expect(lead).toContainText("Deniz Arslan");
    await expect(lead).not.toContainText("+90 555 010 20 30");

    const dialog = await openCardFields(page);
    // Kayıtlı ayar işaretli gelir: telefon ve e-posta varsayılan olarak kapalıdır.
    await expect(dialog.getByRole("checkbox", { name: c.items.contact })).toBeChecked();
    await expect(dialog.getByRole("checkbox", { name: c.items.phone })).not.toBeChecked();
    await expectNoA11yViolations(page);

    // Önizleme panodaki ilk kartı ayarla birlikte gösterir.
    const preview = dialog.getByRole("article");
    await expect(preview).toHaveCount(1);
    await dialog.getByRole("checkbox", { name: c.items.phone }).click();
    await dialog.getByRole("checkbox", { name: c.items.contact }).click();
    await dialog.getByRole("checkbox", { name: new RegExp(`^Nereden duydu`) }).click();
    await dialog.getByRole("checkbox", { name: c.items.created }).click();
    await expect(preview.getByText(c.items.created, { exact: true })).toBeAttached();
    await dialog.getByRole("button", { name: c.save }).click();
    await expect(dialog).toBeHidden();

    // Kartta telefon (WhatsApp numarası) ve seçilen alan görünür; kişinin adı görünmez. Bilgi kayıtta durur.
    await expect(lead).toContainText("+90 555 010 20 30");
    await expect(lead).toContainText("Nereden duydu:Tavsiye");
    await expect(lead).not.toContainText("Deniz Arslan");
    const session = await api.get("/session");
    const main = session.pipelines.find((pipeline: { isMain: boolean }) => pipeline.isMain);
    expect(main.cardFields).toContain("phone");
    expect(main.cardFields).not.toContain("contact");

    // Görev uyarısı kapatılınca görevsiz kartta "Görev yok" yazmaz.
    const again = await openCardFields(page);
    await again.getByRole("checkbox", { name: c.items.task }).click();
    await again.getByRole("button", { name: c.save }).click();
    await expect(again).toBeHidden();
    await expect(page.getByRole("article").getByText(t.board.noTask)).toHaveCount(0);
  });

  test.describe("yetki ve doğrulama", () => {
    test.use({ allow4xx: [403, 422] });

    test("F35-N1 üye kart ayarını ve kurulumu değiştiremez; bilinmeyen alan ve aynı aşama adı reddedilir", async ({ page, api }) => {
      const session = await api.get("/session");
      const main = session.pipelines.find((pipeline: { isMain: boolean }) => pipeline.isMain);
      expect((await api.patch(`/pipelines/${main.id}`, { cardFields: ["phone", "uydurma"] })).status).toBe(422);
      expect((await api.patch(`/pipelines/${main.id}`, { cardFields: ["field:00000000-0000-4000-8000-000000000000"] })).status).toBe(422);
      expect((await api.post(`/pipelines/${main.id}/setup`, { stages: ["Görüşme"] })).status).toBe(422);

      await actAs(page, "u-bora");
      await gotoBoard(page);
      await page.getByRole("button", { name: t.pipeline.menu }).click();
      await expect(page.getByRole("menuitem", { name: c.menu })).toHaveCount(0);
      await page.keyboard.press("Escape");
      expect((await page.request.patch(u(`/api/w/${WS}/pipelines/${main.id}`), { data: { cardFields: ["phone"] } })).status()).toBe(403);
      expect((await page.request.post(u(`/api/w/${WS}/pipelines/${main.id}/setup`), { data: { stages: ["Yeni"] } })).status()).toBe(403);
    });
  });
});
