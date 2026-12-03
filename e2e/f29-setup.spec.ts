import { actAs, column, expect, expectNoA11yViolations, fill, skipOnboarding, t, test, WS } from "./support";
import type { Page } from "@playwright/test";

// İlk kurulum: tanıtım sayfasında yazılan aşamalar hesaba taşınır; yeni çalışma alanında Bugün ekranı kalan adımları
// gösterir; Otomasyonlar ekranında hazır tarifler tek tıkla dolu açılır.
const a = t.auth;
const s = t.home.setup;
const au = t.automations;
const PASSWORD = "uzun-bir-sifre";

const passwordField = (page: Page) => page.getByLabel(new RegExp(`^${a.password}(\\s*\\*)?$`));
/** Düğmenin okunur adı görünen yazıyla başlar ("Kur"), ardından tarifin adı gelir. */
const recipeButton = (page: Page, title: string) => page.getByRole("button", { name: new RegExp(`^${au.recipeInstall}\\s*: ${title}$`) });

/** Kayıt formunu doldurur ve gönderir; yeni çalışma alanının adresindeki kısa adı döndürür. */
async function signUp(page: Page, workspace: string): Promise<string> {
  await page.getByLabel(a.name).fill("Deniz Kurucu");
  await page.getByRole("textbox", { name: a.email }).fill(`kurulum-${Date.now()}@ornek.test`);
  await passwordField(page).fill(PASSWORD);
  await page.getByLabel(a.workspace).fill(workspace);
  await page.getByRole("button", { name: a.signupSubmit }).click();
  await expect(page).toHaveURL(/\/w\/[^/]+\/pipelines$/);
  await skipOnboarding(page);
  return new URL(page.url()).pathname.split("/")[2];
}

test.describe("F29 ilk kurulum", () => {
  test("F29-H1 tanıtım sayfasında yazılan aşamalar kayıtta gösterilir ve pano onlarla açılır", async ({ page }) => {
    await page.goto("/");
    await page.getByLabel(fill(t.landing.play.stageName, { n: 1 })).fill("Keşif");
    await page.getByLabel(fill(t.landing.play.stageName, { n: 4 })).fill("Satıldı");
    await page.getByRole("link", { name: t.landing.setup.keepLink }).click();
    await expect(page).toHaveURL(/\/signup$/);

    const draft = page.getByRole("region", { name: a.draftTitle });
    await expect(draft).toBeVisible();
    await expect(draft.getByRole("list", { name: a.draftTitle }).getByRole("listitem")).toHaveText(["Keşif", "Görüşme", "Teklif", "Satıldı"]);
    await expectNoA11yViolations(page);

    const slug = await signUp(page, "Keşif Mobilya");
    await expect(column(page, "Keşif")).toBeVisible();
    const session = await (await page.request.get(`/api/w/${slug}/session`)).json();
    const stages = session.pipelines[0].stages.map((stage: { name: string; kind: string }) => `${stage.kind}:${stage.name}`);
    expect(stages).toEqual(["incoming:Gelen talepler", "open:Keşif", "open:Görüşme", "open:Teklif", "won:Satıldı", "lost:Kaybedildi"]);

    // Taslak kayıttan sonra silinir: aynı sekmede açılan kayıt sayfası varsayılanla başlar.
    await page.goto("/signup");
    await expect(page.getByRole("button", { name: a.signupSubmit })).toBeVisible();
    await expect(page.getByRole("region", { name: a.draftTitle })).toHaveCount(0);
  });

  test("F29-H2 yeni çalışma alanında Bugün kurulum listesini gösterir; adımlar veriden işaretlenir, liste gizlenir", async ({ page }) => {
    await page.goto("/");
    await page.getByLabel(fill(t.landing.play.stageName, { n: 2 })).fill("Ölçü");
    await page.goto("/signup");
    // Taslak bırakılırsa pano hazır ara aşama olmadan açılır; aşamaları yönetici panoda yazar.
    await page.getByRole("button", { name: a.draftReset }).click();
    await expect(page.getByRole("region", { name: a.draftTitle })).toHaveCount(0);
    const slug = await signUp(page, "Kurulum Atölyesi");
    await expect(page.getByRole("heading", { name: t.pipeline.setup.title })).toBeVisible();
    expect(await (await page.request.get(`/api/w/${slug}/setup`)).json()).toEqual({ pipeline: false, source: false, team: false, automation: false, lead: false });
    const newStage = page.getByRole("textbox", { name: t.pipeline.setup.newLabel });
    await newStage.fill("Ölçü");
    await newStage.press("Enter");
    await newStage.fill("Teklif");
    await page.getByRole("button", { name: t.pipeline.setup.submit }).click();
    await expect(column(page, "Ölçü")).toBeVisible();

    // Boş panodan kurulum adımlarına gidilir.
    await page.getByRole("link", { name: t.board.setupSteps }).click();
    const list = page.getByRole("region", { name: s.title });
    await expect(list).toBeVisible();
    await expect(list).toContainText(fill(s.progress, { done: 1, total: 5 }));
    for (const step of Object.values(s.steps)) await expect(list.getByText(step.title)).toBeVisible();
    await expect(list.getByText(`${s.steps.pipeline.title}, ${s.doneLabel}`)).toBeAttached();
    expect(await (await page.request.get(`/api/w/${slug}/setup`)).json()).toEqual({ pipeline: true, source: false, team: false, automation: false, lead: false });
    await expectNoA11yViolations(page);

    // Tarif kurulunca adım tamamlanır.
    await list.getByRole("link", { name: s.steps.automation.action }).click();
    await expect(page).toHaveURL(/\/automations#tarifler$/);
    await recipeButton(page, au.recipes.first_reply.title).click();
    const dialog = page.getByRole("dialog", { name: au.newTitle });
    await expect(dialog.getByRole("textbox", { name: au.taskText })).toHaveValue(au.recipes.first_reply.task);
    await dialog.getByRole("button", { name: au.submit }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByRole("region", { name: au.recipesTitle }).getByText(au.recipeInstalled)).toHaveCount(1);

    await page.goto(`/w/${slug}/home`);
    await expect(list).toContainText(fill(s.progress, { done: 2, total: 5 }));
    await expect(list.getByText(`${s.steps.automation.title}, ${s.doneLabel}`)).toBeAttached();

    // Gizlenen liste bu tarayıcıda gizli kalır.
    await list.getByRole("button", { name: s.hide }).click();
    await expect(list).toHaveCount(0);
    await page.reload();
    await expect(page.getByRole("heading", { name: t.home.pipelineTitle })).toBeVisible();
    await expect(page.getByRole("region", { name: s.title })).toHaveCount(0);
  });

  test("F29-H3 hazır tarifler aşama adlarıyla listelenir; kurulan tarif \"Kurulu\" olur", async ({ page, api }) => {
    await page.goto(`/w/${WS}/automations`);
    const recipes = page.getByRole("region", { name: au.recipesTitle });
    await expect(recipes.getByRole("heading", { level: 3 })).toHaveText([
      au.recipes.first_reply.title,
      au.recipes.round_robin.title,
      au.recipes.offer_follow_up.title,
      au.recipes.won_thanks.title,
    ]);
    await expect(recipes).toContainText(fill(au.recipes.offer_follow_up.body, { stage: "Teklif", task: au.recipes.offer_follow_up.task }));

    await recipeButton(page, au.recipes.round_robin.title).click();
    const dialog = page.getByRole("dialog", { name: au.newTitle });
    await expect(dialog).toContainText(fill(au.stageLine, { stage: "Gelen talepler" }));
    await expect(dialog.getByRole("button", { name: au.modeRoundRobin })).toHaveAttribute("aria-pressed", "true");
    await dialog.getByRole("button", { name: au.submit }).click();
    await expect(dialog).toBeHidden();
    await expect(recipes.getByRole("listitem").filter({ hasText: au.recipes.round_robin.title }).getByText(au.recipeInstalled)).toBeVisible();
    await expect(recipeButton(page, au.recipes.round_robin.title)).toHaveCount(0);

    const automations = (await api.get("/automations")) as Array<{ stageId: string; onEvent: string; kind: string; settings: { mode?: string } }>;
    expect(automations.some((item) => item.stageId === "s-in" && item.onEvent === "lead_created" && item.kind === "change_responsible" && item.settings.mode === "round_robin")).toBe(true);
    await expectNoA11yViolations(page);
  });

  test.describe("yetki ve doğrulama", () => {
    test.use({ allow4xx: [403, 422] });

    test("F29-N1 üye kurulum listesini ve tarifleri görmez; aynı aşama adı iki kez verilemez", async ({ page, api }) => {
      // Örnek çalışma alanında yalnız otomasyon adımı kalmıştır: yönetici listeyi bu adımla görür.
      expect(await api.get("/setup")).toEqual({ pipeline: true, source: true, team: true, automation: false, lead: true });
      await page.goto(`/w/${WS}/home`);
      const list = page.getByRole("region", { name: s.title });
      await expect(list).toContainText(fill(s.progress, { done: 4, total: 5 }));
      await expect(list.getByRole("link")).toHaveText([s.steps.automation.action]);

      // Üye listeyi görmez; uç da yalnız yöneticiye açıktır.

      await actAs(page, "u-bora");
      await page.goto(`/w/${WS}/home`);
      await expect(page.getByRole("heading", { name: t.home.pipelineTitle })).toBeVisible();
      await expect(page.getByRole("region", { name: s.title })).toHaveCount(0);
      expect((await page.request.get(`/api/w/${WS}/setup`)).status()).toBe(403);
      await page.goto(`/w/${WS}/automations`);
      await expect(page.getByText(au.adminOnly)).toBeVisible();
      await expect(page.getByRole("region", { name: au.recipesTitle })).toHaveCount(0);

      const twice = await page.request.post("/api/auth/signup", {
        data: { name: "Ad", email: `ikiz-${Date.now()}@ornek.test`, password: PASSWORD, workspaceName: "İkiz", stages: { open: ["Görüşme", "görüşme"], won: "Kazanıldı" } },
      });
      expect(twice.status()).toBe(422);
    });
  });
});
