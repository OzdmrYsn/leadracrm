import { actAs, column, expect, expectNoA11yViolations, expectNoHorizontalOverflow, fill, t, test } from "./support";
import type { Page } from "@playwright/test";

// İlk giriş soruları: yalnız yeni hesabın yöneticisine bir kez sorulur; sonunda hazır ayarlarla ya da kendi kurulumuyla başlanır.
const o = t.onboarding;
const a = t.auth;
const PASSWORD = "uzun-bir-sifre";

async function signUp(page: Page, workspace: string): Promise<string> {
  await page.goto("/signup");
  await page.getByLabel(a.name).fill("Selin Kurucu");
  await page.getByRole("textbox", { name: a.email }).fill(`soru-${Date.now()}@ornek.test`);
  await page.getByLabel(new RegExp(`^${a.password}(\\s*\\*)?$`)).fill(PASSWORD);
  await page.getByLabel(a.workspace).fill(workspace);
  await page.getByRole("button", { name: a.signupSubmit }).click();
  await expect(page).toHaveURL(/\/w\/[^/]+\/pipelines$/);
  return new URL(page.url()).pathname.split("/")[2];
}

const questions = (page: Page) => page.getByRole("dialog", { name: o.title });
const next = (page: Page) => questions(page).getByRole("button", { name: o.next });

async function json(page: Page, path: string) {
  const response = await page.request.get(path);
  expect(response.status(), `GET ${path}`).toBe(200);
  return response.json();
}

test.describe("F37 ilk giriş soruları", () => {
  test("F37-H1 yanıtlar kaydedilir; hazır ayarlar sektörün aşamalarını ve iki tetikleyiciyi kurar, liste seçilen kanalları yazar", async ({ page }) => {
    const slug = await signUp(page, "Kıyı Emlak");
    const dialog = questions(page);
    await expect(dialog).toBeVisible();
    // Odak ilk sorudadır; ekran okuyucu önce soruyu okur.
    await expect(dialog.getByText(o.teamSize.legend)).toBeFocused();
    await expect(dialog.getByText(fill(o.stepOf, { n: 1, total: 5 }))).toBeVisible();
    await expectNoA11yViolations(page);

    await dialog.getByRole("radio", { name: o.teamSize.options.small }).check();
    await next(page).click();
    await expect(dialog.getByText(o.reasons.legend)).toBeFocused();
    await dialog.getByRole("checkbox", { name: o.reasons.options.track }).check();
    await dialog.getByRole("checkbox", { name: o.reasons.options.reply }).check();
    // Geri dönülünce önceki yanıt durur.
    await dialog.getByRole("button", { name: o.back }).click();
    await expect(dialog.getByRole("radio", { name: o.teamSize.options.small })).toBeChecked();
    await next(page).click();
    await expect(dialog.getByRole("checkbox", { name: o.reasons.options.reply })).toBeChecked();
    await dialog.getByRole("checkbox", { name: o.reasons.options.reply }).uncheck();
    await next(page).click();
    await dialog.getByRole("radio", { name: o.sector.options.real_estate }).check();
    await dialog.getByRole("radio", { name: o.role.options.owner }).check();
    await next(page).click();
    await dialog.getByRole("checkbox", { name: o.channels.options.whatsapp }).check();
    await dialog.getByRole("checkbox", { name: o.channels.options.instagram }).check();
    await next(page).click();

    // Son adım: hazır ayarların ne kuracağı önceden yazar.
    const ready = dialog.getByRole("article", { name: o.start.readyTitle });
    await expect(ready.getByText(fill(o.start.readyBody, { sector: o.sector.options.real_estate }))).toBeVisible();
    await expect(ready.getByRole("list", { name: o.start.stagesLabel }).getByRole("listitem")).toHaveText([
      t.pipeline.defaultStages.incoming,
      ...o.presets.real_estate,
      t.pipeline.defaultStages.won,
      t.pipeline.defaultStages.lost,
    ]);
    const recipes = t.automations.recipes;
    await expect(ready.getByRole("list", { name: o.start.triggersLabel }).getByRole("listitem")).toHaveText([
      fill(o.start.firstTrigger, { stage: "İlk görüşme", task: recipes.first_reply.task }),
      fill(o.start.offerTrigger, { stage: "Teklif", task: recipes.offer_follow_up.task }),
    ]);
    await expectNoA11yViolations(page);
    await ready.getByRole("button", { name: o.start.ready }).click();
    await expect(dialog).toBeHidden();

    // Pano sektörün aşamalarıyla açılır; sorular bir daha sorulmaz.
    for (const stage of o.presets.real_estate) await expect(column(page, stage)).toBeVisible();
    const session = await json(page, `/api/w/${slug}/session`);
    expect(session.onboarding).toEqual({
      pending: false,
      answers: { teamSize: "small", reasons: ["track"], sector: "real_estate", role: "owner", channels: ["whatsapp", "instagram"] },
    });
    const automations = (await json(page, `/api/w/${slug}/automations`)) as Array<{ kind: string; onEvent: string; settings: { text: string; dueInMinutes: number } }>;
    // İki tetikleyici aynı anda kurulur; liste sırası tanımsızdır, süreye göre sıralanır.
    const installed = automations.map((item) => [item.kind, item.onEvent, item.settings.text, item.settings.dueInMinutes] as const);
    expect(installed.toSorted((x, y) => x[3] - y[3])).toEqual([
      ["add_task", "stage_entered", recipes.first_reply.task, 60],
      ["add_task", "stage_entered", recipes.offer_follow_up.task, 1440],
    ]);
    await page.reload();
    await expect(column(page, "Sözleşme")).toBeVisible();
    await expect(questions(page)).toHaveCount(0);

    // Bugün ekranındaki kurulum listesi seçilen kanalları yazar; ekip büyük olduğu için davet adımı durur.
    await page.goto(`/w/${slug}/home`);
    const list = page.getByRole("region", { name: t.home.setup.title });
    await expect(list.getByText(fill(t.home.setup.sourceChosen, { names: "WhatsApp ve Instagram" }))).toBeVisible();
    await expect(list.getByText(t.home.setup.steps.team.title)).toBeVisible();
    // Kurulan tetikleyiciler otomasyonlardaki tariflerle aynıdır: ikisi de kurulu görünür.
    await page.goto(`/w/${slug}/automations`);
    await expect(page.getByRole("listitem").filter({ hasText: recipes.first_reply.title }).getByText(t.automations.recipeInstalled)).toBeVisible();
    await expect(page.getByRole("listitem").filter({ hasText: recipes.offer_follow_up.title }).getByText(t.automations.recipeInstalled)).toBeVisible();
  });

  test("F37-H2 kendim kuracağım: pano boş açılır, tetikleyici kurulmaz; yalnız çalışan yöneticinin listesinde davet adımı olmaz", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const slug = await signUp(page, "Tek Kişilik Atölye");
    const dialog = questions(page);
    await dialog.getByRole("radio", { name: o.teamSize.options.solo }).check();
    await expectNoHorizontalOverflow(page);
    for (let step = 0; step < 4; step += 1) await next(page).click();
    const own = dialog.getByRole("article", { name: o.start.selfTitle });
    await expect(own.getByRole("list", { name: o.start.stagesLabel }).getByRole("listitem")).toHaveText([
      t.pipeline.defaultStages.incoming,
      o.start.selfStages,
      t.pipeline.defaultStages.won,
      t.pipeline.defaultStages.lost,
    ]);
    await expectNoHorizontalOverflow(page);
    await own.getByRole("button", { name: o.start.self }).click();
    await expect(dialog).toBeHidden();

    // Aşamaları yönetici yazar; panonun kurulum bölümü açıktır.
    await expect(page.getByRole("region", { name: t.pipeline.setup.title })).toBeVisible();
    expect(await json(page, `/api/w/${slug}/automations`)).toEqual([]);
    expect((await json(page, `/api/w/${slug}/session`)).onboarding.answers).toEqual({ teamSize: "solo", reasons: [], sector: null, role: null, channels: [] });

    await page.goto(`/w/${slug}/home`);
    const list = page.getByRole("region", { name: t.home.setup.title });
    await expect(list.getByText(fill(t.home.setup.progress, { done: 0, total: 4 }))).toBeVisible();
    await expect(list.getByText(t.home.setup.steps.team.title)).toHaveCount(0);
    await expect(list.getByText(t.home.setup.steps.source.body)).toBeVisible();
  });

  test("F37-H3 pencere kapatılınca sorular geçilir ve bir daha sorulmaz", async ({ page }) => {
    const slug = await signUp(page, "Hızlı Başlangıç");
    await expect(questions(page)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(questions(page)).toBeHidden();
    await expect(page.getByRole("heading", { name: t.pipeline.setup.title })).toBeVisible();
    expect((await json(page, `/api/w/${slug}/session`)).onboarding).toEqual({ pending: false, answers: null });
    await page.reload();
    await expect(page.getByRole("heading", { name: t.pipeline.setup.title })).toBeVisible();
    await expect(questions(page)).toHaveCount(0);
  });

  test("F37-H4 panosu tanıtım sayfasında kurulmuş hesapta hazır ayarlar aşamalara dokunmaz, tetikleyicileri onlara kurar", async ({ page }) => {
    const created = await page.request.post("/api/auth/signup", {
      data: { name: "Mert Kurucu", email: `hazir-${Date.now()}@ornek.test`, password: PASSWORD, workspaceName: "Hazır Pano", stages: { open: ["Keşif", "Fiyat ver", "Ödeme"], won: "Satıldı" } },
    });
    expect(created.status()).toBe(201);
    const slug = ((await created.json()) as { redirect: string }).redirect.split("/")[2];

    await page.goto(`/w/${slug}/pipelines`);
    const ready = questions(page);
    for (let step = 0; step < 4; step += 1) await next(page).click();
    await expect(ready.getByText(o.start.readyBodyKeep)).toBeVisible();
    // "teklif" adında aşama yok: takip son aşamaya kurulur.
    await expect(ready.getByRole("article", { name: o.start.readyTitle }).getByRole("list", { name: o.start.triggersLabel }).getByRole("listitem")).toHaveText([
      fill(o.start.firstTrigger, { stage: "Keşif", task: t.automations.recipes.first_reply.task }),
      fill(o.start.offerTrigger, { stage: "Ödeme", task: t.automations.recipes.offer_follow_up.task }),
    ]);
    await ready.getByRole("button", { name: o.start.ready }).click();
    await expect(ready).toBeHidden();

    const session = await json(page, `/api/w/${slug}/session`);
    const stages = session.pipelines[0].stages as Array<{ id: string; name: string; kind: string }>;
    expect(stages.map((stage) => `${stage.kind}:${stage.name}`)).toEqual(["incoming:Gelen talepler", "open:Keşif", "open:Fiyat ver", "open:Ödeme", "won:Satıldı", "lost:Kaybedildi"]);
    const byId = new Map(stages.map((stage) => [stage.id, stage.name]));
    const automations = (await json(page, `/api/w/${slug}/automations`)) as Array<{ stageId: string }>;
    expect(automations.map((item) => byId.get(item.stageId)).toSorted()).toEqual(["Keşif", "Ödeme"]);
  });

  test.describe("kurallar", () => {
    test.use({ allow4xx: [403, 409, 422] });

    test("F37-E1 sorular bir kez yanıtlanır; üye yanıtlayamaz, geçersiz yanıt reddedilir", async ({ page, api }) => {
      const valid = { answers: null, start: null };
      // Örnek çalışma alanı kurulmuş sayılır: sorular sorulmaz, ikinci kez gönderilemez.
      expect((await api.get("/session")).onboarding).toEqual({ pending: false, answers: null });
      const again = await api.post("/onboarding", valid);
      expect([again.status, again.body.error.code]).toEqual([409, "onboarding_done"]);

      const slug = await signUp(page, "Kural Atölyesi");
      const post = async (body: unknown) => (await page.request.post(`/api/w/${slug}/onboarding`, { data: body })).status();
      const answers = { teamSize: "small", reasons: [], sector: null, role: null, channels: [] };
      const cases: Array<[string, unknown]> = [
        ["bilinmeyen sektör", { answers: { ...answers, sector: "uzay" }, start: null }],
        ["bilinmeyen kanal", { answers: { ...answers, channels: ["faks"] }, start: null }],
        ["fazladan alan", { answers: { ...answers, budget: 100 }, start: null }],
        ["bilinmeyen başlangıç", { answers, start: "belki" }],
        ["eksik başlangıç", { answers }],
      ];
      for (const [label, body] of cases) expect(await post(body), label).toBe(422);
      // Hiçbiri kaydedilmedi: sorular hâlâ açık.
      expect((await json(page, `/api/w/${slug}/session`)).onboarding.pending).toBe(true);
      expect(await post({ answers: { ...answers, channels: ["whatsapp", "whatsapp"] }, start: null })).toBe(200);
      expect((await json(page, `/api/w/${slug}/session`)).onboarding.answers.channels).toEqual(["whatsapp"]);

      // Üye (örnek çalışma alanında) soruları yanıtlayamaz.
      await page.context().clearCookies();
      await actAs(page, "u-cem");
      const member = await api.post("/onboarding", valid);
      expect(member.status).toBe(403);
    });
  });
});
