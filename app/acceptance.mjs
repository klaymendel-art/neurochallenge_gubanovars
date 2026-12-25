import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { readFile, mkdir } from "node:fs/promises";
import JSZip from "jszip";
await mkdir("test-output", { recursive: true });
const browser = await chromium.launch({ channel: "msedge" });
try {
  const url = new URL(process.argv[2] || "./dist/index.html", import.meta.url)
    .href;
  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
  });
  let page;
  const errors = [];
  async function open(ctx) {
    page = await ctx.newPage();
    page.setDefaultTimeout(4500);
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(url);
  }
  const l = (s) => page.locator(s);
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).first().click();
  const see = (text) => page.getByText(text).first().waitFor();
  const row = (name) => l(".list .doc").filter({ hasText: name });
  const selectPet = async (name) => {
    await l(".summary .pet").click();
    await click(name);
    await l(".summary").getByText(name, { exact: true }).waitFor();
  };
  const done = async () => {
    await click(
      (await l(".gallery").count()) ? "Сохранить изменения" : "Готово",
    );
    await l("dialog").waitFor({ state: "detached" });
  };
  const pet = async (name) => {
    await l("[name=name]").fill(name);
    await done();
    await see("Медкарта пока пуста");
  };
  const download = async (name) => {
    const wait = page.waitForEvent("download");
    await click(name);
    return readFile(await (await wait).path());
  };
  const add = async (file, day, title) => {
    await click("Добавить документ");
    await l("input[type=file]").setInputFiles(file);
    await l("select").selectOption({ label: "Анализы" });
    await l("[name=subs]").fill("Контроль");
    const field = page.getByLabel(/Название документа/);
    assert.equal(await field.inputValue(), "Контроль");
    await field.fill(title);
    await l("[type=date]").fill(day);
    await click("Добавить");
    await row(title).waitFor();
  };
  const source = await context.newPage();
  await source.setContent(
    '<h1>Sample 1</h1><h1 style="break-before:page">Sample 2</h1>',
  );
  const pdf = {
    name: "sample.pdf",
    mimeType: "application/pdf",
    buffer: await source.pdf({ format: "A4" }),
  };
  const photo = {
    name: "photo.png",
    mimeType: "image/png",
    buffer: await source.screenshot(),
  };
  const other = {
    name: "note.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("note"),
  };
  await source.close();
  await open(context);
  await click("Добавить питомца");
  await pet("Том");
  await add(pdf, "2025-03-15", "Анализ крови");
  await page.close();
  const start = Date.now();
  await open(context);
  await row("Анализ крови").click();
  await l('canvas[width="1650"]').waitFor();
  console.log("01 automated only, ms", Date.now() - start);
  assert.deepEqual(await download("Скачать оригинал"), pdf.buffer);
  await click("Следующая страница");
  await see("2/2");
  await l('canvas[width="1650"]').waitFor();
  await click("Назад");
  await add(photo, "2023-12-01", "Фотография");
  assert.deepEqual(
    (await l(".feed h3").allTextContents()).map((s) => s.toLowerCase()),
    ["март 2025", "декабрь 2023"],
  );
  await row("Фотография").click();
  const image = l(".paper img");
  await image.waitFor();
  const width = (await image.boundingBox()).width;
  await click("Увеличить");
  assert((await image.boundingBox()).width > width);
  await image.click();
  assert.equal(await l(".viewbar").count(), 0);
  await image.click();
  await l(".viewbar").waitFor();
  assert.deepEqual(await download("Скачать оригинал"), photo.buffer);
  await click("Сведения о документе");
  await l("textarea").fill("Сверка");
  await see("Изменения сохранены");
  await page.reload();
  await row("Фотография").click();
  await click("Сведения о документе");
  assert.equal(await l("textarea").inputValue(), "Сверка");
  await click("Закрыть");
  await click("Назад");
  await click("Анализы");
  await click("Фильтры");
  await l("dialog select").last().selectOption({ label: "Контроль" });
  await l("input[type=date]").first().fill("2023-12-01");
  await l("input[type=date]").last().fill("2023-12-31");
  await click("Показать");
  await l("input[type=search]").fill("сверка");
  assert.equal(await l(".list .doc").count(), 1);
  await l("input[type=search]").fill("Анализ крови");
  await see("Нет подходящих документов");
  await click("Сбросить всё");
  assert.equal(await l(".list .doc").count(), 2);
  await click("Закрепить");
  await l("summary").click();
  await l(".pins .doc").waitFor();
  await l("summary").click();
  await l(".pins .doc").waitFor({ state: "hidden" });
  await l("summary").click();
  await click("Открепить");
  await l(".pins").waitFor({ state: "detached" });
  console.log("03 08–13 PDF/photo PASS");
  await click("Профиль питомца");
  await l("input[type=file]").setInputFiles(photo);
  await l("input[type=date]").fill(new Date().getFullYear() - 3 + "-01-01");
  await l("#allergies").fill("Тестовая пыльца");
  await l("#allergies").press("Enter");
  await l("#allergies").fill(" тестовая  ПЫЛЬЦА ");
  await see("Такой тег уже добавлен");
  await l("#allergies").fill("");
  await click("Атопический дерматит");
  await click("Убрать тег Атопический дерматит");
  await l("#conditions").fill("Моя фраза, с запятой");
  await l("#conditions + button").click();
  await done();
  await see("3 года");
  await l(".summary img").waitFor();
  await click("Профиль питомца");
  await l("input[type=checkbox]").check();
  await l("input[type=number]").fill("26");
  await done();
  await see("≈ 2 года");
  for (const [date, kg] of [
    ["2025-01-01", "4.1"],
    ["2025-02-01", "4.3"],
  ]) {
    await l(".weight").click();
    await l("[name=kg]").fill(kg);
    await l("[name=date]").fill(date);
    await click("Обновить вес");
    await l("dialog").waitFor({ state: "detached" });
  }
  await l(".weight").click();
  await see("+0,2 кг с 01.01.2025");
  assert.deepEqual(await l(".measurement time").allTextContents(), [
    "01.02.2025",
    "01.01.2025",
  ]);
  await click("Закрыть");
  await click("Том");
  await click("Добавить ещё питомца");
  await pet("Луч");
  await page.setViewportSize({ width: 390, height: 844 });
  await click("Профиль питомца");
  await click("Тестовая пыльца");
  await click("Моя фраза, с запятой");
  await click("Говядина");
  await l("dialog").evaluate((el) => (el.scrollTop = el.scrollHeight));
  await page.screenshot({ path: "test-output/tags.png" });
  assert(await l("dialog").evaluate((el) => el.scrollWidth <= el.clientWidth));
  await done();
  await add(other, "2025-03-01", "Заметка");
  await row("Заметка").click();
  await see(/Предпросмотр недоступен/);
  assert.deepEqual(await download("Скачать оригинал"), other.buffer);
  await click("Назад");
  await selectPet("Том");
  assert.equal(await row("Заметка").count(), 0);
  assert.equal(await l(".list .doc").count(), 2);
  await click("Демо");
  await l("header .tag").waitFor();
  if (!url.includes("/private/"))
    await l(".summary").getByText("Ричи", { exact: true }).waitFor();
  for (const width of [390, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    const top = l(".list .doc").first();
    await top.waitFor();
    assert.match(await top.innerText(), /Биохимия крови/);
    const b = await top.boundingBox();
    assert(b.y >= 0 && b.y + b.height < 720);
    await top.click();
    await l(".viewer img").waitFor();
    await click("Назад");
  }
  await selectPet("Буся");
  await click("Выйти из демо");
  await row("Фотография").waitFor();
  assert.equal(await l(".list .doc").count(), 2);
  console.log("02 viewport only, 04–07 14 tags PASS");
  async function confirmAction(name, accept, pattern) {
    await click(name);
    const modal = l(".confirmation");
    assert.match(await modal.innerText(), pattern);
    await modal.locator(accept ? ".primary" : ".secondary").click();
    await modal.waitFor({ state: "detached" });
  }
  async function trash(name) {
    await row(name).click();
    await click("Сведения о документе");
    await confirmAction("Удалить документ", true, /корзину/);
    await see("Отменить");
  }
  await trash("Фотография");
  await click("Отменить");
  await row("Фотография").waitFor();
  await trash("Фотография");
  await click("Корзина");
  await click("Восстановить");
  await see("Корзина пуста");
  await click("Закрыть");
  await row("Фотография").click();
  await click("Сведения о документе");
  assert.equal(await l("select").inputValue(), "Анализы");
  assert.equal(await l("[type=date]").inputValue(), "2023-12-01");
  await click("Закрыть");
  await click("Назад");
  await trash("Фотография");
  await click("Резервная копия");
  const copy = await download("Скачать копию");
  async function manifest(bytes) {
    const zip = await JSZip.loadAsync(bytes, { checkCRC32: true });
    const raw = JSON.parse(await zip.file("Pawsport.json").async("string"));
    for (const p of raw.pets)
      for (const d of p.documents) {
        const original = [pdf, photo, other].find(
          (f) => f.name === d.file.name,
        );
        assert.deepEqual(
          await zip.file(d.file.path).async("nodebuffer"),
          original.buffer,
        );
      }
    return raw;
  }
  const raw = await manifest(copy);
  const stamp = await page.evaluate(
    (s) =>
      new Date(s).toLocaleString("ru-RU", {
        dateStyle: "medium",
        timeStyle: "short",
      }),
    raw.created,
  );
  await see(/Последняя копия создана/);
  assert((await l(".backup").innerText()).includes(stamp));
  await click("Закрыть");
  await click("Корзина");
  for (const yes of [false, true])
    await confirmAction("Удалить навсегда", yes, /навсегда/);
  await see("Корзина пуста");
  await click("Закрыть");
  await trash("Анализ крови");
  await click("Корзина");
  for (const yes of [false, true])
    await confirmAction("Очистить корзину", yes, /Очистить корзину/);
  await see("Корзина пуста");
  await click("Закрыть");
  await page.reload();
  await see("Медкарта пока пуста");
  console.log("15 16 PASS");
  await open(await browser.newContext());
  await click("Резервная копия");
  const load = (buffer) =>
    l(".backup input").setInputFiles({
      name: "copy.zip",
      mimeType: "application/zip",
      buffer,
    });
  await load(copy);
  await l(".archive-summary").waitFor();
  const summary = await l(".archive-summary").innerText();
  for (const s of [
    stamp,
    "Питомцев — 2",
    "Измерений веса — 2",
    "Документов — 3, из них в корзине — 1",
    "Том, Луч",
  ])
    assert(summary.includes(s), summary);
  await click("Восстановить карту");
  await row("Анализ крови").waitFor();
  await page.reload();
  await selectPet("Луч");
  await row("Заметка").waitFor();
  await click("Профиль питомца");
  assert.equal(await l(".health-tag").count(), 3);
  await click("Закрыть");
  await selectPet("Том");
  await click("Резервная копия");
  const corrupt = Buffer.from(copy);
  corrupt[corrupt.indexOf(other.buffer)] ^= 1;
  await load(corrupt);
  await see(/Не удалось прочитать архив/);
  await page.reload();
  await click("Резервная копия");
  const after = await manifest(await download("Скачать копию"));
  assert.deepEqual(after.pets, raw.pets);
  assert.deepEqual(after.custom, raw.custom);
  assert.deepEqual(errors, []);
  console.log("17–19 PASS");
} finally {
  await browser.close();
}
