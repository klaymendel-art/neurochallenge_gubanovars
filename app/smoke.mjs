import { chromium } from "playwright-core";
import { mkdir } from "node:fs/promises";
import assert from "node:assert/strict";
await mkdir("test-output", { recursive: true });
const browser = await chromium.launch({ channel: "msedge", headless: true });
try {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (err) => {
    errors.push(err.message);
    console.log(err.message);
  });
  page.setDefaultTimeout(8500);
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).first().click();
  const shot = async (name) => {
    await page.mouse.move(0, 0);
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: "test-output/" + name + ".png" });
  };
  const url = new URL("./dist/index.html", import.meta.url).href;
  await page.goto(url);
  await page.getByText("Посмотреть демоверсию").waitFor();
  await shot("start");
  await click("Посмотреть демоверсию");
  const blood = page.locator(".list .doc").first();
  await blood.waitFor();
  await shot("history");
  await page.setViewportSize({ width: 390, height: 844 });
  await shot("mobile");
  assert((await blood.boundingBox()).y < 710);
  await blood.click();
  await page
    .locator(".viewer img")
    .waitFor()
    .catch(async (err) => {
      console.log((await page.locator("body").innerText()).slice(-180));
      await shot("failed");
      throw err;
    });
  await shot("report");
  await click("Назад");
  await click("Анализы");
  await click("Фильтры");
  await page
    .locator("dialog select")
    .last()
    .selectOption({ label: "Биохимия крови" });
  await click("Показать");
  assert.equal(await page.locator(".list .doc").count(), 3);
  await click("Сбросить всё");
  await click("Ричи");
  await click("Буся");
  await page.locator("aside").getByText("Буся").waitFor();
  await click("Выйти из демо");
  await click("Добавить питомца");
  await page.getByLabel("Кличка").fill("Тест");
  await click("Готово");
  await click("Добавить документ");
  await page
    .locator("input[type=file]")
    .setInputFiles("test-output/report.png");
  await page.locator("select").selectOption({ label: "Анализы" });
  await page.locator("input[name=subs]").fill("Тестовый анализ");
  await click("Добавить");
  await page.getByText("Документ добавлен").waitFor();
  await blood.waitFor();
  await page.reload();
  await blood.click();
  await page
    .locator(".viewer img")
    .waitFor()
    .catch(async (err) => {
      console.log((await page.locator("body").innerText()).slice(-180));
      await shot("failed");
      throw err;
    });
  await click("Сведения о документе");
  await page.locator("textarea").fill("Проверено");
  await page.getByText("Изменения сохранены").waitFor();
  await click("Удалить документ");
  await click("В корзину");
  await click("Корзина");
  await click("Восстановить");
  await click("Закрыть");
  await blood.waitFor();
  await page.reload();
  await blood.click();
  await click("Сведения о документе");
  assert.equal(await page.locator("textarea").inputValue(), "Проверено");
  await click("Закрыть");
  await click("Назад");
  const a = await context.newPage();
  await a.setContent(
    '<h1>Test 1</h1><h1 style="break-before:page">Test 2</h1>',
  );
  const pdf = await a.pdf({ format: "A4" });
  await a.close();
  await click("Добавить документ");
  await page.locator("input[type=file]").setInputFiles({
    name: "test.pdf",
    mimeType: "application/pdf",
    buffer: pdf,
  });
  await page.locator("select").selectOption({ label: "Анализы" });
  await click("Добавить");
  await page.locator(".list .doc").filter({ hasText: "test.pdf" }).click();
  await page.locator('canvas[width="1650"]').waitFor();
  await click("Следующая страница");
  await page.getByText("2/2", { exact: false }).last().waitFor();
  await page.locator('canvas[width="1650"]').waitFor();
  await click("Увеличить");
  assert.deepEqual(errors, []);
  console.log("PASS");
} finally {
  await browser.close();
}
