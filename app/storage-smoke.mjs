import { firefox } from "playwright-core";
import assert from "node:assert/strict";
const browser = await firefox.launch();
try {
  for (const scenario of [
    "normal",
    "noSession",
    "compact",
    "blocked",
    "recovery",
    "conflict",
  ]) {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
    });
    const page = await context.newPage();
    page.setDefaultTimeout(5000);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.addInitScript((s) => {
      const deny = {
        configurable: true,
        get() {
          throw new DOMException("Disabled", "SecurityError");
        },
      };
      window.originalDB = window.indexedDB;
      if (s !== "normal" && s !== "noSession" && s !== "conflict")
        Object.defineProperty(window, "indexedDB", deny);
      if (s === "blocked" || s === "noSession")
        Object.defineProperty(window, "sessionStorage", deny);
      if (s === "blocked") Object.defineProperty(window, "localStorage", deny);
    }, scenario);
    const url = new URL(process.argv[2] || "./dist/index.html", import.meta.url)
      .href;
    const click = (name) =>
      page.getByRole("button", { name, exact: true }).first().click();
    const create = async (name) => {
      await click("Добавить питомца");
      await page.getByLabel("Кличка").fill(name);
      await click("Готово");
      await page.getByText(name, { exact: true }).waitFor();
    };
    await page.goto(url);
    if (scenario === "conflict") {
      await create("Исходный");
      await page.addInitScript(() =>
        Object.defineProperty(window, "indexedDB", {
          configurable: true,
          value: undefined,
        }),
      );
      await page.reload();
    }
    await page.getByText("Посмотреть демоверсию").waitFor();
    if (scenario === "blocked") {
      await click("Включить сохранение");
      await page.getByText(/Браузер не разрешил/).waitFor();
      await click("Посмотреть демоверсию");
      await page.locator(".list .doc").first().click();
      await page.locator(".viewer img").waitFor();
      await click("Назад");
      await click("Демоверсия");
    }
    await create("Тест");
    if (scenario === "blocked") {
      await click("Настройки");
      await click("Посмотреть демоверсию");
      await click("Демоверсия");
      await page.getByText("Тест", { exact: true }).waitFor();
    } else if (scenario === "recovery" || scenario === "conflict") {
      await page.evaluate(() => {
        Object.defineProperty(window, "indexedDB", {
          value: window.originalDB,
          configurable: true,
        });
      });
      await click("Включить сохранение");
      if (scenario === "recovery") {
        await page.getByText("Сохранение включено").waitFor();
        assert.equal(await page.locator(".storage-message").count(), 0);
        await page.reload();
        await page.evaluate(() => {
          Object.defineProperty(window, "indexedDB", {
            value: window.originalDB,
            configurable: true,
          });
        });
        await click("Включить сохранение");
        await page.getByText("Тест", { exact: true }).waitFor();
      } else await page.getByText(/Найдена сохранённая/).waitFor();
    } else {
      if (scenario === "compact") {
        await click("Включить сохранение");
        await page
          .getByText("Ограниченное сохранение", { exact: true })
          .waitFor();
        await click("Добавить документ");
        await page
          .locator("input[type=file]")
          .setInputFiles({
            name: "photo.png",
            mimeType: "image/png",
            buffer: await page.screenshot(),
          });
        await page.locator("select").selectOption({ label: "Анализы" });
        await click("Добавить");
        await page.locator(".list .doc").first().waitFor();
      }
      await page.reload();
      await page.getByText("Тест", { exact: true }).waitFor();
      if (scenario === "compact") {
        await page.locator(".list .doc").first().click();
        await page.locator(".viewer img").waitFor();
        assert(
          await page.locator(".viewer img").evaluate(async (img) => {
            await img.decode();
            return img.naturalWidth === 390;
          }),
        );
      }
    }
    assert.deepEqual(errors, []);
    console.log("PASS", scenario);
    await context.close();
  }
} finally {
  await browser.close();
}
