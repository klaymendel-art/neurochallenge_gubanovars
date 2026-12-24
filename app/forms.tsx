import { useEffect, useRef, useState, ReactNode } from "react";
import { X, Paperclip, Trash2, Plus } from "lucide-react";
import { t, cats, today, Doc, Pet, asURL } from "./model";
import dict from "../stage-2/context/pets.json";
export function Required() {
  return (
    <span aria-hidden="true" className="required">
      {" "}
      *
    </span>
  );
}
export function requiredText(el: HTMLInputElement | null) {
  if (el) el.setCustomValidity(el.value.trim() ? "" : "Заполните это поле.");
}
export function Dialog({
  locked,
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
  locked?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      onInvalidCapture={(e) =>
        (e.target as HTMLElement).closest("form")?.classList.add("attempted")
      }
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        if (!locked) close();
      }}
      aria-label={title}
    >
      <div className="flex top">
        <h2>{title}</h2>
        <button aria-label="Закрыть" disabled={locked} onClick={close}>
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}
const examples = {
  allergies: ["Курица", "Говядина", "Пыльца"],
  conditions: [
    "Атопический дерматит",
    "Хроническая болезнь почек",
    "Сахарный диабет",
  ],
};
type HealthKey = keyof typeof examples;
// Keep the existing string format for old cards and ZIP archives.
function tags(value = "") {
  return value
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);
}
function appendTag(value: string | undefined, draft: string) {
  const selected = tags(value);
  if (
    !normalize(draft) ||
    selected.some((s) => normalize(s) === normalize(draft))
  )
    return value;
  return [...selected, draft.trim()].join("\n");
}
function HealthTags({
  kind,
  pet,
  pets,
  change,
}: {
  kind: HealthKey;
  pet: Pet;
  pets: Pet[];
  change: (value: string | undefined) => void;
}) {
  const [draft, setDraft] = useState("");
  const field = useRef<HTMLInputElement>(null);
  const selected = tags(pet[kind]);
  const keys = new Set(selected.map(normalize));
  const duplicate = keys.has(normalize(draft));
  const prior = suggestions(pets.flatMap((p) => tags(p[kind])));
  const options = [
    ...prior,
    ...examples[kind].filter(
      (s) => !prior.some((x) => normalize(x) === normalize(s)),
    ),
  ].filter(
    (s) => !keys.has(normalize(s)) && normalize(s).includes(normalize(draft)),
  );
  const label = t.profile[kind];
  function add(s: string) {
    if (!normalize(s) || keys.has(normalize(s))) return;
    change(appendTag(pet[kind], s));
    setDraft("");
    field.current?.focus();
  }
  return (
    <section className="health" aria-label={label}>
      <label htmlFor={kind}>{label}</label>
      {!!selected.length && (
        <div className="health-list">
          {selected.map((s, i) => (
            <button
              type="button"
              className="health-tag"
              key={i}
              aria-label={"Убрать тег " + s}
              onClick={() =>
                change(selected.filter((_, idx) => idx !== i).join("\n"))
              }
            >
              {s}
              <X size={15} />
            </button>
          ))}
        </div>
      )}
      <div className="health-entry">
        <input
          ref={field}
          name={kind}
          id={kind}
          autoComplete="off"
          placeholder="Введите слово или фразу"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.nativeEvent.isComposing) {
              e.preventDefault();
              add(draft);
            }
          }}
        />
        <button
          type="button"
          title="Добавить тег"
          aria-label={"Добавить тег в раздел «" + label + "»"}
          disabled={!normalize(draft) || duplicate}
          onClick={() => add(draft)}
        >
          <Plus size={19} />
        </button>
      </div>
      {duplicate && <small role="status">Такой тег уже добавлен</small>}
      {!!options.length && (
        <div className="health-list options">
          {options.map((s) => (
            <button type="button" key={s} onClick={() => add(s)}>
              <Plus size={13} />
              {s}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
export function Profile({
  pet,
  pets,
  save,
}: {
  pet: Pet;
  pets: Pet[];
  save: (p: Pet) => void;
}) {
  const [photoError, setPhotoError] = useState("");
  const [reading, setReading] = useState(false);
  const [p, A] = useState(pet),
    [est, B] = useState(!!pet.estimatedOn);
  function field(
    key: "name" | "species" | "breed" | "sex",
    choices?: string[],
  ) {
    return (
      <label>
        {t.profile[key]}
        {key === "name" && <Required />}
        <input
          ref={key === "name" ? requiredText : undefined}
          onInput={
            key === "name" ? (e) => requiredText(e.currentTarget) : undefined
          }
          required={key === "name"}
          value={p[key] || ""}
          list={key}
          onChange={(e) => A({ ...p, [key]: e.target.value })}
        />
        {choices && (
          <datalist id={key}>
            {choices.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </datalist>
        )}
      </label>
    );
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!p.name.trim()) return;
        const draft = new FormData(e.currentTarget);
        save({
          ...p,
          allergies: appendTag(
            p.allergies,
            String(draft.get("allergies") || ""),
          ),
          conditions: appendTag(
            p.conditions,
            String(draft.get("conditions") || ""),
          ),
          name: p.name.trim(),
          birthDate: est ? "" : p.birthDate,
          months: est ? p.months : "",
          estimatedOn:
            est && p.months
              ? p.months === pet.months
                ? pet.estimatedOn
                : today()
              : "",
        });
      }}
    >
      {field("name")}
      <label>
        {t.profile.photo}
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            setReading(true);
            setPhotoError("");
            try {
              if (!["image/jpeg", "image/webp", "image/png"].includes(f.type))
                throw new Error();
              const photo = await asURL(f);
              const image = new Image();
              image.src = photo;
              await image.decode();
              A((v) => ({ ...v, photo }));
            } catch {
              e.target.value = "";
              setPhotoError(
                "Не удалось открыть фото. Выберите изображение JPEG, PNG или WebP.",
              );
            } finally {
              setReading(false);
            }
          }}
          disabled={reading}
        />
        {photoError && (
          <small className="danger" role="alert">
            {photoError}
          </small>
        )}
      </label>
      {field(
        "species",
        dict.species.map((s) => s.name),
      )}
      {field("breed", [
        ...(dict.breed.suggestions[p.species as "Собака" | "Кошка"] || []),
        ...dict.breed.extraOptions,
      ])}
      {field("sex", ["Самец", "Самка"])}
      <label>
        <input type="checkbox" checked={est} onChange={() => B(!est)} /> Указать
        примерный возраст
      </label>
      {est ? (
        <label>
          Возраст в месяцах
          <Required />
          <input
            required
            type="number"
            min="0"
            value={p.months || ""}
            onChange={(e) => A({ ...p, months: e.target.value })}
          />
        </label>
      ) : (
        <label>
          Дата рождения
          <input
            type="date"
            max={today()}
            value={p.birthDate}
            onChange={(e) => A({ ...p, birthDate: e.target.value })}
          />
        </label>
      )}
      <small>
        Выберите подсказку или добавьте свой тег кнопкой «+» или клавишей Enter.
      </small>
      {(["allergies", "conditions"] as const).map((kind) => (
        <HealthTags
          key={kind}
          kind={kind}
          pet={p}
          pets={pets}
          change={(value) => A((current) => ({ ...current, [kind]: value }))}
        />
      ))}
      <button className="primary" disabled={reading}>
        Готово
      </button>
    </form>
  );
}
function fileDate(name: string) {
  const dates = new Set<string>();
  const pattern =
    /(?<!\d)(?:(19\d{2}|20\d{2})[._ -](\d{1,2})[._ -](\d{1,2})|(\d{1,2})[._ -](\d{1,2})[._ -](19\d{2}|20\d{2}))(?!\d)/g;
  for (const [, y, m, d, day, month, year] of name.matchAll(pattern)) {
    const iso = [
      y || year,
      (m || month).padStart(2, "0"),
      (d || day).padStart(2, "0"),
    ].join("-");
    const parsed = new Date(iso + "T00:00:00Z");
    if (!isNaN(parsed.getTime()) && parsed.toISOString().startsWith(iso))
      dates.add(iso);
  }
  const [date] = dates;
  return dates.size === 1 && date <= today() ? date : undefined;
}

const normalize = (s: string) => s.trim().replace(/\s+/g, " ").toLowerCase();
function suggestions(values: string[]) {
  const unique = new Map<string, string>();
  for (const v of values) {
    const key = normalize(v);
    if (key && !unique.has(key)) unique.set(key, v.trim());
  }
  return [...unique.values()].sort((a, b) => a.localeCompare(b, "ru"));
}

export function RecordForm({
  pets,
  temporary,
  doc,
  custom,
  save,
  remove,
  pet,
}: {
  pets: Pet[];
  temporary: boolean;
  doc?: Doc;
  custom: Record<string, string[]>;
  save: (d: Doc) => Promise<boolean>;
  remove: () => void;
  pet: Pet;
}) {
  const [d, A] = useState<Doc>(
    () =>
      doc || {
        id: crypto.randomUUID(),
        date: today(),
        category: "",
        subcategory: "",
        clinic: "",
        title: "",
      },
  );
  const [manual, M] = useState(!!doc),
    [status, S] = useState("");
  const [dragging, setDragging] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [saving, setSaving] = useState(false);
  const [dateSource, setDateSource] = useState<"today" | "file" | "manual">(
    "today",
  );
  const history = pets
    .flatMap((p) => p.documents)
    .filter((x) => !x.deletedAt && x.id !== doc?.id);
  const clinics = suggestions(history.map((x) => x.clinic || ""));
  const clinic = normalize(d.clinic || "");
  const doctors = suggestions(
    history
      .filter((x) => !clinic || normalize(x.clinic || "") === clinic)
      .map((x) => x.doctor || ""),
  );
  function choose(files: FileList | null) {
    if (!files?.length) return;
    if (files.length !== 1) {
      setUploadError(
        "К одной записи можно прикрепить один файл. Выберите один документ.",
      );
      return;
    }
    const file = files[0];
    if (!file.size) {
      setUploadError("Файл пуст. Выберите другой документ.");
      return;
    }
    setUploadError("");
    if (dateSource === "manual") return change({ file });
    const date = fileDate(file.name);
    setDateSource(date ? "file" : "today");
    change({ file, date: date || today() });
  }
  const valid = !!(
    d.category &&
    d.date &&
    d.date <= today() &&
    d.title.trim() &&
    (d.file || d.example)
  );
  const last = useRef(d);
  useEffect(() => {
    if (!doc || last.current === d || !valid) return;
    let active = true;
    S("Сохраняем…");
    save(d).then((ok) => {
      if (active) {
        if (ok) last.current = d;
        S(ok ? t.document.saved : t.common.saveError);
      }
    });
    return () => {
      active = false;
    };
  }, [d]);
  function change(part: Partial<Doc>) {
    const next = { ...d, ...part };
    if (!manual && part.title === undefined)
      next.title = next.subcategory.trim() || next.file?.name || "";
    A(next);
  }
  return (
    <form
      className={doc ? "attempted" : undefined}
      onSubmit={(e) => {
        e.preventDefault();
        if (!doc && valid && !saving && !uploadError) {
          setSaving(true);
          void save(d).finally(() => setSaving(false));
        }
      }}
    >
      <small>
        Питомец — {pet.name}
        <br />
        <Required /> Обязательные поля
      </small>
      {!doc && (
        <label
          className={dragging ? "upload dragging" : "upload"}
          onDragOver={(e) => {
            if (!e.dataTransfer.types.includes("Files")) return;
            e.preventDefault();
            e.dataTransfer.dropEffect = "copy";
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            choose(e.dataTransfer.files);
          }}
        >
          <Paperclip aria-hidden="true" />
          <span>
            {dragging
              ? "Отпустите файл здесь"
              : d.file?.name || "Выберите файл или фото"}
            <Required />
            <small>
              {d.file
                ? "Нажмите или перетащите файл для замены"
                : "Или перетащите файл сюда"}
            </small>
          </span>
          <input
            type="file"
            required={!d.file}
            aria-required="true"
            ref={(el) => {
              el?.setCustomValidity(
                uploadError || (d.file ? "" : "Выберите файл или фото."),
              );
            }}
            aria-label="Выберите файл или фото"
            onChange={(e) => {
              choose(e.target.files);
              e.target.value = "";
            }}
          />
          <small className="field-error">Выберите один непустой файл.</small>
        </label>
      )}
      {uploadError && <small role="alert">{uploadError}</small>}
      <label>
        Категория
        <Required />
        <select
          required
          value={d.category}
          onChange={(e) =>
            change({ category: e.target.value, subcategory: "" })
          }
        >
          <option disabled value="">
            Выберите категорию
          </option>
          {Object.keys(cats).map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
        <small className="field-error">Выберите категорию документа.</small>
      </label>
      {d.category && (
        <label>
          Подкатегория
          <input
            list="subs"
            placeholder="Выберите или введите свою"
            value={d.subcategory}
            onChange={(e) => change({ subcategory: e.target.value })}
          />
          <datalist id="subs">
            {[
              ...new Set([...cats[d.category], ...(custom[d.category] || [])]),
            ].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </datalist>
        </label>
      )}
      <label>
        Название документа
        <Required />
        <input
          required
          ref={(el) => requiredText(el)}
          value={d.title}
          onChange={(e) => {
            M(true);
            requiredText(e.currentTarget);
            change({ title: e.target.value });
          }}
        />
        <small className="field-error">Введите название документа.</small>
      </label>
      <label>
        Дата обследования
        <Required />
        <input
          type="date"
          required
          max={today()}
          value={d.date}
          onChange={(e) => {
            setDateSource("manual");
            change({ date: e.target.value });
          }}
        />
        <small className="field-error">
          Укажите дату не позднее сегодняшней.
        </small>
        {dateSource === "file" && (
          <small role="status">Дата из названия файла. Проверьте её.</small>
        )}
      </label>
      <label>
        Клиника
        <input
          autoComplete="off"
          list={clinics.length ? "clinics" : undefined}
          value={d.clinic}
          onChange={(e) => change({ clinic: e.target.value })}
        />
        <datalist id="clinics">
          {clinics.map((v) => (
            <option key={v} value={v} />
          ))}
        </datalist>
      </label>
      <label>
        Врач
        <input
          autoComplete="off"
          list={doctors.length ? "doctors" : undefined}
          value={d.doctor || ""}
          onChange={(e) => change({ doctor: e.target.value })}
        />
        <datalist id="doctors">
          {doctors.map((v) => (
            <option key={v} value={v} />
          ))}
        </datalist>
      </label>
      <label>
        Комментарий
        <textarea
          value={d.comment || ""}
          onChange={(e) => change({ comment: e.target.value })}
        />
      </label>
      {doc ? (
        <>
          <small role="status">
            {!valid
              ? "Изменения не сохранены. Проверьте название и дату."
              : temporary
                ? "Изменения доступны только в этой вкладке."
                : status || "Изменения сохраняются автоматически"}
          </small>
          <button type="button" className="danger" onClick={remove}>
            <Trash2 />
            Удалить документ
          </button>
        </>
      ) : (
        <button className="primary" disabled={saving}>
          Добавить
        </button>
      )}
    </form>
  );
}
