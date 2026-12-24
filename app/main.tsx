import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  PawPrint,
  Plus,
  ChevronDown,
  ChevronRight,
  Dog,
  Cat,
  Search,
  SlidersHorizontal,
  Pin,
  PinOff,
  Trash2,
  Undo2,
  Weight,
  Settings2,
  FileText,
  Stethoscope,
  Syringe,
  ScanLine,
  FlaskConical,
  Pill,
  HeartPulse,
  Folder,
  ArrowRight,
  ShieldCheck,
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
function Avatar({ p }: { p: Pet }) {
  const Icon =
    p.species === "Кошка" ? Cat : p.species === "Собака" ? Dog : PawPrint;
  return (
    <span className="avatar">
      {p.photo ? <img alt="" src={p.photo} /> : <Icon />}
    </span>
  );
}
const emptyFilters = { q: "", cat: "", sub: "", from: "", to: "" };
function App() {
  const [data, D] = useState<Data>(blank),
    [demo, B] = useState(false),
    [ready, R] = useState(false),
    [panel, L] = useState(""),
    [id, I] = useState(""),
    [viewer, V] = useState(false),
    [filter, F] = useState(emptyFilters),
    [note, T] = useState(""),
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
  function toast(s: string, key = "") {
    T(s);
    U(key);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => T(""), 4500);
  }
  function reset() {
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
  useEffect(() => {
    function esc(e: KeyboardEvent) {
      if (e.key === "Escape" && !panel) V(false);
    }
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [panel]);
  async function commit(next: Data) {
    try {
      await write(next, demo, storage);
      if (temporary) drafts.current.set(demo, next);
      D(next);
      E("");
      return true;
    } catch (error) {
      if (
        error instanceof DOMException &&
        error.name === "QuotaExceededError"
      ) {
        E(t.common.storageError);
        return false;
      }
      E("Не удалось записать изменения. Данные в этой вкладке временные.");
      drafts.current.set(demo, next);
      D(next);
      setStorage("temporary");
      return false;
    }
  }
  function update(pet: Pet, custom = data.custom) {
    return commit({
      ...data,
      custom,
      pets: data.pets.map((x) => (x.id === pet.id ? pet : x)),
    });
  }
  function replace(d: Doc) {
    return update({
      ...p!,
      documents: p!.documents.map((x) => (x.id === d.id ? d : x)),
    });
  }
  function show(d: Doc) {
    I(d.id);
    V(true);
  }
  function trash(d: Doc) {
    if (!confirm(t.trash.confirm + " " + t.trash.hint)) return;
    replace({ ...d, deletedAt: today(), pinned: false }).then((ok) => {
      if (ok) {
        reset();
        toast(t.trash.moved, d.id);
      }
    });
  }
  function restore(d: Doc) {
    replace({ ...d, deletedAt: undefined }).then((ok) => {
      if (ok) toast(t.trash.restored);
    });
  }
  function removeForever(key?: string) {
    if (confirm(key ? t.trash.eraseConfirm : t.trash.clearConfirm))
      update({
        ...p!,
        documents: p!.documents.filter((x) =>
          key ? x.id !== key : !x.deletedAt,
        ),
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
          <small className="format">
            {x.example
              ? "Демо"
              : x.file?.name.split(".").pop()?.slice(0, 6).toUpperCase()}
          </small>
        </button>
        <button
          className={x.pinned ? "accent" : "dim"}
          aria-label={x.pinned ? "Открепить" : "Закрепить"}
          onClick={() => replace({ ...x, pinned: !x.pinned })}
        >
          <Action size={17} />
        </button>
        <button className="arrow" aria-label="Открыть" onClick={() => show(x)}>
          <ChevronRight size={19} />
        </button>
      </div>
    );
  }
  if (!ready) return <p>Открываем Pawsport…</p>;
  return (
    <div inert={checking}>
      <header>
        <div className="brand">
          <PawPrint fill="currentColor" />
          {t.appName}
        </div>
        {demo && (
          <button className="tag" onClick={() => load(false)}>
            Демоверсия <X size={15} />
          </button>
        )}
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
            <button aria-label="Настройки" onClick={() => L("settings")}>
              <Settings2 />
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
            <span className="eyebrow">Медкарта питомца</span>
            <h1>Давайте познакомимся с вашим питомцем</h1>
            <p>{t.welcome.hint}</p>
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
                <strong>{p.name}</strong>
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
                className={"period " + (from || to ? "selected" : "")}
                aria-label="Период"
                onClick={() => L("period")}
              >
                <SlidersHorizontal size={20} />
              </button>
            </div>
            <div className="chips">
              {["", ...Object.keys(cats)].map((c) => (
                <button
                  key={c}
                  className={cat === c ? "selected" : ""}
                  onClick={() => F({ ...filter, cat: c, sub: "" })}
                >
                  {c || "Все"}
                </button>
              ))}
            </div>
            {cat && (
              <div className="chips sub">
                {[
                  "",
                  ...new Set([...cats[cat], ...(data.custom[cat] || [])]),
                ].map((s) => (
                  <button
                    key={s}
                    className={sub === s ? "selected" : ""}
                    onClick={() => F({ ...filter, sub: s })}
                  >
                    {s || "Все типы"}
                  </button>
                ))}
              </div>
            )}
            {(q || cat || from || to) && (
              <div className="flex">
                <small>
                  {from && "С " + date(from)} {to && "по " + date(to)}{" "}
                  {(from || to) && <br />}Найдено {visible.length}
                </small>
                <button className="accent" onClick={() => F(emptyFilters)}>
                  Сбросить всё
                </button>
              </div>
            )}
            {pins.length > 0 && (
              <details className="pins">
                <summary>Закреплённые ({pins.length})</summary>
                {pins.map(row)}
              </details>
            )}
            {!visible.length && (
              <div className="empty">
                <img src={hero} alt="" />
                <h2>{all.length ? "Ничего не нашли" : t.history.emptyTitle}</h2>
                <p>
                  {all.length
                    ? "Измените запрос или сбросьте фильтры."
                    : t.history.emptyHint}
                </p>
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
        <Viewer p={p} d={doc} close={() => V(false)} edit={() => L("edit")} />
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
                period: "Период",
                weight: "Вес питомца",
                settings: "Настройки",
                backup: t.backup.title,
                trash: "Корзина",
                add: "Добавить документ",
                edit: "О документе",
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
                )
                  reset();
              }}
            >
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
              <small>{notice}</small>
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
              save={(x) => update(x).then((ok) => ok && L(""))}
            />
          )}
          {panel === "weight" && p && (
            <WeightPanel
              pet={p}
              rows={weights}
              save={update}
              close={() => L("")}
            />
          )}
          {panel === "period" && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                L("");
              }}
            >
              <label>
                С
                <input
                  type="date"
                  value={from}
                  max={to}
                  onChange={(e) => F({ ...filter, from: e.target.value })}
                />
              </label>
              <label>
                По
                <input
                  type="date"
                  min={from}
                  value={to}
                  onChange={(e) => F({ ...filter, to: e.target.value })}
                />
              </label>
              <button className="primary">Показать</button>
            </form>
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
                  <button className="danger" onClick={() => removeForever()}>
                    Очистить корзину
                  </button>
                </>
              ) : (
                <p>Корзина пуста</p>
              )}
            </>
          )}
          {panel === "settings" && (
            <>
              <p>
                <ShieldCheck /> {notice}
              </p>
              <button className="secondary" onClick={() => load(!demo)}>
                {demo ? t.welcome.exitDemo : t.welcome.demo}
              </button>
            </>
          )}
          {fault && <p className="danger">{fault}</p>}
        </Dialog>
      )}
      {note && !panel && (
        <div role="status" className="toast">
          {note}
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
