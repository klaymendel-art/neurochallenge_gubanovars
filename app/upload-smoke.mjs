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
      page.setDefaultTimeout(4500);
      const click = (name) =>
        page.getByRole("button", { name, exact: true }).first().click();
      const input = page.locator("input[type=file]");
      const date = page.locator("input[type=date]");
      const file = (name) =>
        input.setInputFiles({
          name,
          mimeType: "text/plain",
          buffer: Buffer.from("sample"),
        });
      const clinic = page.getByLabel("Клиника");
      const doctor = page.getByLabel("Врач");
      const options = (id) =>
        page
          .locator("#" + id + " option")
          .evaluateAll((items) => items.map((i) => i.value));
      await page.goto(new URL(path, import.meta.url).href);
      await click("Добавить питомца");
      await page.getByLabel("Кличка").fill("Тест");
      await click("Готово");
      for (const [place, name] of [
        ["Лис", "Иванов"],
        ["Кот", "Петров"],
      ]) {
        await click("Добавить документ");
        const today = await date.inputValue();
        const zone = page.locator(".upload");
        const transfer = await page.evaluateHandle(() => {
          const dt = new DataTransfer();
          dt.items.add(
            new File(["test"], "Анализ_29.02.2024.txt", { type: "text/plain" }),
          );
          return dt;
        });
        await zone.dispatchEvent("dragover", { dataTransfer: transfer });
        await page.locator(".upload.dragging").waitFor();
        await zone.dispatchEvent("drop", { dataTransfer: transfer });
        assert.equal(await date.inputValue(), "2024-02-29");
        await page.getByText(/Дата из названия/).waitFor();
        for (const invalid of ["31.02.2023", "01.02.2024_03.02.2024", "test"]) {
          await file(invalid + ".txt");
          assert.equal(await date.inputValue(), today);
        }
        await file("test_2024-03-15.txt");
        assert.equal(await date.inputValue(), "2024-03-15");
        await date.fill("2024-03-11");
        await file("test_2024-03-16.txt");
        assert.equal(await date.inputValue(), "2024-03-11");
        await page.locator("select").selectOption({ label: "Анализы" });
        await page.locator(".optional summary").click();
        await clinic.fill(place);
        assert.deepEqual(await options("doctors"), []);
        await doctor.fill(name);
        await click("Добавить");
        await page.getByText("Документ добавлен").waitFor();
        await page.reload();
      }
      await click("Добавить документ");
      assert.deepEqual(await options("clinics"), ["Кот", "Лис"]);
      assert.deepEqual(await options("doctors"), ["Иванов", "Петров"]);
      await page.locator(".optional summary").click();
      await clinic.fill(" лИС ");
      assert.deepEqual(await options("doctors"), ["Иванов"]);
      await clinic.fill("Кот");
      assert.deepEqual(await options("doctors"), ["Петров"]);
      await page.close();
      console.log(engine.name(), path, "PASS");
    }
  } finally {
    await browser.close();
  }
}
