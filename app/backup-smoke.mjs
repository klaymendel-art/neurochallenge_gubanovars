import { chromium, firefox } from "playwright-core";
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
import JSZip from "jszip";
for (const engine of [chromium, firefox]) {
  const browser = await engine.launch(
    engine === chromium ? { channel: "msedge" } : {},
  );
  try {
    const url = new URL(process.argv[2] || "./dist/index.html", import.meta.url)
      .href;
    async function open() {
      const p = await browser.newPage({
        viewport: { width: 360, height: 800 },
      });
      p.setDefaultTimeout(5800);
      p.on("pageerror", (e) => console.log(e.message));
      p.on("dialog", (d) => d.accept());
      await p.goto(url);
      return p;
    }
    let page = await open();
    const click = (name) =>
      page.getByRole("button", { name, exact: true }).first().click();
    const see = (text) => page.getByText(text).first().waitFor();
    async function download(name) {
      const pending = page.waitForEvent("download");
      await click(name);
      return readFile(await (await pending).path());
    }
    async function load(buffer) {
      const picker = page.waitForEvent("filechooser");
      await click("Загрузить из архива");
      await (
        await picker
      ).setFiles({ name: "copy.zip", mimeType: "application/zip", buffer });
    }
    const panel = () => click("Резервная копия");
    await click("Добавить питомца");
    await page.getByLabel("Кличка").fill("Тест");
    await click("Готово");
    await page.locator(".weight").click();
    await page.locator("[name=kg]").fill("7.5");
    await click("Обновить вес");
    const content = Buffer.from("original file");
    async function add(name) {
      await click("Добавить документ");
      await page.locator("input[type=file]").setInputFiles({
        name: name + ".txt",
        mimeType: "text/plain",
        buffer: content,
      });
      await page.locator("select").selectOption({ label: "Анализы" });
      await page.locator("[list=subs]").fill(name);
      await click("Добавить");
      await page
        .locator(".list .doc")
        .filter({ hasText: name })
        .first()
        .waitFor();
    }
    await add("Удалённый");
    await page.locator(".list .doc").first().click();
    await click("О документе");
    await click("Удалить документ");
    await add("Сохранённый");
    await panel();
    const copy = await download("Скачать копию");
    const zip = await JSZip.loadAsync(copy, { checkCRC32: true });
    const manifest = JSON.parse(
      await zip.file("Pawsport.json").async("string"),
    );
    assert.equal(manifest.pets[0].documents.length, 2);
    assert(Object.keys(zip.files).some((p) => p.includes("/Корзина/")));
    assert(manifest.custom.Анализы.includes("Сохранённый"));
    await page.close();
    page = await open();
    await panel();
    await load(copy);
    await see(/Документов — 2, из них в корзине — 1/);
    await click("Восстановить карту");
    await see("7,5 кг");
    await page.reload();
    await click("Корзина");
    await see("Удалённый");
    await click("Закрыть");
    await page.locator(".list .doc").first().click();
    assert.deepEqual(await download("Скачать оригинал"), content);
    await click("Назад");
    await add("Ещё один");
    await panel();
    const bad = Buffer.from(copy);
    bad[bad.indexOf(content)] ^= 1;
    await load(bad);
    await see(/Не удалось прочитать архив/);
    await load(copy);
    await see(/Профилей — 1\s*Документов — 2/);
    await click("Объединить данные");
    await see("Данные объединены");
    assert.equal(await page.locator(".list .doc").count(), 2);
    await panel();
    await load(copy);
    await click("Заменить все данные…");
    assert(await page.getByText("Подтвердить замену").isDisabled());
    const fallback = await download("Скачать текущую карту");
    assert.equal(
      Object.keys((await JSZip.loadAsync(fallback)).files).length,
      4,
    );
    await click("Подтвердить замену");
    await see("Карта восстановлена");
    await page.reload();
    await see("Сохранённый");
    assert.equal(await page.locator(".list .doc").count(), 1);
    await click("Настройки");
    await click("Посмотреть демоверсию");
    await panel();
    await load(copy);
    await see(/Выйдите из демоверсии/);
    const demo = await download("Скачать копию");
    await load(demo);
    await see(/Профилей — 2\s*Документов — 32/);
    await click("Закрыть");
    for (const width of [320, 360, 390, 768, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      assert(
        await page
          .locator("header")
          .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
        String(width),
      );
    }
    console.log(engine.name(), "backup PASS");
  } finally {
    await browser.close();
  }
}
