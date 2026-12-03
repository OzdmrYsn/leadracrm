import { card, column, expect, expectNoA11yViolations, expectNoHorizontalOverflow, feed, fill, gotoBoard, STAGE, t, test, WS } from "./support";
import type { Page } from "@playwright/test";

// Web formu: yönetici Kaynaklar ekranında formu kurar; form herkese açık bir sayfada (/f/<kimlik>) durur ve
// sitelere çerçeveyle eklenir. Dolduran kişi seçilen aşamada lead olur.
const w = t.webForm;
const s = t.sources;

type Intake = { id: string; name: string; kind: string; publicId: string | null; isActive: boolean; form: { fields: Array<{ key: string; label: string; required: boolean }> } | null };

const FORM = {
  title: "Bize ulaşın",
  intro: "Ölçü ve fiyat için bilgilerinizi bırakın.",
  fields: [
    { key: "contact", label: "Adınız soyadınız", required: true },
    { key: "phone", label: "Telefon numaranız", required: true },
    { key: "email", label: "E-posta adresiniz", required: false },
    { key: "message", label: "Mesajınız", required: false },
  ],
  submitLabel: "",
  successMessage: "",
};

async function createForm(page: Page, data: Record<string, unknown> = {}): Promise<Intake> {
  const stages = (await (await page.request.get(`/api/w/${WS}/session`)).json()) as { pipelines: Array<{ isMain: boolean; stages: Array<{ id: string; kind: string }> }> };
  const incoming = stages.pipelines.find((item) => item.isMain)!.stages.find((stage) => stage.kind === "incoming")!;
  const response = await page.request.post(`/api/w/${WS}/intakes`, { data: { name: "İletişim formu", kind: "form", stageId: incoming.id, form: FORM, ...data } });
  expect(response.status()).toBe(201);
  return ((await response.json()) as { intake: Intake }).intake;
}

/** Bir insan formu birkaç saniyede doldurur; API ile gönderirken sayfanın çizildiği an geçmişe alınır. */
const submit = (page: Page, publicId: string, values: Record<string, string | boolean>, extra: Record<string, unknown> = {}) =>
  page.request.post(`/api/forms/${publicId}`, { data: { values, submissionId: crypto.randomUUID(), startedAt: Date.now() - 10_000, ...extra } });

const leadNames = async (page: Page) => ((await (await page.request.get(`/api/w/${WS}/leads?status=all`)).json()) as Array<{ name: string }>).map((lead) => lead.name);

async function gotoSources(page: Page) {
  await page.goto(`/w/${WS}/sources`);
  await expect(page.getByRole("heading", { name: s.connectedTitle })).toBeVisible();
  await expect(page.locator("#main [aria-busy]")).toHaveCount(0);
}

test.describe("F26 web formu", () => {
  test("F26-H1 form Kaynaklar ekranında kurulur; bağlantı ve ekleme kodu verilir; dolduran kişi lead olur", async ({ page }) => {
    await gotoSources(page);
    await page.getByRole("button", { name: fill(s.connectLabel, { name: s.items.web_form.name }) }).click();
    const dialog = page.getByRole("dialog", { name: w.newTitle });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByLabel(w.name)).toHaveValue(w.sourceName);
    await dialog.getByLabel(w.name).fill("İletişim formu");
    await dialog.getByLabel(w.formTitle).fill("Bize ulaşın");
    // Şirket varsayılan olarak sorulmaz; açılır ve zorunlu yapılmaz.
    await dialog.getByRole("checkbox", { name: fill(w.ask, { name: w.fieldNames.company }) }).click();
    await expectNoA11yViolations(page);
    await dialog.getByRole("button", { name: w.create }).click();

    const ready = page.getByRole("dialog", { name: w.readyTitle });
    await expect(ready).toBeVisible();
    const link = await ready.getByLabel(w.link).inputValue();
    expect(link).toMatch(/\/f\/[A-Za-z0-9_-]{16,}$/);
    await expect(ready.getByLabel(w.embed)).toHaveValue(new RegExp(`<iframe src="${link.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\?embed=1"`));
    await ready.getByRole("button", { name: t.common.close }).first().click();
    await expect(page.getByText("İletişim formu", { exact: true })).toBeVisible();

    // Ziyaretçi formu doldurur.
    await page.goto(link);
    await expect(page.getByRole("heading", { name: "Bize ulaşın", level: 1 })).toBeVisible();
    await expectNoA11yViolations(page);
    await page.getByLabel(w.fields.contact).fill("Ayşe Kaya");
    await page.getByLabel(w.fields.phone).fill("+90 555 123 45 67");
    await page.getByLabel(new RegExp(`^${w.fields.email}`)).fill("AYSE@ornek.test");
    await page.getByLabel(new RegExp(`^${w.fields.company}`)).fill("Kaya Ev");
    await page.getByLabel(new RegExp(`^${w.fields.message}`)).fill("Mutfak için ölçü almaya gelebilir misiniz?");
    // "Çok hızlı doldurulmuş" denetimi: bir insan birkaç saniye harcar.
    await page.waitForTimeout(2100);
    await page.getByRole("button", { name: w.defaultSubmit }).click();
    await expect(page.getByText(w.sentTitle)).toBeVisible();
    await expect(page.getByText(w.defaultSuccess)).toBeVisible();

    await gotoBoard(page);
    const created = card(column(page, STAGE.incoming), "İletişim formu: Ayşe Kaya");
    await expect(created).toBeVisible();
    await created.getByRole("link", { name: "İletişim formu: Ayşe Kaya" }).click();
    await expect(feed(page).getByText("Mesajınız: Mutfak için ölçü almaya gelebilir misiniz?")).toBeVisible();
    const details = page.getByRole("region", { name: t.lead.details });
    await expect(details.getByRole("link", { name: "Ayşe Kaya" })).toBeVisible();
    await expect(details).toContainText("+90 555 123 45 67");
    await expect(details).toContainText("ayse@ornek.test");
    await expect(details.getByRole("link", { name: "Kaya Ev" })).toBeVisible();
  });

  test.describe("doğrulama", () => {
    test.use({ allow4xx: [422] });

    test("F26-E1 zorunlu alan boşsa ve e-posta bozuksa gönderilmez; hata alanın altında söylenir", async ({ page }) => {
      const form = await createForm(page);
      await page.goto(`/f/${form.publicId}`);
      await page.getByLabel(new RegExp(`^${w.fields.email}`)).fill("bozuk-adres");
      await page.waitForTimeout(2100);
      await page.getByRole("button", { name: w.defaultSubmit }).click();
      // Tarayıcıdaki denetim: zorunlu alanlar.
      await expect(page.getByText(w.fixErrors)).toBeVisible();
      await expect(page.getByLabel(w.fields.contact)).toBeFocused();
      await expect(page.getByText(w.required)).toHaveCount(2);

      await page.getByLabel(w.fields.contact).fill("Can Er");
      await page.getByLabel(w.fields.phone).fill("+90 555 000 11 22");
      await page.getByRole("button", { name: w.defaultSubmit }).click();
      // Sunucudaki denetim: e-posta biçimi.
      await expect(page.getByText(w.invalidEmail)).toBeVisible();
      await expect(page.getByLabel(new RegExp(`^${w.fields.email}`))).toHaveAttribute("aria-invalid", "true");
      expect(await leadNames(page)).not.toContain("İletişim formu: Can Er");

      await page.getByLabel(new RegExp(`^${w.fields.email}`)).fill("can@ornek.test");
      await page.getByRole("button", { name: w.defaultSubmit }).click();
      await expect(page.getByText(w.sentTitle)).toBeVisible();
      expect(await leadNames(page)).toContain("İletişim formu: Can Er");
    });
  });

  test("F26-E2 tuzak alanı dolu ya da çok hızlı gönderilen form lead açmaz; aynı gönderim ikinci kez gelirse tek lead olur", async ({ page }) => {
    const form = await createForm(page);
    const values = { contact: "Bot Deneme", phone: "+90 555 999 88 77" };
    const trap = await submit(page, form.publicId!, values, { website: "http://spam.test" });
    expect(trap.status()).toBe(201);
    expect(await trap.json()).toEqual({ created: false });
    const fast = await submit(page, form.publicId!, values, { startedAt: Date.now() });
    expect(await fast.json()).toEqual({ created: false });
    expect(await leadNames(page)).not.toContain("İletişim formu: Bot Deneme");

    const submissionId = crypto.randomUUID();
    const first = await submit(page, form.publicId!, { contact: "Deniz Ak", phone: "+90 555 111 22 33" }, { submissionId });
    expect(await first.json()).toEqual({ created: true });
    const again = await submit(page, form.publicId!, { contact: "Deniz Ak", phone: "+90 555 111 22 33" }, { submissionId });
    expect(again.status()).toBe(201);
    expect(await again.json()).toEqual({ created: false });
    expect((await leadNames(page)).filter((name) => name === "İletişim formu: Deniz Ak")).toHaveLength(1);
  });

  test.describe("kapalı ve sınırlı", () => {
    test.use({ allow4xx: [410, 429] });

    test("F26-E3 kapatılan form yanıt almaz; aynı adresten kısa sürede çok gönderim sınırlanır", async ({ page }) => {
      const form = await createForm(page);
      for (let n = 1; n <= 5; n += 1) expect((await submit(page, form.publicId!, { contact: `Kişi ${n}`, phone: `+90 555 000 00 0${n}` })).status()).toBe(201);
      expect((await submit(page, form.publicId!, { contact: "Kişi 6", phone: "+90 555 000 00 06" })).status()).toBe(429);

      const closed = await page.request.patch(`/api/w/${WS}/intakes/${form.id}`, { data: { isActive: false } });
      expect(closed.status()).toBe(200);
      await page.goto(`/f/${form.publicId}`);
      await expect(page.getByText(w.closedTitle)).toBeVisible();
      await expect(page.getByRole("button", { name: w.defaultSubmit })).toHaveCount(0);
      // Sınır başka bir adresten gelen gönderimi etkilemez; kapalı form 410 döner.
      const gone = await page.request.post(`/api/forms/${form.publicId}`, {
        headers: { "x-forwarded-for": "203.0.113.9" },
        data: { values: { contact: "Geç Kalan", phone: "+90 555 000 00 07" }, submissionId: crypto.randomUUID(), startedAt: Date.now() - 10_000 },
      });
      expect(gone.status()).toBe(410);
    });
  });

  test("F26-E4 form düzenlenir; çerçeve kipinde yalnız form görünür ve dar ekrana sığar", async ({ page }) => {
    const form = await createForm(page);
    const patched = await page.request.patch(`/api/w/${WS}/intakes/${form.id}`, {
      data: { form: { ...FORM, fields: [...FORM.fields.slice(0, 2), { key: "company", label: "Firmanız", required: true }], submitLabel: "Beni arayın" } },
    });
    expect(patched.status()).toBe(200);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`/f/${form.publicId}?embed=1`);
    await expect(page.getByLabel("Firmanız")).toBeVisible();
    await expect(page.getByLabel(new RegExp(`^${w.fields.email}`))).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Beni arayın" })).toBeVisible();
    await expect(page.getByText(fill(w.madeWith, { workspace: "Örnek Atölye" }))).toHaveCount(0);
    await expectNoHorizontalOverflow(page);
    await expectNoA11yViolations(page);
  });

  test.describe("yetki ve tanım", () => {
    test.use({ allow4xx: [404, 422] });

    test("F26-E5 formda kişiye ulaşacak bir alan olmalı; bilinmeyen özel alan reddedilir; olmayan form 404", async ({ page }) => {
      const session = (await (await page.request.get(`/api/w/${WS}/session`)).json()) as { pipelines: Array<{ isMain: boolean; stages: Array<{ id: string; kind: string }> }> };
      const stageId = session.pipelines.find((item) => item.isMain)!.stages.find((stage) => stage.kind === "open")!.id;
      const noContact = await page.request.post(`/api/w/${WS}/intakes`, { data: { name: "Eksik", kind: "form", stageId, form: { ...FORM, fields: [{ key: "message", label: "Mesaj", required: true }] } } });
      expect(noContact.status()).toBe(422);
      const unknown = await page.request.post(`/api/w/${WS}/intakes`, {
        data: { name: "Bilinmeyen", kind: "form", stageId, form: { ...FORM, fields: [...FORM.fields, { key: "custom:00000000-0000-4000-8000-000000000000", label: "X", required: false }] } },
      });
      expect(unknown.status()).toBe(404);
      const missing = await page.goto("/f/olmayan-form-kimligi-0000");
      expect(missing?.status()).toBe(404);
      expect((await page.request.post("/api/forms/olmayan-form-kimligi-0000", { data: { values: { contact: "A" }, submissionId: crypto.randomUUID(), startedAt: 0 } })).status()).toBe(404);
    });
  });
});
