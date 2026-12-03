import { card, choose, column, expect, fill, gotoBoard, gotoLead, STAGE, t, test, WS } from "./support";
import type { Page } from "@playwright/test";

/** "Teslim tarihi" (f-delivery) örnek verideki tarih alanıdır; testler onu aşamalara zorunlu yapar. */
const DELIVERY = "Teslim tarihi";

const menuOf = (page: Page, name: string) => page.getByRole("button", { name: fill(t.board.cardMenu, { name }) });
const moveItem = (page: Page, stage: string) => page.getByRole("menuitem", { name: fill(t.board.moveTo, { stage }) });
const missing = (name: string) => fill(t.board.requiredMissing, { name, fields: DELIVERY });
/** Zorunluluk düğmesi: okunur adı görünen yazıyla başlar, ardından alanın adı gelir. */
const requiredButton = (text: string, field: string) => new RegExp(`^${text}\\s*, ${field}$`);

test.describe("F28 aşamaya göre zorunlu alanlar", () => {
  test.use({ allow4xx: [422] });

  test("F28-H1 panoda zorunlu alanı boş lead taşınmaz; uyarı alanı söyler, lead'e götürür; doldurunca taşınır", async ({ page, api }) => {
    expect((await api.patch("/fields/f-delivery", { requiredStageIds: ["s-offer"] })).status).toBe(200);

    // API: boş alanla taşıma reddedilir ve eksik alan bildirilir.
    const refused = await api.patch("/leads/l-kitchen", { stageId: "s-offer" });
    expect(refused.status).toBe(422);
    expect(refused.body.error).toMatchObject({ code: "required_fields", fields: { "f-delivery": "required" } });

    await gotoBoard(page);
    await menuOf(page, "Mutfak yenileme").click();
    await moveItem(page, STAGE.offer).click();
    const notice = page.getByText(missing("Mutfak yenileme"));
    await expect(notice).toBeVisible();
    // Kart yerinde kalır.
    await expect(card(column(page, STAGE.talk), "Mutfak yenileme")).toBeVisible();
    await expect(card(column(page, STAGE.offer), "Mutfak yenileme")).toHaveCount(0);
    expect((await api.get("/leads/l-kitchen")).stage.name).toBe(STAGE.talk);

    // Uyarıdaki bağlantı lead'i açar.
    await page.getByRole("link", { name: t.board.requiredOpen }).click();
    await expect(page.getByRole("region", { name: t.lead.details })).toBeVisible();
    await expect(page).toHaveURL(/\/leads\//);

    // Alan doldurulunca aynı taşıma geçer.
    expect((await api.patch("/leads/l-kitchen", { custom: { "f-delivery": "2027-01-15" } })).status).toBe(200);
    await gotoBoard(page);
    await menuOf(page, "Mutfak yenileme").click();
    await moveItem(page, STAGE.offer).click();
    await expect(card(column(page, STAGE.offer), "Mutfak yenileme")).toBeVisible();
    await expect.poll(async () => (await api.get("/leads/l-kitchen")).stage.name).toBe(STAGE.offer);
  });

  test("F28-H2 lead kartında aşama seçilince eksik alan söylenir; tarih yazılınca aşama değişir", async ({ page, api }) => {
    expect((await api.patch("/fields/f-delivery", { requiredStageIds: ["s-offer"] })).status).toBe(200);
    await gotoLead(page, "l-kitchen");
    await choose(page, t.lead.stage, STAGE.offer);
    await expect(page.getByText(missing("Mutfak yenileme"))).toBeVisible();
    expect((await api.get("/leads/l-kitchen")).stage.name).toBe(STAGE.talk);

    // Tarih Türkiye yazımıyla girilir; kayıtta takvim günü olarak durur.
    const panel = page.getByRole("region", { name: t.fields.title });
    await panel.getByLabel(DELIVERY).fill("15.01.2027");
    await panel.getByLabel(DELIVERY).blur();
    await expect.poll(async () => (await api.get("/leads/l-kitchen")).lead.custom["f-delivery"]).toBe("2027-01-15");

    await choose(page, t.lead.stage, STAGE.offer);
    await expect.poll(async () => (await api.get("/leads/l-kitchen")).stage.name).toBe(STAGE.offer);
  });

  test("F28-H3 gelen talebi kabul etmek zorunlu alan istemez; sonraki taşıma ister", async ({ api }) => {
    expect((await api.patch("/fields/f-delivery", { requiredStageIds: ["s-first", "s-talk"] })).status).toBe(200);
    const accepted = await api.post("/leads/l-elif/accept");
    expect(accepted.status).toBe(200);
    expect((await api.get("/leads/l-elif")).stage.name).toBe(STAGE.first);

    const next = await api.patch("/leads/l-elif", { stageId: "s-talk" });
    expect(next.status).toBe(422);
    expect(next.body.error.code).toBe("required_fields");
  });

  test("F28-H4 toplu aşama değişikliğinde alanı boş lead atlanır, nedeni söylenir; dolu olan taşınır", async ({ page, api }) => {
    expect((await api.patch("/fields/f-delivery", { requiredStageIds: ["s-offer"] })).status).toBe(200);
    expect((await api.patch("/leads/l-desks", { custom: { "f-delivery": "2027-02-01" } })).status).toBe(200);

    const result = await api.post("/leads/bulk", { ids: ["l-kitchen", "l-desks"], action: { kind: "stage", stageId: "s-offer" } });
    expect(result.status).toBe(200);
    expect(result.body).toMatchObject({ done: 1, skipped: [{ id: "l-kitchen", reason: "required_fields" }] });
    expect((await api.get("/leads/l-desks")).stage.name).toBe(STAGE.offer);
    expect((await api.get("/leads/l-kitchen")).stage.name).toBe(STAGE.talk);

    // Ekranda: atlanan lead'in nedeni okunur dille yazılır.
    expect((await api.patch("/leads/l-desks", { stageId: "s-talk" })).status).toBe(200);
    await page.goto(`/w/${WS}/leads`);
    await page.getByRole("checkbox", { name: fill(t.bulk.selectOne, { name: "Mutfak yenileme" }) }).click();
    await page.getByRole("checkbox", { name: fill(t.bulk.selectOne, { name: "Ofis masaları" }) }).click();
    await page.getByRole("toolbar", { name: t.bulk.label }).getByRole("button", { name: t.bulk.stage }).click();
    const dialog = page.getByRole("dialog", { name: t.bulk.stageTitle });
    await choose(page, t.bulk.newStage, STAGE.offer);
    await dialog.getByRole("button", { name: t.bulk.apply }).click();
    const skipped = fill(t.bulk.skipped, { count: 1, reasons: t.bulk.reasons.required_fields });
    await expect(page.getByText(`${fill(t.bulk.done, { count: 1 })} ${skipped}`)).toBeVisible();
  });

  test("F28-E1 Alanları düzenle penceresinde zorunlu aşamalar işaretlenir ve hemen kaydedilir", async ({ page, api }) => {
    await gotoLead(page, "l-kitchen");
    await page.getByRole("region", { name: t.fields.title }).getByRole("button", { name: t.fields.manage }).click();
    const dialog = page.getByRole("dialog", { name: t.fields.manageTitle.lead });
    await expect(dialog).toBeVisible();

    const trigger = dialog.getByRole("button", { name: requiredButton(t.fields.requiredNone, DELIVERY) });
    await trigger.click();
    const panel = page.getByRole("dialog", { name: fill(t.fields.requiredLabel, { name: DELIVERY }) });
    // Gelen talepler aşaması listede yoktur.
    await expect(panel.getByRole("checkbox", { name: STAGE.incoming })).toHaveCount(0);
    await panel.getByRole("checkbox", { name: STAGE.offer }).click();
    await expect
      .poll(async () => ((await api.get("/fields?entity=lead")) as Array<{ id: string; requiredStageIds: string[] }>).find((field) => field.id === "f-delivery")!.requiredStageIds)
      .toEqual(["s-offer"]);
    await page.keyboard.press("Escape");
    await expect(dialog.getByRole("button", { name: requiredButton(fill(t.fields.requiredSome, { stages: STAGE.offer }), DELIVERY) })).toBeVisible();
  });

  test("F28-N1 geçersiz zorunluluklar reddedilir: gelen talepler aşaması, kişi alanı, olmayan aşama", async ({ api }) => {
    expect((await api.patch("/fields/f-delivery", { requiredStageIds: ["s-in"] })).status).toBe(422);
    expect((await api.patch("/fields/f-delivery", { requiredStageIds: ["s-yok"] })).status).toBe(404);
    const contactField = await api.post("/fields", { entityType: "contact", name: "Doğum günü", type: "date" });
    expect(contactField.status).toBe(201);
    expect((await api.patch(`/fields/${contactField.body.id}`, { requiredStageIds: ["s-offer"] })).status).toBe(422);
    // Hiçbiri kurulmadı: taşıma serbest.
    expect((await api.patch("/leads/l-kitchen", { stageId: "s-offer" })).status).toBe(200);
  });
});
