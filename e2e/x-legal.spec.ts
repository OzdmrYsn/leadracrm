import { LEGAL_DOCUMENTS, LEGAL_DRAFT_NOTICE } from "../src/features/legal/documents";
import { expect, expectNoA11yViolations, expectNoHorizontalOverflow, t, test } from "./support";

// Yasal sayfa taslakları: herkese açık, taslak olduğu her sayfada yazar, belgeler arasında gezilir.
test.describe("X-LEGAL yasal sayfalar", () => {
  test("X-LEGAL-1 her belge açılır, taslak uyarısı görünür ve belgeler arasında gezilir", async ({ page }) => {
    for (const document of LEGAL_DOCUMENTS) {
      await page.goto(`/yasal/${document.slug}`);
      await expect(page.getByRole("heading", { level: 1, name: document.title })).toBeVisible();
      await expect(page.getByText(LEGAL_DRAFT_NOTICE)).toBeVisible();
      await expect(page.getByRole("navigation", { name: t.legal.nav }).getByRole("link", { name: document.title })).toHaveAttribute("aria-current", "page");
    }
    await expectNoA11yViolations(page);
    await page.getByRole("navigation", { name: t.legal.nav }).getByRole("link", { name: LEGAL_DOCUMENTS[0].title }).click();
    await expect(page).toHaveURL(new RegExp(`/yasal/${LEGAL_DOCUMENTS[0].slug}$`));
    await page.setViewportSize({ width: 390, height: 844 });
    await expectNoHorizontalOverflow(page);
  });

  test("X-LEGAL-2 olmayan belge 404 döner", async ({ page }) => {
    const response = await page.goto("/yasal/olmayan-belge");
    expect(response?.status()).toBe(404);
  });
});
