import { chromium, firefox } from "playwright-core";
import assert from "node:assert/strict";

for (const engine of [chromium, firefox]) {
  const browser = await engine.launch(
    engine === chromium ? { channel: "msedge" } : {},
  );
  try {
    for (const path of ["./dist/index.html", ...process.argv.slice(2)]) {
      const page = await browser.newPage({
        viewport: { width: 390, height: 844 },
      });
      const errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.setDefaultTimeout(4200);
      const loc = (s) => page.locator(s);
      const click = (name) =>
        page.getByRole("button", { name, exact: true }).first().click();
      const invalid = async (s) =>
        assert(
          await loc(s).evaluate(
            (el) => !el.validity.valid && !!el.validationMessage,
          ),
          s,
        );
      const see = (text) => page.getByText(text).first().waitFor();
      const shot = async (n) => {
        if (path.startsWith("./dist") && engine === chromium)
          await page.screenshot({ path: "test-output/" + n + ".png" });
      };
      await page.goto(new URL(path, import.meta.url).href);
      await click("Добавить питомца");
      await click("Готово");
      await invalid("[name=name]");
      await loc("[name=name]").fill("   ");
      await click("Готово");
      await invalid("[name=name]");
      await loc("[name=name]").fill("Тест");
      await click("Готово");
      await click("Добавить документ");
      assert.equal(await loc(".field-error:visible").count(), 0);
      await click("Добавить");
      await invalid("input[type=file]");
      await invalid("select");
      await shot("validation");
      const file = (bytes) =>
        loc("input[type=file]").setInputFiles({
          name: "Тест.txt",
          mimeType: "text/plain",
          buffer: Buffer.from(bytes),
        });
      await file("");
      await see(/Файл пуст/);
      await file("sample");
      await click("Добавить");
      await invalid("select");
      await loc("select").selectOption({ label: "Анализы" });
      const title = page.getByLabel(/Название документа/);
      await title.fill("   ");
      await click("Добавить");
      assert(await title.evaluate((el) => !el.validity.valid));
      await title.fill("Анализ");
      await loc("input[type=date]").fill("");
      await click("Добавить");
      await invalid("input[type=date]");
      await loc("input[type=date]").fill("2025-01-03");
      await loc("dialog form").evaluate((f) => {
        f.requestSubmit();
        f.requestSubmit();
      });
      await see("Документ добавлен в медкарту");
      assert.equal(await loc(".list .doc").count(), 1);
      await click("Профиль питомца");
      await loc("input[type=file]").setInputFiles({
        name: "bad.png",
        mimeType: "image/png",
        buffer: Buffer.from("broken"),
      });
      await see(/Не удалось открыть фото/);
      await click("Закрыть");
      await loc(".weight").click();
      for (const v of ["", "-2", "0"]) {
        await loc("[name=kg]").fill(v);
        await click("Обновить вес");
        await invalid("[name=kg]");
      }
      await click("Задать диапазон веса");
      await loc("[name=low]").fill("8");
      await loc("[name=high]").fill("7");
      await click("Сохранить диапазон");
      await invalid("[name=high]");
      await loc("[name=high]").fill("9");
      await click("Сохранить диапазон");
      await see("Изменить диапазон");
      for (const [date, value] of [
        ["2025-02-20", "9.3"],
        ["2025-01-11", "8.5"],
      ]) {
        await loc("[name=kg]").fill(value);
        await loc("[name=date]").fill(date);
        await click("Обновить вес");
        await loc("dialog").waitFor({ state: "detached" });
        await loc(".weight").click();
      }
      await see(/Выше диапазона на 0,3/);
      assert.deepEqual(await loc(".measurement time").allTextContents(), [
        "20.02.2025",
        "11.01.2025",
      ]);
      await click("Посмотреть динамику");
      assert.equal(await loc(".trend circle").count(), 2);
      await shot("weights");
      await loc("[name=kg]").fill("6");
      await loc("[name=date]").fill("2025-02-20");
      page.once("dialog", (d) => d.dismiss());
      await click("Обновить вес");
      await page.reload();
      await loc(".weight").click();
      await see(/Выше диапазона на 0,3/);
      await click("Закрыть");
      await click("Настройки");
      await click("Посмотреть демоверсию");
      await loc(".summary .pet").click();
      const row = loc(".pet-choice").last();
      const box = await row.boundingBox();
      await page.mouse.move(box.x + box.width - 6, box.y + box.height / 2);
      assert(
        await row.evaluate(
          (el) =>
            el.matches(":hover") &&
            el.offsetWidth >= el.parentNode.clientWidth - 52,
        ),
      );
      await page.mouse.click(box.x + box.width - 6, box.y + box.height / 2);
      await loc(".summary").getByText("Буся").waitFor();
      await loc(".weight").click();
      await see(/Выше диапазона на 0,1/);
      await click("Посмотреть динамику");
      assert.deepEqual(errors, []);
      await page.close();
      console.log(engine.name(), path, "validation PASS");
    }
  } finally {
    await browser.close();
  }
}
