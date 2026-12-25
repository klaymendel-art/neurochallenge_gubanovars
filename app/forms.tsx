import { useEffect, useRef, useState, ReactNode } from "react";
import { X, ChevronDown, Paperclip, Trash2, Plus } from "lucide-react";
import { PetPhotos } from "./PetPhotos";
import { t, cats, today, Doc, Pet } from "./model";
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
function Choice({
  id,
  label,
  value,
  options,
  change,
}: {
  id: string;
  label: string;
  value: string;
  options: string[];
  change: (value: string) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [query, filter] = useState("");
  const [active, highlight] = useState(-1);
  const [above, flip] = useState(false);
  const items = options.filter((x) =>
    x.toLowerCase().includes(query.trim().toLowerCase()),
  );
  function show(text = "") {
    const el = input.current!;
    const box = el.getBoundingClientRect();
    const bounds = el.closest("dialog")!.getBoundingClientRect();
    flip(
      bounds.bottom - box.bottom < 210 &&
        box.top - bounds.top > bounds.bottom - box.bottom,
    );
    filter(text);
    highlight(-1);
    setOpen(true);
  }
  function pick(item: string) {
    change(item);
    setOpen(false);
  }
  const visible = open && items.length > 0;
  return (
    <div className="choice">
      <label htmlFor={id}>{label}</label>
      <div className="choice-control">
        <input
          id={id}
          name={id}
          ref={input}
          role="combobox"
          autoComplete="off"
          aria-expanded={visible}
          aria-controls={id + "-list"}
          aria-autocomplete="list"
          aria-activedescendant={
            visible && active >= 0 ? id + "-" + active : undefined
          }
          value={value}
          placeholder={id === "subs" ? "Выберите или введите свою" : undefined}
          onFocus={(e) => {
            e.currentTarget.select();
            show();
          }}
          onClick={() => show()}
          onBlur={() => setOpen(false)}
          onChange={(e) => {
            show(e.target.value);
            change(e.target.value);
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape" && open) {
              e.preventDefault();
              e.stopPropagation();
              setOpen(false);
            }
            if (e.key === "Enter" && visible) {
              e.preventDefault();
              if (active >= 0) pick(items[active]);
              else setOpen(false);
            }
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault();
              if (!visible) {
                show();
                return;
              }
              const i =
                e.key === "ArrowDown"
                  ? (active + 1) % items.length
                  : active <= 0
                    ? items.length - 1
                    : active - 1;
              highlight(i);
              document
                .getElementById(id + "-" + i)
                ?.scrollIntoView({ block: "nearest" });
            }
          }}
        />
        <button
          type="button"
          tabIndex={-1}
          aria-label={"Все варианты поля «" + label + "»"}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            if (visible && !query) setOpen(false);
            else {
              input.current?.focus();
              show();
            }
          }}
        >
          <ChevronDown size={18} />
        </button>
        {visible && (
          <div
            role="listbox"
            aria-label={label}
            id={id + "-list"}
            className={above ? "above" : ""}
            onMouseDown={(e) => e.preventDefault()}
          >
            {items.map((item, i) => (
              <div
                key={item}
                role="option"
                aria-selected={value === item}
                className={i === active ? "highlight" : ""}
                id={id + "-" + i}
                onClick={() => pick(item)}
              >
                {item}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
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
  const [reading, setReading] = useState(false);
  const [p, A] = useState(pet),
    [est, B] = useState(!!pet.estimatedOn);
  function setField(key: keyof Pet, value: string) {
    A((current) => ({ ...current, [key]: value }));
  }
  function field(
    key: "name" | "species" | "breed" | "sex",
    choices?: string[],
  ) {
    if (choices)
      return (
        <Choice
          id={key}
          label={t.profile[key]}
          value={p[key] || ""}
          options={choices}
          change={(v) => setField(key, v)}
        />
      );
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
          onChange={(e) => setField(key, e.target.value)}
        />
      </label>
    );
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (reading || !p.name.trim()) return;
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
      <PetPhotos
        p={p}
        reading={reading}
        setReading={setReading}
        change={(patch) => A((current) => ({ ...current, ...patch }))}
      />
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
            onChange={(e) => setField("months", e.target.value)}
          />
        </label>
      ) : (
        <label>
          Дата рождения
          <input
            type="date"
            max={today()}
            value={p.birthDate}
            onChange={(e) => setField("birthDate", e.target.value)}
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
        {t.profile.done}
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
  useEffect(() => {
    if (status !== t.document.saved) return;
    const timer = window.setTimeout(() => S(""), 2800);
    return () => clearTimeout(timer);
  }, [status]);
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
      className={doc ? "attempted record" : "record"}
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
        <Choice
          id="subs"
          label="Подкатегория"
          value={d.subcategory}
          options={[
            ...new Set([...cats[d.category], ...(custom[d.category] || [])]),
          ]}
          change={(subcategory) => change({ subcategory })}
        />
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
      <details className="optional" open={!!doc}>
        <summary>Клиника, врач и комментарий</summary>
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
      </details>
      {doc ? (
        <>
          <small
            role="status"
            className={
              valid && !temporary && status === t.document.saved
                ? "saved-banner"
                : undefined
            }
          >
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
        <div className="record-submit">
          <button className="primary" disabled={saving}>
            Добавить
          </button>
        </div>
      )}
    </form>
  );
}
