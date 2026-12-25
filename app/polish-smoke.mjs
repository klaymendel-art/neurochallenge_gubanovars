import { chromium, firefox } from "playwright-core";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
for (const engine of [chromium, firefox]) {
  const browser = await engine.launch(
    engine === chromium ? { channel: "msedge" } : {},
  );
  try {
    const start = async () => {
      const p = await browser.newPage({
        viewport: { width: engine === chromium ? 390 : 1280, height: 800 },
      });
      p.setDefaultTimeout(5000);
      await p.goto(
        new URL(process.argv[2] || "./dist/index.html", import.meta.url).href,
      );
      return p;
    };
    let page = await start();
    const l = (s) => page.locator(s);
    const click = (name) =>
      page.getByRole("button", { name, exact: true }).first().click();
    const confirm = async (ok, pattern) => {
      const modal = l(".confirmation");
      assert.match(await modal.innerText(), pattern);
      await modal.locator(ok ? ".primary" : ".secondary").click();
      await modal.waitFor({ state: "detached" });
    };
    const count = async (n) => assert.equal(await l(".list .doc").count(), n);
    const shot = (name) =>
      page.screenshot({
        path: "test-output/polish-" + name + "-" + engine.name() + ".png",
      });
    await click("Посмотреть демоверсию");
    await l(".list .doc").first().waitFor();
    assert.equal(await l(".sub-picker").count(), 0);
    await click("Анализы");
    const sub = l(".sub-picker select");
    await sub.selectOption({ label: "Анализ мочи" });
    assert(
      (await l(".list .doc").allInnerTexts()).every((s) =>
        s.includes("Анализ мочи"),
      ),
    );
    await l(".list .doc").first().waitFor();
    const a = await shot("sub");
    await click("Фильтры");
    assert.equal(await l("dialog select").last().inputValue(), "Анализ мочи");
    await l("dialog select").last().selectOption({ label: "Биохимия крови" });
    await click("Показать");
    assert.equal(await sub.inputValue(), "Биохимия крови");
    await count(3);
    for (const ok of [false, true, true]) {
      await l(".trash-doc").first().click();
      await confirm(ok, /корзину/);
      if (ok) {
        await click("Отменить");
        await l(".list .doc").nth(2).waitFor();
      }
      await count(3);
    }
    for (const action of ["Восстановить всё", "Очистить корзину"]) {
      await l(".trash-doc").first().click();
      await confirm(true, /корзину/);
      await click("Корзина");
      const rows = l("dialog .row");
      const n = await rows.count();
      assert(n > 0);
      const pattern = action.startsWith("В") ? /Восстановить/ : /удал|очист/i;
      await click(action);
      await confirm(false, pattern);
      assert.equal(await rows.count(), n);
      await click(action);
      await confirm(true, pattern);
      await page.getByText("Корзина пуста").waitFor();
      await page.keyboard.press("Escape");
      if (action.startsWith("В")) assert((await l(".list .doc").count()) >= 3);
    }
    const b = await shot("list");
    await click("Выйти из демо");
    await click("Добавить питомца");
    await l("[name=name]").fill("Кекс");
    await click("Готово");
    await click("Профиль питомца");
    await l(".gallery input").setInputFiles(
      [a, b].map((buffer, i) => ({
        name: i + ".png",
        mimeType: "image/png",
        buffer,
      })),
    );
    await click("Выбрать фото 2");
    const current = () => l(".summary img").getAttribute("src");
    const chosen = await l(".gallery-head img").getAttribute("src");
    await shot("gallery");
    await click("Сохранить изменения");
    await l(".toast.success").waitFor();
    await l(".toast.success").waitFor({ state: "detached" });
    await page.reload();
    assert.equal(await current(), chosen);
    await click("Резервная копия");
    const wait = page.waitForEvent("download");
    await click("Скачать копию");
    const buffer = await readFile(await (await wait).path());
    page = await start();
    await click("Резервная копия");
    await l(".backup input").setInputFiles({
      buffer,
      name: "copy.zip",
      mimeType: "application/zip",
    });
    await click("Восстановить карту");
    assert.equal(await current(), chosen);
    await click("Профиль питомца");
    assert.equal(await l(".thumbnail").count(), 2);
    await click("Удалить фото 1");
    await confirm(true, /фото/);
    await click("Сохранить изменения");
    await page.reload();
    assert.notEqual(await current(), chosen);
    console.log(engine.name(), "PASS");
  } finally {
    await browser.close();
  }
}
