import { chromium, firefox } from "playwright-core";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
for (const engine of [chromium, firefox]) {
  const browser = await engine.launch(
    engine === chromium ? { channel: "msedge" } : {},
  );
  try {
    const page = await browser.newPage({
      viewport: { width: engine === chromium ? 320 : 1280, height: 700 },
    });
    page.setDefaultTimeout(4000);
    page.on("pageerror", (e) => console.error(e.message));
    const l = (s) => page.locator(s);
    const click = (name) =>
      page.getByRole("button", { name, exact: true }).first().click();
    const shot = (name) =>
      page.screenshot({
        path: "test-output/polish-" + name + "-" + engine.name() + ".png",
      });
    const confirm = async (ok, pattern) => {
      const modal = l(".confirmation");
      assert.match(await modal.innerText(), pattern);
      await modal.locator(ok ? ".primary" : ".secondary").click();
      await modal.waitFor({ state: "detached" });
    };
    const download = async () => {
      const wait = page.waitForEvent("download");
      await click("Скачать оригинал");
      return readFile(await (await wait).path());
    };
    await page.goto(
      new URL(process.argv[2] || "./dist/index.html", import.meta.url).href,
    );
    await click("Посмотреть демоверсию");
    await click("Профиль питомца");
    for (const [id, choice] of [
      ["sex", "Самка"],
      ["breed", "Мопс"],
      ["species", "Кошка"],
      ["breed", "Сиамская"],
    ]) {
      const input = l("#" + id);
      await input.click();
      assert((await l("[role=option]").count()) >= 2);
      if (id === "sex") await shot("sex");
      await page.getByRole("option", { name: choice, exact: true }).click();
      assert.equal(await input.inputValue(), choice);
    }
    await click("Сохранить изменения");
    await l(".toast.success").waitFor();
    assert.equal(
      await l(".toast.success").evaluate(
        (el) => getComputedStyle(el).animationName,
      ),
      "feedback",
    );
    const row = l(".list .doc").filter({ hasText: "Биохимия крови" }).first();
    await row.click();
    await l(".viewer img").waitFor();
    const old = await download();
    const buffer = await shot("actions");
    await click("Сведения о документе");
    await l("#subs").click();
    await page
      .getByRole("option", { name: "Анализ мочи", exact: true })
      .click();
    await l(".saved-banner").waitFor();
    const fields = () =>
      l(".record input,.record select,.record textarea").evaluateAll((els) =>
        els.map((e) => e.value),
      );
    const values = await fields();
    await click("Закрыть");
    const upload = async (buffer) => {
      const wait = page.waitForEvent("filechooser");
      await click("Заменить файл");
      await (
        await wait
      ).setFiles({ name: "new-2020-12-01.png", mimeType: "image/png", buffer });
    };
    await upload(Buffer.alloc(0));
    await l(".swap-error").waitFor();
    await click("Закрыть");
    await upload(buffer);
    await confirm(false, /Заменить файл/);
    assert.deepEqual(await download(), old);
    await upload(buffer);
    await confirm(true, /Заменить файл/);
    await l(".viewer .saved-banner").waitFor();
    assert.deepEqual(await download(), buffer);
    await page.reload();
    await row.click();
    assert.deepEqual(await download(), buffer);
    await click("Сведения о документе");
    assert.deepEqual(await fields(), values);
    await click("Закрыть");
    await click("Переместить в корзину");
    await confirm(false, /корзину/);
    await click("Переместить в корзину");
    await confirm(true, /корзину/);
    await click("Отменить");
    await l(".toast.success").waitFor();
    await row.click();
    assert.deepEqual(await download(), buffer);
    console.log(engine.name(), "PASS");
  } finally {
    await browser.close();
  }
}
