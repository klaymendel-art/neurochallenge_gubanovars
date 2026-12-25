import { useRef, useState } from "react";
import { Download, Upload, ChevronLeft, ShieldCheck } from "lucide-react";
import { type Data, download, t } from "./model";
import { counts, merge, pack, unpack, WrongMode } from "./backup";
import {
  ExistingCard,
  exportDate,
  type StorageMode,
  temporaryNotice,
  compactNotice,
} from "./storage";

const when = (iso: string) =>
  new Date(iso).toLocaleString("ru-RU", {
    dateStyle: "medium",
    timeStyle: "short",
  });
function Summary({ data, title }: { data: Data; title: string }) {
  const c = counts(data);
  return (
    <section className="archive-summary">
      <strong>{title}</strong>
      <div>
        Питомцев — {c.pets}
        <br />
        Измерений веса — {c.weights}
      </div>
      <div>
        Документов — {c.docs}, из них в корзине — {c.trash}
      </div>
      <small>{data.pets.map((p) => p.name).join(", ")}</small>
    </section>
  );
}
type Preview = Awaited<ReturnType<typeof unpack>> & {
  size: number;
  result: ReturnType<typeof merge>;
};
export default function Backup({
  data,
  demo,
  storage,
  busy,
  setBusy,
  apply,
}: {
  data: Data;
  demo: boolean;
  storage: StorageMode;
  busy: boolean;
  setBusy: (value: boolean) => void;
  apply: (incoming: Data, message: string) => Promise<void>;
}) {
  const picker = useRef<HTMLInputElement>(null);
  const [last, setLast] = useState(() => exportDate(demo));
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [preview, setPreview] = useState<Preview>();
  const [replace, setReplace] = useState(false);
  const [saved, setSaved] = useState(false);
  const hasData = !!data.pets.length;
  async function run(
    label: string,
    task: () => Promise<void>,
    failure: string,
  ) {
    if (busy) return;
    setBusy(true);
    setStatus(label);
    setError("");
    try {
      await task();
    } catch (e) {
      setError(
        e instanceof WrongMode
          ? demo
            ? "Выйдите из демоверсии, чтобы загрузить личную карту."
            : "Эта копия создана в демоверсии. Откройте её в демоверсии."
          : e instanceof ExistingCard
            ? "Карта изменилась в другой вкладке. Откройте приложение заново и проверьте данные."
            : failure,
      );
    } finally {
      setBusy(false);
      setStatus("");
    }
  }
  function save() {
    return run(
      "Собираем архив…",
      async () => {
        const { file, created } = await pack(data, demo);
        download(file);
        exportDate(demo, created);
        setLast(created);
        setSaved(true);
      },
      "Не удалось создать копию. Проверьте доступ к файлам и повторите попытку.",
    );
  }
  function read(file: File) {
    return run(
      "Проверяем архив…",
      async () => {
        const copy = await unpack(file, demo);
        setPreview({
          ...copy,
          size: file.size,
          result: merge(data, copy.data),
        });
        setSaved(false);
      },
      t.backup.invalid + " Текущие данные не изменились.",
    );
  }
  function restore() {
    if (!preview) return;
    return run(
      "Сохраняем карту…",
      () =>
        apply(
          replace ? preview.data : preview.result.data,
          replace || !hasData ? "Карта восстановлена" : "Данные объединены",
        ),
      "Не удалось сохранить копию. Проверьте свободное место. Текущая карта не изменилась.",
    );
  }
  const result = preview?.result;
  return (
    <div className="backup">
      {demo && (
        <small>Демоверсия. Копия содержит только данные демоверсии.</small>
      )}
      {storage !== "normal" && (
        <small>
          {storage === "temporary" ? temporaryNotice : compactNotice}
        </small>
      )}
      {!preview || !result ? (
        <>
          {storage === "normal" && !demo && (
            <div className="storage-tip">
              <strong>{t.backup.notice}</strong>
              <small>{t.backup.tip}</small>
            </div>
          )}
          {hasData && (
            <>
              <Summary title="Все питомцы в этой карте" data={data} />
              <small>
                В ZIP войдут профили, вес, подкатегории, оригиналы документов и
                корзина. Архив без пароля. Храните его в безопасном месте.
              </small>
              <button className="primary" disabled={busy} onClick={save}>
                <Download size={20} />
                Скачать копию
              </button>
              {saved && (
                <div className="copy-done">
                  <div aria-hidden="true" className="fox archive" />
                  <strong>{t.backup.ready}</strong>
                </div>
              )}
              <small role="status">
                {last
                  ? t.backup.lastExport.replace("{date}", when(last))
                  : t.backup.none}
              </small>
            </>
          )}
          <button
            className={hasData ? "secondary" : "primary"}
            disabled={busy}
            onClick={() => picker.current?.click()}
          >
            <Upload size={20} />
            Загрузить из архива
          </button>
          <input
            hidden
            ref={picker}
            type="file"
            accept=".zip,application/zip"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) void read(file);
            }}
          />
          <small>
            Выберите ZIP из Pawsport. Перед сохранением вы увидите содержимое и
            совпадения.
          </small>
        </>
      ) : (
        <>
          <button
            className="back"
            disabled={busy}
            onClick={() => {
              if (replace) setReplace(false);
              else setPreview(undefined);
              setError("");
              setSaved(false);
            }}
          >
            <ChevronLeft size={18} />
            Назад
          </button>
          <Summary
            title={
              "Копия от " +
              when(preview.created) +
              ", " +
              Math.ceil(preview.size / 1024).toLocaleString("ru-RU") +
              " КБ"
            }
            data={preview.data}
          />
          {hasData && <Summary title="Сейчас на устройстве" data={data} />}
          {replace ? (
            <>
              <strong>Заменить все данные?</strong>
              <small>
                Все профили, документы, вес и корзина будут заменены содержимым
                архива. Сначала скачайте текущую карту.
              </small>
              <button className="secondary" disabled={busy} onClick={save}>
                <Download size={18} />
                Скачать текущую карту
              </button>
              {saved && (
                <small>
                  Проверьте, что ZIP сохранился на устройстве, прежде чем
                  продолжить.
                </small>
              )}
              <button
                className="primary"
                disabled={!saved || busy}
                onClick={restore}
              >
                Подтвердить замену
              </button>
            </>
          ) : (
            <>
              {hasData && (
                <>
                  <strong>Совпадения</strong>
                  <small>
                    Профилей — {result.profiles}
                    <br />
                    Документов — {result.documents}
                    <br />
                    Измерений за те же даты — {result.weights}
                  </small>
                  {result.sameName > 0 && (
                    <small>
                      Одинаковые клички у разных профилей. Они останутся
                      отдельными.
                    </small>
                  )}
                  <small>
                    При объединении добавятся новые записи и подкатегории. Для
                    совпавших профилей, документов и измерений останутся текущие
                    версии.
                  </small>
                  <Summary title="После объединения" data={result.data} />
                </>
              )}
              <button className="primary" disabled={busy} onClick={restore}>
                <ShieldCheck size={18} />
                {hasData ? "Объединить данные" : "Восстановить карту"}
              </button>
              {hasData && (
                <button
                  className="secondary"
                  disabled={busy}
                  onClick={() => setReplace(true)}
                >
                  Заменить все данные…
                </button>
              )}
            </>
          )}
        </>
      )}
      {status && <small role="status">{status}</small>}
      {error && (
        <small className="danger" role="alert">
          {error}
        </small>
      )}
    </div>
  );
}
