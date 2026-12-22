import { useEffect, useRef, useState, ReactNode } from "react";
import { X, Paperclip, Trash2 } from "lucide-react";
import { t, cats, today, Doc, Pet, asURL } from "./model";
import dict from "../stage-2/context/pets.json";
export function Dialog({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      aria-label={title}
    >
      <div className="flex top">
        <h2>{title}</h2>
        <button aria-label="Закрыть" onClick={close}>
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}
export function Profile({ pet, save }: { pet: Pet; save: (p: Pet) => void }) {
  const [p, A] = useState(pet),
    [est, B] = useState(!!pet.estimatedOn);
  function field(
    key: "name" | "species" | "breed" | "sex" | "allergies" | "conditions",
    choices?: string[],
  ) {
    return (
      <label>
        {t.profile[key]}
        <input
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
        save({
          ...p,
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
            if (
              f &&
              ["image/jpeg", "image/webp", "image/png"].includes(f.type)
            ) {
              const photo = await asURL(f);
              A((v) => ({ ...v, photo }));
            }
          }}
        />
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
          <input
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
      {field("allergies")}
      {field("conditions")}
      <button className="primary">Готово</button>
    </form>
  );
}
export function RecordForm({
  temporary,
  doc,
  custom,
  save,
  remove,
  pet,
}: {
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
  const valid = !!(
    d.category &&
    d.date &&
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
      next.title = next.subcategory || next.file?.name || "";
    A(next);
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!doc && valid) void save(d);
      }}
    >
      <small>Питомец — {pet.name}</small>
      {!doc && (
        <label className="upload">
          <Paperclip /> {d.file?.name || "Выберите файл или фото"}
          <input
            type="file"
            onChange={(e) => change({ file: e.target.files?.[0] })}
          />
        </label>
      )}
      <label>
        Категория
        <select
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
        <input
          value={d.title}
          onChange={(e) => {
            M(true);
            change({ title: e.target.value });
          }}
        />
      </label>
      <label>
        Дата обследования
        <input
          type="date"
          value={d.date}
          onChange={(e) => change({ date: e.target.value })}
        />
      </label>
      <label>
        Клиника
        <input
          value={d.clinic}
          onChange={(e) => change({ clinic: e.target.value })}
        />
      </label>
      <label>
        Врач
        <input
          value={d.doctor || ""}
          onChange={(e) => change({ doctor: e.target.value })}
        />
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
            {temporary
              ? "Изменения доступны только в этой вкладке."
              : valid
                ? status || "Изменения сохраняются автоматически"
                : "Укажите название и дату"}
          </small>
          <button type="button" className="danger" onClick={remove}>
            <Trash2 />
            Удалить документ
          </button>
        </>
      ) : (
        <button className="primary" disabled={!valid}>
          Добавить
        </button>
      )}
    </form>
  );
}
