import { expect, expectNoA11yViolations, fill, t, test, WS } from "./support";
import type { Browser, Locator, Page } from "@playwright/test";

// Profilden giriş güvenliği: şifre değiştirme, doğrulamalı e-posta değiştirme, diğer cihazlardan çıkış. Gerçek oturumla
// (geliştirme kolaylığı kapalı) sınanır; e-postalar yerel giden kutusuna düşer.
const a = t.auth;
const p = t.profile;
/** Örnek kullanıcının deneme şifresi (supabase/seed.sql). */
const SEED_PASSWORD = "deneme-sifresi";
const NEW_PASSWORD = "yepyeni-bir-sifre";

type Mail = { to: string; subject: string; text: string };
const outbox = async (page: Page) => (await (await page.request.get("/api/dev/mail")).json()) as Mail[];
const passwordField = (scope: Page | Locator, label: string = a.password) => scope.getByLabel(new RegExp(`^${label}(\\s*\\*)?$`));

async function strictPage(browser: Browser, baseURL: string) {
  const context = await browser.newContext({ baseURL, locale: "tr-TR", timezoneId: "Europe/Istanbul" });
  await context.addCookies([{ name: "ysc-dev-strict", value: "1", url: baseURL }]);
  return { context, page: await context.newPage() };
}

async function logIn(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.getByRole("textbox", { name: a.email }).fill(email);
  await passwordField(page).fill(password);
  await page.getByRole("button", { name: a.loginSubmit }).click();
}

const part = (page: Page, title: string) => page.getByRole("region", { name: title, exact: true });

test.describe("F33 profilden giriş güvenliği", () => {
  test.use({ allow4xx: [401, 409, 422] });

  test("F33-H1 şifre değişir: yanlış eski şifre reddedilir; diğer cihazdaki oturum kapanır, bu tarayıcı açık kalır; yeni şifreyle girilir", async ({ browser, baseURL }) => {
    const first = await strictPage(browser, baseURL!);
    await logIn(first.page, "cem@ornek.test", SEED_PASSWORD);
    await expect(first.page).toHaveURL(new RegExp(`/w/${WS}/pipelines$`));
    const second = await strictPage(browser, baseURL!);
    await logIn(second.page, "cem@ornek.test", SEED_PASSWORD);
    await expect(second.page).toHaveURL(new RegExp(`/w/${WS}/pipelines$`));

    await first.page.goto(`/w/${WS}/settings/profile`);
    await expect(part(first.page, p.sessionsTitle)).toContainText(fill(p.sessionsOthers, { count: 1 }));
    await expectNoA11yViolations(first.page);

    const password = part(first.page, p.passwordTitle);
    // Boş gönderilirse iki alan da uyarır.
    await password.getByRole("button", { name: p.passwordSubmit }).click();
    await expect(password.getByText(p.currentRequired)).toBeVisible();
    await expect(password.getByText(p.newTooShort)).toBeVisible();
    await passwordField(password, p.currentPassword).fill("yanlis-sifre");
    await passwordField(password, p.newPassword).fill(NEW_PASSWORD);
    await password.getByRole("button", { name: p.passwordSubmit }).click();
    await expect(password.getByText(t.errors.wrong_password)).toBeVisible();

    await passwordField(password, p.currentPassword).fill(SEED_PASSWORD);
    await passwordField(password, p.newPassword).fill(NEW_PASSWORD);
    await password.getByRole("button", { name: p.passwordSubmit }).click();
    await expect(password.getByText(p.passwordChanged)).toBeVisible();
    // Diğer cihaz düştü, bu tarayıcı açık.
    expect((await second.page.request.get(`/api/w/${WS}/session`)).status()).toBe(401);
    expect((await first.page.request.get(`/api/w/${WS}/session`)).status()).toBe(200);
    await expect(part(first.page, p.sessionsTitle)).toContainText(p.sessionsNone);

    // Eski şifre artık geçmez, yenisi geçer.
    await logIn(second.page, "cem@ornek.test", SEED_PASSWORD);
    await expect(second.page.getByText(t.errors.invalid_login)).toBeVisible();
    await logIn(second.page, "cem@ornek.test", NEW_PASSWORD);
    await expect(second.page).toHaveURL(new RegExp(`/w/${WS}/pipelines$`));
    await first.context.close();
    await second.context.close();
  });

  test("F33-H2 e-posta yeni adrese giden bağlantıyla değişir; eski adrese bilgi gider; yeni adresle girilir", async ({ page, browser, baseURL }) => {
    const me = await strictPage(browser, baseURL!);
    await logIn(me.page, "cem@ornek.test", SEED_PASSWORD);
    await expect(me.page).toHaveURL(new RegExp(`/w/${WS}/pipelines$`));
    await me.page.goto(`/w/${WS}/settings/profile`);
    const email = part(me.page, p.emailTitle);

    // Başka hesabın adresi ve kendi adresi kabul edilmez.
    await email.getByRole("textbox", { name: p.newEmail }).fill("ada@ornek.test");
    await passwordField(email, p.currentPassword).fill(SEED_PASSWORD);
    await email.getByRole("button", { name: p.emailSubmit }).click();
    await expect(email.getByText(t.errors.email_taken)).toBeVisible();
    await email.getByRole("textbox", { name: p.newEmail }).fill("cem@ornek.test");
    await email.getByRole("button", { name: p.emailSubmit }).click();
    await expect(email.getByText(t.errors.email_same)).toBeVisible();

    await email.getByRole("textbox", { name: p.newEmail }).fill("cem.yeni@ornek.test");
    await passwordField(email, p.currentPassword).fill(SEED_PASSWORD);
    await email.getByRole("button", { name: p.emailSubmit }).click();
    await expect(email.getByText(fill(p.emailSent, { email: "cem.yeni@ornek.test" }))).toBeVisible();
    // Bağlantı açılana kadar adres değişmez (profilin bilgi listesinde eski adres durur).
    await expect(me.page.locator("#main dl").getByText("cem@ornek.test")).toBeVisible();

    const mail = (await outbox(page)).filter((item) => item.to === "cem.yeni@ornek.test").at(-1)!;
    const link = mail.text.match(/https?:\/\/\S+/)![0].replace(/^https?:\/\/[^/]+/, "");
    await me.page.goto(link);
    await expect(me.page.getByText(fill(a.emailChanged, { email: "cem.yeni@ornek.test" }))).toBeVisible();
    expect((await outbox(page)).some((item) => item.to === "cem@ornek.test" && item.text.includes("cem.yeni@ornek.test"))).toBe(true);
    // Bağlantı tek kullanımlıktır.
    expect((await page.request.post("/api/auth/verify", { data: { token: new URL(`http://x${link}`).searchParams.get("token") } })).status()).toBe(410);

    const other = await strictPage(browser, baseURL!);
    await logIn(other.page, "cem@ornek.test", SEED_PASSWORD);
    await expect(other.page.getByText(t.errors.invalid_login)).toBeVisible();
    await logIn(other.page, "cem.yeni@ornek.test", SEED_PASSWORD);
    await expect(other.page).toHaveURL(new RegExp(`/w/${WS}/pipelines$`));
    await me.context.close();
    await other.context.close();
  });

  test("F33-H3 diğer cihazlardan çıkılır; bu tarayıcı açık kalır", async ({ browser, baseURL }) => {
    const first = await strictPage(browser, baseURL!);
    await logIn(first.page, "cem@ornek.test", SEED_PASSWORD);
    await expect(first.page).toHaveURL(new RegExp(`/w/${WS}/pipelines$`));
    const second = await strictPage(browser, baseURL!);
    await logIn(second.page, "cem@ornek.test", SEED_PASSWORD);
    await expect(second.page).toHaveURL(new RegExp(`/w/${WS}/pipelines$`));

    await first.page.goto(`/w/${WS}/settings/profile`);
    const sessions = part(first.page, p.sessionsTitle);
    await expect(sessions).toContainText(fill(p.sessionsOthers, { count: 1 }));
    await sessions.getByRole("button", { name: p.sessionsEnd }).click();
    await expect(sessions.getByText(p.sessionsEnded)).toBeVisible();
    await expect(sessions.getByRole("button", { name: p.sessionsEnd })).toBeDisabled();
    expect((await second.page.request.get(`/api/w/${WS}/session`)).status()).toBe(401);
    expect((await first.page.request.get(`/api/w/${WS}/session`)).status()).toBe(200);
    await first.context.close();
    await second.context.close();
  });

  test("F33-N1 oturumsuz istek 401; kısa yeni şifre ve bozuk e-posta 422", async ({ browser, baseURL }) => {
    const guest = await strictPage(browser, baseURL!);
    expect((await guest.page.request.post("/api/auth/password", { data: { current: "x", next: NEW_PASSWORD } })).status()).toBe(401);
    expect((await guest.page.request.post("/api/auth/email", { data: { email: "a@b.test", password: "x" } })).status()).toBe(401);
    expect((await guest.page.request.get("/api/auth/sessions")).status()).toBe(401);
    await logIn(guest.page, "cem@ornek.test", SEED_PASSWORD);
    await expect(guest.page).toHaveURL(new RegExp(`/w/${WS}/pipelines$`));
    expect((await guest.page.request.post("/api/auth/password", { data: { current: SEED_PASSWORD, next: "kisa" } })).status()).toBe(422);
    expect((await guest.page.request.post("/api/auth/email", { data: { email: "bozuk-adres", password: SEED_PASSWORD } })).status()).toBe(422);
    await guest.context.close();
  });
});
