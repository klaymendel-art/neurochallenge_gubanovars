import { ask } from "./confirm";
import { useEffect, useState, useRef } from "react";
import {
  getDocument,
  GlobalWorkerOptions,
  type PDFDocumentProxy,
} from "pdfjs-dist";
import worker from "pdfjs-dist/build/pdf.worker.min.mjs?raw";
import {
  ArrowLeft,
  Upload,
  Trash2,
  Maximize,
  Download,
  Info,
  Plus,
  Minus,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { Doc, Pet, t, example, download } from "./model";
GlobalWorkerOptions.workerSrc = URL.createObjectURL(
  new Blob([worker], { type: "text/javascript" }),
);
let hintSeen = false;
export default function Viewer({
  p,
  d,
  close,
  edit,
  swap,
  remove,
  temporary,
}: {
  p: Pet;
  d: Doc;
  close: () => void;
  edit: () => void;
  swap: (file: File) => Promise<boolean>;
  remove: () => void;
  temporary: boolean;
}) {
  const [file, F] = useState<File>(),
    [src, S] = useState(""),
    [pdf, P] = useState<PDFDocumentProxy>(),
    [page, N] = useState(1),
    [zoom, Z] = useState(1),
    [hide, H] = useState(false),
    [error, E] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState("");
  const [saved, setSaved] = useState(0);
  useEffect(() => {
    if (!saved) return;
    const timeout = window.setTimeout(() => setSaved(0), 3000);
    return () => clearTimeout(timeout);
  }, [saved]);
  async function changeFile(next?: File) {
    if (!next || saving) return;
    setSaved(0);
    setProblem("");
    if (!next.size) {
      setProblem("Файл пуст. Выберите другой документ.");
      return;
    }
    if (
      !(await ask(
        "Заменить файл?",
        "Новый файл — " +
          next.name +
          "\n\nСведения о документе сохранятся. Старый файл не попадёт в корзину. Если он вам нужен, отмените замену и скачайте оригинал.",
        "Заменить файл",
        true,
      ))
    )
      return;
    setSaving(true);
    try {
      if (await swap(next)) setSaved(Date.now());
      else
        setProblem(
          "Не удалось сохранить новый файл. Проверьте свободное место. Прежнее вложение осталось в записи.",
        );
    } finally {
      setSaving(false);
    }
  }
  const canvas = useRef<HTMLCanvasElement>(null);
  const modal = useRef<HTMLDialogElement>(null);
  const paper = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const [hint, setHint] = useState(false);
  useEffect(() => {
    const el = modal.current!;
    el.showModal();
    return () => el.close();
  }, []);
  useEffect(() => {
    if (!hide) {
      setHint(false);
      return;
    }
    paper.current?.focus();
    if (hintSeen) return;
    hintSeen = true;
    setHint(true);
    const timer = window.setTimeout(() => setHint(false), 3000);
    return () => clearTimeout(timer);
  }, [hide]);
  useEffect(() => {
    paper.current?.scrollTo(0, 0);
  }, [page]);
  useEffect(() => {
    F(undefined);
    S("");
    P(undefined);
    E(false);
    N(1);
    Z(1);
    paper.current?.scrollTo(0, 0);
    let alive = true,
      url = "",
      dispose = () => {};
    async function open() {
      const file = d.example ? await example(p, d) : d.file;
      if (!alive || !file) return;
      F(file);
      if (file.type === "application/pdf" || /\.pdf$/i.test(file.name)) {
        const data = await file.arrayBuffer();
        if (!alive) return;
        const task = getDocument({ data, useWasm: false });
        dispose = () => {
          void task.destroy();
        };
        const doc = await task.promise;
        if (alive) P(doc);
      } else if (
        /^image\/(png|jpeg|webp|gif|heic|heif|avif|bmp)$/i.test(file.type)
      ) {
        url = URL.createObjectURL(file);
        S(url);
      } else E(true);
    }
    open().catch(() => alive && E(true));
    return () => {
      alive = false;
      dispose();
      if (url) URL.revokeObjectURL(url);
    };
  }, [d.file, d.example]);
  useEffect(() => {
    if (!pdf) return;
    let active = true,
      cancel = () => {};
    pdf
      .getPage(page)
      .then(async (sheet) => {
        if (!active) return;
        const el = canvas.current!,
          viewport = sheet.getViewport({
            scale: 1650 / sheet.getViewport({ scale: 1 }).width,
          });
        el.width = viewport.width;
        el.height = viewport.height;
        const render = sheet.render({ canvas: el, viewport });
        cancel = () => render.cancel();
        await render.promise;
      })
      .catch(() => active && E(true));
    return () => {
      active = false;
      cancel();
    };
  }, [pdf, page]);
  return (
    <dialog
      ref={modal}
      className={"viewer" + (hide && !error ? " showing" : "")}
      aria-label="Просмотр документа"
      onCancel={(e) => {
        e.preventDefault();
        if (saving) return;
        if (hide && !error) {
          H(false);
          requestAnimationFrame(() => toggle.current?.focus());
        } else close();
      }}
    >
      <div
        className="paper"
        ref={paper}
        tabIndex={0}
        role="button"
        aria-label={hide ? "Вернуть управление" : "Скрыть управление"}
        onClick={() => !saving && !error && H(!hide)}
        onKeyDown={(e) => {
          if (!error && (e.key === "Enter" || e.key === " ")) {
            e.preventDefault();
            H(!hide);
          }
        }}
      >
        <div style={{ width: zoom * 100 + "%", maxWidth: zoom * 690 }}>
          {error ? (
            <div className="box">{t.document.noPreview}</div>
          ) : src ? (
            <img src={src} onError={() => E(true)} alt={d.title} />
          ) : pdf ? (
            <canvas key={page} ref={canvas} />
          ) : (
            "Открываем документ…"
          )}
        </div>
      </div>
      {hint && hide && !error && (
        <small className="viewer-hint" role="status">
          Нажмите на документ, чтобы вернуть управление
        </small>
      )}
      {(!hide || error) && (
        <>
          <div className="viewbar" inert={saving}>
            <input
              ref={picker}
              hidden
              type="file"
              aria-label="Новое вложение"
              onChange={(e) => {
                const next = e.target.files?.[0];
                e.target.value = "";
                void changeFile(next);
              }}
            />
            <button aria-label="Назад" autoFocus onClick={close}>
              <ArrowLeft />
            </button>
            <strong>{d.title}</strong>
            {!error && (
              <button
                title="Показать врачу без панели управления"
                data-caption="Показать врачу"
                aria-label="Показать врачу"
                ref={toggle}
                onClick={() => H(true)}
              >
                <Maximize size={20} />
                <span>Показать врачу</span>
              </button>
            )}
            <button
              title="Скачать оригинал"
              data-caption="Скачать"
              aria-label="Скачать оригинал"
              disabled={!file}
              onClick={() => file && download(file)}
            >
              <Download />
            </button>
            <button
              title="Заменить файл"
              data-caption="Заменить"
              aria-label="Заменить файл"
              onClick={() => picker.current?.click()}
            >
              <Upload size={20} />
              <span>Заменить файл</span>
            </button>
            <button
              title="Сведения и редактирование"
              data-caption="Сведения"
              aria-label={t.document.info}
              onClick={edit}
            >
              <Info />
              <span>{t.document.info}</span>
            </button>
            <button
              className="danger"
              title="Переместить в корзину"
              data-caption="Удалить"
              aria-label="Переместить в корзину"
              onClick={remove}
            >
              <Trash2 size={20} />
              <span>Удалить</span>
            </button>
          </div>
          {saving && (
            <div className="temporary-banner" role="status">
              Заменяем файл…
            </div>
          )}
          {problem && (
            <div role="alert" className="swap-error">
              {problem}
              <button onClick={() => setProblem("")}>Закрыть</button>
            </div>
          )}
          {saved > 0 && (
            <div
              role="status"
              className={temporary ? "temporary-banner" : "saved-banner"}
            >
              {temporary
                ? "Файл заменён только в этой вкладке"
                : "Файл заменён"}
            </div>
          )}
          {!error && (
            <div className="zoom">
              <button
                aria-label="Уменьшить"
                disabled={zoom <= 0.5}
                onClick={() => Z(zoom - 0.25)}
              >
                <Minus />
              </button>
              {zoom * 100}%
              <button
                aria-label="Увеличить"
                disabled={zoom >= 4}
                onClick={() => Z(zoom + 0.25)}
              >
                <Plus />
              </button>
              {pdf && (
                <>
                  <button
                    aria-label="Предыдущая страница"
                    disabled={page <= 1}
                    onClick={() => N(page - 1)}
                  >
                    <ChevronLeft />
                  </button>
                  {page}/{pdf.numPages}
                  <button
                    aria-label="Следующая страница"
                    disabled={page >= pdf.numPages}
                    onClick={() => N(page + 1)}
                  >
                    <ChevronRight />
                  </button>
                </>
              )}
            </div>
          )}
        </>
      )}
    </dialog>
  );
}
