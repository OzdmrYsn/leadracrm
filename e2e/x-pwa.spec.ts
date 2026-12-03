import { expect, t, test, WS } from "./support";

// Telefona kurulabilen web uygulaması: tarayıcının "ana ekrana ekle" için okuduğu tanım, simgeler ve açılış adresi.
test.describe("X-PWA kurulabilir uygulama", () => {
  test("X-PWA-1 tanım dosyası, simgeler ve açılış adresi çalışır", async ({ page }) => {
    const manifest = await page.request.get("/manifest.webmanifest");
    expect(manifest.status()).toBe(200);
    const body = (await manifest.json()) as { name: string; start_url: string; display: string; icons: Array<{ src: string; sizes: string; type: string; purpose?: string }> };
    expect(body.name).toBe(t.app.name);
    expect(body.display).toBe("standalone");
    expect(body.start_url).toBe("/open");
    for (const icon of body.icons) {
      const response = await page.request.get(icon.src);
      expect(response.status(), icon.src).toBe(200);
      expect(response.headers()["content-type"], icon.src).toContain(icon.type);
    }
    expect(body.icons.some((icon) => icon.purpose === "maskable")).toBe(true);

    // Oturum varsa çalışma alanının Bugün ekranı açılır.
    await page.goto("/open");
    await expect(page).toHaveURL(new RegExp(`/w/${WS}/home$`));
    await expect(page.locator('link[rel="manifest"]')).toHaveAttribute("href", /manifest\.webmanifest/);
  });

  test("X-PWA-2 oturum yoksa açılış adresi girişe gider", async ({ page, context, baseURL }) => {
    await context.addCookies([{ name: "ysc-dev-strict", value: "1", url: baseURL }]);
    await page.goto("/open");
    await expect(page).toHaveURL(/\/login$/);
  });
});
