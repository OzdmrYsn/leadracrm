import { expect, expectNoA11yViolations, fill, id, STAGE, t, test, WS, type Api } from "./support";
import type { Page } from "@playwright/test";

// Aşama tetikleyicilerinin koşulları, gecikmesi ve "aşamadaki lead'lere de uygula" seçeneği; aşama sütunları arasına aşama ekleme.
const a = t.automations;
const c = a.conditions;

async function gotoAutomations(page: Page) {
  await page.goto(`/w/${WS}/automations`);
  await expect(page.getByRole("heading", { name: a.triggersTitle })).toBeVisible();
  await expect(page.locator("#main [aria-busy]")).toHaveCount(0);
}

/** Lead'i aşamaya taşır (önce şu anki aşamasını okur: taşıma çakışma denetimi ister). */
async function move(api: Api, leadKey: string, stageKey: string) {
  const detail = await api.get(`/leads/${leadKey}`);
  const moved = await api.patch(`/leads/${leadKey}`, { stageId: stageKey, expectedStageId: detail.lead.stageId });
  expect(moved.status, `${leadKey} → ${stageKey}`).toBe(200);
}

const tagNames = async (api: Api, leadKey: string) => ((await api.get(`/leads/${leadKey}`)).tags as Array<{ name: string }>).map((tag) => tag.name);

/** Gecikmeli çalıştırmaları ileri bir anda işletir (yalnız geliştirmede ?now= kabul edilir). */
async function runJobs(page: Page, minutesAhead: number) {
  const now = new Date(Date.now() + minutesAhead * 60_000).toISOString();
  const response = await page.request.post(`/api/jobs/automations?now=${encodeURIComponent(now)}`);
  expect(response.status()).toBe(200);
  return (await response.json()) as { done: number; skipped: number };
}

test.describe("F36 tetikleyici koşulları ve gecikme", () => {
  test("F36-H1 bütün koşulları tutan lead'e uygulanır; birini tutmayana uygulanmaz", async ({ api }) => {
    const created = await api.post("/automations", {
      stageId: "s-offer",
      onEvent: "entered_or_created",
      kind: "edit_tags",
      settings: { add: ["t-urgent"], remove: [] },
      conditions: [
        { kind: "price", minMinor: 5_000_000, maxMinor: null },
        { kind: "source", sources: [`channel:${id("ch-wa")}`, "manual"] },
      ],
    });
    expect(created.status).toBe(201);

    // WhatsApp'tan gelen, 64.000 ₺: iki koşul da tutar.
    await move(api, "l-kitchen", "s-offer");
    expect(await tagNames(api, "l-kitchen")).toContain("Acil");
    // Telegram'dan gelen, 32.000 ₺: tutar da kaynak da tutmaz.
    await move(api, "l-desks", "s-offer");
    expect(await tagNames(api, "l-desks")).not.toContain("Acil");
    // Elle eklenen ama 41.500 ₺: tutar tutmaz.
    await move(api, "l-wardrobe", "s-offer");
    expect(await tagNames(api, "l-wardrobe")).not.toContain("Acil");
    // "Taşındığında ya da oluşturulduğunda": bu aşamada elle açılan büyük lead de alır.
    const fresh = await api.post("/leads", { name: "Büyük otel projesi", stageId: "s-offer", priceMinor: 9_000_000 });
    expect(fresh.status).toBe(201);
    expect(await tagNames(api, fresh.body.id)).toContain("Acil");
  });

  test("F36-H2 gecikmeli tetikleyici süre dolunca çalışır; o arada aşamadan çıkan lead atlanır", async ({ page, api }) => {
    expect(
      (await api.post("/automations", { stageId: "s-offer", onEvent: "stage_entered", kind: "edit_tags", settings: { add: ["t-urgent"], remove: [] }, delaySeconds: 3600 })).status,
    ).toBe(201);
    await move(api, "l-kitchen", "s-offer");
    await move(api, "l-desks", "s-offer");
    expect(await tagNames(api, "l-kitchen")).not.toContain("Acil");
    await move(api, "l-desks", "s-talk");

    // Süre dolmadan iş çalışırsa hiçbir şey olmaz.
    expect(await runJobs(page, 30)).toMatchObject({ done: 0 });
    const ran = await runJobs(page, 61);
    expect(ran).toMatchObject({ done: 1, skipped: 1 });
    expect(await tagNames(api, "l-kitchen")).toContain("Acil");
    expect(await tagNames(api, "l-desks")).not.toContain("Acil");
    // Aynı çalıştırma ikinci kez işlenmez.
    expect(await runJobs(page, 120)).toMatchObject({ done: 0, skipped: 0 });
  });

  test("F36-H3 ekrandan koşullu tetikleyici kurulur ve aşamadaki lead'lere de uygulanır", async ({ page, api }) => {
    await gotoAutomations(page);
    // Aşamalar soldan sağa sütun: Görüşme sütununa tetikleyici eklenir.
    await page.getByRole("button", { name: fill(a.addFor, { stage: STAGE.talk }) }).click();
    const dialog = page.getByRole("dialog", { name: a.newTitle });
    await dialog.getByRole("combobox", { name: a.action }).click();
    await page.getByRole("option", { name: a.kinds.edit_tags }).click();
    await dialog.getByRole("group", { name: a.tagsAdd }).getByRole("checkbox", { name: "Acil" }).click();

    await dialog.getByRole("button", { name: c.add }).click();
    await page.getByRole("menuitem", { name: c.kinds.tags }).click();
    await dialog.getByRole("group", { name: c.tagsLegend }).getByRole("checkbox", { name: "VIP" }).click();
    await expect(dialog.getByText(c.allHint)).toBeVisible();
    await dialog.getByRole("checkbox", { name: a.applyExisting }).click();
    await expectNoA11yViolations(page);
    await dialog.getByRole("button", { name: a.submit }).click();
    await expect(dialog).toBeHidden();

    // Kartta koşul ve eylem yazar.
    await expect(page.getByRole("list", { name: c.title }).getByText(fill(c.summary.tags, { names: "VIP" }))).toBeVisible();
    await expect(page.getByText(fill(a.summary.tagsAdd, { names: "Acil" }))).toBeVisible();
    // Görüşmedeki VIP lead hemen aldı, VIP olmayan almadı.
    expect(await tagNames(api, "l-kitchen")).toContain("Acil");
    expect(await tagNames(api, "l-desks")).not.toContain("Acil");
  });

  test("F36-H4 iki sütunun arasına aşama eklenir; pano aynı sırayı gösterir", async ({ page, api }) => {
    await gotoAutomations(page);
    await page.getByRole("button", { name: fill(a.flow.insertBefore, { stage: STAGE.offer }) }).click();
    await page.getByLabel(a.flow.newStageName).fill("Keşif");
    await page.getByRole("button", { name: a.flow.addStage }).click();
    await expect(page.getByRole("status").filter({ hasText: fill(a.flow.stageAdded, { name: "Keşif" }) })).toBeAttached();

    const session = await api.get("/session");
    const pipeline = session.pipelines.find((item: { isMain: boolean }) => item.isMain);
    const order = pipeline.stages
      .filter((stage: { kind: string }) => stage.kind === "open")
      .sort((x: { sort: number }, y: { sort: number }) => x.sort - y.sort)
      .map((stage: { name: string }) => stage.name);
    expect(order).toEqual([STAGE.first, STAGE.talk, "Keşif", STAGE.offer]);
    await expect(page.getByRole("button", { name: fill(a.addFor, { stage: "Keşif" }) })).toBeVisible();
  });

  test.describe("kurallar", () => {
    test.use({ allow4xx: [404, 422] });

    test("F36-E1 geçersiz koşul ve gecikme reddedilir", async ({ api }) => {
      const base = { stageId: "s-offer", onEvent: "stage_entered", kind: "edit_tags", settings: { add: ["t-urgent"], remove: [] } };
      const cases: Array<[string, object, number]> = [
        ["sınırsız tutar", { conditions: [{ kind: "price", minMinor: null, maxMinor: null }] }, 422],
        ["ters tutar aralığı", { conditions: [{ kind: "price", minMinor: 500, maxMinor: 100 }] }, 422],
        ["boş etiket listesi", { conditions: [{ kind: "tags", tagIds: [] }] }, 422],
        ["başka kiracının etiketi", { conditions: [{ kind: "tags", tagIds: ["t-yok"] }] }, 404],
        ["olmayan kanal", { conditions: [{ kind: "source", sources: [`channel:${id("ch-yok")}`] }] }, 404],
        ["olmayan alan", { conditions: [{ kind: "field", fieldId: id("f-yok"), op: "filled" }] }, 404],
        ["değersiz eşitlik", { conditions: [{ kind: "field", fieldId: "f-delivery", op: "is", value: "" }] }, 422],
        ["kişi alanı", { conditions: [{ kind: "field", fieldId: "f-title", op: "filled" }] }, 404],
        ["bilinmeyen koşul", { conditions: [{ kind: "hava_durumu" }] }, 422],
        ["otuz günden uzun gecikme", { delaySeconds: 2_592_001 }, 422],
        ["eksi gecikme", { delaySeconds: -5 }, 422],
      ];
      for (const [label, change, status] of cases) expect((await api.post("/automations", { ...base, ...change })).status, label).toBe(status);
      expect(((await api.get("/automations")) as unknown[]).length).toBe(0);
    });
  });
});
