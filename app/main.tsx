import { ask } from "./confirm";
import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  PawPrint,
  Plus,
  ChevronDown,
  ChevronRight,
  CircleCheck,
  Search,
  SlidersHorizontal,
  Pin,
  PinOff,
  Trash2,
  Undo2,
  Weight,
  CirclePlay,
  FileText,
  Stethoscope,
  Syringe,
  ScanLine,
  FlaskConical,
  Pill,
  HeartPulse,
  Folder,
  ArrowRight,
  Download,
  X,
} from "lucide-react";
import "@fontsource-variable/nunito";
import "./style.css";
import hero from "./friends.png";
import {
  blank,
  sample,
  demoRanges,
  t,
  age,
  month,
  date,
  today,
  cats,
  type Doc,
  type Pet,
  type Data,
} from "./model";
import { Dialog, RecordForm, Profile, Required, requiredText } from "./forms";
import { WeightPanel, kg, numericDate } from "./WeightPanel";
import { Avatar } from "./PetPhotos";
import Viewer from "./viewer";
import Backup from "./BackupPanel";
import {
  lastMode,
  remember,
  connect,
  enable,
  write,
  restoreCard,
  localFile,
  ExistingCard,
  temporaryNotice,
  compactNotice,
  type StorageMode,
} from "./storage";
const icons = [
  FlaskConical,
  ScanLine,
  Stethoscope,
  Syringe,
  Pill,
  HeartPulse,
  FileText,
  Folder,
];
function subcategories(cat: string, custom: Data["custom"]) {
  return [...new Set([...(cats[cat] || []), ...(custom[cat] || [])])];
}
const emptyFilters = { q: "", cat: "", sub: "", from: "", to: "" };
function FilterPanel({
  filter,
  custom,
  apply,
}: {
  filter: typeof emptyFilters;
  custom: Data["custom"];
  apply: (f: typeof emptyFilters) => void;
}) {
  const [draft, set] = useState(filter);
  const { cat, sub, from, to } = draft;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        apply(draft);
      }}
    >
      <label>
        Категория
        <select
          value={cat}
          onChange={(e) => set({ ...draft, cat: e.target.value, sub: "" })}
        >
          <option value="">Все категории</option>
          {Object.keys(cats).map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </label>
      {cat && (
        <label>
          Подкатегория
          <select
            value={sub}
            onChange={(e) => set({ ...draft, sub: e.target.value })}
          >
            <option value="">Все типы</option>
            {subcategories(cat, custom).map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
      )}
      <div className="dates">
        <label>
          С
          <input
            type="date"
            value={from}
            max={to}
            onChange={(e) => set({ ...draft, from: e.target.value })}
          />
        </label>
        <label>
          По
          <input
            type="date"
            value={to}
            min={from}
            onChange={(e) => set({ ...draft, to: e.target.value })}
          />
        </label>
      </div>
      <button className="primary">Показать</button>
      <button
        type="button"
        className="accent"
        onClick={() => set({ ...emptyFilters, q: filter.q })}
      >
        Очистить фильтры
      </button>
    </form>
  );
}
function App() {
  const [data, D] = useState<Data>(blank),
    [demo, B] = useState(false),
    [ready, R] = useState(false),
    [panel, L] = useState(""),
    [id, I] = useState(""),
    [viewer, V] = useState(false),
    [filter, F] = useState(emptyFilters),
    [expanded, setExpanded] = useState(false),
    [note, T] = useState(""),
    [noticePanel, setNoticePanel] = useState(""),
    [undo, U] = useState(""),
    [fault, E] = useState(""),
    [storage, setStorage] = useState<StorageMode>("normal"),
    [checking, setChecking] = useState(false),
    [busy, setBusy] = useState(false),
    [help, setHelp] = useState("");
  const drafts = useRef(new Map<boolean, Data>());
  const temporary = storage === "temporary";
  const notice = temporary
    ? temporaryNotice
    : storage === "compact"
      ? compactNotice
      : t.backup.notice;
  const timer = useRef(0);
  const p = data.pets.find((x) => x.id === data.activePetId),
    doc = p?.documents.find((x) => x.id === id);
  function toast(s: string, key = "", scope = "") {
    setNoticePanel(scope);
    T(s);
    U(key);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => T(""), key ? 5500 : 3000);
  }
  function reset() {
    setExpanded(false);
    F(emptyFilters);
    L("");
    I("");
    V(false);
    T("");
    E("");
  }
  async function load(mode: boolean) {
    const draft = drafts.current.get(mode);
    let next = draft;
    let kind: StorageMode = "temporary";
    try {
      if (!draft) {
        const result = await connect(mode);
        next = result.data;
        kind = result.mode;
      }
    } catch {
      // The welcome screen and demo do not depend on disk access.
    } finally {
      D(mode ? demoRanges(next || sample()) : next || blank);
      B(mode);
      setStorage(kind);
      setHelp("");
      remember(mode);
      reset();
      R(true);
    }
  }
  async function retryStorage() {
    setChecking(true);
    setHelp("");
    try {
      const restored = await enable(demo, drafts.current.get(demo));
      if (restored.data) D(restored.data);
      drafts.current.delete(demo);
      setStorage(restored.mode);
      E("");
      toast("Сохранение включено");
    } catch (error) {
      setHelp(
        error instanceof ExistingCard
          ? "Найдена сохранённая медкарта. Временные изменения оставлены в этой вкладке, чтобы не перезаписать прежнюю медкарту."
          : error instanceof DOMException && error.name === "QuotaExceededError"
            ? "Не хватает места для сохранения. Оставьте вкладку открытой."
            : localFile
              ? "Браузер не разрешил запись. Попробуйте открыть файл в обычном окне Firefox или в другом браузере. Временные записи не перенесутся."
              : "В Firefox откройте Настройки → Приватность и защита → Куки и данные сайтов → Управление исключениями. Разрешите хранение для этого сайта и повторите попытку.",
      );
    } finally {
      setChecking(false);
    }
  }
  useEffect(() => {
    void load(lastMode());
    function warn(e: BeforeUnloadEvent) {
      if (drafts.current.size) {
        e.preventDefault();
        e.returnValue = true;
      }
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, []);
  async function commit(next: Data, preserveOnFailure = false) {
    try {
      await write(next, demo, storage);
      if (temporary) drafts.current.set(demo, next);
      D(next);
      E("");
      return true;
    } catch (error) {
      T("");
      if (
        error instanceof DOMException &&
        error.name === "QuotaExceededError"
      ) {
        E(t.common.storageError);
        return false;
      }
      if (preserveOnFailure) {
        E("Не удалось заменить файл. Прежнее вложение осталось в записи.");
        return false;
      }
      E("Не удалось записать изменения. Данные в этой вкладке временные.");
      drafts.current.set(demo, next);
      D(next);
      setStorage("temporary");
      return false;
    }
  }
  function update(pet: Pet, custom = data.custom, preserveOnFailure = false) {
    return commit(
      {
        ...data,
        custom,
        pets: data.pets.map((x) => (x.id === pet.id ? pet : x)),
      },
      preserveOnFailure,
    );
  }
  function replace(d: Doc, preserveOnFailure = false) {
    return update(
      {
        ...p!,
        documents: p!.documents.map((x) => (x.id === d.id ? d : x)),
      },
      data.custom,
      preserveOnFailure,
    );
  }
  function show(d: Doc) {
    I(d.id);
    V(true);
  }
  async function trash(d: Doc) {
    if (
      !(await ask(
        "Переместить «" + d.title + "» в корзину?",
        t.trash.hint,
        "В корзину",
      ))
    )
      return;
    replace({ ...d, deletedAt: today(), pinned: false }).then((ok) => {
      if (ok) {
        L("");
        V(false);
        I("");
        if (p!.documents.filter((x) => !x.deletedAt).length === 1)
          F(emptyFilters);
        toast(t.trash.moved, d.id);
      }
    });
  }
  function restore(d: Doc) {
    replace({ ...d, deletedAt: undefined }).then((ok) => {
      if (ok) toast(t.trash.restored, "", panel);
    });
  }
  async function restoreAll() {
    if (
      !p ||
      !deleted.length ||
      !(await ask(
        "Восстановить все документы?",
        "В медицинскую историю питомца «" +
          p.name +
          "» вернутся все документы из корзины. Всего — " +
          deleted.length +
          ".",
        "Восстановить всё",
      ))
    )
      return;
    if (
      await update({
        ...p,
        documents: p.documents.map((x) =>
          x.deletedAt ? { ...x, deletedAt: undefined } : x,
        ),
      })
    )
      toast("Все документы восстановлены", "", "trash");
  }
  async function removeForever(key?: string) {
    if (
      await ask(
        key
          ? "Удалить «" +
              deleted.find((x) => x.id === key)?.title +
              "» навсегда?"
          : "Очистить корзину питомца «" + p!.name + "»?",
        key ? t.trash.eraseConfirm : t.trash.clearConfirm,
        key ? "Удалить навсегда" : "Очистить корзину",
        true,
      )
    )
      update({
        ...p!,
        documents: p!.documents.filter((x) =>
          key ? x.id !== key : !x.deletedAt,
        ),
      }).then((ok) => {
        if (ok)
          toast(
            key ? "Документ удалён навсегда" : "Корзина очищена",
            "",
            "trash",
          );
      });
  }
  const { q, cat, sub, from, to } = filter;
  const all = (p?.documents || [])
    .filter((x) => !x.deletedAt)
    .sort((a, b) => b.date.localeCompare(a.date));
  const deleted = p?.documents.filter((x) => x.deletedAt) || [];
  const visible = all.filter(
    (x) =>
      (!cat || cat === x.category) &&
      (!sub || x.subcategory === sub) &&
      (!from || x.date >= from) &&
      (!to || x.date <= to) &&
      [x.title, x.category, x.subcategory, x.clinic, x.doctor, x.comment]
        .join(" ")
        .toLowerCase()
        .includes(q.trim().toLowerCase()),
  );
  const emptyState = !all.length
    ? [t.history.emptyTitle, t.history.emptyHint]
    : cat && !sub && !q.trim() && !from && !to
      ? [t.history.noCategory, "Добавьте первый документ в эту категорию."]
      : q.trim() && !cat && !from && !to
        ? [
            t.history.noResults,
            "Попробуйте другое название или проверьте написание.",
          ]
        : [
            "Нет подходящих документов",
            q.trim()
              ? "Измените запрос или сбросьте фильтры."
              : "Измените период или сбросьте фильтры.",
          ];
  const pins = visible.filter((x) => x.pinned);
  const weights = Object.entries(p?.weightsKg || {}).sort(([a], [b]) =>
    b.localeCompare(a),
  );
  function row(x: Doc) {
    const idx = Object.keys(cats).indexOf(x.category),
      Icon = icons[idx] || Folder;
    const Action = x.pinned ? PinOff : Pin;
    return (
      <div key={x.id} className="row">
        <button className="doc" onClick={() => show(x)}>
          <span className={"tile c" + idx}>
            <Icon />
          </span>
          <span className="details">
            <strong>{x.title}</strong>
            <small className="doc-meta">
              <span>{date(x.date)}</span>
              {x.clinic && <span>{x.clinic}</span>}
            </small>
          </span>
          {!x.example && (
            <small className="format">
              {x.file?.name.split(".").pop()?.slice(0, 6).toUpperCase()}
            </small>
          )}
        </button>
        <button
          className={x.pinned ? "accent" : "dim"}
          aria-label={x.pinned ? "Открепить" : "Закрепить"}
          title={x.pinned ? "Открепить" : "Закрепить"}
          onClick={async () => {
            if (await replace({ ...x, pinned: !x.pinned }))
              toast(x.pinned ? "Документ откреплён" : "Документ закреплён");
          }}
        >
          <Action size={17} />
        </button>
        <button
          className="trash-doc"
          aria-label={"Переместить в корзину «" + x.title + "»"}
          title="Переместить в корзину"
          onClick={() => trash(x)}
        >
          <Trash2 size={17} />
        </button>
      </div>
    );
  }
  if (!ready) return <p>Открываем Pawsport…</p>;
  return (
    <div className="app-shell" inert={checking}>
      <header>
        <div className="brand">
          <PawPrint fill="currentColor" />
          {t.appName}
        </div>
        <div className="grow" />
        <button
          className="utility"
          aria-label="Резервная копия"
          title="Скачать или восстановить резервную копию"
          onClick={() => L("backup")}
        >
          <Download size={20} />
          <span>Резервная копия</span>
        </button>
        {p && (
          <>
            <button
              className="utility"
              aria-label="Корзина"
              title="Открыть корзину с удалёнными документами"
              onClick={() => L("trash")}
            >
              <Trash2 size={20} />
              Корзина
            </button>
            <button
              className={demo ? "tag demo-switch" : "utility demo-switch"}
              title={demo ? t.welcome.exitDemo : t.welcome.demo}
              onClick={() => load(!demo)}
            >
              {demo ? (
                <>
                  <X size={17} />
                  Выйти из демо
                </>
              ) : (
                <>
                  <CirclePlay size={20} />
                  Демо
                </>
              )}
            </button>
          </>
        )}
      </header>
      {storage !== "normal" && (
        <section className="storage-message" role="status">
          <div>
            <strong>
              {temporary ? "Временный режим" : "Ограниченное сохранение"}
            </strong>
            <small>{notice}</small>
            {temporary && localFile && !help && (
              <small>
                Если основное хранилище недоступно, попробуем сохранить карту в
                браузере с ограничением по размеру.
              </small>
            )}
            {help && (
              <p>
                {help}{" "}
                {/Firefox\//.test(navigator.userAgent) && (
                  <a
                    href="https://support.mozilla.org/ru/kb/upravlenie-nastrojkami-lokalnogo-hranilisha-sajtov"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Справка Firefox
                  </a>
                )}
              </p>
            )}
          </div>
          {temporary && (
            <button
              className="primary"
              onClick={retryStorage}
              disabled={checking}
            >
              {checking
                ? "Проверяем…"
                : help
                  ? "Повторить попытку"
                  : "Включить сохранение"}
            </button>
          )}
        </section>
      )}
      {fault && (
        <div role="alert" className="warning">
          {fault}
        </div>
      )}
      {!p ? (
        <main className="welcome">
          <div className="art">
            <img src={hero} alt="Лисёнок, спаниель и кошка с медкартой" />
          </div>
          <div className="intro">
            <h1>{t.welcome.title}</h1>
            <p>{t.welcome.benefit}</p>
            <button className="primary" onClick={() => L("new")}>
              <Plus />
              {t.welcome.start}
            </button>
            <button className="secondary" onClick={() => load(true)}>
              {t.welcome.demo}
              <ArrowRight size={18} />
            </button>
          </div>
        </main>
      ) : (
        <main className="dashboard">
          <aside>
            <section className="summary">
              <button className="pet" onClick={() => L("pets")}>
                <Avatar p={p} />
                <strong className={p.name.length > 9 ? "long-name" : undefined}>
                  {p.name}
                </strong>
                <ChevronDown />
              </button>
              <p>
                {p.breed || p.species}
                <span className="pet-age">{age(p)}</span>
              </p>
              <button className="white" onClick={() => L("profile")}>
                Профиль питомца
                <ChevronRight size={18} />
              </button>
            </section>
            <button className="box weight" onClick={() => L("weight")}>
              <Weight />
              <span>
                <small>Вес питомца</small>
                <strong>
                  {weights.length ? kg(weights[0][1]) : "Добавить вес"}
                </strong>
                {weights[0] && <small>{numericDate(weights[0][0])}</small>}
                {weights[0] &&
                  p.weightRange &&
                  (weights[0][1] < p.weightRange[0] ||
                    weights[0][1] > p.weightRange[1]) && (
                    <small className="accent">
                      {weights[0][1] < p.weightRange[0]
                        ? "Ниже диапазона"
                        : "Выше диапазона"}
                    </small>
                  )}
              </span>
              <ChevronRight size={18} />
            </button>
            {demo && (
              <small className="notice">
                Все медицинские записи и измерения вымышлены.
              </small>
            )}
          </aside>
          <section className="feed">
            <div className="flex">
              <h1>Медицинская история</h1>
              <button className="primary add" onClick={() => L("add")}>
                <Plus size={19} />
                Добавить документ
              </button>
            </div>
            {all.length > 0 && (
              <>
                <div className="flex searchbar">
                  <div className="search">
                    <Search size={21} />
                    <input
                      aria-label="Поиск по документам"
                      type="search"
                      placeholder={t.history.search}
                      value={q}
                      onChange={(e) => F({ ...filter, q: e.target.value })}
                    />
                  </div>
                  <button
                    className={
                      "period " + (cat || from || to ? "filtered" : "")
                    }
                    aria-label="Фильтры"
                    title="Категория, подкатегория и период"
                    onClick={() => L("filters")}
                  >
                    <SlidersHorizontal size={18} />
                    <span>Фильтры</span>
                  </button>
                </div>
                <div className={"chips quick" + (expanded ? " expanded" : "")}>
                  {Array.from(
                    new Set([
                      "",
                      cat,
                      ...(expanded
                        ? Object.keys(cats)
                        : ["Анализы", "Обследования", "Приёмы"]),
                    ]),
                  ).map((c) => (
                    <button
                      key={c}
                      aria-pressed={cat === c}
                      className={cat === c ? "selected" : ""}
                      onClick={() => {
                        F({ ...filter, cat: c === cat ? "" : c, sub: "" });
                        setExpanded(false);
                      }}
                    >
                      {c || "Все"}
                      {c && c === cat && <X size={14} />}
                    </button>
                  ))}
                  <button
                    aria-expanded={expanded}
                    onClick={() => setExpanded(!expanded)}
                  >
                    {expanded ? "Свернуть" : "Ещё"} <ChevronDown size={14} />
                  </button>
                </div>
                {(q || cat || from || to) && (
                  <div className="applied">
                    {cat && (
                      <div className="sub-picker">
                        <select
                          aria-label="Подкатегория"
                          value={sub}
                          onChange={(e) =>
                            F({ ...filter, sub: e.target.value })
                          }
                        >
                          <option value="">Все подкатегории</option>
                          {subcategories(cat, data.custom).map((s) => (
                            <option key={s}>{s}</option>
                          ))}
                        </select>
                        {sub && (
                          <button
                            aria-label="Убрать подкатегорию"
                            onClick={() => F({ ...filter, sub: "" })}
                          >
                            <X size={14} />
                          </button>
                        )}
                      </div>
                    )}
                    {(from || to) && (
                      <button
                        aria-label="Убрать период"
                        onClick={() => F({ ...filter, from: "", to: "" })}
                      >
                        {from && "С " + numericDate(from)}{" "}
                        {to && "по " + numericDate(to)}
                        <X size={14} />
                      </button>
                    )}
                    <small role="status">Найдено {visible.length}</small>
                    <button className="accent" onClick={() => F(emptyFilters)}>
                      Сбросить всё
                    </button>
                  </div>
                )}
              </>
            )}
            {pins.length > 0 && (
              <details className="pins">
                <summary>Закреплённые ({pins.length})</summary>
                {pins.map(row)}
              </details>
            )}
            {!visible.length && (
              <div className="empty">
                <div
                  className={all.length ? "fox find" : "fox"}
                  aria-hidden="true"
                />
                <h2>{emptyState[0]}</h2>
                <p>{emptyState[1]}</p>
              </div>
            )}
            {[...new Set(visible.map((x) => month(x.date)))].map((m) => (
              <section key={m}>
                <h3>{m}</h3>
                <div className="box list">
                  {visible.filter((x) => month(x.date) === m).map(row)}
                </div>
              </section>
            ))}
          </section>
        </main>
      )}
      {viewer && doc && p && (
        <Viewer
          p={p}
          d={doc}
          remove={() => trash(doc)}
          temporary={temporary}
          swap={(file) => replace({ ...doc, example: false, file }, true)}
          close={() => V(false)}
          edit={() => L("edit")}
        />
      )}
      {panel && (
        <Dialog
          locked={busy}
          close={() => L("")}
          title={
            (
              {
                new: "Добавить питомца",
                pets: "Мои питомцы",
                profile: "Профиль питомца",
                filters: "Фильтры",
                weight: "Вес питомца",

                backup: t.backup.title,
                trash: "Корзина",
                add: "Добавить документ",
                edit: t.document.info,
              } as Record<string, string>
            )[panel]
          }
        >
          {panel === "backup" && (
            <Backup
              data={data}
              demo={demo}
              storage={storage}
              busy={busy}
              setBusy={setBusy}
              apply={async (incoming, message) => {
                const next = await restoreCard(data, incoming, demo, storage);
                if (temporary) drafts.current.set(demo, next);
                D(next);
                reset();
                toast(
                  temporary ? "Данные загружены только в эту вкладку" : message,
                );
              }}
            />
          )}
          {panel === "new" && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const name = String(
                  new FormData(e.currentTarget).get("name"),
                ).trim();
                if (!name) return;
                const id = crypto.randomUUID();
                if (
                  await commit({
                    ...data,
                    activePetId: id,
                    pets: [
                      ...data.pets,
                      {
                        id,
                        name,
                        species: "",
                        birthDate: "",
                        breed: "",
                        sex: "",
                        photo: null,
                        weightsKg: {},
                        documents: [],
                      },
                    ],
                  })
                ) {
                  reset();
                  toast("Профиль создан");
                }
              }}
            >
              <div>{t.welcome.hint}</div>
              <label>
                Кличка
                <Required />
                <input
                  name="name"
                  autoFocus
                  required
                  maxLength={60}
                  ref={requiredText}
                  onInput={(e) => requiredText(e.currentTarget)}
                />
                <small className="field-error">Введите кличку питомца.</small>
              </label>
              <small>
                {notice} {storage === "normal" && t.backup.tip}
              </small>
              <button className="primary">Готово</button>
            </form>
          )}
          {panel === "pets" && (
            <>
              {data.pets.map((x) => (
                <button
                  className="pet pet-choice"
                  aria-current={x.id === p?.id ? "true" : undefined}
                  key={x.id}
                  onClick={() => {
                    commit({ ...data, activePetId: x.id });
                    reset();
                  }}
                >
                  <Avatar p={x} />
                  <span>{x.name}</span>
                  {x.id === p?.id && (
                    <span aria-hidden="true" className="chosen">
                      Выбран
                    </span>
                  )}
                </button>
              ))}
              <button className="accent" onClick={() => L("new")}>
                <Plus />
                Добавить ещё питомца
              </button>
            </>
          )}
          {panel === "profile" && p && (
            <Profile
              pets={data.pets}
              pet={p}
              save={async (x) => {
                if (await update(x)) {
                  L("");
                  toast("Профиль сохранён");
                }
              }}
            />
          )}
          {panel === "weight" && p && (
            <WeightPanel
              pet={p}
              rows={weights}
              save={async (x) => {
                const ok = await update(x);
                if (ok)
                  toast(
                    "Данные сохранены",
                    "",
                    x.weightsKg === p.weightsKg ? "weight" : "",
                  );
                return ok;
              }}
              close={() => L("")}
            />
          )}
          {panel === "filters" && (
            <FilterPanel
              filter={filter}
              custom={data.custom}
              apply={(next) => {
                F(next);
                L("");
              }}
            />
          )}
          {(panel === "add" || panel === "edit") && p && (
            <RecordForm
              pets={data.pets}
              temporary={temporary}
              pet={p}
              doc={panel === "edit" ? doc : undefined}
              custom={data.custom}
              remove={() => doc && trash(doc)}
              save={async (d) => {
                if (panel === "edit") return replace(d);
                const custom = { ...data.custom };
                if (d.subcategory && !cats[d.category].includes(d.subcategory))
                  custom[d.category] = [
                    ...new Set([...(custom[d.category] || []), d.subcategory]),
                  ];
                const ok = await update(
                  {
                    ...p,
                    documents: [d, ...p.documents.filter((x) => x.id !== d.id)],
                  },
                  custom,
                );
                if (ok) {
                  reset();
                  toast(t.document.added);
                }
                return ok;
              }}
            />
          )}
          {panel === "trash" && (
            <>
              {deleted.length ? (
                <>
                  {deleted.map((x) => (
                    <div key={x.id} className="row">
                      <span className="grow">
                        {x.title}
                        <small>{date(x.date)}</small>
                      </span>
                      <button
                        aria-label="Восстановить"
                        onClick={() => restore(x)}
                      >
                        <Undo2 />
                      </button>
                      <button
                        className="danger"
                        aria-label="Удалить навсегда"
                        onClick={() => removeForever(x.id)}
                      >
                        <Trash2 />
                      </button>
                    </div>
                  ))}
                  <div className="trash-actions">
                    <button className="secondary" onClick={restoreAll}>
                      <Undo2 size={18} />
                      Восстановить всё
                    </button>
                    <button className="danger" onClick={() => removeForever()}>
                      Очистить корзину
                    </button>
                  </div>
                </>
              ) : (
                <div className="empty">
                  <div className="fox sleep" aria-hidden="true" />
                  <p>Корзина пуста</p>
                </div>
              )}
            </>
          )}
          {note && noticePanel === panel && !fault && (
            <div
              role="status"
              key={timer.current}
              className={temporary ? "temporary-banner" : "saved-banner"}
            >
              {note}
              {temporary ? " (только в этой вкладке)" : ""}
            </div>
          )}
          {fault && <p className="danger">{fault}</p>}
        </Dialog>
      )}
      {note && !noticePanel && !panel && !fault && (
        <div
          role="status"
          key={timer.current}
          className={"toast " + (undo ? "undo" : temporary ? "" : "success")}
        >
          {!temporary && !undo && <CircleCheck size={20} />}
          <span>
            {note}
            {temporary && !note.includes("вкладку")
              ? " (только в этой вкладке)"
              : ""}
          </span>
          {undo && (
            <button
              onClick={() => {
                const x = deleted.find((item) => item.id === undo);
                if (x) restore(x);
              }}
            >
              Отменить
            </button>
          )}
        </div>
      )}
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
